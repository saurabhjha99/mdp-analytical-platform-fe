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
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';

export type TimeGrain = 'P1D' | 'P1W' | 'P1M' | 'P3M' | 'P1Y';

/** A chart's own metric, passed through as the chart defines it. */
export interface AdhocMetric {
  expressionType: 'SIMPLE' | 'SQL';
  label: string;
  [key: string]: unknown;
}

export type Measure = string | AdhocMetric;

export interface Definition {
  columns: string[];
  metrics: Measure[];
  time_grain: TimeGrain | null;
}

export interface Fields {
  dataset: { id: number; name: string };
  dimensions: { name: string; label: string; temporal: boolean }[];
  measures: { name: string; label: string }[];
  can_export: boolean;
  username: string;
}

export interface Feed {
  uuid: string;
  name: string;
  dataset_id: number;
  definition: Definition;
  row_limit: number;
  modified: string | null;
}

export interface ExcelKey {
  id: number;
  prefix: string;
  created_on: string;
  last_used_on: string | null;
}

const BASE = '/api/v1/excel_feed';

async function call<T>(
  method: 'get' | 'post' | 'delete',
  endpoint: string,
  body?: object,
): Promise<T> {
  try {
    const { json } = await SupersetClient[method]({
      endpoint,
      ...(body ? { jsonPayload: body } : {}),
    });
    return json as T;
  } catch (response) {
    const error = await getClientErrorObject(response as Response);
    const { message } = error as { message?: unknown };
    throw new Error(
      typeof message === 'string'
        ? message
        : error.error || t('Something went wrong.'),
    );
  }
}

export const loadFields = (datasetId: number) =>
  call<Fields>('get', `${BASE}/fields/${datasetId}`);

export const listFeeds = (datasetId: number) =>
  call<{ result: Feed[] }>('get', `${BASE}/?dataset_id=${datasetId}`).then(
    r => r.result,
  );

export const createFeed = (input: {
  name: string;
  dataset_id: number;
  definition: Definition;
  row_limit: number;
}) => call<Feed>('post', `${BASE}/`, input);

export const deleteFeed = (uuid: string) =>
  call<{ message: string }>('delete', `${BASE}/${uuid}`);

export const listKeys = () =>
  call<{ result: ExcelKey[] }>('get', `${BASE}/keys`).then(r => r.result);

export const createKey = () =>
  call<{ key: string }>('post', `${BASE}/keys`).then(r => r.key);

export const revokeKey = (id: number) =>
  call<{ message: string }>('delete', `${BASE}/keys/${id}`);

/** The address Excel's "From OData Feed" opens. */
export const feedUrl = (uuid: string, origin: string) =>
  `${origin.replace(/\/$/, '')}/odata/excel/${uuid}/`;

export const measureKey = (measure: Measure) =>
  typeof measure === 'string' ? measure : `adhoc:${measure.label}`;

export const measureLabel = (
  measure: Measure,
  measures: Fields['measures'],
): string =>
  typeof measure === 'string'
    ? (measures.find(m => m.name === measure)?.label ?? measure)
    : measure.label;
