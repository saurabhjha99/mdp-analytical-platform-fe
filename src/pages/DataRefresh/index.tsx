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
  DeleteModal,
  Flex,
  Loading,
  Table,
  Tag,
  Tooltip,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { TableSize } from '@superset-ui/core/components/Table';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu from 'src/features/home/SubMenu';
import {
  createPolicy,
  deletePolicy,
  loadOverview,
  loadPolicy,
  PolicyBody,
  RefreshOverview,
  RefreshPolicy,
  RefreshRun,
  runPolicy,
  updatePolicy,
} from 'src/features/dataRefresh/api';
import PolicyForm, {
  inheritedSettings,
} from 'src/features/dataRefresh/PolicyForm';

const Layout = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 6}px;
    .dr-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
    /* Settings, errors and links read in full rather than cut off. */
    .dr-panel .ant-table-tbody > tr > td.ant-table-cell {
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `}
`;

const POLL_MS = 3000;

const when = (iso: string | null) =>
  iso ? new Date(`${iso}Z`).toLocaleString() : '—';

const TRIGGERS: Record<RefreshRun['trigger'], string> = {
  schedule: t('Scheduled'),
  manual: t('Refresh now'),
  full: t('Reload all'),
};

export function RunStatusTag({ run }: { run: RefreshRun | null }) {
  if (!run) return <Tag>{t('Never refreshed')}</Tag>;
  if (run.status === 'running')
    return <Tag color="processing">{t('Refreshing')}</Tag>;
  if (run.status === 'failed')
    return (
      <Tooltip title={run.error}>
        <Tag color="error">{t('Failed')}</Tag>
      </Tooltip>
    );
  return <Tag color="success">{t('Succeeded')}</Tag>;
}

function RunHistory({ uuid }: { uuid: string }) {
  const [runs, setRuns] = useState<RefreshRun[] | null>(null);
  useEffect(() => {
    loadPolicy(uuid)
      .then(policy => setRuns(policy.runs ?? []))
      .catch(() => setRuns([]));
  }, [uuid]);
  if (!runs) return <Loading position="inline-centered" />;
  return (
    <Table<RefreshRun>
      size={TableSize.Small}
      rowKey="uuid"
      data={runs}
      usePagination={false}
      columns={[
        {
          title: t('Started'),
          key: 'started',
          render: (_, run) => when(run.started_on),
        },
        {
          title: t('How'),
          key: 'trigger',
          render: (_, run) => TRIGGERS[run.trigger],
        },
        {
          title: t('Result'),
          key: 'status',
          render: (_, run) => <RunStatusTag run={run} />,
        },
        {
          title: t('Days'),
          key: 'days',
          render: (_, run) =>
            run.window_start
              ? t(
                  '%s to %s: %s loaded, %s unchanged, %s removed',
                  run.window_start,
                  run.window_end,
                  run.days_loaded,
                  run.days_skipped,
                  run.days_dropped,
                )
              : '—',
        },
        {
          title: t('Rows'),
          key: 'rows',
          render: (_, run) => run.rows.toLocaleString(),
        },
        {
          title: t('Error'),
          key: 'error',
          render: (_, run) =>
            run.error ? (
              <Typography.Text type="danger" ellipsis={{ tooltip: run.error }}>
                {run.error}
              </Typography.Text>
            ) : null,
        },
      ]}
    />
  );
}

const renderRuns = (policy: RefreshPolicy) => <RunHistory uuid={policy.uuid} />;

type Editing =
  | { scope: 'dataset' | 'database'; policy?: RefreshPolicy }
  | undefined;

/** Admins choose how datasets are copied and kept up to date (dp15). */
export default function DataRefresh() {
  const { addDangerToast, addSuccessToast } = useToasts();
  const [overview, setOverview] = useState<RefreshOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<RefreshPolicy | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(
    () =>
      loadOverview()
        .then(setOverview)
        .catch(e => setError((e as Error).message)),
    [],
  );
  useEffect(() => {
    refresh();
  }, [refresh]);

  const anyRunning = Boolean(
    overview?.policies.some(p => p.last_run?.status === 'running'),
  );
  useEffect(() => {
    if (!anyRunning) return undefined;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [anyRunning, refresh]);

  const save = async (body: PolicyBody) => {
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.policy) await updatePolicy(editing.policy.uuid, body);
      else await createPolicy(body);
      addSuccessToast(t('Saved'));
      setEditing(undefined);
      await refresh();
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const run = async (policy: RefreshPolicy, full: boolean) => {
    try {
      await runPolicy(policy.uuid, full);
      addSuccessToast(
        full
          ? t('Reloading all of %s', policy.dataset?.name ?? '')
          : t('Refreshing %s', policy.dataset?.name ?? ''),
      );
      // The run is recorded once it starts.
      setTimeout(refresh, 800);
    } catch (e) {
      addDangerToast((e as Error).message);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await deletePolicy(deleting.uuid);
      addSuccessToast(t('Deleted'));
      setDeleting(null);
      await refresh();
    } catch (e) {
      addDangerToast((e as Error).message);
    }
  };

  const describe = (current: RefreshOverview, policy: RefreshPolicy) => {
    const settings = policy.effective ?? {
      ...inheritedSettings(current, policy.database.id, policy.scope),
      ...policy.settings,
    };
    return t(
      'Keeps %s days, reloads the last %s · %s (%s)',
      settings.keep_days,
      settings.refresh_days,
      settings.schedule,
      settings.timezone,
    );
  };

  const actionButton = (
    label: string,
    icon: JSX.Element,
    onClick: () => void,
    disabled = false,
  ) => (
    <Tooltip title={label}>
      <Button
        buttonStyle="link"
        buttonSize="small"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        icon={icon}
      />
    </Tooltip>
  );

  let content;
  if (error) content = <Alert type="error" message={error} />;
  else if (!overview) content = <Loading position="inline-centered" />;
  else
    content = (
      <>
        <div className="dr-panel">
          <Typography.Paragraph>
            {t(
              'A refreshed dataset is copied to a destination one day at a time. The first refresh loads the whole history; later ones reload only the most recent days, or only the days whose rows changed, and remove days older than the history kept. Any connection can be refreshed, and settings left empty come from the connection’s defaults.',
            )}
          </Typography.Paragraph>
          <Table<RefreshPolicy>
            size={TableSize.Middle}
            rowKey="uuid"
            data={overview.policies}
            usePagination={false}
            locale={{ emptyText: t('No dataset is refreshed yet.') }}
            expandable={{
              expandedRowRender: renderRuns,
            }}
            columns={[
              {
                title: t('Dataset'),
                key: 'dataset',
                render: (_, policy) => (
                  <Flex vertical>
                    <Typography.Text strong>
                      {policy.dataset?.name}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {policy.database.name}
                      {policy.copy_dataset ? (
                        <>
                          {' → '}
                          <Typography.Link href={policy.copy_dataset.url}>
                            {policy.copy_dataset.name}
                          </Typography.Link>
                        </>
                      ) : null}
                    </Typography.Text>
                  </Flex>
                ),
              },
              {
                title: t('Refresh'),
                key: 'refresh',
                render: (_, policy) => (
                  <Flex vertical>
                    <span>{describe(overview, policy)}</span>
                    <Typography.Text type="secondary">
                      {t('By %s', policy.date_column)}
                      {policy.detect_changes_column
                        ? t(
                            ' · changes detected by %s',
                            policy.detect_changes_column,
                          )
                        : ''}
                    </Typography.Text>
                  </Flex>
                ),
              },
              {
                title: t('Last refresh'),
                key: 'last',
                render: (_, policy) => (
                  <Flex vertical gap={2}>
                    <span>
                      <RunStatusTag run={policy.last_run} />
                    </span>
                    {policy.last_run && (
                      <Typography.Text type="secondary">
                        {when(policy.last_run.started_on)} ·{' '}
                        {t('%s rows', policy.last_run.rows.toLocaleString())}
                      </Typography.Text>
                    )}
                  </Flex>
                ),
              },
              {
                title: t('Next refresh'),
                key: 'next',
                render: (_, policy) =>
                  policy.enabled ? when(policy.next_run_on) : t('Off'),
              },
              {
                title: t('Actions'),
                key: 'actions',
                width: 176,
                render: (_, policy) => {
                  const running = policy.last_run?.status === 'running';
                  return (
                    <Flex>
                      {actionButton(
                        t('Refresh now'),
                        <Icons.SyncOutlined iconSize="m" />,
                        () => run(policy, false),
                        running,
                      )}
                      {actionButton(
                        t('Reload all history'),
                        <Icons.ReloadOutlined iconSize="m" />,
                        () => run(policy, true),
                        running,
                      )}
                      {actionButton(
                        t('Edit'),
                        <Icons.EditOutlined iconSize="m" />,
                        () => setEditing({ scope: 'dataset', policy }),
                      )}
                      {actionButton(
                        t('Delete'),
                        <Icons.DeleteOutlined iconSize="m" />,
                        () => setDeleting(policy),
                      )}
                    </Flex>
                  );
                },
              },
            ]}
          />
        </div>
        <div className="dr-panel">
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t('Connection defaults')}
          </Typography.Title>
          <Typography.Paragraph type="secondary">
            {t(
              'Settings every dataset on a connection uses unless its own refresh sets them.',
            )}
          </Typography.Paragraph>
          <Table<RefreshPolicy>
            size={TableSize.Small}
            rowKey="uuid"
            data={overview.defaults}
            usePagination={false}
            locale={{ emptyText: t('No connection has defaults.') }}
            columns={[
              {
                title: t('Connection'),
                key: 'connection',
                render: (_, policy) => policy.database.name,
              },
              {
                title: t('Defaults'),
                key: 'settings',
                render: (_, policy) => describe(overview, policy),
              },
              {
                title: t('Actions'),
                key: 'actions',
                width: 176,
                render: (_, policy) => (
                  <Flex>
                    {actionButton(
                      t('Edit'),
                      <Icons.EditOutlined iconSize="m" />,
                      () => setEditing({ scope: 'database', policy }),
                    )}
                    {actionButton(
                      t('Delete'),
                      <Icons.DeleteOutlined iconSize="m" />,
                      () => setDeleting(policy),
                    )}
                  </Flex>
                ),
              },
            ]}
          />
        </div>
      </>
    );

  return (
    <>
      <SubMenu
        name={t('Data refresh')}
        buttons={[
          {
            name: t('Connection defaults'),
            buttonStyle: 'secondary',
            onClick: () => setEditing({ scope: 'database' }),
          },
          {
            name: t('Refresh a dataset'),
            buttonStyle: 'primary',
            icon: <Icons.PlusOutlined iconSize="m" />,
            onClick: () => setEditing({ scope: 'dataset' }),
          },
        ]}
      />
      <Layout>{content}</Layout>
      {editing && overview && (
        <PolicyForm
          overview={overview}
          scope={editing.scope}
          policy={editing.policy}
          saving={saving}
          onSave={save}
          onCancel={() => setEditing(undefined)}
        />
      )}
      <DeleteModal
        open={Boolean(deleting)}
        title={t('Stop refreshing?')}
        description={
          deleting?.scope === 'database'
            ? t(
                'Datasets on %s go back to the built-in defaults where they don’t set their own.',
                deleting.database.name,
              )
            : t(
                '%s stops being refreshed. The copy made so far is kept.',
                deleting?.dataset?.name ?? '',
              )
        }
        onConfirm={remove}
        onHide={() => setDeleting(null)}
      />
    </>
  );
}
