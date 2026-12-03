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

export type Operator = '<' | '<=' | '>' | '>=' | '==' | '!=';
export type ReportFormat = 'PNG' | 'PDF' | 'CSV' | 'XLSX';

/** One of the current user's subscriptions or KPI alerts. */
export interface MySubscription {
  id: number;
  kind: 'subscription' | 'kpi_alert';
  name: string;
  active: boolean;
  crontab: string;
  timezone: string;
  report_format: ReportFormat;
  dashboard_id: number | null;
  chart_id: number | null;
  kpi_chart_id: number | null;
  op: Operator | null;
  threshold: number | null;
  last_state: string | null;
  last_eval_dttm: string | null;
  last_value: number | null;
  /** A short summary at the top of each email (ai06). */
  ai_summary?: boolean;
}

async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  if (message && typeof message === 'object') {
    return Object.values(message as Record<string, unknown>)
      .flat()
      .map(String)
      .join(' ');
  }
  return error.error || 'Something went wrong.';
}

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    const { json } = await request();
    return (json as { result: T }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

const ENDPOINT = '/api/v1/my_subscription/';

export interface Target {
  dashboardId?: number;
  chartId?: number;
}

export const listMine = ({ dashboardId, chartId }: Target) => {
  const query = dashboardId
    ? `dashboard_id=${dashboardId}`
    : `chart_id=${chartId}`;
  return call<MySubscription[]>(() =>
    SupersetClient.get({ endpoint: `${ENDPOINT}?${query}` }),
  );
};

export const subscribe = (
  target: Target,
  crontab: string,
  timezone: string,
  reportFormat: ReportFormat,
  aiSummary = false,
) =>
  call<MySubscription>(() =>
    SupersetClient.post({
      endpoint: ENDPOINT,
      jsonPayload: {
        ...(target.dashboardId
          ? { dashboard_id: target.dashboardId }
          : { chart_id: target.chartId }),
        crontab,
        timezone,
        report_format: reportFormat,
        ...(aiSummary ? { ai_summary: true } : {}),
      },
    }),
  );

export const updateMine = (
  id: number,
  changes: Partial<
    Pick<
      MySubscription,
      | 'crontab'
      | 'timezone'
      | 'active'
      | 'report_format'
      | 'ai_summary'
      | 'op'
      | 'threshold'
    >
  >,
) =>
  call<MySubscription>(() =>
    SupersetClient.put({ endpoint: `${ENDPOINT}${id}`, jsonPayload: changes }),
  );

export const unsubscribe = (id: number) =>
  call<unknown>(() => SupersetClient.delete({ endpoint: `${ENDPOINT}${id}` }));

export const createKpiAlert = (alert: {
  chartId: number;
  dashboardId?: number;
  op: Operator;
  threshold: number;
  crontab: string;
  timezone: string;
}) =>
  call<MySubscription & { current_value: number | null }>(() =>
    SupersetClient.post({
      endpoint: `${ENDPOINT}kpi_alert`,
      jsonPayload: {
        chart_id: alert.chartId,
        ...(alert.dashboardId ? { dashboard_id: alert.dashboardId } : {}),
        op: alert.op,
        threshold: alert.threshold,
        crontab: alert.crontab,
        timezone: alert.timezone,
      },
    }),
  );
