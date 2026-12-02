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
import { BUILDER_EXTRA_KEY, ColumnDefinition, CompiledColumn } from './types';

export const PREVIEW_COLUMN = '__builder_preview__';
export const PREVIEW_ROWS = 20;

/** Turn a failed request into a message a person can act on. */
async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  if (message && typeof message === 'object') {
    return Object.entries(message as Record<string, string[]>)
      .map(([field, problems]) => `${field}: ${problems.join(' ')}`)
      .join('\n');
  }
  return error.error || 'Something went wrong.';
}

export async function compileColumn(
  datasourceId: number,
  definition: ColumnDefinition,
): Promise<CompiledColumn> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/column_builder/compile',
      jsonPayload: { datasource_id: datasourceId, definition },
    });
    return (json as { result: CompiledColumn }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export type PreviewRow = Record<string, string | number | boolean | null>;

/**
 * Sample rows with the new column next to the columns it reads from. Goes
 * through the chart-data API, so dataset access and row-level security apply.
 */
export async function previewColumn(
  datasourceId: number,
  expression: string,
  sourceColumns: string[],
): Promise<PreviewRow[]> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/chart/data',
      jsonPayload: {
        datasource: { id: datasourceId, type: 'table' },
        force: false,
        queries: [
          {
            columns: [
              ...sourceColumns,
              {
                expressionType: 'SQL',
                sqlExpression: expression,
                label: PREVIEW_COLUMN,
              },
            ],
            metrics: [],
            filters: [],
            orderby: [],
            row_limit: PREVIEW_ROWS,
          },
        ],
        result_format: 'json',
        result_type: 'full',
      },
    });
    const [result] = (json as { result: { data: PreviewRow[] }[] }).result;
    return result?.data ?? [];
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

/** The builder definition saved in a column's `extra`, if it has one. */
export function definitionFromExtra(
  extra: string | null | undefined,
): ColumnDefinition | null {
  if (!extra) return null;
  try {
    const parsed = JSON.parse(extra) as Record<string, unknown>;
    const definition = parsed[BUILDER_EXTRA_KEY];
    return definition && typeof definition === 'object'
      ? (definition as ColumnDefinition)
      : null;
  } catch {
    return null;
  }
}

/** Merge the definition into existing `extra` JSON without losing other keys. */
export function extraWithDefinition(
  extra: string | null | undefined,
  definition: ColumnDefinition,
): string {
  let base: Record<string, unknown> = {};
  if (extra) {
    try {
      const parsed = JSON.parse(extra) as unknown;
      if (parsed && typeof parsed === 'object') {
        base = parsed as Record<string, unknown>;
      }
    } catch {
      base = {};
    }
  }
  return JSON.stringify({ ...base, [BUILDER_EXTRA_KEY]: definition });
}

/** Columns a definition reads from, shown beside the preview. */
export function referencedColumns(definition: ColumnDefinition): string[] {
  const names = new Set<string>();
  switch (definition.type) {
    case 'conditional':
      definition.rules.forEach(rule => {
        rule.conditions.forEach(condition => names.add(condition.column));
        if (rule.output && typeof rule.output === 'object') {
          names.add(rule.output.column);
        }
      });
      if (definition.otherwise && typeof definition.otherwise === 'object') {
        names.add(definition.otherwise.column);
      }
      break;
    case 'formula':
      [...definition.formula.matchAll(/\[([^\]]+)\]/g)].forEach(([, name]) =>
        names.add(name.trim()),
      );
      break;
    case 'text':
      names.add(definition.column);
      (definition.values ?? []).forEach(value => {
        if (typeof value === 'object') names.add(value.column);
      });
      break;
    default:
      names.add(definition.column);
  }
  return [...names].filter(Boolean);
}
