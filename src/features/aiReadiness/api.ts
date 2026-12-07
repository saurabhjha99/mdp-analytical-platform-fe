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
import rison from 'rison';
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';

/** A dataset's AI settings, from /api/v1/ai_readiness (ag03). */
export type FieldKind = 'column' | 'metric';

export interface AiField {
  kind: FieldKind;
  name: string;
  label: string;
  description: string;
  ai_description: string;
  synonyms: string[];
  hidden: boolean;
  personal_data: boolean;
}

export interface VerifiedQuery {
  metrics: string[];
  columns?: string[];
  filters?: { col: string; op: string; val?: unknown }[];
  time_range?: string;
  time_column?: string;
  order_by?: string[];
  order_desc?: boolean;
  row_limit?: number;
}

export interface VerifiedAnswer {
  uuid: string;
  question: string;
  query: VerifiedQuery;
  note: string;
  created_by: string | null;
  created_on: string | null;
}

export interface Problem {
  code: string;
  message: string;
  blocking: boolean;
  names: string[];
}

export interface AiReadiness {
  dataset: { id: number; uuid: string; name: string; description: string };
  approved: boolean;
  instructions: string;
  fields: AiField[];
  verified_answers: VerifiedAnswer[];
  ready: boolean;
  problems: Problem[];
  changed_by: string | null;
  changed_on: string | null;
}

export interface FieldChange {
  kind: FieldKind;
  name: string;
  synonyms?: string[];
  ai_description?: string;
  hidden?: boolean;
}

export interface ReadinessChange {
  approved?: boolean;
  instructions?: string;
  fields?: FieldChange[];
  remove_orphans?: boolean;
}

export interface Suggestion {
  kind: FieldKind;
  name: string;
  description: string;
  synonyms: string[];
}

const BASE = '/api/v1/ai_readiness';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

/** A dataset's uuid, which the AI readiness API is addressed by. */
export const datasetUuid = async (datasetId: number) =>
  (
    await call<{ result: { uuid: string } }>(() =>
      SupersetClient.get({
        endpoint: `/api/v1/dataset/${datasetId}?q=${rison.encode({ columns: ['uuid'] })}`,
      }),
    )
  ).result.uuid;

export const loadReadiness = async (datasetUuid: string) =>
  (
    await call<{ result: AiReadiness }>(() =>
      SupersetClient.get({ endpoint: `${BASE}/${datasetUuid}` }),
    )
  ).result;

export const saveReadiness = async (
  datasetUuid: string,
  change: ReadinessChange,
) =>
  (
    await call<{ result: AiReadiness }>(() =>
      SupersetClient.put({
        endpoint: `${BASE}/${datasetUuid}`,
        jsonPayload: change,
      }),
    )
  ).result;

export const addVerifiedAnswer = async (
  datasetUuid: string,
  answer: { question: string; query: VerifiedQuery; note: string },
) =>
  (
    await call<{ result: VerifiedAnswer }>(() =>
      SupersetClient.post({
        endpoint: `${BASE}/${datasetUuid}/verified_answers`,
        jsonPayload: answer,
      }),
    )
  ).result;

export const deleteVerifiedAnswer = async (
  datasetUuid: string,
  answerUuid: string,
) =>
  call<unknown>(() =>
    SupersetClient.delete({
      endpoint: `${BASE}/${datasetUuid}/verified_answers/${answerUuid}`,
    }),
  );

export const draftWithAi = async (datasetUuid: string) =>
  (
    await call<{ result: Suggestion[] }>(() =>
      SupersetClient.post({ endpoint: `${BASE}/${datasetUuid}/draft` }),
    )
  ).result;

/** "Orders by segment, top 20", for listing a verified answer. */
export const describeQuery = (
  query: VerifiedQuery,
  labels: Record<string, string>,
): string => {
  const name = (n: string) => labels[n] || n;
  let text = query.metrics.map(name).join(', ');
  if (query.columns?.length) {
    text += ` by ${query.columns.map(name).join(', ')}`;
  }
  if (query.filters?.length) {
    text += `, where ${query.filters
      .map(f => `${name(f.col)} ${f.op} ${f.val ?? ''}`.trim())
      .join(' and ')}`;
  }
  if (query.time_range) text += `, ${query.time_range}`;
  if (query.row_limit) text += `, top ${query.row_limit}`;
  return text;
};
