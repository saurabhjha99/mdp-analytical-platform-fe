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
import {
  ChartProps,
  ensureIsArray,
  getColumnLabel,
  getMetricLabel,
  getXAxisLabel,
  isXAxisSet,
  QueryFormData,
} from '@superset-ui/core';

export interface NarrativeProps {
  formData: QueryFormData;
  width: number;
  height: number;
  metrics: string[];
  x: string | null;
  dimension: string | null;
  labels: Record<string, string>;
  title: string;
  useAi: boolean;
  fontSize: 'small' | 'medium' | 'large';
  rowCount: number;
}

export default function transformProps(chartProps: ChartProps): NarrativeProps {
  const { formData, width, height, datasource, queriesData } = chartProps;
  const rawFormData = chartProps.rawFormData as QueryFormData;
  const verboseMap = (datasource?.verboseMap ?? {}) as Record<string, string>;
  const metrics = ensureIsArray(rawFormData.metrics).map(getMetricLabel);
  const x = isXAxisSet(rawFormData)
    ? (getXAxisLabel(rawFormData) ?? null)
    : null;
  const [first] = ensureIsArray(rawFormData.groupby);
  const dimension = first ? getColumnLabel(first) : null;
  const labels: Record<string, string> = {};
  [...metrics, x, dimension].forEach(name => {
    if (name) labels[name] = verboseMap[name] || name;
  });
  return {
    formData: rawFormData,
    width,
    height,
    metrics,
    x,
    dimension,
    labels,
    title: String(rawFormData.slice_name ?? formData.sliceName ?? ''),
    useAi: rawFormData.use_ai !== false,
    fontSize: (rawFormData.font_size as NarrativeProps['fontSize']) || 'medium',
    rowCount: Number(queriesData?.[0]?.rowcount ?? 0),
  };
}
