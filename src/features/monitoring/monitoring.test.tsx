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
import Monitoring, { seconds } from 'src/pages/Monitoring';
import { MonitoringSummary } from './api';

const BASE = 'glob:*/api/v1/monitoring';

const summary: MonitoringSummary = {
  days: 7,
  since: '2026-11-30T12:00:00',
  kpis: {
    chart_loads: 120,
    failed_chart_loads: 2,
    failed_queries: 1,
    failed_reports: 0,
    failed_refreshes: 1,
    typical_chart_ms: 850,
    p90_chart_ms: 4200,
  },
  cache: {
    data_cache: 'RedisCache',
    metadata_cache: 'RedisCache',
    data_cache_answers: true,
    hit_rate: 0.4,
    hits: 47,
    loads: 118,
  },
  slow_dashboards: [
    {
      id: 11,
      name: 'Trading Desk Overview',
      url: '/superset/dashboard/11/',
      loads: 60,
      failures: 2,
      typical_ms: 1200,
      p90_ms: 6000,
    },
  ],
  slow_charts: [
    {
      id: 163,
      name: 'Deleted chart 163',
      url: null,
      loads: 1,
      failures: 0,
      typical_ms: 3500,
      p90_ms: 3500,
    },
  ],
  failures: [
    {
      kind: 'chart',
      when: '2026-12-04T10:00:00',
      what: 'Chart: Turnover',
      error: 'Timeout',
      url: '/explore/?slice_id=7',
      user: 'admin',
    },
    {
      kind: 'refresh',
      when: '2026-12-04T09:00:00',
      what: 'Refresh of cm_trades',
      error: 'disk full',
      url: '/datarefresh/list/',
      user: null,
    },
  ],
  daily: [],
  sampled: false,
};

const alertSettings = {
  enabled: false,
  emails: [],
  webhook_url: '',
  kinds: ['chart', 'query', 'report', 'refresh'],
  kinds_available: {
    chart: 'Chart loads',
    query: 'SQL Lab queries',
    report: 'Reports and alerts',
    refresh: 'Data refreshes',
  },
};

beforeEach(() => {
  fetchMock.clearHistory().removeRoutes();
  fetchMock.get(`${BASE}/?days=7`, { result: summary });
  fetchMock.get(`${BASE}/alerts`, { result: alertSettings });
});

test('formats load times in seconds', () => {
  expect(seconds(850)).toBe('0.9 s');
  expect(seconds(42000)).toBe('42 s');
  expect(seconds(null)).toBe('—');
  expect(seconds(undefined)).toBe('—');
});

test('shows failures, slowness and caching', async () => {
  render(<Monitoring />, { useRedux: true, useRouter: true });
  expect(await screen.findByText('Trading Desk Overview')).toBeInTheDocument();
  const kpis = screen.getAllByTestId('monitoring-kpi');
  expect(within(kpis[1]).getByText('2')).toBeInTheDocument();
  expect(within(kpis[6]).getByText('40%')).toBeInTheDocument();
  expect(screen.getByText('Answering')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Chart: Turnover' })).toHaveAttribute(
    'href',
    '/explore/?slice_id=7',
  );
  expect(screen.getByText('disk full')).toBeInTheDocument();
  // Something deleted since is named, without a broken link.
  expect(screen.getByText('Deleted chart 163')).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Deleted chart 163' }),
  ).not.toBeInTheDocument();
});

test('filters failures by kind', async () => {
  render(<Monitoring />, { useRedux: true, useRouter: true });
  await screen.findByText('Refresh of cm_trades');
  await userEvent.click(
    screen.getByRole('combobox', { name: 'Kind of failure' }),
  );
  const options = await screen.findAllByText('Data refresh', {
    selector: '.ant-select-item-option-content',
  });
  await userEvent.click(options[0]);
  await waitFor(() =>
    expect(screen.queryByText('Chart: Turnover')).not.toBeInTheDocument(),
  );
  expect(screen.getByText('Refresh of cm_trades')).toBeInTheDocument();
});

test('saves where alerts go', async () => {
  fetchMock.put(`${BASE}/alerts`, (call: { options: { body?: unknown } }) => ({
    result: JSON.parse(String(call.options.body)),
  }));
  render(<Monitoring />, { useRedux: true, useRouter: true });
  await userEvent.click(
    await screen.findByRole('switch', { name: 'Send failure alerts' }),
  );
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Email addresses' }),
    'ops@example.com, desk@example.com',
  );
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'SQL Lab queries' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  const puts = () =>
    fetchMock.callHistory
      .calls(`${BASE}/alerts`)
      .filter(c => c.options.method === 'put');
  await waitFor(() => expect(puts()).toHaveLength(1));
  const [call] = puts();
  expect(JSON.parse(String(call.options.body))).toEqual({
    enabled: true,
    emails: ['ops@example.com', 'desk@example.com'],
    webhook_url: '',
    kinds: ['chart', 'report', 'refresh'],
  });
});
