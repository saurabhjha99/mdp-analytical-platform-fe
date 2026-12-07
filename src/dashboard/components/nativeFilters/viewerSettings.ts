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
/**
 * How a native filter behaves for viewers, people who can't edit the
 * dashboard (va07): locked (shown, not changeable), hidden (applied, not
 * shown) and shown only on the tabs it applies to. Kept in the filter's
 * controlValues. These shape the filter bar; they are not access control.
 */
import type { DataMaskStateWithId } from '@superset-ui/core';

export const VIEWER_SETTINGS = {
  locked: 'mdpLockedForViewers',
  hidden: 'mdpHiddenFromViewers',
  onlyOnTabs: 'mdpOnlyOnItsTabs',
} as const;

type WithControlValues = {
  id?: string;
  controlValues?: Record<string, unknown> | null;
  defaultDataMask?: unknown;
};

const flag = (filter: WithControlValues, key: string) =>
  Boolean(filter?.controlValues?.[key]);

export const isLockedForViewers = (filter: WithControlValues) =>
  flag(filter, VIEWER_SETTINGS.locked);

export const isHiddenFromViewers = (filter: WithControlValues) =>
  flag(filter, VIEWER_SETTINGS.hidden);

export const isOnlyOnItsTabs = (filter: WithControlValues) =>
  flag(filter, VIEWER_SETTINGS.onlyOnTabs);

/** Locked or hidden: a viewer's value can't differ from the editors'. */
export const isFixedForViewers = (filter: WithControlValues) =>
  isLockedForViewers(filter) || isHiddenFromViewers(filter);

/**
 * For a viewer, the editors' default replaces any other value of a locked or
 * hidden filter, from a link, a saved view or the viewer's own last visit.
 */
export function enforceViewerDefaults(
  dataMask: DataMaskStateWithId,
  filters: Record<string, WithControlValues>,
): DataMaskStateWithId {
  let changed = false;
  const result = { ...dataMask };
  Object.entries(filters).forEach(([id, filter]) => {
    if (!isFixedForViewers(filter)) return;
    const defaults = (filter.defaultDataMask ?? {}) as Record<string, unknown>;
    result[id] = {
      ...defaults,
      id,
      filterState: (defaults.filterState as object) ?? {},
      extraFormData: (defaults.extraFormData as object) ?? {},
    } as DataMaskStateWithId[string];
    changed = true;
  });
  return changed ? result : dataMask;
}
