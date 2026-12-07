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
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import buildQuery from './buildQuery';
import TopNFilterPlugin from './TopNFilterPlugin';
import { PluginFilterTopNProps, PluginFilterTopNQueryFormData } from './types';

const formData = {
  datasource: '27__table',
  viz_type: 'filter_topn',
  groupby: ['client_name'],
  rankMetric: 'turnover',
  topN: 3,
  topDirection: 'top',
  nativeFilterId: 'NATIVE_FILTER-top',
} as unknown as PluginFilterTopNQueryFormData;

test('asks for the column ranked by the metric, N rows', () => {
  const [query] = buildQuery(formData).queries;
  expect(query.columns).toEqual(['client_name']);
  expect(query.metrics).toEqual(['turnover']);
  expect(query.orderby).toEqual([['turnover', false]]);
  expect(query.row_limit).toBe(3);
  // A viewer's own choice wins, within bounds.
  const [own] = buildQuery(formData, {
    ownState: { n: 5000, direction: 'bottom' },
  }).queries;
  expect(own.orderby).toEqual([['turnover', true]]);
  expect(own.row_limit).toBe(1000);
});

const props = (overrides: Partial<PluginFilterTopNProps> = {}) =>
  ({
    data: [
      { client_name: 'Acme', turnover: 30 },
      { client_name: 'Beta', turnover: 20 },
      { client_name: 'Core', turnover: 10 },
    ],
    formData,
    height: 60,
    width: 300,
    filterState: {},
    ownState: {},
    setDataMask: jest.fn(),
    setFocusedFilter: jest.fn(),
    unsetFocusedFilter: jest.fn(),
    setHoveredFilter: jest.fn(),
    unsetHoveredFilter: jest.fn(),
    setFilterActive: jest.fn(),
    ...overrides,
  }) as PluginFilterTopNProps;

test('keeps the ranked values', async () => {
  const p = props();
  render(<TopNFilterPlugin {...p} />);
  await waitFor(() =>
    expect(p.setDataMask).toHaveBeenCalledWith({
      extraFormData: {
        filters: [
          { col: 'client_name', op: 'IN', val: ['Acme', 'Beta', 'Core'] },
        ],
      },
      filterState: {
        value: ['Acme', 'Beta', 'Core'],
        label: 'Top 3 by turnover',
      },
      ownState: { n: 3, direction: 'top' },
    }),
  );
  expect(screen.getByText('3 values: Acme, Beta, Core')).toBeInTheDocument();
});

test('a viewer switches to the bottom values', async () => {
  const p = props();
  render(<TopNFilterPlugin {...p} />);
  await userEvent.click(
    screen.getByRole('combobox', { name: 'Top or bottom' }),
  );
  const options = await screen.findAllByText('Bottom', {
    selector: '.ant-select-item-option-content',
  });
  await userEvent.click(options[options.length - 1]);
  expect(p.setDataMask).toHaveBeenLastCalledWith({
    extraFormData: {},
    filterState: { value: null },
    ownState: { n: 3, direction: 'bottom', off: false },
  });
});

test('"Clear all" switches it off until turned on', async () => {
  const onClearAllComplete = jest.fn();
  const p = props({ clearAllTrigger: true, onClearAllComplete });
  render(<TopNFilterPlugin {...p} />);
  await waitFor(() =>
    expect(p.setDataMask).toHaveBeenCalledWith({
      extraFormData: {},
      filterState: { value: null },
      ownState: { n: 3, direction: 'top', off: true },
    }),
  );
  expect(onClearAllComplete).toHaveBeenCalledWith('NATIVE_FILTER-top');
});

test('when off, it offers to turn on again', async () => {
  const p = props({ ownState: { off: true } });
  render(<TopNFilterPlugin {...p} />);
  expect(screen.getByText('Off')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Turn on' }));
  expect(p.setDataMask).toHaveBeenLastCalledWith(
    expect.objectContaining({
      ownState: { n: 3, direction: 'top', off: false },
    }),
  );
});

test('says what is missing without a metric', () => {
  render(
    <TopNFilterPlugin
      {...props({
        formData: { ...formData, rankMetric: undefined },
      })}
    />,
  );
  expect(
    screen.getByText('Choose the metric to rank by in the filter’s settings.'),
  ).toBeInTheDocument();
});
