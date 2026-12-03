/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Divider,
  Flex,
  Input,
  Loading,
  Modal,
  Popconfirm,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import copyTextToClipboard from 'src/utils/copy';
import {
  createFeed,
  createKey,
  deleteFeed,
  ExcelKey,
  Feed,
  feedUrl,
  Fields,
  listFeeds,
  listKeys,
  loadFields,
  Measure,
  measureKey,
  measureLabel,
  revokeKey,
  TimeGrain,
} from './api';

const Steps = styled.ol`
  ${({ theme }) => css`
    margin: 0;
    padding-left: ${theme.sizeUnit * 5}px;
    li {
      margin-bottom: ${theme.sizeUnit * 2}px;
    }
  `}
`;

export interface ExcelPrefill {
  name?: string;
  columns?: string[];
  metrics?: Measure[];
}

interface Props {
  show: boolean;
  datasetId: number;
  prefill?: ExcelPrefill;
  onHide: () => void;
}

const GRAINS: { value: TimeGrain | 'none'; label: string }[] = [
  { value: 'none', label: t('As stored') },
  { value: 'P1D', label: t('Day') },
  { value: 'P1W', label: t('Week') },
  { value: 'P1M', label: t('Month') },
  { value: 'P3M', label: t('Quarter') },
  { value: 'P1Y', label: t('Year') },
];

const LIMITS = [10_000, 50_000, 100_000];

function CopyField({ value, label }: { value: string; label: string }) {
  const { addSuccessToast } = useToasts();
  return (
    <Flex gap="small">
      <Input value={value} readOnly aria-label={label} />
      <Button
        buttonStyle="secondary"
        onClick={() =>
          copyTextToClipboard(() => Promise.resolve(value)).then(() =>
            addSuccessToast(t('Copied')),
          )
        }
        icon={<Icons.CopyOutlined iconSize="m" />}
      >
        {t('Copy')}
      </Button>
    </Flex>
  );
}

