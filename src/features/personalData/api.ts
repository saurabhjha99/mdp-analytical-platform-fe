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
import rison from 'rison';

export type RuleKind = 'hide' | 'mask' | 'partial' | 'email' | 'hash';

export interface ColumnRule {
  rule: RuleKind;
  first?: number;
  last?: number;
}

export type ColumnRules = Record<string, ColumnRule>;

export interface ProtectedDataset {
  id: number;
  table_name: string;
  schema: string | null;
  database: string;
  columns: ColumnRules;
  exempt_roles: string[];
}

export interface DatasetColumn {
  name: string;
  type: string;
  is_calculated: boolean;
}

export interface DatasetRules {
  id: number;
  table_name: string;
  schema: string | null;
  database: string;
  is_virtual: boolean;
  columns: DatasetColumn[];
  rules: ColumnRules;
  exempt_roles: string[];
  suggestions: ColumnRules;
}

const BASE = '/api/v1/personal_data/';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export async function listProtected(): Promise<{
  datasets: ProtectedDataset[];
  roles: string[];
}> {
  const json = await call<{ result: ProtectedDataset[]; roles: string[] }>(() =>
    SupersetClient.get({ endpoint: BASE }),
  );
  return { datasets: json.result, roles: json.roles };
}

export async function loadRules(
  id: number,
): Promise<{ dataset: DatasetRules; roles: string[] }> {
  const json = await call<{ result: DatasetRules; roles: string[] }>(() =>
    SupersetClient.get({ endpoint: `${BASE}${id}` }),
  );
  return { dataset: json.result, roles: json.roles };
}

export async function saveRules(
  id: number,
  columns: ColumnRules,
  exemptRoles: string[],
): Promise<void> {
  await call(() =>
    SupersetClient.put({
      endpoint: `${BASE}${id}`,
      jsonPayload: { columns, exempt_roles: exemptRoles },
    }),
  );
}

/** Datasets matching ``search``, for the "add a dataset" picker. */
export async function searchDatasets(
  search: string,
  page: number,
  pageSize: number,
): Promise<{ data: { label: string; value: number }[]; totalCount: number }> {
  const q = rison.encode({
    columns: ['id', 'table_name', 'schema', 'database.database_name'],
    filters: search
      ? [{ col: 'table_name', opr: 'ct', value: search }]
      : undefined,
    order_column: 'table_name',
    order_direction: 'asc',
    page,
    page_size: pageSize,
  });
  const json = await call<{
    result: {
      id: number;
      table_name: string;
      schema: string | null;
      database: { database_name: string };
    }[];
    count: number;
  }>(() => SupersetClient.get({ endpoint: `/api/v1/dataset/?q=${q}` }));
  return {
    data: json.result.map(d => ({
      value: d.id,
      label: `${d.table_name} (${d.database.database_name}${
        d.schema ? `.${d.schema}` : ''
      })`,
    })),
    totalCount: json.count,
  };
}

const EXAMPLE = '9876543210';

/** How a sample value looks under a rule, for the editor's preview. */
export function example(rule?: ColumnRule): string {
  if (!rule) return EXAMPLE;
  switch (rule.rule) {
    case 'hide':
      return '';
    case 'email':
      return '•••@company.com';
    case 'hash':
      return 'tok_3f9a1c2b7e';
    case 'partial': {
      const first = rule.first ?? 0;
      const last = rule.last ?? 0;
      if (first + last >= EXAMPLE.length) return '••••••';
      return `${EXAMPLE.slice(0, first)}••••••${last ? EXAMPLE.slice(-last) : ''}`;
    }
    default:
      return '••••••';
  }
}
