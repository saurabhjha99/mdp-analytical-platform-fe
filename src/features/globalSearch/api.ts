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
import { t } from '@apache-superset/core/translation';

export type Kind =
  | 'dashboards'
  | 'charts'
  | 'datasets'
  | 'fields'
  | 'workspaces'
  | 'apps';

export interface Hit {
  type: string;
  id: number | string;
  title: string;
  subtitle?: string | null;
  url: string;
}

export type Results = Partial<Record<Kind, Hit[]>>;

/** Kinds in the order they are listed. */
export const KINDS: Kind[] = [
  'dashboards',
  'apps',
  'charts',
  'datasets',
  'fields',
  'workspaces',
];

export function kindLabel(kind: Kind): string {
  return {
    dashboards: t('Dashboards'),
    charts: t('Charts'),
    datasets: t('Datasets'),
    fields: t('Fields'),
    workspaces: t('Workspaces'),
    apps: t('Apps'),
  }[kind];
}

export const MIN_LENGTH = 2;

export async function search(text: string): Promise<Results> {
  const { json } = await SupersetClient.get({
    endpoint: `/api/v1/global_search/?q=${encodeURIComponent(text)}`,
  });
  return (json as { result: Results }).result;
}

/** The results as one list, in display order, with their kind. */
export function flatten(results: Results): { kind: Kind; hit: Hit }[] {
  return KINDS.flatMap(kind =>
    (results[kind] ?? []).map(hit => ({ kind, hit })),
  );
}

/** The next selected row when moving by `by`, wrapping around. */
export function step(current: number, by: 1 | -1, count: number): number {
  if (!count) return -1;
  return (current + by + count) % count;
}
