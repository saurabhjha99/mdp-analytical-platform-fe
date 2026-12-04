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
import fetchMock from 'fetch-mock';
import { act } from 'react';
import { DataMaskStateWithId, Filters } from '@superset-ui/core';
import {
  createStore,
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import reducerIndex from 'spec/helpers/reducerIndex';
import ResetFiltersButton from './ResetFiltersButton';
import {
  crossFilterIds,
  defaultMasks,
  keptMask,
  showsDefaults,
} from './filters';
import { setPersistentFilterStatus } from './usePersistentFilters';

const FILTERS = {
  'NATIVE_FILTER-desk': {
    id: 'NATIVE_FILTER-desk',
    type: 'NATIVE_FILTER',
    defaultDataMask: {
      filterState: { value: ['Rates'] },
      extraFormData: { filters: [{ col: 'desk', op: 'IN', val: ['Rates'] }] },
    },
  },
  'NATIVE_FILTER-date': {
    id: 'NATIVE_FILTER-date',
    type: 'NATIVE_FILTER',
    defaultDataMask: { filterState: {} },
  },
  'NATIVE_FILTER_DIVIDER-1': { id: 'NATIVE_FILTER_DIVIDER-1', type: 'DIVIDER' },
  'CHART_CUSTOMIZATION-1': {
    id: 'CHART_CUSTOMIZATION-1',
    type: 'CHART_CUSTOMIZATION',
  },
} as unknown as Filters;

const AT_DEFAULTS = {
  'NATIVE_FILTER-desk': {
    id: 'NATIVE_FILTER-desk',
    filterState: { value: ['Rates'] },
    extraFormData: { filters: [{ col: 'desk', op: 'IN', val: ['Rates'] }] },
    ownState: { search: 'r' },
  },
  'NATIVE_FILTER-date': {
    id: 'NATIVE_FILTER-date',
    filterState: { value: [null, null] },
  },
  'CHART_CUSTOMIZATION-1': { id: 'CHART_CUSTOMIZATION-1', filterState: {} },
  '12': { id: '12', extraFormData: {} },
} as unknown as DataMaskStateWithId;

const CHANGED = {
  ...AT_DEFAULTS,
  'NATIVE_FILTER-desk': {
    id: 'NATIVE_FILTER-desk',
    filterState: { value: ['FX'] },
    extraFormData: { filters: [{ col: 'desk', op: 'IN', val: ['FX'] }] },
  },
  '12': { id: '12', extraFormData: { filters: [{ col: 'a' }] } },
} as unknown as DataMaskStateWithId;

beforeEach(() => fetchMock.clearHistory().removeRoutes());

test('keeps only the native filters, without their own state', () => {
  expect(keptMask(AT_DEFAULTS, FILTERS)).toEqual({
    'NATIVE_FILTER-desk': {
      id: 'NATIVE_FILTER-desk',
      filterState: { value: ['Rates'] },
      extraFormData: { filters: [{ col: 'desk', op: 'IN', val: ['Rates'] }] },
    },
    'NATIVE_FILTER-date': {
      id: 'NATIVE_FILTER-date',
      filterState: { value: [null, null] },
      extraFormData: {},
    },
  });
});

test('tells defaults from changed values', () => {
  expect(showsDefaults(AT_DEFAULTS, FILTERS)).toBe(true);
  expect(showsDefaults(CHANGED, FILTERS)).toBe(false);
  expect(showsDefaults({}, FILTERS)).toBe(false);
});

test('lists default masks and cross-filters', () => {
  expect(defaultMasks(FILTERS).map(([id]) => id)).toEqual([
    'NATIVE_FILTER-desk',
    'NATIVE_FILTER-date',
  ]);
  expect(defaultMasks(FILTERS)[1][1]).toEqual({
    filterState: {},
    extraFormData: {},
    ownState: {},
  });
  expect(crossFilterIds(AT_DEFAULTS)).toEqual([]);
  expect(crossFilterIds(CHANGED)).toEqual(['12']);
});

test('is hidden when the dashboard does not keep filters', () => {
  setPersistentFilterStatus({ dashboardId: 7, enabled: false, saved: false });
  render(<ResetFiltersButton dashboardId={7} />, {
    useRedux: true,
    initialState: { dataMask: CHANGED, nativeFilters: { filters: FILTERS } },
  });
  expect(screen.queryByRole('button', { name: 'Reset to default' })).toBeNull();
});

test('is disabled at the defaults', () => {
  setPersistentFilterStatus({ dashboardId: 7, enabled: true, saved: false });
  render(<ResetFiltersButton dashboardId={7} />, {
    useRedux: true,
    initialState: {
      dataMask: AT_DEFAULTS,
      nativeFilters: { filters: FILTERS },
    },
  });
  expect(
    screen.getByRole('button', { name: 'Reset to default' }),
  ).toBeDisabled();
});

test('resets the filters and forgets the saved ones', async () => {
  fetchMock.delete('glob:*/api/v1/dashboard_my_filters/7', { message: 'OK' });
  act(() =>
    setPersistentFilterStatus({ dashboardId: 7, enabled: true, saved: true }),
  );
  const store = createStore(
    { dataMask: CHANGED, nativeFilters: { filters: FILTERS } },
    reducerIndex,
  );
  render(<ResetFiltersButton dashboardId={7} />, { store });
  await userEvent.click(
    screen.getByRole('button', { name: 'Reset to default' }),
  );
  const { dataMask } = store.getState() as unknown as {
    dataMask: DataMaskStateWithId;
  };
  expect(dataMask['NATIVE_FILTER-desk'].filterState).toEqual({
    value: ['Rates'],
  });
  expect(dataMask['12'].extraFormData).toEqual({});
  await waitFor(() =>
    expect(
      fetchMock.callHistory.calls('glob:*/api/v1/dashboard_my_filters/7'),
    ).toHaveLength(1),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Reset to default' }),
    ).toBeDisabled(),
  );
});
