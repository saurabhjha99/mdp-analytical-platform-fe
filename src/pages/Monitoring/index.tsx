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
import { useCallback, useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Checkbox,
  Flex,
  Input,
  Loading,
  Select,
  Switch,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu from 'src/features/home/SubMenu';
import {
  AlertSettings,
  Failure,
  FailureKind,
  loadAlerts,
  loadSummary,
  MonitoringSummary,
  saveAlerts,
  SlowItem,
  testAlerts,
} from 'src/features/monitoring/api';

const Layout = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 6}px;
    .mon-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
    .mon-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: ${theme.sizeUnit * 4}px;
    }
    .mon-kpi-value {
      font-size: ${theme.fontSizeHeading3}px;
      font-weight: ${theme.fontWeightStrong};
      line-height: 1.2;
    }
    .mon-kpi-bad {
      color: ${theme.colorError};
    }
    .mon-columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
      gap: ${theme.sizeUnit * 6}px;
    }
    .mon-panel .ant-table-tbody > tr > td.ant-table-cell {
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `}
`;

const RANGES = [
  { value: 1, label: t('Last 24 hours') },
  { value: 7, label: t('Last 7 days') },
  { value: 30, label: t('Last 30 days') },
];

export const KIND_LABELS: Record<FailureKind, string> = {
  chart: t('Chart'),
  query: t('SQL Lab'),
  report: t('Report or alert'),
  refresh: t('Data refresh'),
};

const KIND_COLORS: Record<FailureKind, string> = {
  chart: 'volcano',
  query: 'gold',
  report: 'magenta',
  refresh: 'purple',
};

export const seconds = (ms: number | null | undefined) => {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
  return ms < 10000
    ? `${(Math.round(ms / 100) / 10).toFixed(1)} s`
    : `${Math.round(ms / 1000)} s`;
};

const when = (iso: string) => new Date(`${iso}Z`).toLocaleString();

function Kpi({
  label,
  value,
  bad = false,
  note,
}: {
  label: string;
  value: string | number;
  bad?: boolean;
  note?: string;
}) {
  return (
    <div className="mon-panel" data-test="monitoring-kpi">
      <Typography.Text type="secondary">{label}</Typography.Text>
      <div className={`mon-kpi-value${bad ? ' mon-kpi-bad' : ''}`}>{value}</div>
      {note && <Typography.Text type="secondary">{note}</Typography.Text>}
    </div>
  );
}

function SlowTable({ title, items }: { title: string; items: SlowItem[] }) {
  return (
    <div className="mon-panel">
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {title}
      </Typography.Title>
      <Table<SlowItem>
        size={TableSize.Small}
        rowKey="id"
        data={items}
        usePagination={false}
        locale={{ emptyText: t('No loads in this period.') }}
        columns={[
          {
            title: t('Name'),
            key: 'name',
            render: (_, item) =>
              item.url ? (
                <Typography.Link href={item.url}>{item.name}</Typography.Link>
              ) : (
                <Typography.Text type="secondary">{item.name}</Typography.Text>
              ),
          },
          { title: t('Loads'), key: 'loads', dataIndex: 'loads', width: 80 },
          {
            title: t('Typical'),
            key: 'avg',
            width: 90,
            render: (_, item) => seconds(item.typical_ms),
          },
          {
            title: t('Slowest 10%'),
            key: 'p90',
            width: 110,
            render: (_, item) => seconds(item.p90_ms),
          },
          {
            title: t('Failed'),
            key: 'failures',
            width: 80,
            render: (_, item) =>
              item.failures ? (
                <Typography.Text type="danger">{item.failures}</Typography.Text>
              ) : (
                0
              ),
          },
        ]}
      />
    </div>
  );
}

function AlertsPanel() {
  const { addDangerToast, addSuccessToast } = useToasts();
  const [settings, setSettings] = useState<AlertSettings | null>(null);
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadAlerts()
      .then(loaded => {
        setSettings(loaded);
        setEmails(loaded.emails.join(', '));
      })
      .catch(e => addDangerToast((e as Error).message));
  }, [addDangerToast]);

  if (!settings) return <Loading position="inline-centered" />;
  const kinds = settings.kinds_available ?? KIND_LABELS;
  const current = (): AlertSettings => ({
    ...settings,
    emails: emails
      .split(/[,;\s]+/)
      .map(e => e.trim())
      .filter(Boolean),
  });

  const save = async () => {
    setBusy(true);
    try {
      const saved = await saveAlerts(current());
      setSettings({ ...settings, ...saved });
      addSuccessToast(t('Alert settings saved'));
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const results = await testAlerts(current());
      const failed = Object.entries(results).filter(([, r]) => r !== 'sent');
      if (failed.length)
        addDangerToast(
          failed.map(([where, result]) => `${where}: ${result}`).join('; '),
        );
      else addSuccessToast(t('Test alert sent'));
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Flex vertical gap="middle">
      <Flex gap="small" align="center">
        <Switch
          aria-label={t('Send failure alerts')}
          checked={settings.enabled}
          onChange={enabled => setSettings({ ...settings, enabled })}
        />
        <Typography.Text>{t('Send failure alerts')}</Typography.Text>
      </Flex>
      <Typography.Text type="secondary">
        {t(
          'Every 15 minutes, one message lists what failed since the last check.',
        )}
      </Typography.Text>
      <Flex vertical gap={4}>
        <Typography.Text strong>{t('Email addresses')}</Typography.Text>
        <Input
          aria-label={t('Email addresses')}
          placeholder="ops@example.com, desk@example.com"
          value={emails}
          onChange={e => setEmails(e.target.value)}
        />
      </Flex>
      <Flex vertical gap={4}>
        <Typography.Text strong>{t('Chat webhook')}</Typography.Text>
        <Input
          aria-label={t('Chat webhook')}
          placeholder="https://hooks.slack.com/services/…"
          value={settings.webhook_url}
          onChange={e =>
            setSettings({ ...settings, webhook_url: e.target.value })
          }
        />
        <Typography.Text type="secondary">
          {t('An incoming webhook of Slack, Microsoft Teams or similar.')}
        </Typography.Text>
      </Flex>
      <Flex vertical gap={4}>
        <Typography.Text strong>{t('Alert on')}</Typography.Text>
        <Flex gap="middle" wrap>
          {(Object.keys(kinds) as FailureKind[]).map(kind => (
            <Checkbox
              key={kind}
              checked={settings.kinds.includes(kind)}
              onChange={e =>
                setSettings({
                  ...settings,
                  kinds: e.target.checked
                    ? [...settings.kinds, kind]
                    : settings.kinds.filter(k => k !== kind),
                })
              }
            >
              {kinds[kind]}
            </Checkbox>
          ))}
        </Flex>
      </Flex>
      <Flex gap="small">
        <Button buttonStyle="primary" onClick={save} loading={busy}>
          {t('Save')}
        </Button>
        <Button buttonStyle="secondary" onClick={test} disabled={busy}>
          {t('Send a test')}
        </Button>
      </Flex>
    </Flex>
  );
}

