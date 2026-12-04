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
import type { QueryFormData } from '@superset-ui/core';
import {
  applyDrill,
  breadcrumb,
  canExpand,
  currentLevel,
  nextLevel,
  pointStep,
} from './drill';

const HIERARCHIES = [
  {
    id: 'client',
    name: 'Client',
    levels: [
      { column: 'segment', label: 'Clients › Segment' },
      { column: 'city', label: 'Clients › City' },
      { column: 'client', label: 'Clients › Client' },
    ],
  },
];

const bar = {
  viz_type: 'echarts_timeseries_bar',
  x_axis: 'segment',
  groupby: ['side'],
  adhoc_filters: [],
} as unknown as QueryFormData;
const pivot = {
  viz_type: 'pivot_table_v2',
  groupbyRows: ['side', 'segment'],
  adhoc_filters: [],
} as unknown as QueryFormData;

test('finds the hierarchy level a chart shows', () => {
  const level = currentLevel(bar, HIERARCHIES)!;
  expect(level).toMatchObject({
    control: 'x_axis',
    column: 'segment',
    index: 0,
  });
  expect(nextLevel(level)).toBe('city');
  expect(canExpand(level)).toBe(false);
  expect(
    currentLevel(
      { groupby: ['side'] } as unknown as QueryFormData,
      HIERARCHIES,
    ),
  ).toBeNull();
});

test('drilling into a value shows the next level within it', () => {
  const step = pointStep(currentLevel(bar, HIERARCHIES)!, 'Prop')!;
  const drilled = applyDrill(bar, HIERARCHIES, [step]);
  expect(drilled.x_axis).toBe('city');
  expect(drilled.groupby).toEqual(['side']);
  expect(drilled.adhoc_filters).toEqual([
    expect.objectContaining({
      subject: 'segment',
      operator: 'IN',
      comparator: ['Prop'],
      clause: 'WHERE',
    }),
  ]);
  // and again, from city to client
  const second = pointStep(currentLevel(drilled, HIERARCHIES)!, 'Mumbai')!;
  const deeper = applyDrill(bar, HIERARCHIES, [step, second]);
  expect(deeper.x_axis).toBe('client');
  expect(deeper.adhoc_filters).toHaveLength(2);
  expect(breadcrumb([step, second], HIERARCHIES)).toBe(
    'Segment: Prop › City: Mumbai',
  );
  // the last level has nowhere to go
  expect(pointStep(currentLevel(deeper, HIERARCHIES)!, 'X')).toBeNull();
});

test('next level and expand keep every value', () => {
  const level = currentLevel(pivot, HIERARCHIES)!;
  const next = {
    kind: 'next' as const,
    hierarchy: 'client',
    from: 'segment',
    to: 'city',
  };
  expect(applyDrill(pivot, HIERARCHIES, [next]).groupbyRows).toEqual([
    'side',
    'city',
  ]);
  const expand = { ...next, kind: 'expand' as const };
  const expanded = applyDrill(pivot, HIERARCHIES, [expand]);
  expect(expanded.groupbyRows).toEqual(['side', 'segment', 'city']);
  expect(expanded.adhoc_filters).toEqual([]);
  expect(canExpand(level)).toBe(true);
  // after expanding, the deepest shown level is the one to drill from
  expect(currentLevel(expanded, HIERARCHIES)!.column).toBe('city');
});

test('steps that no longer fit the chart are ignored', () => {
  const stale = {
    kind: 'next' as const,
    hierarchy: 'client',
    from: 'city',
    to: 'client',
  };
  expect(applyDrill(bar, HIERARCHIES, [stale])).toBe(bar);
});
