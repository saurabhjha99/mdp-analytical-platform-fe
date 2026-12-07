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
import { FilterState, QueryFormData, SetDataMaskHook } from '@superset-ui/core';
import { PluginFilterHooks, PluginFilterStylesProps } from '../types';

/**
 * What-if parameter (md11), as in Power BI: a slider whose value measures use
 * as WHATIF('name', default).
 */
export interface WhatIfSettings {
  paramName?: string;
  paramMin?: number;
  paramMax?: number;
  paramStep?: number;
  paramDefault?: number;
}

export type PluginFilterWhatIfQueryFormData = QueryFormData &
  PluginFilterStylesProps &
  WhatIfSettings;

export type PluginFilterWhatIfProps = PluginFilterStylesProps & {
  filterState: FilterState;
  formData: PluginFilterWhatIfQueryFormData;
  setDataMask: SetDataMaskHook;
  clearAllTrigger?: boolean;
  onClearAllComplete?: (filterId: string) => void;
} & PluginFilterHooks;

export const WHATIF_PREFIX = 'whatif:';
export const WHATIF_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export const WHATIF_DEFAULTS = {
  paramMin: 0,
  paramMax: 100,
  paramStep: 1,
  paramDefault: 0,
};

/** The settings with defaults filled in and min <= default <= max. */
export function resolveWhatIf(settings: WhatIfSettings) {
  const pick = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const min = pick(settings.paramMin, WHATIF_DEFAULTS.paramMin);
  const max = Math.max(min, pick(settings.paramMax, WHATIF_DEFAULTS.paramMax));
  const step =
    pick(settings.paramStep, WHATIF_DEFAULTS.paramStep) > 0
      ? pick(settings.paramStep, WHATIF_DEFAULTS.paramStep)
      : WHATIF_DEFAULTS.paramStep;
  const fallback = pick(settings.paramDefault, WHATIF_DEFAULTS.paramDefault);
  return {
    name: settings.paramName ?? '',
    min,
    max,
    step,
    defaultValue: Math.min(Math.max(fallback, min), max),
  };
}

/** The filter that carries a value to WHATIF('name', …) in measures. */
export const whatIfMask = (name: string, value: number) => ({
  extraFormData: {
    filters: [
      { col: `${WHATIF_PREFIX}${name}`, op: '==' as const, val: value },
    ],
  },
  filterState: { value: [value], label: String(value) },
});
