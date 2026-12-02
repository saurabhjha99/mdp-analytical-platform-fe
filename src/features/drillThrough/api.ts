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

/** A dashboard that accepts drill-through on some of the clicked fields. */
export interface DrillTarget {
  id: number;
  title: string;
  slug: string | null;
  fields: string[];
}

/** One clicked value: a field and what it equals. */
export interface DrillValue {
  col: string;
  val: unknown;
}

export const DRILL_FROM_PARAM = 'drill_from';
export const DRILL_KEY = 'mdp_drillthrough';

export async function loadTargets(
  columns: string[],
  exclude?: number,
): Promise<DrillTarget[]> {
  if (!columns.length) return [];
  const params = new URLSearchParams({ columns: columns.join(',') });
  if (exclude) params.set('exclude', String(exclude));
  const { json } = await SupersetClient.get({
    endpoint: `/api/v1/drill_through/targets?${params.toString()}`,
  });
  return (json as { result: DrillTarget[] }).result;
}

/**
 * The target dashboard's URL with the clicked values it accepts as filters
 * (``?f=(field:value)``, applied to matching native filters or every chart)
 * and where the user came from.
 */
export function targetUrl(
  target: DrillTarget,
  values: DrillValue[],
  fromDashboardId?: number,
): string {
  const accepted = Object.fromEntries(
    values
      .filter(value => target.fields.includes(value.col))
      .filter(value => value.val !== null && value.val !== undefined)
      .map(value => [value.col, value.val]),
  );
  const params = new URLSearchParams();
  params.set('f', rison.encode(accepted));
  if (fromDashboardId) params.set(DRILL_FROM_PARAM, String(fromDashboardId));
  return `/dashboard/${target.slug || target.id}/?${params.toString()}`;
}

/** The clicked point's values, from the context menu's drill-to-detail filters. */
export function clickedValues(
  filters?: { col: unknown; op?: string; val?: unknown }[],
): DrillValue[] {
  return (filters ?? [])
    .filter(
      filter =>
        typeof filter.col === 'string' &&
        (filter.op === undefined || filter.op === '==' || filter.op === 'IN'),
    )
    .map(filter => ({
      col: filter.col as string,
      val:
        Array.isArray(filter.val) && filter.val.length === 1
          ? filter.val[0]
          : filter.val,
    }));
}
