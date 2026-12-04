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
import { SupersetClient } from '@superset-ui/core';
import rison from 'rison';
import { call, Principal, PrincipalKind } from 'src/features/viewAs/api';

export type Operator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'not_in'
  | 'starts_with'
  | 'contains'
  | 'is_null'
  | 'not_null';
export type Source = 'value' | 'attribute' | 'mapping';
export type Attribute = 'username' | 'email' | 'id' | 'roles';

export interface RuleMapping {
  dataset_id: number;
  user_column: string;
  value_column: string;
}

export interface RuleCondition {
  column: string;
  operator: Operator;
  source: Source;
  values: (string | number | boolean)[];
  attribute?: Attribute | null;
  mapping?: Partial<RuleMapping> | null;
}

export interface Rule {
  match: 'all' | 'any';
  conditions: RuleCondition[];
}

export interface RulePreview {
  who: Principal;
  can_open: boolean;
  total: number;
  count: number;
  columns: string[];
  rows: Record<string, unknown>[];
  rules: { name?: string | null; is_draft: boolean }[];
  filters: string[];
}

export interface DraftRule {
  id?: number;
  clause: string;
  filter_type: string;
  subjects: number[];
  group_key?: string;
}

const BASE = '/api/v1/rls_rule/';

async function post<T>(path: string, jsonPayload: object): Promise<T> {
  const json = await call<{ result: T }>(() =>
    SupersetClient.post({ endpoint: `${BASE}${path}`, jsonPayload }),
  );
  return json.result;
}

export const compileRule = async (
  rule: Rule,
  datasetIds: number[],
  remember = false,
): Promise<string> =>
  (
    await post<{ clause: string }>('compile', {
      rule,
      dataset_ids: datasetIds,
      remember,
    })
  ).clause;

export const recallRule = (clause: string): Promise<Rule | null> =>
  post('recall', { clause });

export const previewRule = (
  datasetId: number,
  who: { kind: PrincipalKind; id: number },
  draft: DraftRule,
): Promise<RulePreview> =>
  post('preview', { dataset_id: datasetId, who, draft });

/** Columns a rule can use: those the table has, not calculated ones. */
export async function loadColumns(datasetId: number): Promise<string[]> {
  const q = rison.encode({
    columns: ['columns.column_name', 'columns.expression'],
  });
  const json = await call<{
    result: { columns: { column_name: string; expression?: string | null }[] };
  }>(() =>
    SupersetClient.get({ endpoint: `/api/v1/dataset/${datasetId}?q=${q}` }),
  );
  return json.result.columns.filter(c => !c.expression).map(c => c.column_name);
}

export const emptyCondition = (): RuleCondition => ({
  column: '',
  operator: 'eq',
  source: 'value',
  values: [],
});

const complete = (c: RuleCondition): boolean => {
  if (!c.column) return false;
  if (c.operator === 'is_null' || c.operator === 'not_null') return true;
  if (c.source === 'value') return c.values.length > 0 && c.values[0] !== '';
  if (!c.attribute) return false;
  return (
    c.source !== 'mapping' ||
    Boolean(
      c.mapping?.dataset_id && c.mapping.user_column && c.mapping.value_column,
    )
  );
};

export const isComplete = (rule: Rule): boolean =>
  rule.conditions.length > 0 && rule.conditions.every(complete);
