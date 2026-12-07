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

/**
 * Dynamic measure (md11), Power BI's field parameter for measures: viewers
 * choose which of the allowed measures the charts in scope show.
 */
export interface DynamicMetricSettings {
  /** The measures viewers may choose, by metric name. */
  metricChoices?: string[];
  /** Their display names, by metric name. */
  metricLabels?: Record<string, string>;
}

export type DynamicMetricFormData = QueryFormData & DynamicMetricSettings;

export interface DynamicMetricProps {
  formData: DynamicMetricFormData;
  filterState: FilterState;
  height: number;
  width: number;
  setDataMask: SetDataMaskHook;
  setFocusedFilter?: () => void;
  unsetFocusedFilter?: () => void;
  setHoveredFilter?: () => void;
  unsetHoveredFilter?: () => void;
  clearAllTrigger?: boolean;
  onClearAllComplete?: (id: string) => void;
}

export const chosenMetric = (filterState?: FilterState) => {
  const value = filterState?.value;
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && first ? first : undefined;
};
