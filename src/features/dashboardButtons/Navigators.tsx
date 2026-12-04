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
import { useDispatch, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { css } from '@apache-superset/core/theme';
import { Button, Flex, Typography } from '@superset-ui/core/components';
import { RootState } from 'src/dashboard/types';
import { setDirectPathToChild } from 'src/dashboard/actions/dashboardState';
import {
  Bookmark,
  bookmarkUrl,
  loadBookmarks,
} from 'src/features/bookmarks/api';
import { navigateTo } from 'src/utils/navigationUtils';
import { DynamicComponentProps } from './dynamicProps';
import { useDashboardTabs } from './useDashboardTabs';

const bar = css`
  flex-wrap: wrap;
  height: 100%;
  padding: 8px;
`;

/** Power BI's page navigator: a button for each top-level tab. */
export function PageNavigator({ editMode }: DynamicComponentProps) {
  const dispatch = useDispatch();
  const tabs = useDashboardTabs().filter(tab => tab.depth === 0);
  const active = useSelector(
    (state: RootState) => state.dashboardState.activeTabs ?? [],
  );
  if (!tabs.length) {
    return (
      <Typography.Text type="secondary" css={bar}>
        {editMode
          ? t('Page navigator: add tabs to the dashboard to list them here.')
          : null}
      </Typography.Text>
    );
  }
  return (
    <Flex gap="small" align="center" css={bar} data-test="page-navigator">
      {tabs.map(tab => (
        <Button
          key={tab.id}
          buttonStyle={active.includes(tab.id) ? 'primary' : 'secondary'}
          aria-pressed={active.includes(tab.id)}
          onClick={() => dispatch(setDirectPathToChild(tab.path))}
        >
          {tab.title}
        </Button>
      ))}
    </Flex>
  );
}

/** Power BI's bookmark navigator: a button for each report bookmark. */
export function BookmarkNavigator({ editMode }: DynamicComponentProps) {
  const dashboardId = useSelector(
    (state: RootState) => state.dashboardInfo?.id as number,
  );
  const [bookmarks, setBookmarks] = useState<Bookmark[] | null>(null);
  useEffect(() => {
    if (!dashboardId) return;
    loadBookmarks(dashboardId)
      .then(found => setBookmarks(found.report))
      .catch(() => setBookmarks([]));
  }, [dashboardId]);
  if (bookmarks && !bookmarks.length) {
    return (
      <Typography.Text type="secondary" css={bar}>
        {editMode
          ? t('Bookmark navigator: add report bookmarks to list them here.')
          : null}
      </Typography.Text>
    );
  }
  return (
    <Flex gap="small" align="center" css={bar} data-test="bookmark-navigator">
      {(bookmarks ?? []).map(bookmark => (
        <Button
          key={bookmark.id}
          buttonStyle="secondary"
          disabled={editMode}
          onClick={() => navigateTo(bookmarkUrl(bookmark), { assign: true })}
        >
          {bookmark.name}
        </Button>
      ))}
    </Flex>
  );
}

export default PageNavigator;
