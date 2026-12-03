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
  getMetricLabel,
  getNumberFormatter,
  QueryFormData,
  QueryFormMetric,
} from '@superset-ui/core';

export interface InsightProps {
  formData: QueryFormData;
  width: number;
  height: number;
  metric: QueryFormMetric;
  metricLabel: string;
  dimensions: string[];
  labels: Record<string, string>;
  total: number | null;
  format: (value: number | null) => string;
  minRows: number;
  /** The measure is a share: the server writes it as 12.5%. */
  percent: boolean;
}

/** Props shared by the decomposition tree and key influencers (ai04). */
export default function transformProps(chartProps: ChartProps): InsightProps {
  const { width, height, datasource, queriesData } = chartProps;
  const formData = chartProps.rawFormData as QueryFormData;
  const verboseMap = (datasource?.verboseMap ?? {}) as Record<string, string>;
  const metric = formData.metric as QueryFormMetric;
  const metricLabel = metric ? getMetricLabel(metric) : '';
  // Plain columns only: the tree filters on their values.
  const dimensions = ensureIsArray(formData.groupby).filter(
    (c): c is string => typeof c === 'string',
  );
  const labels: Record<string, string> = {};
  [metricLabel, ...dimensions].forEach(name => {
    if (name) labels[name] = verboseMap[name] || name;
  });
  const row = queriesData?.[0]?.data?.[0] as
    | Record<string, unknown>
    | undefined;
  const raw = row ? Number(row[metricLabel]) : NaN;
  // The chart's format, else the measure's own (e.g. a rate's ".1%").
  const saved = (datasource?.metrics ?? []).find(
    (m: { metric_name?: string }) => m.metric_name === metricLabel,
  ) as { d3format?: string | null } | undefined;
  const numberFormat =
    formData.number_format && formData.number_format !== 'SMART_NUMBER'
      ? String(formData.number_format)
      : saved?.d3format || 'SMART_NUMBER';
  const formatter = getNumberFormatter(numberFormat);
  return {
    formData,
    width,
    height,
    metric,
    metricLabel,
    dimensions,
    labels,
    total: Number.isFinite(raw) ? raw : null,
    format: value => (value === null ? '–' : formatter(value)),
    minRows: Math.max(1, Number(formData.min_rows) || 30),
    percent: numberFormat.includes('%'),
  };
}