/** Choose a dataset's dimensions and measures and connect Excel to them. */
export default function AnalyzeInExcelModal({
  show,
  datasetId,
  prefill,
  onHide,
}: Props) {
  const { addDangerToast } = useToasts();
  const [fields, setFields] = useState<Fields | null>(null);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [keys, setKeys] = useState<ExcelKey[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [columns, setColumns] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<Measure[]>([]);
  const [grain, setGrain] = useState<TimeGrain | 'none'>('P1M');
  const [limit, setLimit] = useState(50_000);
  const [created, setCreated] = useState<Feed | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const origin = window.location.origin;

  const refresh = useCallback(async () => {
    const [feedList, keyList] = await Promise.all([
      listFeeds(datasetId),
      listKeys(),
    ]);
    setFeeds(feedList);
    setKeys(keyList);
  }, [datasetId]);

  useEffect(() => {
    if (!show) return undefined;
    let live = true;
    setError(null);
    setCreated(null);
    setNewKey(null);
    loadFields(datasetId)
      .then(result => {
        if (!live) return;
        setFields(result);
        setName(prefill?.name ?? result.dataset.name);
        setColumns(prefill?.columns ?? []);
        setMetrics(prefill?.metrics ?? []);
      })
      .then(refresh)
      .catch(e => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [show, datasetId, prefill, refresh]);

  const temporal = useMemo(
    () =>
      new Set(
        (fields?.dimensions ?? []).filter(d => d.temporal).map(d => d.name),
      ),
    [fields],
  );

  // Chart metrics that aren't saved measures are offered as they are.
  const measureOptions = useMemo(() => {
    const saved = (fields?.measures ?? []).map(m => ({
      value: m.name,
      label: m.label,
    }));
    const adhoc = metrics
      .filter(m => typeof m !== 'string')
      .map(m => ({
        value: measureKey(m),
        label: t('%s (from the chart)', measureLabel(m, [])),
      }));
    return [...saved, ...adhoc];
  }, [fields, metrics]);

  const create = async () => {
    if (!fields) return;
    setBusy(true);
    try {
      const feed = await createFeed({
        name: name.trim(),
        dataset_id: datasetId,
        definition: {
          columns,
          metrics,
          time_grain:
            grain !== 'none' && columns.some(c => temporal.has(c))
              ? grain
              : null,
        },
        row_limit: limit,
      });
      setCreated(feed);
      await refresh();
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const makeKey = async () => {
    try {
      setNewKey(await createKey());
      setKeys(await listKeys());
    } catch (e) {
      addDangerToast((e as Error).message);
    }
  };

  const body = () => {
    if (error) return <Alert type="error" message={error} />;
    if (!fields) return <Loading position="inline-centered" />;
    if (!fields.can_export)
      return (
        <Alert
          type="info"
          message={t(
            'Your role is not allowed to export data, so Excel cannot connect.',
          )}
        />
      );
    return (
      <Flex vertical gap="middle">
        <Typography.Text type="secondary">
          {t(
            'Pick the fields to analyze. Excel gets the rows grouped by your dimensions, builds PivotTables on them, and refreshes them from here whenever you choose Refresh All, with your own access.',
          )}
        </Typography.Text>
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Dimensions')}</Typography.Text>
          <Select
            ariaLabel={t('Dimensions')}
            mode="multiple"
            value={columns}
            onChange={value => setColumns(value as string[])}
            options={fields.dimensions.map(d => ({
              value: d.name,
              label: d.label,
            }))}
            placeholder={t('For example: segment, sector, date')}
          />
        </Flex>
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Measures')}</Typography.Text>
          <Select
            ariaLabel={t('Measures')}
            mode="multiple"
            value={metrics.map(measureKey)}
            onChange={value => {
              const chosen = value as string[];
              setMetrics(
                chosen.map(
                  key =>
                    metrics.find(m => measureKey(m) === key) ??
                    (key as Measure),
                ),
              );
            }}
            options={measureOptions}
            placeholder={t('For example: AUM, P&L')}
          />
        </Flex>
        <Flex gap="middle" wrap="wrap">
          {columns.some(c => temporal.has(c)) && (
            <Flex vertical gap="small" style={{ minWidth: 180 }}>
              <Typography.Text strong>{t('Dates by')}</Typography.Text>
              <Select
                ariaLabel={t('Dates by')}
                value={grain}
                onChange={value => setGrain(value as TimeGrain | 'none')}
                options={GRAINS}
              />
            </Flex>
          )}
          <Flex vertical gap="small" style={{ minWidth: 160 }}>
            <Typography.Text strong>{t('At most')}</Typography.Text>
            <Select
              ariaLabel={t('Row limit')}
              value={limit}
              onChange={value => setLimit(Number(value))}
              options={LIMITS.map(n => ({
                value: n,
                label: t('%s rows', n.toLocaleString()),
              }))}
            />
          </Flex>
          <Flex vertical gap="small" style={{ flex: 1, minWidth: 200 }}>
            <Typography.Text strong>{t('Table name in Excel')}</Typography.Text>
            <Input
              value={name}
              maxLength={250}
              onChange={e => setName(e.target.value)}
              aria-label={t('Table name in Excel')}
            />
          </Flex>
        </Flex>
        <Flex>
          <Button
            buttonStyle="primary"
            onClick={create}
            loading={busy}
            disabled={!name.trim() || (!columns.length && !metrics.length)}
            data-test="excel-create-feed"
          >
            <Icons.TableOutlined iconSize="m" /> {t('Create Excel connection')}
          </Button>
        </Flex>

        {created && (
          <>
            <Divider style={{ margin: 0 }} />
            <Typography.Text strong>{t('Connect Excel')}</Typography.Text>
            <Steps>
              <li>
                {t('Copy the feed address:')}
                <CopyField
                  value={feedUrl(created.uuid, origin)}
                  label={t('Feed address')}
                />
              </li>
              <li>
                {t(
                  'In Excel: Data > Get Data > From Other Sources > From OData Feed, and paste it.',
                )}
              </li>
              <li>
                {t(
                  'When Excel asks how to sign in, choose Basic: user name %s, and an Excel key as the password (below).',
                  fields.username,
                )}
              </li>
              <li>
                {t(
                  'Choose Load To… > PivotTable Report. Data > Refresh All gets fresh numbers.',
                )}
              </li>
            </Steps>
          </>
        )}

        <Divider style={{ margin: 0 }} />
        <Flex vertical gap="small" data-test="excel-keys">
          <Flex justify="space-between" align="center">
            <Typography.Text strong>{t('Excel keys')}</Typography.Text>
            <Button
              buttonStyle="secondary"
              buttonSize="small"
              onClick={makeKey}
            >
              <Icons.KeyOutlined iconSize="s" /> {t('New key')}
            </Button>
          </Flex>
          <Typography.Text type="secondary">
            {t(
              'An Excel key signs Excel in to your feeds as you. It opens nothing else; revoke it to disconnect every workbook using it.',
            )}
          </Typography.Text>
          {newKey && (
            <Alert
              type="warning"
              closable={false}
              message={t('Copy this key now; it will not be shown again.')}
              description={
                <CopyField value={newKey} label={t('New Excel key')} />
              }
            />
          )}
          {keys.map(key => (
            <Flex key={key.id} justify="space-between" align="center">
              <Typography.Text>
                <code>{key.prefix}…</code>{' '}
                <Typography.Text type="secondary">
                  {key.last_used_on
                    ? t(
                        'last used %s',
                        new Date(key.last_used_on).toLocaleString(),
                      )
                    : t('never used')}
                </Typography.Text>
              </Typography.Text>
              <Popconfirm
                title={t('Revoke this key?')}
                description={t('Workbooks signed in with it stop refreshing.')}
                okText={t('Revoke')}
                onConfirm={() =>
                  revokeKey(key.id)
                    .then(refresh)
                    .catch(e => addDangerToast((e as Error).message))
                }
              >
                <Button buttonStyle="link" buttonSize="small">
                  {t('Revoke')}
                </Button>
              </Popconfirm>
            </Flex>
          ))}
        </Flex>

        {feeds.length > 0 && (
          <>
            <Divider style={{ margin: 0 }} />
            <Flex vertical gap="small" data-test="excel-feeds">
              <Typography.Text strong>
                {t('Your Excel connections to this dataset')}
              </Typography.Text>
              {feeds.map(feed => (
                <Flex
                  key={feed.uuid}
                  justify="space-between"
                  align="center"
                  gap="small"
                >
                  <Flex vertical style={{ minWidth: 0 }}>
                    <Typography.Text>{feed.name}</Typography.Text>
                    <Typography.Text type="secondary" ellipsis>
                      {[
                        ...feed.definition.columns.map(
                          c =>
                            fields.dimensions.find(d => d.name === c)?.label ??
                            c,
                        ),
                        ...feed.definition.metrics.map(m =>
                          measureLabel(m, fields.measures),
                        ),
                      ].join(', ')}
                    </Typography.Text>
                  </Flex>
                  <Flex>
                    <Button
                      buttonStyle="link"
                      buttonSize="small"
                      onClick={() =>
                        copyTextToClipboard(() =>
                          Promise.resolve(feedUrl(feed.uuid, origin)),
                        )
                      }
                    >
                      {t('Copy address')}
                    </Button>
                    <Popconfirm
                      title={t('Delete %s?', feed.name)}
                      description={t('Workbooks using it stop refreshing.')}
                      okText={t('Delete')}
                      onConfirm={() =>
                        deleteFeed(feed.uuid)
                          .then(refresh)
                          .catch(e => addDangerToast((e as Error).message))
                      }
                    >
                      <Button buttonStyle="link" buttonSize="small">
                        {t('Delete')}
                      </Button>
                    </Popconfirm>
                  </Flex>
                </Flex>
              ))}
            </Flex>
          </>
        )}
      </Flex>
    );
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={
        <Flex gap="small" align="center">
          <Icons.TableOutlined iconSize="l" />
          {t('Analyze in Excel')}
          {fields && (
            <Typography.Text type="secondary">
              · {fields.dataset.name}
            </Typography.Text>
          )}
        </Flex>
      }
      footer={
        <Button buttonStyle="secondary" onClick={onHide}>
          {t('Close')}
        </Button>
      }
      width={680}
      destroyOnHidden
    >
      {body()}
    </Modal>
  );
}
