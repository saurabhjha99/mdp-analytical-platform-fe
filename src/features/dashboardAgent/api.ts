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

/** A dashboard's agent, from /api/v1/dashboard_agent (ag10). */
export interface DashboardAgent {
  dashboard: { id: number; uuid: string; title: string };
  enabled: boolean;
  name: string;
  instructions: string;
  sample_questions: string[];
  datasets: { id: number; uuid: string; name: string; approved: boolean }[];
  can_edit: boolean;
}

export type AgentChange = Partial<
  Pick<DashboardAgent, 'enabled' | 'name' | 'instructions' | 'sample_questions'>
>;

export const MAX_SAMPLES = 6;

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export const loadDashboardAgent = async (dashboardId: number | string) =>
  (
    await call<{ result: DashboardAgent }>(() =>
      SupersetClient.get({
        endpoint: `/api/v1/dashboard_agent/${dashboardId}`,
      }),
    )
  ).result;

export const saveDashboardAgent = async (
  dashboardId: number | string,
  change: AgentChange,
) =>
  (
    await call<{ result: DashboardAgent }>(() =>
      SupersetClient.put({
        endpoint: `/api/v1/dashboard_agent/${dashboardId}`,
        jsonPayload: change,
      }),
    )
  ).result;

/** The fields that differ from what was loaded, to send as the change. */
export const agentChange = (
  before: DashboardAgent,
  after: DashboardAgent,
): AgentChange => {
  const change: AgentChange = {};
  if (after.enabled !== before.enabled) change.enabled = after.enabled;
  if (after.name !== before.name) change.name = after.name;
  if (after.instructions !== before.instructions) {
    change.instructions = after.instructions;
  }
  if (
    after.sample_questions.join('\n') !== before.sample_questions.join('\n')
  ) {
    change.sample_questions = after.sample_questions;
  }
  return change;
};
