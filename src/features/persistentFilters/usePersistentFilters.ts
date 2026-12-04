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
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import isEqual from 'lodash/isEqual';
import { DataMaskStateWithId, Filters } from '@superset-ui/core';
import { RootState } from 'src/dashboard/types';
import { forgetFilters, saveFilters } from './api';
import { keptMask, showsDefaults } from './filters';

/**
 * Persistent filters (sd08), as in Power BI: a dashboard reopens with the
 * filter values its reader left, until they reset to the author's defaults.
 */
interface Status {
  dashboardId?: number;
  /** The dashboard keeps its readers' filters. */
  enabled: boolean;
  /** The reader has filter values saved on it. */
  saved: boolean;
}

let status: Status = { enabled: false, saved: false };
const listeners = new Set<() => void>();

export const setPersistentFilterStatus = (next: Status) => {
  status = next;
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const usePersistentFilterStatus = (): Status =>
  useSyncExternalStore(subscribe, () => status);

export const SAVE_DELAY_MS = 1000;

const selectDataMask = (state: RootState) => state.dataMask;
const selectFilters = (state: RootState) => state.nativeFilters.filters;

/**
 * Saves the reader's filter values whenever they change on a hydrated
 * dashboard, and forgets them once the filters are back at their defaults.
 */
export default function usePersistentFilters(dashboardId?: number) {
  const dataMask = useSelector(selectDataMask) as DataMaskStateWithId;
  const filters = useSelector(selectFilters) as Filters;
  const { enabled, dashboardId: statusDashboard } = usePersistentFilterStatus();
  const active = Boolean(
    dashboardId && enabled && statusDashboard === dashboardId,
  );
  const baseline = useRef<DataMaskStateWithId | null>(null);

  useEffect(() => {
    baseline.current = null;
  }, [dashboardId, active]);

  const kept = active ? keptMask(dataMask, filters) : null;

  useEffect(() => {
    if (!active || !dashboardId || !kept) return undefined;
    // The values the dashboard opened with are already where they belong.
    if (baseline.current === null) {
      baseline.current = kept;
      return undefined;
    }
    if (isEqual(baseline.current, kept)) return undefined;
    const timer = setTimeout(() => {
      baseline.current = kept;
      const atDefaults = showsDefaults(dataMask, filters);
      if (atDefaults && !status.saved) return;
      const request = atDefaults
        ? forgetFilters(dashboardId)
        : saveFilters(dashboardId, kept);
      request
        .then(() =>
          setPersistentFilterStatus({ ...status, saved: !atDefaults }),
        )
        .catch(() => {
          // Best effort: the filters still apply, they just aren't kept.
        });
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // `kept` is derived from dataMask and filters; compare by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, dashboardId, JSON.stringify(kept)]);
}
