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
import { Link, useHistory } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  EmptyState,
  Loading,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import SubMenu, { SubMenuProps } from 'src/features/home/SubMenu';
import {
  listWorkspaces,
  roleLabel,
  WorkspaceSummary,
} from 'src/features/workspaces/api';
import WorkspaceFormModal from 'src/features/workspaces/WorkspaceFormModal';

const Body = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
  `}
`;

export const workspaceUrl = (uuid: string) => `/workspace/${uuid}/`;

export default function WorkspaceList() {
  const history = useHistory();
  const [rows, setRows] = useState<WorkspaceSummary[] | null>(null);
  const [canCreate, setCanCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const { result, can_create } = await listWorkspaces();
      setRows(result);
      setCanCreate(can_create);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const buttons: SubMenuProps['buttons'] = canCreate
    ? [
        {
          name: (
            <>
              <Icons.PlusOutlined iconSize="m" />
              {t('Workspace')}
            </>
          ),
          buttonStyle: 'primary',
          onClick: () => setCreating(true),
          'data-test': 'workspace-create',
        },
      ]
    : [];

  const columns = [
    {
      title: t('Name'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, row: WorkspaceSummary) => (
        <Link to={workspaceUrl(row.uuid)}>
          <Icons.FolderOutlined iconSize="m" /> {name}
        </Link>
      ),
    },
    {
      title: t('Description'),
      dataIndex: 'description',
      key: 'description',
      render: (text: string | null) => (
        <Typography.Text type="secondary" ellipsis>
          {text}
        </Typography.Text>
      ),
    },
    {
      title: t('My role'),
      dataIndex: 'my_role',
      key: 'my_role',
      width: 140,
      render: (role: WorkspaceSummary['my_role']) =>
        role ? <Tag>{roleLabel(role)}</Tag> : null,
    },
    {
      title: t('Content'),
      dataIndex: 'items',
      key: 'items',
      width: 110,
    },
    {
      title: t('People'),
      dataIndex: 'members',
      key: 'members',
      width: 110,
    },
    {
      title: t('Modified'),
      dataIndex: 'modified',
      key: 'modified',
      width: 160,
    },
  ];

  let content;
  if (error) content = <Alert type="error" message={error} />;
  else if (rows === null) content = <Loading position="inline-centered" />;
  else if (rows.length === 0)
    content = (
      <EmptyState
        size="large"
        title={t('No workspaces yet')}
        description={
          canCreate
            ? t(
                'Create a workspace to keep a team’s dashboards, charts and datasets together and give people access by role.',
              )
            : t(
                'You are not in any workspace. Ask a workspace admin to add you.',
              )
        }
        buttonText={canCreate ? t('Create a workspace') : undefined}
        buttonAction={canCreate ? () => setCreating(true) : undefined}
      />
    );
  else
    content = (
      <Table<WorkspaceSummary>
        data={rows}
        columns={columns}
        rowKey="uuid"
        size={TableSize.Middle}
        pagination={false}
        data-test="workspace-list"
      />
    );

  return (
    <>
      <SubMenu name={t('Workspaces')} buttons={buttons} />
      <Body>{content}</Body>
      <WorkspaceFormModal
        show={creating}
        onHide={() => setCreating(false)}
        onSaved={workspace => history.push(workspaceUrl(workspace.uuid))}
      />
    </>
  );
}
