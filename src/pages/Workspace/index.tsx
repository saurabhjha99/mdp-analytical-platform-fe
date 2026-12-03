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
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  EmptyState,
  Flex,
  Loading,
  Popconfirm,
  Select,
  Table,
  Tabs,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu, { SubMenuProps } from 'src/features/home/SubMenu';
import {
  atLeast,
  deleteWorkspace,
  getWorkspace,
  ItemType,
  itemTypeLabel,
  removeItem,
  removeMember,
  roleHelp,
  roleLabel,
  setRole,
  Workspace,
  WorkspaceItem,
  WorkspaceMember,
  WorkspaceRole,
} from 'src/features/workspaces/api';
import AddContentModal from 'src/features/workspaces/AddContentModal';
import AddMemberModal, {
  grantableRoles,
  roleOptions,
} from 'src/features/workspaces/AddMemberModal';
import WorkspaceFormModal from 'src/features/workspaces/WorkspaceFormModal';
import WorkspaceAppsTab from 'src/features/workspaceApps/WorkspaceAppsTab';

const Body = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
    .workspace-header {
      margin-bottom: ${theme.sizeUnit * 2}px;
    }
  `}
`;

const LIST_URL = '/workspace/list/';

const TYPE_ICON: Record<ItemType, ReactNode> = {
  dashboard: <Icons.DashboardOutlined iconSize="m" />,
  chart: <Icons.BarChartOutlined iconSize="m" />,
  dataset: <Icons.TableOutlined iconSize="m" />,
};

/** Whether the current user may change or remove this member. */
function canManage(workspace: Workspace, member: WorkspaceMember): boolean {
  if (workspace.my_role === 'admin') return true;
  return workspace.my_role === 'member' && member.role !== 'admin';
}

type Filter = 'all' | ItemType;

