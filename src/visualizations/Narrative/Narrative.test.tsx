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
import { ChartProps, QueryFormData } from '@superset-ui/core';
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import Narrative from './Narrative';
import buildQuery from './buildQuery';
import transformProps from './transformProps';

const formData: QueryFormData = {
  datasource: '32__table',
  viz_type: 'mdp_narrative',
  x_axis: 'trade_date',
  time_grain_sqla: 'P1M',
  metrics: ['turnover'],
  groupby: ['city'],
  slice_name: 'Monthly turnover',
};
const ENDPOINT = 'glob:*/api/v1/narrative/';

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('queries the metric by the x-axis and one breakdown', () => {
  const [query] = buildQuery({
    ...formData,
    groupby: ['city', 'sector'],
  }).queries;
  expect(query.metrics).toEqual(['turnover']);
  expect(query.columns).toHaveLength(2);
  expect(query.columns?.[1]).toBe('city');
  const [noAxis] = buildQuery({ ...formData, x_axis: undefined }).queries;
  expect(noAxis.columns).toEqual(['city']);
});

test('names the fields as people know them', () => {
  const props = transformProps({
    formData,
    rawFormData: formData,
    width: 400,
    height: 300,
    datasource: { verboseMap: { turnover: 'Turnover', city: 'City' } },
    queriesData: [{ rowcount: 12 }],
  } as unknown as ChartProps);
  expect(props).toMatchObject({
    metrics: ['turnover'],
    x: 'trade_date',
    dimension: 'city',
    labels: { turnover: 'Turnover', city: 'City', trade_date: 'trade_date' },
    title: 'Monthly turnover',
    useAi: true,
    rowCount: 12,
  });
});

const props = () =>
  transformProps({
    formData,
    rawFormData: formData,
    width: 400,
    height: 300,
    datasource: { verboseMap: {} },
    queriesData: [{ rowcount: 3 }],
  } as unknown as ChartProps);

test('shows the AI narrative and says where it came from', async () => {
  fetchMock.post(ENDPOINT, {
    text: 'Turnover grew 60%, led by Mumbai.',
    source: 'model',
  });
  render(<Narrative {...props()} />);
  expect(
    await screen.findByText('Turnover grew 60%, led by Mumbai.'),
  ).toBeInTheDocument();
  expect(screen.getByText(/Written by AI/)).toBeInTheDocument();
  const body = JSON.parse(
    fetchMock.callHistory.lastCall(ENDPOINT)?.options.body as string,
  );
  expect(body).toMatchObject({
    metrics: ['turnover'],
    x: 'trade_date',
    dimension: 'city',
    use_ai: true,
    title: 'Monthly turnover',
  });
  expect(body.query_context.queries[0].metrics).toEqual(['turnover']);
  expect(body.query_context.force).toBe(false);
});

test('statistics text, and writing again forces a fresh query', async () => {
  fetchMock.post(ENDPOINT, {
    text: 'Turnover totals 750.',
    source: 'statistics',
  });
  render(<Narrative {...props()} />);
  expect(await screen.findByText('Turnover totals 750.')).toBeInTheDocument();
  expect(screen.getByText(/Summary worked out/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Write again' }));
  await screen.findByText('Turnover totals 750.');
  const body = JSON.parse(
    fetchMock.callHistory.lastCall(ENDPOINT)?.options.body as string,
  );
  expect(body.query_context.force).toBe(true);
});

test('shows the server’s reason when it fails', async () => {
  fetchMock.post(ENDPOINT, { status: 403, body: { message: 'Forbidden' } });
  render(<Narrative {...props()} />);
  expect(await screen.findByText('Forbidden')).toBeInTheDocument();
});
