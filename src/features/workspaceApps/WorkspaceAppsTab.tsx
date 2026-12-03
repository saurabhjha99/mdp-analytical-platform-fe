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
import { Link } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  EmptyState,
  Flex,
  Loading,
  Popconfirm,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import {
  AppSummary,
  appUrl,
  deleteApp,
  workspaceApps,
  WorkspaceDashboard,
} from './api';
import AppEditorModal from './AppEditorModal';

/** The apps of a workspace, managed by its admins and members. */
export default function WorkspaceAppsTab({
  workspaceUuid,
}: {
  workspaceUuid: string;
}) {
  const { addSuccessToast, addDangerToast } = useToasts();
  const [apps, setApps] = useState<AppSummary[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [dashboards, setDashboards] = useState<WorkspaceDashboard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await workspaceApps(workspaceUuid);
      setApps(result.result);
      setCanManage(result.can_manage);
      setDashboards(result.dashboards);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [workspaceUuid]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Alert type="error" message={error} />;
  if (apps === null) return <Loading position="inline-centered" />;

  const columns = [
    {
      title: t('App'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, app: AppSummary) => (
        <Flex vertical>
          <Link to={appUrl(app.uuid)}>
            <Icons.AppstoreOutlined iconSize="m" /> {name}
          </Link>
          {app.description && (
            <Typography.Text type="secondary">
              {app.description}
            </Typography.Text>
          )}
        </Flex>
      ),
    },
    {
      title: t('Status'),
      dataIndex: 'published',
      key: 'published',
      width: 140,
      render: (published: boolean) =>
        published ? (
          <Tag color="success">{t('Published')}</Tag>
        ) : (
          <Tag>{t('Draft')}</Tag>
        ),
    },
    {
      title: t('Modified'),
      dataIndex: 'modified',
      key: 'modified',
      width: 160,
    },
    ...(canManage
      ? [
          {
            title: '',
            key: 'actions',
            width: 100,
            render: (_: unknown, app: AppSummary) => (
              <Flex>
                <Button
                  buttonStyle="link"
                  aria-label={t('Edit %s', app.name)}
                  onClick={() => setEditing(app.uuid)}
                  icon={<Icons.EditOutlined iconSize="m" />}
                />
                <Popconfirm
                  title={t('Delete %s?', app.name)}
                  description={t(
                    'Its audience loses the access the app gave them. The dashboards are kept.',
                  )}
                  okText={t('Delete')}
                  okButtonProps={{ danger: true }}
                  onConfirm={async () => {
                    try {
                      await deleteApp(app.uuid);
                      addSuccessToast(t('Deleted %s', app.name));
                      load();
                    } catch (e) {
                      addDangerToast((e as Error).message);
                    }
                  }}
                >
                  <Button
                    buttonStyle="link"
                    aria-label={t('Delete %s', app.name)}
                    icon={<Icons.DeleteOutlined iconSize="m" />}
                  />
                </Popconfirm>
              </Flex>
            ),
          },
        ]
      : []),
  ];

  return (
    <Flex vertical gap="middle">
      <Flex justify="space-between" align="center">
        <Typography.Text type="secondary">
          {t(
            'Apps publish a chosen set of this workspace’s dashboards, with their own navigation, to people outside it.',
          )}
        </Typography.Text>
        {canManage && (
          <Button
            buttonStyle="primary"
            onClick={() => setEditing('new')}
            data-test="workspace-new-app"
          >
            <Icons.PlusOutlined iconSize="m" /> {t('New app')}
          </Button>
        )}
      </Flex>
      {apps.length === 0 ? (
        <EmptyState
          size="medium"
          title={t('No apps yet')}
          description={
            canManage
              ? t('Create an app to share dashboards with a wider audience.')
              : t('Apps made from this workspace will show here.')
          }
        />
      ) : (
        <Table<AppSummary>
          data={apps}
          columns={columns}
          rowKey="uuid"
          size={TableSize.Middle}
          pagination={false}
          data-test="workspace-apps"
        />
      )}
      <AppEditorModal
        show={editing !== null}
        workspaceUuid={workspaceUuid}
        appUuid={editing && editing !== 'new' ? editing : undefined}
        dashboards={dashboards}
        onHide={() => setEditing(null)}
        onSaved={app => {
          setEditing(null);
          addSuccessToast(
            app.published
              ? t('Published %s', app.name)
              : t('Saved %s', app.name),
          );
          load();
        }}
      />
    </Flex>
  );
}
