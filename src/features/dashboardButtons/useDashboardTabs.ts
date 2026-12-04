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
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from 'src/dashboard/types';
import { TAB_TYPE, TABS_TYPE } from 'src/dashboard/util/componentTypes';

export interface DashboardTab {
  id: string;
  title: string;
  /** Layout ids from the root down to the tab, to show it. */
  path: string[];
  /** Nesting: 0 for top-level tabs. */
  depth: number;
}

/** The dashboard's tabs ("pages"), top-level ones first, in layout order. */
export function useDashboardTabs(): DashboardTab[] {
  const layout = useSelector(
    (state: RootState) => state.dashboardLayout.present,
  );
  return useMemo(() => {
    const tabs: DashboardTab[] = [];
    const walk = (id: string) => {
      const item = layout[id];
      if (!item) return;
      if (item.type === TAB_TYPE) {
        const path = [...(item.parents ?? []), id];
        tabs.push({
          id,
          title: String(item.meta?.text || item.meta?.defaultText || id),
          path,
          // Nested tabs sit inside more than one TABS component.
          depth:
            path.filter(part => layout[part]?.type === TABS_TYPE).length - 1,
        });
      }
      (item.children ?? []).forEach(walk);
    };
    walk('ROOT_ID');
    return tabs;
  }, [layout]);
}
