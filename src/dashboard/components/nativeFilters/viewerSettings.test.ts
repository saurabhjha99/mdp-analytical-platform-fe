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
import { DataMaskStateWithId } from '@superset-ui/core';
import {
  enforceViewerDefaults,
  isFixedForViewers,
  isHiddenFromViewers,
  isLockedForViewers,
  isOnlyOnItsTabs,
} from './viewerSettings';

const filters = {
  'NATIVE_FILTER-locked': {
    id: 'NATIVE_FILTER-locked',
    controlValues: { mdpLockedForViewers: true },
    defaultDataMask: {
      filterState: { value: ['Cash'] },
      extraFormData: { filters: [{ col: 'segment', op: 'IN', val: ['Cash'] }] },
    },
  },
  'NATIVE_FILTER-hidden': {
    id: 'NATIVE_FILTER-hidden',
    controlValues: { mdpHiddenFromViewers: true },
    defaultDataMask: {},
  },
  'NATIVE_FILTER-free': {
    id: 'NATIVE_FILTER-free',
    controlValues: { mdpOnlyOnItsTabs: true },
    defaultDataMask: {},
  },
};

test('reads the viewer settings of a filter', () => {
  expect(isLockedForViewers(filters['NATIVE_FILTER-locked'])).toBe(true);
  expect(isHiddenFromViewers(filters['NATIVE_FILTER-hidden'])).toBe(true);
  expect(isOnlyOnItsTabs(filters['NATIVE_FILTER-free'])).toBe(true);
  expect(isFixedForViewers(filters['NATIVE_FILTER-free'])).toBe(false);
  expect(isFixedForViewers({ controlValues: null })).toBe(false);
});

test("viewers get the editors' values for locked and hidden filters", () => {
  const fromLink = {
    'NATIVE_FILTER-locked': {
      id: 'NATIVE_FILTER-locked',
      filterState: { value: ['F&O'] },
      extraFormData: { filters: [{ col: 'segment', op: 'IN', val: ['F&O'] }] },
    },
    'NATIVE_FILTER-hidden': {
      id: 'NATIVE_FILTER-hidden',
      filterState: { value: ['x'] },
      extraFormData: { filters: [{ col: 'desk', op: 'IN', val: ['x'] }] },
    },
    'NATIVE_FILTER-free': {
      id: 'NATIVE_FILTER-free',
      filterState: { value: ['kept'] },
      extraFormData: {},
    },
  } as unknown as DataMaskStateWithId;
  const result = enforceViewerDefaults(fromLink, filters);
  expect(result['NATIVE_FILTER-locked'].filterState).toEqual({
    value: ['Cash'],
  });
  expect(result['NATIVE_FILTER-locked'].extraFormData).toEqual({
    filters: [{ col: 'segment', op: 'IN', val: ['Cash'] }],
  });
  expect(result['NATIVE_FILTER-hidden'].extraFormData).toEqual({});
  // Filters viewers may change keep their value.
  expect(result['NATIVE_FILTER-free'].filterState).toEqual({ value: ['kept'] });
  // Nothing to enforce, nothing changed.
  expect(enforceViewerDefaults(fromLink, {})).toBe(fromLink);
});
