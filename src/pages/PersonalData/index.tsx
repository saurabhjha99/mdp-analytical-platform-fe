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
import { useHistory, useLocation } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  AsyncSelect,
  Flex,
  Loading,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu from 'src/features/home/SubMenu';
import {
  DatasetRules,
  listProtected,
  loadRules,
  ProtectedDataset,
  saveRules,
  searchDatasets,
} from 'src/features/personalData/api';
import PersonalDataEditor, {
  RULE_OPTIONS,
} from 'src/features/personalData/PersonalDataEditor';

const Layout = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: ${theme.sizeUnit * 6}px;
    padding: ${theme.sizeUnit * 6}px;
    align-items: flex-start;
    .pd-side {
      width: 320px;
      flex-shrink: 0;
    }
    .pd-main {
      flex: 1;
      min-width: 0;
    }
    .pd-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
    .pd-item {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      background: none;
      cursor: pointer;
      padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
      border-radius: ${theme.borderRadius}px;
      color: ${theme.colorText};
    }
    .pd-item:hover {
      background: ${theme.colorFillTertiary};
    }
    .pd-item.active {
      background: ${theme.colorPrimaryBg};
    }
  `}
`;

const label = (rule: string) =>
  RULE_OPTIONS.find(o => o.value === rule)?.label ?? rule;

/** System administrators mark personal data and choose how it's protected. */
export default function PersonalData() {
  const { addDangerToast, addSuccessToast } = useToasts();
  const history = useHistory();
  const location = useLocation();
  const selectedId = Number(
    new URLSearchParams(location.search).get('dataset') || 0,
  );
  const [list, setList] = useState<ProtectedDataset[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<{
    dataset: DatasetRules;
    roles: string[];
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(
    () =>
      listProtected()
        .then(r => setList(r.datasets))
        .catch(e => setError((e as Error).message)),
    [],
  );
  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) {
      setCurrent(null);
      return;
    }
    loadRules(selectedId)
      .then(setCurrent)
      .catch(e => addDangerToast((e as Error).message));
  }, [selectedId, addDangerToast]);

  const select = (id: number) => history.push(`?dataset=${id}`);

  const save = async (columns: DatasetRules['rules'], exempt: string[]) => {
    if (!current) return;
    setSaving(true);
    try {
      await saveRules(current.dataset.id, columns, exempt);
      addSuccessToast(t('Saved. Protection applies from the next query.'));
      setCurrent(await loadRules(current.dataset.id));
      refresh();
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  let main = (
    <div className="pd-panel">
      <Typography.Paragraph>
        {t(
          'Choose a dataset to mark its personal data (PII) and how it is protected. Protected values are masked in charts, tables, samples, drill to detail and exports; filters and calculations that could reveal them are refused.',
        )}
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        {t(
          'Masking hides values from people using the platform. Encryption of the data itself is set up in the database that stores it.',
        )}
      </Typography.Paragraph>
    </div>
  );
  if (selectedId && !current) main = <Loading position="inline-centered" />;
  if (current) {
    main = (
      <div className="pd-panel">
        <Typography.Title level={5} style={{ marginTop: 0 }}>
          {current.dataset.table_name}
          <Typography.Text type="secondary" style={{ fontWeight: 'normal' }}>
            {' '}
            {current.dataset.database}
            {current.dataset.schema ? `.${current.dataset.schema}` : ''}
          </Typography.Text>
        </Typography.Title>
        <PersonalDataEditor
          dataset={current.dataset}
          roles={current.roles}
          saving={saving}
          onSave={save}
        />
      </div>
    );
  }

  return (
    <>
      <SubMenu name={t('Personal data')} />
      {error ? (
        <Layout>
          <Alert type="error" message={error} />
        </Layout>
      ) : (
        <Layout>
          <div className="pd-side pd-panel">
            <Flex vertical gap="middle">
              <AsyncSelect
                ariaLabel={t('Find a dataset')}
                placeholder={t('Find a dataset')}
                options={searchDatasets}
                value={null}
                onChange={value =>
                  select(
                    Number(
                      typeof value === 'object' && value
                        ? (value as { value: number }).value
                        : value,
                    ),
                  )
                }
              />
              <Typography.Text type="secondary">
                {t('Datasets with protected columns')}
              </Typography.Text>
              {list === null && <Loading position="inline-centered" />}
              {list?.length === 0 && (
                <Typography.Text type="secondary">
                  {t('None yet')}
                </Typography.Text>
              )}
              <div data-test="personal-data-list">
                {list?.map(d => (
                  <button
                    type="button"
                    key={d.id}
                    aria-label={d.table_name}
                    className={`pd-item${d.id === selectedId ? ' active' : ''}`}
                    onClick={() => select(d.id)}
                  >
                    <Flex vertical gap={2}>
                      <Typography.Text strong>{d.table_name}</Typography.Text>
                      <Flex gap={4} wrap="wrap">
                        {Object.entries(d.columns).map(([name, rule]) => (
                          <Tag key={name} title={label(rule.rule)}>
                            {name}
                          </Tag>
                        ))}
                      </Flex>
                    </Flex>
                  </button>
                ))}
              </div>
            </Flex>
          </div>
          <div className="pd-main">{main}</div>
        </Layout>
      )}
    </>
  );
}
