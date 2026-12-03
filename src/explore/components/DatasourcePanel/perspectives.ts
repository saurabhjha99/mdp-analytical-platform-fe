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

/** A model perspective as saved on its dataset (md17). */
export interface DatasetPerspective {
  id: string;
  name: string;
  columns: string[];
  metrics: string[];
}

export const PERSPECTIVES_KEY = 'mdp_perspectives';

/** The perspectives in a dataset's ``extra`` (a JSON string or an object). */
export function readPerspectives(extra: unknown): DatasetPerspective[] {
  let value: unknown = extra;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  const list =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)[PERSPECTIVES_KEY]
      : undefined;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (p): p is DatasetPerspective =>
      p &&
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      Array.isArray(p.columns) &&
      Array.isArray(p.metrics),
  );
}

const storageKey = (datasourceId: number) => `mdp:perspective:${datasourceId}`;

/** The perspective last picked for a dataset in this browser. */
export function rememberedPerspective(datasourceId: number): string {
  try {
    return localStorage.getItem(storageKey(datasourceId)) ?? '';
  } catch {
    return '';
  }
}

export function rememberPerspective(datasourceId: number, id: string): void {
  try {
    if (id) localStorage.setItem(storageKey(datasourceId), id);
    else localStorage.removeItem(storageKey(datasourceId));
  } catch {
    // Not remembered; the picker still works.
  }
}
