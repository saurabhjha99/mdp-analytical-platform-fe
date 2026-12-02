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
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import {
  ColumnProfilePanel,
  ColumnQuality,
  formatValue,
  percent,
} from './ColumnProfile';
import { ColumnProfile, ColumnStats } from './types';

const stats: ColumnStats = {
  name: 'state',
  type: 'STRING',
  count: 1000,
  valid: 488,
  empty: 5,
  nulls: 507,
  distinct: 16,
  min: 'BC',
  max: 'Victoria',
  mean: null,
};

const scope = { sample: true, sample_rows: 1000 };

test('percent rounds, and marks tiny and almost-full shares', () => {
  expect(percent(507, 1000)).toBe('51%');
  expect(percent(1, 1000)).toBe('<1%');
  expect(percent(999, 1000)).toBe('>99%');
  expect(percent(0, 1000)).toBe('0%');
  expect(percent(5, 0)).toBe('0%');
});

test('formatValue marks nulls and blanks and rounds numbers', () => {
  expect(formatValue(null)).toBe('(null)');
  expect(formatValue('')).toBe('(blank)');
  expect(formatValue(1.234567)).toBe('1.2346');
  expect(formatValue(true)).toBe('true');
});

test('column quality shows valid, empty and null shares', async () => {
  render(<ColumnQuality stats={stats} />);
  expect(screen.getByText('49% valid · 16 distinct')).toBeInTheDocument();
  userEvent.hover(screen.getByText('49% valid · 16 distinct'));
  expect(await screen.findByText('Null: 507 (51%)')).toBeInTheDocument();
  expect(screen.getByText('Empty: 5 (<1%)')).toBeInTheDocument();
});

test('profile of a text column lists statistics and top values', () => {
  const profile: ColumnProfile = {
    ...stats,
    ...scope,
    unique: 2,
    top_values: [
      { value: null, count: 507 },
      { value: 'CA', count: 120 },
    ],
    histogram: null,
  };
  render(
    <ColumnProfilePanel
      column="state"
      profile={profile}
      loading={false}
      error={null}
    />,
  );
  expect(screen.getByText('Column statistics: state')).toBeInTheDocument();
  // Null count in the statistics and as the top value.
  expect(screen.getAllByText('507 (51%)')).toHaveLength(2);
  expect(screen.getByText('Victoria')).toBeInTheDocument();
  expect(screen.queryByText('Mean')).not.toBeInTheDocument();
  expect(
    screen.getByText('Value distribution (top 2 of 16 values)'),
  ).toBeInTheDocument();
  expect(screen.getByText('(null)')).toBeInTheDocument();
  expect(screen.getByText('120 (12%)')).toBeInTheDocument();
});

test('profile of a number column shows the mean and value ranges', () => {
  const profile: ColumnProfile = {
    ...scope,
    name: 'sales',
    type: 'FLOAT',
    count: 4,
    valid: 4,
    empty: 0,
    nulls: 0,
    distinct: 4,
    min: 0,
    max: 20,
    mean: 7.5,
    unique: 4,
    top_values: [],
    histogram: [
      { start: 0, end: 10, count: 3 },
      { start: 10, end: 20, count: 1 },
    ],
  };
  render(
    <ColumnProfilePanel
      column="sales"
      profile={profile}
      loading={false}
      error={null}
    />,
  );
  expect(screen.getByText('7.5')).toBeInTheDocument();
  expect(screen.getByText('Value distribution (ranges)')).toBeInTheDocument();
  expect(screen.getByText('0 – 10')).toBeInTheDocument();
  expect(screen.getByText('3 (75%)')).toBeInTheDocument();
});

test('an error replaces the profile', () => {
  render(
    <ColumnProfilePanel
      column="sales"
      profile={null}
      loading={false}
      error="Column 'sales' doesn't exist at this step."
    />,
  );
  expect(
    screen.getByText("Column 'sales' doesn't exist at this step."),
  ).toBeInTheDocument();
});