/** Admins see what failed and what was slow, and get alerted (gv06). */
export default function Monitoring() {
  const [days, setDays] = useState(7);
  const [summary, setSummary] = useState<MonitoringSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<FailureKind | 'all'>('all');

  const refresh = useCallback(() => {
    loadSummary(days)
      .then(setSummary)
      .catch(e => setError((e as Error).message));
  }, [days]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  let content;
  if (error) content = <Alert type="error" message={error} />;
  else if (!summary) content = <Loading position="inline-centered" />;
  else {
    const { kpis, cache } = summary;
    const failures = summary.failures.filter(
      f => kind === 'all' || f.kind === kind,
    );
    content = (
      <>
        <div className="mon-kpis">
          <Kpi label={t('Chart loads')} value={kpis.chart_loads} />
          <Kpi
            label={t('Failed chart loads')}
            value={kpis.failed_chart_loads}
            bad={kpis.failed_chart_loads > 0}
          />
          <Kpi
            label={t('Failed SQL Lab queries')}
            value={kpis.failed_queries}
            bad={kpis.failed_queries > 0}
          />
          <Kpi
            label={t('Failed reports and alerts')}
            value={kpis.failed_reports}
            bad={kpis.failed_reports > 0}
          />
          <Kpi
            label={t('Failed data refreshes')}
            value={kpis.failed_refreshes}
            bad={kpis.failed_refreshes > 0}
          />
          <Kpi
            label={t('Chart load time')}
            value={seconds(kpis.typical_chart_ms)}
            note={t('Slowest 10%%: %s', seconds(kpis.p90_chart_ms))}
          />
          <Kpi
            label={t('Cache hit rate')}
            value={
              cache.hit_rate === null
                ? '—'
                : `${Math.round(cache.hit_rate * 100)}%`
            }
            note={t('%s of %s loads', cache.hits, cache.loads)}
          />
        </div>
        {summary.sampled && (
          <Alert
            type="info"
            message={t('Only the most recent 50,000 chart loads are counted.')}
          />
        )}
        <div className="mon-panel">
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t('Caches')}
          </Typography.Title>
          <Flex gap="large" wrap>
            <span>
              {t('Chart data')}: <Tag>{cache.data_cache}</Tag>
              {cache.data_cache_answers === false ? (
                <Tag color="error">{t('Not answering')}</Tag>
              ) : (
                <Tag color="success">{t('Answering')}</Tag>
              )}
            </span>
            <span>
              {t('Metadata')}: <Tag>{cache.metadata_cache}</Tag>
            </span>
          </Flex>
        </div>
        <div className="mon-columns">
          <SlowTable
            title={t('Slowest dashboards')}
            items={summary.slow_dashboards}
          />
          <SlowTable title={t('Slowest charts')} items={summary.slow_charts} />
        </div>
        <div className="mon-panel">
          <Flex justify="space-between" align="center" wrap gap="small">
            <Typography.Title level={5} style={{ margin: 0 }}>
              {t('Failures')}
            </Typography.Title>
            <div style={{ width: 200 }}>
              <Select
                ariaLabel={t('Kind of failure')}
                value={kind}
                onChange={value => setKind(value as FailureKind | 'all')}
                options={[
                  { value: 'all', label: t('Every kind') },
                  ...(Object.keys(KIND_LABELS) as FailureKind[]).map(k => ({
                    value: k,
                    label: KIND_LABELS[k],
                  })),
                ]}
                sortComparator={() => 0}
              />
            </div>
          </Flex>
          <Table<Failure>
            size={TableSize.Small}
            rowKey={f => `${f.kind}-${f.when}-${f.what}`}
            data={failures}
            defaultPageSize={15}
            locale={{ emptyText: t('Nothing failed in this period.') }}
            columns={[
              {
                title: t('When'),
                key: 'when',
                width: 190,
                render: (_, f) => when(f.when),
              },
              {
                title: t('Kind'),
                key: 'kind',
                width: 140,
                render: (_, f) => (
                  <Tag color={KIND_COLORS[f.kind]}>{KIND_LABELS[f.kind]}</Tag>
                ),
              },
              {
                title: t('What'),
                key: 'what',
                render: (_, f) =>
                  f.url ? (
                    <Typography.Link href={f.url}>{f.what}</Typography.Link>
                  ) : (
                    f.what
                  ),
              },
              {
                title: t('Error'),
                key: 'error',
                render: (_, f) => (
                  <Typography.Text type="danger">
                    {f.error || t('No details')}
                  </Typography.Text>
                ),
              },
              {
                title: t('By'),
                key: 'user',
                width: 120,
                render: (_, f) => f.user ?? '—',
              },
            ]}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <SubMenu name={t('Monitoring')} />
      <Layout>
        <Flex justify="space-between" align="center" wrap gap="small">
          <Typography.Text type="secondary">
            {t(
              'What failed and what was slow, from chart loads in browsers, SQL Lab, reports and alerts, and data refreshes.',
            )}
          </Typography.Text>
          <Flex gap="small">
            <div style={{ width: 180 }}>
              <Select
                ariaLabel={t('Period')}
                value={days}
                onChange={value => {
                  setSummary(null);
                  setDays(Number(value));
                }}
                options={RANGES}
                sortComparator={() => 0}
              />
            </div>
            <Button
              buttonStyle="secondary"
              onClick={() => {
                setSummary(null);
                refresh();
              }}
            >
              {t('Reload')}
            </Button>
          </Flex>
        </Flex>
        {content}
        <div className="mon-panel">
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t('Failure alerts')}
          </Typography.Title>
          <AlertsPanel />
        </div>
      </Layout>
    </>
  );
}
