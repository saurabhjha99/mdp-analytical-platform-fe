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
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import KeyInfluencers from './KeyInfluencers';
import { InsightProps } from '../insights/transformProps';

const props: InsightProps = {
  formData: { datasource: '32__table', viz_type: 'mdp_key_influencers' },
  width: 900,
  height: 400,
  metric: 'rejection_rate',
  metricLabel: 'rejection_rate',
  dimensions: ['city', 'side'],
  labels: { rejection_rate: 'Rejection rate', city: 'City' },
  total: 0.18,
  format: v => (v === null ? '–' : v.toFixed(2)),
  minRows: 4,
  percent: false,
};
const ENDPOINT = 'glob:*/api/v1/insights/influencers';

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('lists what raises and what lowers the measure', async () => {
  fetchMock.post(ENDPOINT, {
    overall: 0.18,
    rows: 17,
    increase: [
      {
        dimension: 'city',
        value: 'Mumbai',
        metric: 0.5,
        rows: 4,
        lift: 1.8,
        text: 'When City is Mumbai, Rejection rate is 2.8x the overall (0.50 vs 0.18).',
      },
    ],
    decrease: [
      {
        dimension: 'city',
        value: 'Pune',
        metric: 0,
        rows: 8,
        lift: -1,
        text: 'When City is Pune, Rejection rate is 100% below the overall (0 vs 0.18).',
      },
    ],
  });
  render(<KeyInfluencers {...props} />);
  expect(await screen.findByText(/City is Mumbai/)).toBeInTheDocument();
  expect(screen.getByText('Overall 0.18 · 17 rows')).toBeInTheDocument();
  await userEvent.click(screen.getByText('What lowers Rejection rate'));
  expect(screen.getByText(/City is Pune/)).toBeInTheDocument();
  const body = JSON.parse(
    fetchMock.callHistory.lastCall(ENDPOINT)?.options.body as string,
  );
  expect(body).toMatchObject({
    metric: 'rejection_rate',
    dimensions: ['city', 'side'],
    min_rows: 4,
    labels: { city: 'City' },
  });
});

test('asks for dimensions first', () => {
  render(<KeyInfluencers {...props} dimensions={[]} />);
  expect(
    screen.getByText('Choose dimensions to explain by.'),
  ).toBeInTheDocument();
});
