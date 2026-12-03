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
import { useHistory, useParams } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Flex,
  Input,
  Loading,
  Switch,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu from 'src/features/home/SubMenu';
import {
  AdminSettings,
  Flag,
  InstallationItem,
  loadSettings,
  saveSettings,
} from 'src/features/adminConsole/api';
import SettingsGroupPanel from 'src/features/adminConsole/SettingsGroupPanel';

const Layout = styled.div`
  ${({ theme }) => css`
    display: flex;
    min-height: calc(100vh - 120px);
    background: ${theme.colorBgLayout};
    .admin-nav {
      width: 240px;
      flex-shrink: 0;
      background: ${theme.colorBgContainer};
      border-right: 1px solid ${theme.colorBorderSecondary};
      padding: ${theme.sizeUnit * 3}px ${theme.sizeUnit * 2}px;
    }
    .admin-nav a {
      display: block;
      padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
      border-radius: ${theme.borderRadius}px;
      color: ${theme.colorText};
    }
    .admin-nav a.active {
      background: ${theme.colorPrimaryBg};
      color: ${theme.colorPrimary};
      font-weight: ${theme.fontWeightStrong};
    }
    .admin-nav .admin-nav-title {
      padding: ${theme.sizeUnit * 3}px ${theme.sizeUnit * 3}px
        ${theme.sizeUnit}px;
      font-size: ${theme.fontSizeSM}px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${theme.colorTextSecondary};
    }
    .admin-content {
      flex: 1;
      min-width: 0;
      padding: ${theme.sizeUnit * 6}px;
    }
    .admin-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 6}px;
    }
    .admin-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: ${theme.sizeUnit * 4}px;
    }
    .admin-card a {
      display: block;
      padding: ${theme.sizeUnit}px 0;
    }
  `}
`;

