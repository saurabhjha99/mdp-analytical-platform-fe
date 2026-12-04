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
import { useCallback } from 'react';
import { shallowEqual, useDispatch, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { RootState } from 'src/dashboard/types';
import { setDirectPathToChild } from 'src/dashboard/actions/dashboardState';
import { loadBookmarks, bookmarkUrl } from 'src/features/bookmarks/api';
import {
  loadTargets,
  targetUrl,
  DrillValue,
} from 'src/features/drillThrough/api';
import { navigateTo } from 'src/utils/navigationUtils';
import { useDashboardTabs } from './useDashboardTabs';
import { ButtonAction, isSafeUrl } from './types';

/** The filter values applied on this dashboard now, by column. */
export function currentFilterValues(
  dataMask: RootState['dataMask'],
): DrillValue[] {
  return Object.values(dataMask ?? {}).flatMap(mask =>
    (mask?.extraFormData?.filters ?? [])
      .flatMap(f => ('val' in f && typeof f.col === 'string' ? [f] : []))
      .map(f => ({
        col: f.col as string,
        val: Array.isArray(f.val) && f.val.length === 1 ? f.val[0] : f.val,
      })),
  );
}

/** Runs a button's action; resolves with a message when it can't. */
export function useButtonAction() {
  const dispatch = useDispatch();
  const tabs = useDashboardTabs();
  const { dashboardId, dataMask } = useSelector(
    (state: RootState) => ({
      dashboardId: state.dashboardInfo?.id as number,
      dataMask: state.dataMask,
    }),
    shallowEqual,
  );
  return useCallback(
    async (action: ButtonAction): Promise<string | null> => {
      if (action.type === 'tab') {
        const tab = tabs.find(item => item.id === action.tabId);
        if (!tab) return t('That page is no longer on the dashboard.');
        dispatch(setDirectPathToChild(tab.path));
        return null;
      }
      if (action.type === 'bookmark') {
        const { report } = await loadBookmarks(dashboardId);
        const bookmark = report.find(b => b.id === action.bookmarkId);
        if (!bookmark) return t('That bookmark no longer exists.');
        navigateTo(bookmarkUrl(bookmark), { assign: true });
        return null;
      }
      if (action.type === 'drillthrough') {
        const values = currentFilterValues(dataMask);
        const targets = await loadTargets(
          values.map(v => v.col),
          dashboardId,
        );
        const target = targets.find(item => item.id === action.dashboardId);
        if (!target) {
          return t(
            'Choose filter values that dashboard accepts, then try again.',
          );
        }
        navigateTo(targetUrl(target, values, dashboardId), { assign: true });
        return null;
      }
      const url = action.url ?? '';
      if (!isSafeUrl(url)) return t('The button has no valid web address.');
      if (action.newTab) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else if (/^https?:/i.test(url)) {
        window.location.assign(url);
      } else {
        navigateTo(url, { assign: true });
      }
      return null;
    },
    [dashboardId, dataMask, dispatch, tabs],
  );
}
