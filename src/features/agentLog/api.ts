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

/** The agents' question log, from /api/v1/agent_log (ag06). */
export type AnswerStatus =
  | 'answered'
  | 'cannot_answer'
  | 'needs_clarification'
  | 'failed';

export interface LogSummary {
  questions: number;
  answered: number;
  cannot_answer: number;
  clarifications: number;
  failed: number;
  input_tokens: number;
  output_tokens: number;
  median_ms: number | null;
  cost: number | null;
  people: number;
  helpful: number;
  not_helpful: number;
}

export interface LogMessage {
  uuid: string;
  feedback: 1 | -1 | null;
  feedback_note: string | null;
  question: string;
  status: AnswerStatus;
  text: string;
  created_on: string;
  user: string | null;
  user_id: number;
  dashboard_id: number;
  dashboard: string | null;
  conversation_id: string;
  error: string | null;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost: number | null;
  milliseconds: number;
  tool_calls: number;
  answer: {
    figures?: { label: string; value: number | string; query_id: string }[];
  };
}

export interface LogStep {
  tool: string;
  arguments: Record<string, unknown>;
  ok: boolean;
  error: string | null;
  rows: number;
  milliseconds: number;
}

export interface AgentLog {
  days: number;
  summary: LogSummary;
  today: { tokens: number; limit: number };
  messages: LogMessage[];
}

const BASE = '/api/v1/agent_log';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export const loadLog = async (
  days: number,
  status?: AnswerStatus,
  feedback?: 'up' | 'down',
) => {
  const params = new URLSearchParams({ days: String(days) });
  if (status) params.set('status', status);
  if (feedback) params.set('feedback', feedback);
  return (
    await call<{ result: AgentLog }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/?${params}` }),
    )
  ).result;
};

export const loadMessage = async (uuid: string) =>
  (
    await call<{ result: LogMessage & { steps: LogStep[] } }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/${uuid}` }),
    )
  ).result;
