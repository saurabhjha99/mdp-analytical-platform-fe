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
import { navigateTo } from 'src/utils/navigationUtils';
import { t } from '@apache-superset/core/translation';
import type { MenuItem } from '@superset-ui/core/components/Menu';
import {
  clickedValues,
  DrillTarget,
  DrillValue,
  loadTargets,
  targetUrl,
} from './api';

/**
 * The "Drill through" submenu for a clicked point: dashboards that accept any
 * of its fields. Null while loading or when there is nowhere to go.
 */
export function useDrillThroughMenuItem(
  filters: { col: unknown; op?: string; val?: unknown }[] | undefined,
  dashboardId: number | undefined,
  onNavigate: () => void,
): MenuItem | null {
  const values: DrillValue[] = useMemo(() => clickedValues(filters), [filters]);
  const columns = useMemo(
    () => Array.from(new Set(values.map(value => value.col))),
    [values],
  );
  // Targets are kept with the request they answer, so a stale answer is ignored.
  const request =
    dashboardId && columns.length ? `${dashboardId}|${columns}` : '';
  const [loaded, setLoaded] = useState<{
    request: string;
    targets: DrillTarget[];
  }>({ request: '', targets: [] });

  useEffect(() => {
    if (!request) return undefined;
    let live = true;
    loadTargets(columns, dashboardId)
      .then(targets => live && setLoaded({ request, targets }))
      .catch(() => live && setLoaded({ request, targets: [] }));
    return () => {
      live = false;
    };
    // `request` captures columns and dashboardId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const targets = loaded.request === request ? loaded.targets : [];
  if (!targets.length) return null;
  return {
    key: 'drill-through',
    label: t('Drill through'),
    children: targets.map(target => ({
      key: `drill-through-${target.id}`,
      label: target.title,
      onClick: () => {
        onNavigate();
        // A full load: switching dashboards in place doesn't re-initialize the
        // dashboard page, so the target would render empty.
        navigateTo(targetUrl(target, values, dashboardId), { assign: true });
      },
    })),
  };
}
