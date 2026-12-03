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
  buildQueryContext,
  getClientErrorObject,
  QueryFormData,
  QueryFormMetric,
  SupersetClient,
} from '@superset-ui/core';

/**
 * The chart's question: its measure over the whole filtered data. The
 * insight endpoints ask further questions of the same data (ai04).
 */
export function buildInsightQuery(formData: QueryFormData) {
  return buildQueryContext(formData, baseQueryObject => [
    { ...baseQueryObject, columns: [], orderby: [] },
  ]);
}

async function post<T>(endpoint: string, payload: object): Promise<T> {
  try {
    const { json } = await SupersetClient.post({
      endpoint,
      jsonPayload: payload,
    });
    return json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || 'Request failed');
  }
}

export type CellValue = string | number | boolean | null;

export interface Level {
  dimension: string | null;
  total: number | null;
  items: { value: CellValue; metric: number | null }[];
}

export const decompose = (
  formData: QueryFormData,
  metric: QueryFormMetric,
  path: { column: string; value: CellValue }[],
  dimension: string | null,
  candidates: string[],
) =>
  post<Level>('/api/v1/insights/decomposition', {
    query_context: buildInsightQuery(formData),
    metric,
    path,
    dimension,
    candidates,
  });

export interface Influence {
  dimension: string;
  value: CellValue;
  metric: number;
  rows: number;
  lift: number;
  text: string;
}

export interface Influencers {
  overall: number | null;
  rows: number;
  increase: Influence[];
  decrease: Influence[];
}

export const findInfluencers = (
  formData: QueryFormData,
  metric: QueryFormMetric,
  dimensions: string[],
  minRows: number,
  labels: Record<string, string>,
  percent = false,
) =>
  post<Influencers>('/api/v1/insights/influencers', {
    query_context: buildInsightQuery(formData),
    metric,
    dimensions,
    min_rows: minRows,
    labels,
    percent,
  });
