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
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  EmptyState,
  Flex,
  Loading,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import SubMenu from 'src/features/home/SubMenu';
import { AppSummary, appUrl, listApps } from 'src/features/workspaceApps/api';

const Grid = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: ${theme.sizeUnit * 4}px;
  `}
`;

const Tile = styled(Link)`
  ${({ theme }) => css`
    display: block;
    background: ${theme.colorBgContainer};
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadiusLG}px;
    padding: ${theme.sizeUnit * 4}px;
    color: ${theme.colorText};
    &:hover {
      border-color: ${theme.colorPrimary};
      color: ${theme.colorText};
    }
  `}
`;

const Badge = styled.div`
  ${({ theme }) => css`
    width: ${theme.sizeUnit * 10}px;
    height: ${theme.sizeUnit * 10}px;
    border-radius: ${theme.borderRadius}px;
    background: ${theme.colorPrimaryBg};
    color: ${theme.colorPrimary};
    display: flex;
    align-items: center;
    justify-content: center;
  `}
`;

export default function AppList() {
  const [apps, setApps] = useState<AppSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listApps()
      .then(setApps)
      .catch(e => setError((e as Error).message));
  }, []);

  let content;
  if (error)
    content = (
      <Flex style={{ padding: 16 }}>
        <Alert type="error" message={error} />
      </Flex>
    );
  else if (apps === null) content = <Loading position="inline-centered" />;
  else if (apps.length === 0)
    content = (
      <EmptyState
        size="large"
        title={t('No apps yet')}
        description={t(
          'Apps published to you, and the apps of your workspaces, show here.',
        )}
      />
    );
  else
    content = (
      <Grid data-test="app-list">
        {apps.map(app => (
          <Tile key={app.uuid} to={appUrl(app.uuid)}>
            <Flex gap="middle" align="start">
              <Badge>
                <Icons.AppstoreOutlined iconSize="l" />
              </Badge>
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Typography.Text strong>{app.name}</Typography.Text>
                <Typography.Text type="secondary" ellipsis>
                  {app.description || app.workspace.name}
                </Typography.Text>
                <Flex gap="small" align="center">
                  <Typography.Text type="secondary">
                    <Icons.FolderOutlined iconSize="s" /> {app.workspace.name}
                  </Typography.Text>
                  {!app.published && <Tag>{t('Draft')}</Tag>}
                </Flex>
              </Flex>
            </Flex>
          </Tile>
        ))}
      </Grid>
    );

  return (
    <>
      <SubMenu name={t('Apps')} />
      {content}
    </>
  );
}