function Features({
  flags,
  onSaved,
}: {
  flags: Flag[];
  onSaved: (settings: AdminSettings) => void;
}) {
  const { addDangerToast } = useToasts();
  const [search, setSearch] = useState('');
  const shown = flags.filter(f =>
    `${f.name} ${f.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  const columns = [
    {
      title: t('Feature'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, flag: Flag) => (
        <Flex vertical gap={2}>
          <Typography.Text code>{name}</Typography.Text>
          {flag.description && (
            <Typography.Text type="secondary">
              {flag.description}
            </Typography.Text>
          )}
        </Flex>
      ),
    },
    {
      title: t('Stage'),
      dataIndex: 'lifecycle',
      key: 'lifecycle',
      width: 120,
      render: (lifecycle: string) =>
        lifecycle ? <Tag>{lifecycle}</Tag> : null,
    },
    {
      title: t('On'),
      key: 'value',
      width: 220,
      render: (_: unknown, flag: Flag) => (
        <Flex gap="small" align="center" wrap="wrap">
          <Switch
            checked={flag.value}
            aria-label={flag.name}
            onChange={checked =>
              saveSettings({ flags: { [flag.name]: checked } })
                .then(onSaved)
                .catch(e => addDangerToast((e as Error).message))
            }
          />
          {flag.changed && (
            <Typography.Link
              onClick={() =>
                saveSettings({ reset_flags: [flag.name] })
                  .then(onSaved)
                  .catch(e => addDangerToast((e as Error).message))
              }
            >
              {t('Reset')}
            </Typography.Link>
          )}
          {flag.restart && <Tag color="warning">{t('Needs a restart')}</Tag>}
        </Flex>
      ),
    },
  ];
  return (
    <Flex vertical gap="middle">
      <Input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder={t('Search features')}
        aria-label={t('Search features')}
        style={{ maxWidth: 360 }}
      />
      <Table<Flag>
        data={shown}
        columns={columns}
        rowKey="name"
        size={TableSize.Small}
        pagination={false}
        data-test="admin-flags"
      />
    </Flex>
  );
}

function Installation({ items }: { items: InstallationItem[] }) {
  return (
    <Flex vertical gap="middle">
      <Alert
        type="info"
        message={t(
          'These are set when the platform is installed: a wrong value here could stop it or lock everyone out. Change them in the installation settings and restart.',
        )}
      />
      <Table<InstallationItem>
        data={items}
        rowKey="key"
        size={TableSize.Small}
        pagination={false}
        columns={[
          { title: t('Setting'), dataIndex: 'label', key: 'label', width: 240 },
          {
            title: t('Value'),
            dataIndex: 'value',
            key: 'value',
            render: (value: string) => (
              <Typography.Text code>{value}</Typography.Text>
            ),
          },
          { title: t('Set by'), dataIndex: 'where', key: 'where', width: 240 },
        ]}
      />
    </Flex>
  );
}

/** One place for everything a system administrator configures. */
export default function AdminConsole() {
  const { section = 'overview' } = useParams<{ section?: string }>();
  const history = useHistory();
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSettings()
      .then(setSettings)
      .catch(e => setError((e as Error).message));
  }, []);

  const nav = useMemo(
    () => [
      { id: 'overview', label: t('Overview') },
      ...(settings?.groups ?? []).map(g => ({ id: g.id, label: g.label })),
      { id: 'features', label: t('Features') },
      { id: 'installation', label: t('Installation') },
    ],
    [settings],
  );

  const go = (id: string) =>
    history.push(id === 'overview' ? '/admin/' : `/admin/${id}/`);

  let content = null;
  if (error) content = <Alert type="error" message={error} />;
  else if (!settings) content = <Loading position="inline-centered" />;
  else if (section === 'overview') {
    content = (
      <div className="admin-cards" data-test="admin-overview">
        {settings.links.map(group => (
          <div className="admin-panel admin-card" key={group.title}>
            <Typography.Title level={5}>{group.title}</Typography.Title>
            {group.links.map(link => (
              <Typography.Link href={link.url} key={link.url}>
                {link.label}
              </Typography.Link>
            ))}
          </div>
        ))}
        <div className="admin-panel admin-card">
          <Typography.Title level={5}>
            {t('Platform settings')}
          </Typography.Title>
          {settings.groups.map(g => (
            <Typography.Link key={g.id} onClick={() => go(g.id)}>
              {g.label}
            </Typography.Link>
          ))}
          <Typography.Link onClick={() => go('features')}>
            {t('Features')}
          </Typography.Link>
          <Typography.Link onClick={() => go('installation')}>
            {t('Installation')}
          </Typography.Link>
        </div>
      </div>
    );
  } else if (section === 'features') {
    content = (
      <div className="admin-panel">
        <Features flags={settings.flags} onSaved={setSettings} />
      </div>
    );
  } else if (section === 'installation') {
    content = (
      <div className="admin-panel">
        <Installation items={settings.installation} />
      </div>
    );
  } else {
    const group = settings.groups.find(g => g.id === section);
    content = group ? (
      <div className="admin-panel">
        <Typography.Paragraph type="secondary">
          {group.description}
        </Typography.Paragraph>
        <SettingsGroupPanel group={group} onSaved={setSettings} />
      </div>
    ) : (
      <Alert type="warning" message={t('No such section')} />
    );
  }

  const current = nav.find(n => n.id === section);

  return (
    <>
      <SubMenu name={t('Admin console')} />
      <Layout>
        <nav className="admin-nav" aria-label={t('Admin console sections')}>
          <div className="admin-nav-title">{t('Administration')}</div>
          {nav.map(item => (
            <a
              key={item.id}
              href={item.id === 'overview' ? '/admin/' : `/admin/${item.id}/`}
              className={item.id === section ? 'active' : undefined}
              aria-current={item.id === section ? 'page' : undefined}
              onClick={event => {
                event.preventDefault();
                go(item.id);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <main className="admin-content">
          <Typography.Title level={4} style={{ marginTop: 0 }}>
            {current?.label}
          </Typography.Title>
          {content}
        </main>
      </Layout>
    </>
  );
}
