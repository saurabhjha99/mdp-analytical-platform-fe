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

export type RunStatus = 'running' | 'success' | 'failed';

export interface RefreshRun {
  uuid: string;
  trigger: 'schedule' | 'manual' | 'full';
  status: RunStatus;
  started_on: string;
  ended_on: string | null;
  window_start: string | null;
  window_end: string | null;
  days_loaded: number;
  days_skipped: number;
  days_dropped: number;
  rows: number;
  error: string | null;
}

/** Settings a policy can set; unset ones come from the connection's defaults. */
export interface RefreshSettings {
  schedule?: string | null;
  timezone?: string | null;
  keep_days?: number | null;
  refresh_days?: number | null;
  complete_days_only?: boolean | null;
  destination?: string | null;
  destination_options?: Record<string, string | number> | null;
}

export interface EffectiveSettings extends Required<RefreshSettings> {
  date_column: string | null;
  detect_changes_column: string | null;
}

export interface RefreshPolicy {
  uuid: string;
  scope: 'dataset' | 'database';
  dataset: { id: number; name: string; schema: string | null } | null;
  database: { id: number; name: string };
  enabled: boolean;
  settings: RefreshSettings;
  date_column: string | null;
  detect_changes_column: string | null;
  next_run_on: string | null;
  last_run_on: string | null;
  last_run: RefreshRun | null;
  kept_days: number;
  effective?: EffectiveSettings;
  copy_dataset?: { id: number; name: string; url: string } | null;
  runs?: RefreshRun[];
  running?: boolean;
}

export interface DestinationOption {
  name: string;
  label: string;
  kind: 'database' | 'text';
  required: boolean;
  description: string;
}

export interface Destination {
  name: string;
  label: string;
  options: DestinationOption[];
}

export interface RefreshOverview {
  policies: RefreshPolicy[];
  defaults: RefreshPolicy[];
  built_in: Required<RefreshSettings>;
  destinations: Destination[];
  databases: { id: number; name: string; allow_dml: boolean }[];
}

export interface DatasetColumns {
  id: number;
  name: string;
  database: { id: number; name: string };
  columns: { name: string; type: string | null; is_dttm: boolean }[];
  suggested_table: string;
}

export interface PolicyBody extends RefreshSettings {
  enabled: boolean;
  date_column?: string | null;
  detect_changes_column?: string | null;
  dataset_id?: number;
  database_id?: number;
}

const BASE = '/api/v1/data_refresh';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export const loadOverview = async () =>
  (
    await call<{ result: RefreshOverview }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/` }),
    )
  ).result;

export const loadPolicy = async (uuid: string) =>
  (
    await call<{ result: RefreshPolicy }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/${uuid}` }),
    )
  ).result;

export const loadDatasetColumns = async (datasetId: number) =>
  (
    await call<{ result: DatasetColumns }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/dataset/${datasetId}` }),
    )
  ).result;

export const createPolicy = async (body: PolicyBody) =>
  (
    await call<{ result: RefreshPolicy }>(() =>
      SupersetClient.post({ endpoint: `${BASE}/`, jsonPayload: body }),
    )
  ).result;

export const updatePolicy = async (uuid: string, body: PolicyBody) =>
  (
    await call<{ result: RefreshPolicy }>(() =>
      SupersetClient.put({ endpoint: `${BASE}/${uuid}`, jsonPayload: body }),
    )
  ).result;

export const deletePolicy = (uuid: string) =>
  call(() => SupersetClient.delete({ endpoint: `${BASE}/${uuid}` }));

export const runPolicy = (uuid: string, full: boolean) =>
  call(() =>
    SupersetClient.post({
      endpoint: `${BASE}/${uuid}/run`,
      jsonPayload: { full },
    }),
  );
