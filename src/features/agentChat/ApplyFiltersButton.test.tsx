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
import { Store } from 'redux';
import reducerIndex from 'spec/helpers/reducerIndex';
import {
  createStore,
  render,
  screen,
  userEvent,
} from 'spec/helpers/testing-library';
import { AgentFilter } from 'src/features/agentLog/ask';
import ApplyFiltersButton, { dataMaskFor } from './ApplyFiltersButton';

const SEGMENT: AgentFilter = {
  filter_id: 'NATIVE_FILTER-seg',
  filter: 'Market segment',
  kind: 'select',
  value: ['F&O'],
  column: 'segment',
};

const DATE: AgentFilter = {
  filter_id: 'NATIVE_FILTER-date',
  filter: 'Trade date',
  kind: 'time',
  value: '2026-10-01 : 2026-11-01',
};

const storeWith = (ids: string[]): Store =>
  createStore(
    {
      nativeFilters: {
        filters: Object.fromEntries(ids.map(id => [id, { id }])),
      },
      dataMask: {},
    },
    reducerIndex,
  );

test('builds the data masks the filters themselves would set', () => {
  expect(dataMaskFor(SEGMENT)).toEqual({
    extraFormData: { filters: [{ col: 'segment', op: 'IN', val: ['F&O'] }] },
    filterState: { value: ['F&O'], label: 'F&O' },
  });
  expect(dataMaskFor(DATE)).toEqual({
    extraFormData: { time_range: '2026-10-01 : 2026-11-01' },
    filterState: { value: '2026-10-01 : 2026-11-01' },
  });
  expect(dataMaskFor({ ...DATE, value: null })).toEqual({
    extraFormData: {},
    filterState: { value: undefined },
  });
  expect(dataMaskFor({ ...SEGMENT, value: [] }).filterState?.value).toBeNull();
});

test('applies the proposal to the dashboard only when pressed', async () => {
  const store = storeWith([SEGMENT.filter_id, DATE.filter_id]);
  render(<ApplyFiltersButton filters={[SEGMENT, DATE]} />, { store });
  expect(screen.getByText('Market segment')).toBeInTheDocument();
  expect(screen.getByText(/2026-10-01 : 2026-11-01/)).toBeInTheDocument();
  expect(store.getState().dataMask[SEGMENT.filter_id]).toBeUndefined();

  await userEvent.click(
    screen.getByRole('button', { name: 'Apply to dashboard' }),
  );

  const masks = store.getState().dataMask;
  expect(masks[SEGMENT.filter_id].filterState.value).toEqual(['F&O']);
  expect(masks[DATE.filter_id].extraFormData).toEqual({
    time_range: '2026-10-01 : 2026-11-01',
  });
  expect(
    screen.getByRole('button', { name: 'Applied to dashboard' }),
  ).toBeDisabled();
});

test('skips filters that are no longer on the dashboard', () => {
  render(<ApplyFiltersButton filters={[SEGMENT]} />, {
    store: storeWith(['NATIVE_FILTER-other']),
  });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
