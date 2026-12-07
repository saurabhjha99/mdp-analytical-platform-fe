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

export type FailureKind = 'chart' | 'query' | 'report' | 'refresh';

export interface Failure {
  kind: FailureKind;
  when: string;
  what: string;
  error: string;
  url: string | null;
  user: string | null;
}

export interface SlowItem {
  id: number;
  name: string;
  /** None for something deleted since it was loaded. */
  url: string | null;
  loads: number;
  failures: number;
  /** The median load time. */
  typical_ms: number | null;
  p90_ms: number | null;
}

export interface MonitoringSummary {
  days: number;
  since: string;
  kpis: {
    chart_loads: number;
    failed_chart_loads: number;
    failed_queries: number;
    failed_reports: number;
    failed_refreshes: number;
    typical_chart_ms: number | null;
    p90_chart_ms: number | null;
  };
  cache: {
    data_cache: string;
    metadata_cache: string;
    data_cache_answers: boolean | null;
    hit_rate: number | null;
    hits: number;
    loads: number;
  };
  slow_dashboards: SlowItem[];
  slow_charts: SlowItem[];
  failures: Failure[];
  daily: { date: string; loads: number; failures: number }[];
  sampled: boolean;
}

export interface AlertSettings {
  enabled: boolean;
  emails: string[];
  webhook_url: string;
  kinds: FailureKind[];
  kinds_available?: Record<FailureKind, string>;
}

const BASE = '/api/v1/monitoring';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export const loadSummary = async (days: number) =>
  (
    await call<{ result: MonitoringSummary }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/?days=${days}` }),
    )
  ).result;

export const loadAlerts = async () =>
  (
    await call<{ result: AlertSettings }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/alerts` }),
    )
  ).result;

const body = ({ enabled, emails, webhook_url, kinds }: AlertSettings) => ({
  enabled,
  emails,
  webhook_url,
  kinds,
});

export const saveAlerts = async (settings: AlertSettings) =>
  (
    await call<{ result: AlertSettings }>(() =>
      SupersetClient.put({
        endpoint: `${BASE}/alerts`,
        jsonPayload: body(settings),
      }),
    )
  ).result;

export const testAlerts = async (settings: AlertSettings) =>
  (
    await call<{ result: Record<string, string> }>(() =>
      SupersetClient.post({
        endpoint: `${BASE}/alerts/test`,
        jsonPayload: body(settings),
      }),
    )
  ).result;
