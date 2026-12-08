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
import { shallowEqual, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Dropdown,
  Flex,
  Input,
  Modal,
  Radio,
  Typography,
  Tooltip,
} from '@superset-ui/core/components';
import type { MenuProps } from '@superset-ui/core/components/Menu';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { RootState } from 'src/dashboard/types';
import { getDashboardPermalink } from 'src/utils/urlUtils';
import { navigateTo } from 'src/utils/navigationUtils';
import {
  addBookmark,
  Bookmark,
  bookmarkUrl,
  BookmarkScope,
  DashboardBookmarks as Bookmarks,
  deleteBookmark,
  loadBookmarks,
  renameBookmark,
} from './api';
import SelectionPane from './SelectionPane';

interface Props {
  dashboardId: number;
}

function AddBookmarkModal({
  canAddReport,
  onSave,
  onHide,
}: {
  canAddReport: boolean;
  onSave: (name: string, scope: BookmarkScope) => Promise<void>;
  onHide: () => void;
}) {
  const [name, setName] = useState('');
  const [scope, setScope] = useState<BookmarkScope>('personal');
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      show
      onHide={onHide}
      title={t('Bookmark this view')}
      primaryButtonName={t('Add bookmark')}
      primaryButtonLoading={busy}
      disablePrimaryButton={!name.trim() || busy}
      onHandledPrimaryAction={async () => {
        setBusy(true);
        await onSave(name.trim(), scope);
        setBusy(false);
      }}
    >
      <Flex vertical gap="middle">
        <Typography.Text>
          {t(
            'Keeps the filter values, the open tab and which charts are shown, so you can come back to this view.',
          )}
        </Typography.Text>
        <Input
          aria-label={t('Bookmark name')}
          placeholder={t('Name, e.g. Q4 review')}
          value={name}
          onChange={e => setName(e.target.value)}
        />
        {canAddReport && (
          <Radio.Group
            value={scope}
            onChange={e => setScope(e.target.value)}
            options={[
              { value: 'personal', label: t('Just for me') },
              { value: 'report', label: t('For everyone (report bookmark)') },
            ]}
          />
        )}
      </Flex>
    </Modal>
  );
}

function ManageBookmarksModal({
  dashboardId,
  bookmarks,
  onChanged,
  onHide,
}: {
  dashboardId: number;
  bookmarks: Bookmarks;
  onChanged: () => void;
  onHide: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const section = (
    title: string,
    items: Bookmark[],
    scope: BookmarkScope,
    editable: boolean,
  ) =>
    items.length > 0 && (
      <Flex vertical gap="small">
        <Typography.Text strong>{title}</Typography.Text>
        {items.map(b => (
          <Flex key={b.id} gap="small" align="center">
            <Input
              aria-label={t('Name of %s', b.name)}
              defaultValue={b.name}
              disabled={!editable}
              onBlur={e => {
                const name = e.target.value.trim();
                if (name && name !== b.name) {
                  run(() => renameBookmark(dashboardId, b.id, scope, name));
                }
              }}
            />
            {editable && (
              <Button
                buttonStyle="link"
                aria-label={t('Delete %s', b.name)}
                icon={<Icons.DeleteOutlined iconSize="m" />}
                onClick={() =>
                  run(() => deleteBookmark(dashboardId, b.id, scope))
                }
              />
            )}
          </Flex>
        ))}
      </Flex>
    );
  return (
    <Modal show onHide={onHide} title={t('Manage bookmarks')} footer={null}>
      <Flex vertical gap="middle">
        {error && <Alert type="error" message={error} />}
        {section(
          t('Report bookmarks'),
          bookmarks.report,
          'report',
          bookmarks.can_edit_report,
        )}
        {section(t('My bookmarks'), bookmarks.personal, 'personal', true)}
      </Flex>
    </Modal>
  );
}

/** Power BI's bookmarks and selection pane, in the dashboard header. */
export default function DashboardBookmarks({ dashboardId }: Props) {
  const { addDangerToast, addSuccessToast } = useToasts();
  const [bookmarks, setBookmarks] = useState<Bookmarks | null>(null);
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [showPane, setShowPane] = useState(false);
  const { dataMask, activeTabs } = useSelector(
    (state: RootState) => ({
      dataMask: state.dataMask,
      activeTabs: state.dashboardState.activeTabs,
    }),
    shallowEqual,
  );

  const refresh = useCallback(
    () =>
      loadBookmarks(dashboardId)
        .then(setBookmarks)
        .catch(() => setBookmarks(null)),
    [dashboardId],
  );
  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = async (name: string, scope: BookmarkScope) => {
    try {
      const { key } = await getDashboardPermalink({
        dashboardId,
        dataMask,
        activeTabs,
      });
      await addBookmark(dashboardId, name, scope, key);
      addSuccessToast(t('Bookmark added'));
      setAdding(false);
      refresh();
    } catch (e) {
      addDangerToast((e as Error).message);
    }
  };

  const list = (items: Bookmark[], key: string) =>
    items.map(b => ({
      key: `${key}:${b.id}`,
      label: b.name,
      onClick: () => navigateTo(bookmarkUrl(b), { assign: true }),
    }));
  const report = bookmarks?.report ?? [];
  const personal = bookmarks?.personal ?? [];
  const items: MenuProps['items'] = [
    ...(report.length
      ? [
          {
            type: 'group' as const,
            label: t('Report bookmarks'),
            key: 'report',
            children: list(report, 'r'),
          },
        ]
      : []),
    ...(personal.length
      ? [
          {
            type: 'group' as const,
            label: t('My bookmarks'),
            key: 'personal',
            children: list(personal, 'p'),
          },
        ]
      : []),
    ...(report.length || personal.length
      ? [{ type: 'divider' as const, key: 'd1' }]
      : []),
    {
      key: 'add',
      label: t('Bookmark this view…'),
      icon: <Icons.PlusOutlined iconSize="m" />,
      onClick: () => setAdding(true),
    },
    ...(report.length || personal.length
      ? [
          {
            key: 'manage',
            label: t('Manage bookmarks…'),
            icon: <Icons.EditOutlined iconSize="m" />,
            onClick: () => setManaging(true),
          },
        ]
      : []),
    {
      key: 'pane',
      label: t('Show or hide charts…'),
      icon: <Icons.EyeOutlined iconSize="m" />,
      onClick: () => setShowPane(true),
    },
  ];

  return (
    <>
      <Tooltip title={t('Bookmarks')}>
        <span>
          <Dropdown menu={{ items }} trigger={['click']}>
            <Button
              buttonStyle="secondary"
              className="action-button"
              data-test="bookmarks-button"
              aria-label={t('Bookmarks')}
              icon={<Icons.BookOutlined iconSize="m" />}
            />
          </Dropdown>
        </span>
      </Tooltip>
      {adding && (
        <AddBookmarkModal
          canAddReport={Boolean(bookmarks?.can_edit_report)}
          onSave={save}
          onHide={() => setAdding(false)}
        />
      )}
      {managing && bookmarks && (
        <ManageBookmarksModal
          dashboardId={dashboardId}
          bookmarks={bookmarks}
          onChanged={refresh}
          onHide={() => setManaging(false)}
        />
      )}
      {showPane && <SelectionPane onClose={() => setShowPane(false)} />}
    </>
  );
}
