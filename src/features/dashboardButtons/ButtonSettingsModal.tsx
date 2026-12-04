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
import { shallowEqual, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import {
  Checkbox,
  Flex,
  Input,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { RootState } from 'src/dashboard/types';
import { Bookmark, loadBookmarks } from 'src/features/bookmarks/api';
import { DrillTarget, loadTargets } from 'src/features/drillThrough/api';
import { useDashboardTabs } from './useDashboardTabs';
import {
  actionProblem,
  ButtonActionType,
  ButtonSettings,
  isSafeUrl,
} from './types';

const ACTIONS: { value: ButtonActionType; label: string }[] = [
  { value: 'tab', label: t('Go to a page (tab)') },
  { value: 'bookmark', label: t('Open a report bookmark') },
  { value: 'drillthrough', label: t('Drill through to a dashboard') },
  { value: 'url', label: t('Open a web address') },
];

interface Props {
  initial: ButtonSettings;
  onSave: (settings: ButtonSettings) => void;
  onHide: () => void;
}

/** Choose a dashboard button's label, look and action. */
export default function ButtonSettingsModal({
  initial,
  onSave,
  onHide,
}: Props) {
  const [settings, setSettings] = useState<ButtonSettings>(initial);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [targets, setTargets] = useState<DrillTarget[]>([]);
  const tabs = useDashboardTabs();
  const { dashboardId, filterColumns } = useSelector(
    (state: RootState) => ({
      dashboardId: state.dashboardInfo?.id as number,
      filterColumns: Object.values(state.nativeFilters?.filters ?? {})
        .flatMap(f =>
          'targets' in f
            ? (f.targets ?? []).map(target => target?.column?.name)
            : [],
        )
        .filter((name): name is string => Boolean(name)),
    }),
    shallowEqual,
  );
  const { action } = settings;
  const setAction = (patch: Partial<ButtonSettings['action']>) =>
    setSettings(current => ({
      ...current,
      action: { ...current.action, ...patch },
    }));

  useEffect(() => {
    if (action.type === 'bookmark' && dashboardId) {
      loadBookmarks(dashboardId)
        .then(found => setBookmarks(found.report))
        .catch(() => setBookmarks([]));
    }
    if (action.type === 'drillthrough') {
      loadTargets(filterColumns, dashboardId)
        .then(setTargets)
        .catch(() => setTargets([]));
    }
    // filterColumns is a fresh array each render; its content is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action.type, dashboardId, filterColumns.join(',')]);

  return (
    <Modal
      show
      onHide={onHide}
      title={t('Button')}
      primaryButtonName={t('Apply')}
      disablePrimaryButton={Boolean(actionProblem(settings))}
      onHandledPrimaryAction={() => onSave(settings)}
    >
      <Flex vertical gap="middle" data-test="button-settings">
        <Flex gap="small">
          <Input
            aria-label={t('Button text')}
            placeholder={t('Button text')}
            value={settings.label}
            onChange={e => setSettings({ ...settings, label: e.target.value })}
          />
          <Select
            ariaLabel={t('Button look')}
            value={settings.style}
            options={[
              { value: 'primary', label: t('Filled') },
              { value: 'secondary', label: t('Outlined') },
              { value: 'link', label: t('Link') },
            ]}
            onChange={value =>
              setSettings({
                ...settings,
                style: value as ButtonSettings['style'],
              })
            }
            sortComparator={() => 0}
          />
        </Flex>
        <Select
          ariaLabel={t('Action')}
          value={action.type}
          options={ACTIONS}
          onChange={value =>
            setSettings({
              ...settings,
              action: { type: value as ButtonActionType },
            })
          }
          sortComparator={() => 0}
        />
        {action.type === 'tab' &&
          (tabs.length ? (
            <Select
              ariaLabel={t('Page')}
              placeholder={t('Page')}
              value={action.tabId}
              options={tabs.map(tab => ({
                value: tab.id,
                label: `${'— '.repeat(tab.depth)}${tab.title}`,
              }))}
              onChange={value => setAction({ tabId: String(value) })}
              sortComparator={() => 0}
            />
          ) : (
            <Typography.Text type="secondary">
              {t('Add tabs to the dashboard to use them as pages.')}
            </Typography.Text>
          ))}
        {action.type === 'bookmark' &&
          (bookmarks.length ? (
            <Select
              ariaLabel={t('Bookmark')}
              placeholder={t('Report bookmark')}
              value={action.bookmarkId}
              options={bookmarks.map(b => ({ value: b.id, label: b.name }))}
              onChange={value => setAction({ bookmarkId: String(value) })}
            />
          ) : (
            <Typography.Text type="secondary">
              {t(
                'This dashboard has no report bookmarks yet. Add one from Bookmarks.',
              )}
            </Typography.Text>
          ))}
        {action.type === 'drillthrough' &&
          (targets.length ? (
            <>
              <Select
                ariaLabel={t('Target dashboard')}
                placeholder={t('Dashboard to open')}
                value={action.dashboardId}
                options={targets.map(d => ({ value: d.id, label: d.title }))}
                onChange={value => setAction({ dashboardId: Number(value) })}
              />
              <Typography.Text type="secondary">
                {t(
                  'Opens it with this dashboard’s filter values for the fields it accepts.',
                )}
              </Typography.Text>
            </>
          ) : (
            <Typography.Text type="secondary">
              {t(
                'No dashboard accepts drill-through on this dashboard’s filter fields.',
              )}
            </Typography.Text>
          ))}
        {action.type === 'url' && (
          <>
            <Input
              aria-label={t('Web address')}
              placeholder="https://… or /dashboard/…"
              value={action.url ?? ''}
              status={
                action.url && !isSafeUrl(action.url) ? 'error' : undefined
              }
              onChange={e => setAction({ url: e.target.value })}
            />
            <Checkbox
              checked={Boolean(action.newTab)}
              onChange={e => setAction({ newTab: e.target.checked })}
            >
              {t('Open in a new tab')}
            </Checkbox>
          </>
        )}
      </Flex>
    </Modal>
  );
}
