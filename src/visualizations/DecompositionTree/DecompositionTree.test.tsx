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
import { QueryFormData } from '@superset-ui/core';
import {
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from 'spec/helpers/testing-library';
import DecompositionTree from './DecompositionTree';
import { InsightProps } from '../insights/transformProps';

const formData: QueryFormData = {
  datasource: '32__table',
  viz_type: 'mdp_decomposition_tree',
  metric: 'turnover',
  groupby: ['city', 'side'],
};
const props: InsightProps = {
  formData,
  width: 900,
  height: 400,
  metric: 'turnover',
  metricLabel: 'turnover',
  dimensions: ['city', 'side'],
  labels: { turnover: 'Turnover', city: 'City', side: 'Side' },
  total: 725,
  format: v => (v === null ? '–' : String(v)),
  minRows: 30,
  percent: false,
};
const ENDPOINT = 'glob:*/api/v1/insights/decomposition';
const body = () =>
  JSON.parse(fetchMock.callHistory.lastCall(ENDPOINT)?.options.body as string);

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('starts at the total and breaks it down by a chosen dimension', async () => {
  fetchMock.post(ENDPOINT, {
    dimension: 'city',
    total: 725,
    items: [
      { value: 'Mumbai', metric: 400 },
      { value: 'Pune', metric: 280 },
      { value: null, metric: 5 },
    ],
  });
  render(<DecompositionTree {...props} />);
  expect(screen.getByText('725')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Break down' }));
  await userEvent.click(await screen.findByText('City'));
  const level = await screen.findByTestId('dt-level-0');
  expect(within(level).getByText('Mumbai')).toBeInTheDocument();
  expect(within(level).getByText('(empty)')).toBeInTheDocument();
  expect(body()).toMatchObject({
    dimension: 'city',
    path: [],
    metric: 'turnover',
  });
  expect(body().query_context.queries[0].metrics).toEqual(['turnover']);
});

test('the next level follows the selected node; highest value picks the dimension', async () => {
  fetchMock.post(ENDPOINT, {
    dimension: 'city',
    total: 725,
    items: [{ value: 'Pune', metric: 280 }],
  });
  render(<DecompositionTree {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'Break down' }));
  await userEvent.click(await screen.findByText('City'));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Pune 280' }),
  );
  fetchMock.removeRoutes();
  fetchMock.post(ENDPOINT, {
    dimension: 'side',
    total: 280,
    items: [{ value: 'Buy', metric: 200 }],
  });
  const breakDown = screen.getAllByRole('button', { name: 'Break down' });
  await userEvent.click(breakDown[breakDown.length - 1]);
  await userEvent.click(await screen.findByText('Highest value'));
  expect(await screen.findByText('Buy')).toBeInTheDocument();
  expect(screen.getByText(/highest value/)).toBeInTheDocument();
  expect(body()).toMatchObject({
    dimension: null,
    candidates: ['side'],
    path: [{ column: 'city', value: 'Pune' }],
  });
  await userEvent.click(
    screen.getAllByRole('button', { name: 'Remove level' })[0],
  );
  await waitFor(() =>
    expect(screen.queryByText('Pune')).not.toBeInTheDocument(),
  );
});

test('shows why a level failed', async () => {
  fetchMock.post(ENDPOINT, { status: 403, body: { message: 'Forbidden' } });
  render(<DecompositionTree {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'Break down' }));
  await userEvent.click(await screen.findByText('Side'));
  expect(await screen.findByText('Forbidden')).toBeInTheDocument();
});
