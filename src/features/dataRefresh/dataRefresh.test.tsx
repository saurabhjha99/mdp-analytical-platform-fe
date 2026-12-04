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
import {
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from 'spec/helpers/testing-library';
import DataRefresh from 'src/pages/DataRefresh';
import { RefreshOverview, RefreshPolicy } from './api';
import PolicyForm, { inheritedSettings, timeZones } from './PolicyForm';

const BASE = 'glob:*/api/v1/data_refresh';

const policy: RefreshPolicy = {
  uuid: 'p-1',
  scope: 'dataset',
  dataset: { id: 27, name: 'cm_trades', schema: null },
  database: { id: 3, name: 'Trading' },
  enabled: true,
  settings: { keep_days: 400 },
  date_column: 'trade_date',
  detect_changes_column: 'trade_time',
  next_run_on: '2026-12-05T02:00:00',
  last_run_on: '2026-12-04T02:00:00',
  last_run: {
    uuid: 'r-1',
    trigger: 'schedule',
    status: 'failed',
    started_on: '2026-12-04T02:00:00',
    ended_on: '2026-12-04T02:01:00',
    window_start: '2026-12-02',
    window_end: '2026-12-04',
    days_loaded: 1,
    days_skipped: 0,
    days_dropped: 0,
    rows: 120,
    error: 'disk full',
  },
  kept_days: 400,
  effective: {
    schedule: '15 3 * * *',
    timezone: 'Asia/Kolkata',
    keep_days: 400,
    refresh_days: 5,
    complete_days_only: false,
    destination: 'database',
    destination_options: { database_id: 4, table: 'cm_trades_copy' },
    date_column: 'trade_date',
    detect_changes_column: 'trade_time',
  },
  copy_dataset: { id: 90, name: 'cm_trades_copy', url: '/explore/?id=90' },
};

const connectionDefaults: RefreshPolicy = {
  uuid: 'd-1',
  scope: 'database',
  dataset: null,
  database: { id: 3, name: 'Trading' },
  enabled: true,
  settings: { schedule: '15 3 * * *', refresh_days: 5 },
  date_column: null,
  detect_changes_column: null,
  next_run_on: null,
  last_run_on: null,
  last_run: null,
  kept_days: 0,
};

const overview: RefreshOverview = {
  policies: [policy],
  defaults: [connectionDefaults],
  built_in: {
    schedule: '0 2 * * *',
    timezone: 'UTC',
    keep_days: 730,
    refresh_days: 3,
    complete_days_only: false,
    destination: 'database',
    destination_options: {},
  },
  destinations: [
    {
      name: 'database',
      label: 'Table in a connected database',
      options: [
        {
          name: 'database_id',
          label: 'Database',
          kind: 'database',
          required: true,
          description: '',
        },
        {
          name: 'table',
          label: 'Table',
          kind: 'text',
          required: true,
          description: '',
        },
      ],
    },
  ],
  databases: [
    { id: 3, name: 'Trading', allow_dml: false },
    { id: 4, name: 'Write-back', allow_dml: true },
  ],
};

beforeEach(() => {
  fetchMock.clearHistory().removeRoutes();
});

test('a dataset inherits its connection defaults over the built-in ones', () => {
  expect(inheritedSettings(overview, 3, 'dataset')).toMatchObject({
    schedule: '15 3 * * *',
    refresh_days: 5,
    keep_days: 730,
    timezone: 'UTC',
  });
  expect(inheritedSettings(overview, 3, 'database').schedule).toBe('0 2 * * *');
  expect(inheritedSettings(overview, 99, 'dataset').refresh_days).toBe(3);
});

test('lists refreshed datasets and connection defaults', async () => {
  fetchMock.get(`${BASE}/`, { result: overview });
  render(<DataRefresh />, { useRedux: true, useRouter: true });
  expect(await screen.findByText('cm_trades')).toBeInTheDocument();
  expect(screen.getByText('Failed')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'cm_trades_copy' })).toHaveAttribute(
    'href',
    '/explore/?id=90',
  );
  expect(
    screen.getAllByText(
      'Keeps 400 days, reloads the last 5 · 15 3 * * * (Asia/Kolkata)',
    ),
  ).toHaveLength(1);
  expect(
    screen.getByRole('heading', { name: 'Connection defaults' }),
  ).toBeInTheDocument();
  expect(screen.getAllByText('Trading').length).toBeGreaterThan(0);
});

test('refreshes now, or reloads the whole history', async () => {
  fetchMock.get(`${BASE}/`, { result: overview });
  fetchMock.post(`${BASE}/p-1/run`, { message: 'running' });
  render(<DataRefresh />, { useRedux: true, useRouter: true });
  await screen.findByText('cm_trades');
  await userEvent.click(screen.getByRole('button', { name: 'Refresh now' }));
  await userEvent.click(
    screen.getByRole('button', { name: 'Reload all history' }),
  );
  await waitFor(() =>
    expect(fetchMock.callHistory.calls(`${BASE}/p-1/run`)).toHaveLength(2),
  );
  const bodies = fetchMock.callHistory
    .calls(`${BASE}/p-1/run`)
    .map(call => JSON.parse(String(call.options.body)));
  expect(bodies).toEqual([{ full: false }, { full: true }]);
});

test('saves only what the policy sets, inheriting the rest', async () => {
  fetchMock.get(`${BASE}/dataset/27`, {
    result: {
      id: 27,
      name: 'cm_trades',
      database: { id: 3, name: 'Trading' },
      columns: [
        { name: 'trade_date', type: 'DATE', is_dttm: true },
        { name: 'trade_time', type: 'DATETIME', is_dttm: true },
        { name: 'desk', type: 'TEXT', is_dttm: false },
      ],
      suggested_table: 'cm_trades_copy',
    },
  });
  const onSave = jest.fn();
  render(
    <PolicyForm
      overview={overview}
      scope="dataset"
      policy={policy}
      saving={false}
      onSave={onSave}
      onCancel={jest.fn()}
    />,
    { useRedux: true },
  );
  const dialog = await screen.findByRole('dialog');
  expect(
    within(dialog).getByPlaceholderText('Inherited: 15 3 * * *'),
  ).toBeInTheDocument();
  expect(
    within(dialog).getByPlaceholderText('Inherited: cm_trades_copy'),
  ).toBeInTheDocument();
  await userEvent.type(
    within(dialog).getByRole('textbox', { name: 'Schedule' }),
    '0 6 * * *',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      enabled: true,
      schedule: '0 6 * * *',
      keep_days: 400,
      refresh_days: null,
      timezone: null,
      destination_options: null,
      date_column: 'trade_date',
      detect_changes_column: 'trade_time',
    }),
  );
  expect(onSave.mock.calls[0][0]).not.toHaveProperty('dataset_id');
});

test('offers current time zone names, and the ones already chosen', () => {
  const intl = Intl as unknown as { supportedValuesOf?: unknown };
  const original = intl.supportedValuesOf;
  intl.supportedValuesOf = () => ['Asia/Calcutta', 'Europe/London'];
  try {
    expect(timeZones('Mars/Base', null)).toEqual([
      'Asia/Kolkata',
      'Europe/London',
      'Mars/Base',
      'UTC',
    ]);
  } finally {
    intl.supportedValuesOf = original;
  }
});
