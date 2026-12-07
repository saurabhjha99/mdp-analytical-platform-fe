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
import { RefObject } from 'react';
import {
  DataRecord,
  FilterState,
  QueryFormData,
  SetDataMaskHook,
} from '@superset-ui/core';
import { PluginFilterHooks, PluginFilterStylesProps } from '../types';

/** Top N filter (va07), as in Power BI: a column's N highest or lowest values by a metric. */
export type TopNDirection = 'top' | 'bottom';

export interface TopNCustomizeProps {
  /** The metric the column's values are ranked by. */
  rankMetric?: string;
  topN?: number;
  topDirection?: TopNDirection;
}

export type PluginFilterTopNQueryFormData = QueryFormData &
  PluginFilterStylesProps &
  TopNCustomizeProps;

/** What a viewer chose in the filter bar, kept in the filter's own state. */
export interface TopNOwnState {
  n?: number;
  direction?: TopNDirection;
  off?: boolean;
}

export type PluginFilterTopNProps = PluginFilterStylesProps & {
  data: DataRecord[];
  filterState: FilterState;
  ownState?: TopNOwnState;
  formData: PluginFilterTopNQueryFormData;
  inputRef?: RefObject<HTMLInputElement>;
  /** Set while the filter bar's "Clear all" runs. */
  clearAllTrigger?: boolean;
  onClearAllComplete?: (filterId: string) => void;
  setDataMask: SetDataMaskHook;
} & PluginFilterHooks;

export const TOPN_DEFAULTS = { topN: 10, topDirection: 'top' as TopNDirection };
export const MAX_TOP_N = 1000;

export const clampN = (value: unknown, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_TOP_N) : fallback;
};