export default function WorkspacePage() {
  const { uuid } = useParams<{ uuid: string }>();
  const history = useHistory();
  const { addSuccessToast, addDangerToast, addInfoToast } = useToasts();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<'content' | 'people' | 'settings' | null>(
    null,
  );
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      setWorkspace(await getWorkspace(uuid));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [uuid]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (e) {
      addDangerToast((e as Error).message);
    }
  };

  const items = useMemo(
    () =>
      (workspace?.item_list ?? []).filter(
        item => filter === 'all' || item.type === filter,
      ),
    [workspace, filter],
  );

  if (error)
    return (
      <Body>
        <Alert
          type="error"
          message={error === 'Not found' ? t('Workspace not found') : error}
          description={t(
            'It does not exist, or you are not one of its members.',
          )}
        />
      </Body>
    );
  if (!workspace) return <Loading />;

  const role = workspace.my_role;
  const me = workspace.member_list.find(m => m.is_me);

  const leave = () =>
    run(async () => {
      if (!me) return;
      await removeMember(workspace.uuid, me.user_id);
      addSuccessToast(t('You left %s', workspace.name));
      history.push(LIST_URL);
    });

  const buttons: SubMenuProps['buttons'] = [];
  if (atLeast(role, 'contributor'))
    buttons.push({
      name: (
        <>
          <Icons.PlusOutlined iconSize="m" />
          {t('Add content')}
        </>
      ),
      buttonStyle: 'primary',
      onClick: () => setModal('content'),
      'data-test': 'workspace-add-content',
    });
  if (atLeast(role, 'member'))
    buttons.push({
      name: (
        <>
          <Icons.UserAddOutlined iconSize="m" />
          {t('Add people')}
        </>
      ),
      buttonStyle: 'secondary',
      onClick: () => setModal('people'),
      'data-test': 'workspace-add-people',
    });
  if (role === 'admin')
    buttons.push({
      name: (
        <>
          <Icons.SettingOutlined iconSize="m" />
          {t('Settings')}
        </>
      ),
      buttonStyle: 'secondary',
      onClick: () => setModal('settings'),
      'data-test': 'workspace-settings',
    });

  const itemColumns = [
    {
      title: t('Name'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, item: WorkspaceItem) => (
        <Typography.Link href={item.url}>
          {TYPE_ICON[item.type]} {name}
        </Typography.Link>
      ),
    },
    {
      title: t('Type'),
      dataIndex: 'type',
      key: 'type',
      width: 140,
      render: (type: ItemType) => itemTypeLabel(type),
    },
    {
      title: t('Modified'),
      dataIndex: 'modified',
      key: 'modified',
      width: 160,
    },
    ...(atLeast(role, 'contributor')
      ? [
          {
            title: '',
            key: 'actions',
            width: 60,
            render: (_: unknown, item: WorkspaceItem) => (
              <Popconfirm
                title={t('Remove %s from the workspace?', item.name)}
                description={t(
                  'The item is kept; workspace members lose the access the workspace gave them.',
                )}
                okText={t('Remove')}
                onConfirm={() =>
                  run(async () => {
                    setWorkspace(
                      await removeItem(workspace.uuid, item.type, item.id),
                    );
                  })
                }
              >
                <Button
                  buttonStyle="link"
                  aria-label={t('Remove %s', item.name)}
                  icon={<Icons.DeleteOutlined iconSize="m" />}
                />
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  const memberColumns = [
    {
      title: t('Name'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, member: WorkspaceMember) => (
        <span>
          {name}
          {member.is_me && (
            <Typography.Text type="secondary"> ({t('you')})</Typography.Text>
          )}
        </span>
      ),
    },
    {
      title: t('Username'),
      dataIndex: 'username',
      key: 'username',
      width: 200,
    },
    {
      title: t('Role'),
      dataIndex: 'role',
      key: 'role',
      width: 220,
      render: (memberRole: WorkspaceRole, member: WorkspaceMember) =>
        canManage(workspace, member) ? (
          <Select
            ariaLabel={t('Role of %s', member.name)}
            value={memberRole}
            options={roleOptions(grantableRoles(workspace))}
            onChange={value =>
              run(async () => {
                setWorkspace(
                  await setRole(
                    workspace.uuid,
                    member.user_id,
                    value as WorkspaceRole,
                  ),
                );
              })
            }
          />
        ) : (
          <Tag title={roleHelp(memberRole)}>{roleLabel(memberRole)}</Tag>
        ),
    },
    {
      title: '',
      key: 'actions',
      width: 60,
      render: (_: unknown, member: WorkspaceMember) =>
        canManage(workspace, member) && !member.is_me ? (
          <Popconfirm
            title={t('Remove %s from the workspace?', member.name)}
            okText={t('Remove')}
            onConfirm={() =>
              run(async () => {
                const result = await removeMember(
                  workspace.uuid,
                  member.user_id,
                );
                if ('member_list' in result) setWorkspace(result);
              })
            }
          >
            <Button
              buttonStyle="link"
              aria-label={t('Remove %s', member.name)}
              icon={<Icons.DeleteOutlined iconSize="m" />}
            />
          </Popconfirm>
        ) : null,
    },
  ];

  const counts = (type: ItemType) =>
    workspace.item_list.filter(item => item.type === type).length;

  const contentTab = (
    <Flex vertical gap="middle">
      <Flex gap="small" wrap="wrap">
        {(['all', 'dashboard', 'chart', 'dataset'] as Filter[]).map(value => (
          <Button
            key={value}
            buttonSize="small"
            buttonStyle={filter === value ? 'primary' : 'secondary'}
            onClick={() => setFilter(value)}
          >
            {value === 'all'
              ? t('All (%s)', workspace.item_list.length)
              : `${itemTypeLabel(value)} (${counts(value)})`}
          </Button>
        ))}
      </Flex>
      {workspace.item_list.length === 0 ? (
        <EmptyState
          size="medium"
          title={t('No content yet')}
          description={
            atLeast(role, 'contributor')
              ? t('Add dashboards, charts and datasets you can edit.')
              : t('Content added to this workspace will show here.')
          }
          buttonText={
            atLeast(role, 'contributor') ? t('Add content') : undefined
          }
          buttonAction={
            atLeast(role, 'contributor') ? () => setModal('content') : undefined
          }
        />
      ) : (
        <Table<WorkspaceItem>
          data={items}
          columns={itemColumns}
          rowKey={item => `${item.type}-${item.id}`}
          size={TableSize.Middle}
          pagination={false}
          data-test="workspace-content"
        />
      )}
    </Flex>
  );

  const accessTab = (
    <Flex vertical gap="middle">
      <Typography.Text type="secondary">
        {t(
          'Admins manage everything; members also add people; contributors add and edit content; viewers see it.',
        )}
      </Typography.Text>
      <Table<WorkspaceMember>
        data={workspace.member_list}
        columns={memberColumns}
        rowKey="user_id"
        size={TableSize.Middle}
        pagination={false}
        data-test="workspace-members"
      />
    </Flex>
  );

  return (
    <>
      <SubMenu
        name={
          <span>
            <Typography.Link
              onClick={() => history.push(LIST_URL)}
              aria-label={t('All workspaces')}
            >
              {t('Workspaces')}
            </Typography.Link>
            {' / '}
            {workspace.name}
          </span>
        }
        buttons={buttons}
      />
      <Body>
        <Flex
          className="workspace-header"
          justify="space-between"
          align="center"
          gap="middle"
        >
          <Flex gap="small" align="center" wrap="wrap">
            {role && <Tag color="processing">{roleLabel(role)}</Tag>}
            <Typography.Text type="secondary">
              {workspace.description}
            </Typography.Text>
          </Flex>
          <Flex gap="small">
            {me && (
              <Popconfirm
                title={t('Leave %s?', workspace.name)}
                description={t('You lose the access this workspace gives you.')}
                okText={t('Leave')}
                onConfirm={leave}
              >
                <Button buttonStyle="secondary" buttonSize="small">
                  {t('Leave')}
                </Button>
              </Popconfirm>
            )}
            {role === 'admin' && (
              <Popconfirm
                title={t('Delete %s?', workspace.name)}
                description={t(
                  'Its dashboards, charts and datasets are kept; members lose the access the workspace gave them.',
                )}
                okText={t('Delete')}
                okButtonProps={{ danger: true }}
                onConfirm={() =>
                  run(async () => {
                    await deleteWorkspace(workspace.uuid);
                    addSuccessToast(t('Deleted %s', workspace.name));
                    history.push(LIST_URL);
                  })
                }
              >
                <Button buttonStyle="danger" buttonSize="small">
                  {t('Delete')}
                </Button>
              </Popconfirm>
            )}
          </Flex>
        </Flex>
        <Tabs
          defaultActiveKey="content"
          items={[
            {
              key: 'content',
              label: t('Content (%s)', workspace.item_list.length),
              children: contentTab,
            },
            {
              key: 'access',
              label: t('Access (%s)', workspace.member_list.length),
              children: accessTab,
            },
            {
              key: 'apps',
              label: t('Apps'),
              children: <WorkspaceAppsTab workspaceUuid={workspace.uuid} />,
            },
          ]}
        />
      </Body>
      <AddContentModal
        show={modal === 'content'}
        workspace={workspace}
        onHide={() => setModal(null)}
        onAdded={result => {
          setWorkspace(result.workspace);
          setModal(null);
          addSuccessToast(
            result.added.length === 1
              ? t('Added %s', result.added[0].name)
              : t('Added %s items', result.added.length),
          );
          if (result.skipped.length)
            addInfoToast(
              t(
                'Not added: %s',
                result.skipped.map(s => `${s.name} (${s.reason})`).join(', '),
              ),
            );
        }}
      />
      <AddMemberModal
        show={modal === 'people'}
        workspace={workspace}
        onHide={() => setModal(null)}
        onAdded={updated => {
          setWorkspace(updated);
          setModal(null);
        }}
      />
      <WorkspaceFormModal
        show={modal === 'settings'}
        workspace={workspace}
        onHide={() => setModal(null)}
        onSaved={updated => {
          setWorkspace(updated);
          setModal(null);
        }}
      />
    </>
  );
}
