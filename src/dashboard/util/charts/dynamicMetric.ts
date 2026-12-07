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
 * Dynamic measure (md11): the measure a viewer chose replaces the first
 * measure of each chart in the control's scope that uses its dataset.
 */
import type { DataMaskStateWithId, JsonObject } from '@superset-ui/core';
import { ChartCustomizationPlugins } from 'src/constants';

interface MetricCustomization {
  id: string;
  filterType?: string;
  targets?: { datasetId?: number }[];
  controlValues?: { metricChoices?: string[] } | null;
  chartsInScope?: number[];
}

const datasetOf = (formData: JsonObject | undefined) => {
  const id = Number(String(formData?.datasource ?? '').split('__')[0]);
  return Number.isFinite(id) && id > 0 ? id : undefined;
};

export function applyDynamicMetrics(
  customizations: MetricCustomization[] | undefined,
  chart: { id: number; form_data?: JsonObject },
  dataMask: DataMaskStateWithId,
): { metrics?: unknown[]; metric?: string } {
  const formData = chart.form_data ?? {};
  let chosen: string | undefined;
  (customizations ?? []).forEach(item => {
    if (item.filterType !== ChartCustomizationPlugins.DynamicMetric) return;
    if (item.chartsInScope && !item.chartsInScope.includes(chart.id)) return;
    const datasetId = item.targets?.[0]?.datasetId;
    if (datasetId && datasetId !== datasetOf(formData)) return;
    const value = dataMask[item.id]?.filterState?.value;
    const metric = Array.isArray(value) ? value[0] : value;
    if (
      typeof metric === 'string' &&
      (item.controlValues?.metricChoices ?? []).includes(metric)
    ) {
      chosen = metric;
    }
  });
  if (!chosen) return {};
  const result: { metrics?: unknown[]; metric?: string } = {};
  if (Array.isArray(formData.metrics) && formData.metrics.length) {
    result.metrics = [chosen, ...formData.metrics.slice(1)];
  }
  if (formData.metric) result.metric = chosen;
  return result;
}
