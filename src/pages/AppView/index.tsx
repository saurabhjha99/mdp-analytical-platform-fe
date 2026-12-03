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
import { useEffect, useMemo, useState } from 'react';
import { Link, useHistory, useLocation, useParams } from 'react-router-dom';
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
import {
  AppDetail,
  appUrl,
  firstDashboard,
  getApp,
} from 'src/features/workspaceApps/api';

const Shell = styled.div`
  ${({ theme }) => css`
    display: flex;
    height: calc(100vh - 60px);
    background: ${theme.colorBgLayout};
  `}
`;

const Nav = styled.nav`
  ${({ theme }) => css`
    width: 260px;
    flex-shrink: 0;
    overflow-y: auto;
    background: ${theme.colorBgContainer};
    border-right: 1px solid ${theme.colorBorderSecondary};
    padding: ${theme.sizeUnit * 4}px ${theme.sizeUnit * 2}px;
    .app-section {
      margin-top: ${theme.sizeUnit * 4}px;
      padding: 0 ${theme.sizeUnit * 2}px;
      font-size: ${theme.fontSizeSM}px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${theme.colorTextSecondary};
    }
  `}
`;

const NavItem = styled.a<{ active?: boolean }>`
  ${({ theme, active }) => css`
    display: flex;
    gap: ${theme.sizeUnit * 2}px;
    align-items: center;
    padding: ${theme.sizeUnit * 2}px;
    margin-top: ${theme.sizeUnit}px;
    border-radius: ${theme.borderRadius}px;
    color: ${active ? theme.colorPrimary : theme.colorText};
    background: ${active ? theme.colorPrimaryBg : 'transparent'};
    font-weight: ${active ? theme.fontWeightStrong : 'normal'};
    &:hover {
      background: ${theme.colorFillTertiary};
      color: ${active ? theme.colorPrimary : theme.colorText};
    }
  `}
`;

const Frame = styled.iframe`
  flex: 1;
  border: 0;
  width: 100%;
  height: 100%;
`;

const withStandalone = (url: string) =>
  `${url}${url.includes('?') ? '&' : '?'}standalone=1`;

/** An app as its audience sees it: its navigation and one dashboard. */
export default function AppView() {
  const { uuid } = useParams<{ uuid: string }>();
  const { search } = useLocation();
  const history = useHistory();
  const [app, setApp] = useState<AppDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getApp(uuid)
      .then(setApp)
      .catch(e => setError((e as Error).message));
  }, [uuid]);

  const selected = useMemo(() => {
    if (!app) return null;
    const wanted = Number(new URLSearchParams(search).get('dashboard'));
    const all = app.navigation.flatMap(s => s.items);
    return (
      all.find(item => item.type === 'dashboard' && item.id === wanted) ??
      firstDashboard(app.navigation)
    );
  }, [app, search]);

  if (error)
    return (
      <Flex style={{ padding: 16 }}>
        <Alert
          type="error"
          message={t('App not found')}
          description={t(
            'It does not exist, or it has not been shared with you.',
          )}
        />
      </Flex>
    );
  if (!app) return <Loading />;

  return (
    <Shell>
      <Nav aria-label={t('App navigation')} data-test="app-nav">
        <Flex vertical gap={4} style={{ padding: '0 8px' }}>
          <Typography.Title level={5} style={{ margin: 0 }}>
            {app.name}
          </Typography.Title>
          {app.description && (
            <Typography.Text type="secondary">
              {app.description}
            </Typography.Text>
          )}
          <Flex gap="small" align="center">
            {!app.published && <Tag>{t('Draft')}</Tag>}
            {app.can_manage && (
              <Link to={`/workspace/${app.workspace.uuid}/`}>
                <Typography.Text type="secondary">
                  <Icons.FolderOutlined iconSize="s" /> {app.workspace.name}
                </Typography.Text>
              </Link>
            )}
          </Flex>
        </Flex>
        {app.navigation.map((section, index) => (
          <div key={index}>
            {section.title && (
              <div className="app-section">{section.title}</div>
            )}
            {section.items.map(item =>
              item.type === 'dashboard' ? (
                <NavItem
                  key={`d${item.id}`}
                  href={appUrl(app.uuid, item.id)}
                  active={selected?.id === item.id}
                  aria-current={selected?.id === item.id ? 'page' : undefined}
                  onClick={event => {
                    event.preventDefault();
                    history.push(appUrl(app.uuid, item.id));
                  }}
                >
                  <Icons.DashboardOutlined iconSize="m" />
                  {item.title}
                </NavItem>
              ) : (
                <NavItem
                  key={`l${item.url}`}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icons.ExportOutlined iconSize="m" />
                  {item.title}
                </NavItem>
              ),
            )}
          </div>
        ))}
      </Nav>
      {selected ? (
        <Frame
          key={selected.id}
          title={selected.title}
          src={withStandalone(selected.url)}
          data-test="app-dashboard"
        />
      ) : (
        <Flex flex={1} justify="center" align="center">
          <EmptyState
            size="large"
            title={t('Nothing to show yet')}
            description={t('This app has no dashboards you can open.')}
          />
        </Flex>
      )}
    </Shell>
  );
}
