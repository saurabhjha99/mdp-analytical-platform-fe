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
import { DataMaskStateWithId } from '@superset-ui/core';
import { applyDynamicMetrics } from 'src/dashboard/util/charts/dynamicMetric';
import DynamicMetricPlugin from './DynamicMetricPlugin';
import { DynamicMetricProps } from './types';

const control = {
  id: 'CHART_CUSTOMIZATION-measure',
  filterType: 'chart_customization_dynamic_metric',
  targets: [{ datasetId: 27 }],
  controlValues: { metricChoices: ['turnover', 'orders'] },
  chartsInScope: [1, 2, 3],
};
const chose = (metric: string | null) =>
  ({
    [control.id]: {
      id: control.id,
      filterState: { value: metric ? [metric] : null },
    },
  }) as unknown as DataMaskStateWithId;

test('replaces the first measure of charts in scope on the dataset', () => {
  const chart = {
    id: 1,
    form_data: { datasource: '27__table', metrics: ['brokerage', 'stt'] },
  };
  expect(applyDynamicMetrics([control], chart, chose('orders'))).toEqual({
    metrics: ['orders', 'stt'],
  });
  // A single-measure chart (Big Number, pie).
  expect(
    applyDynamicMetrics(
      [control],
      { id: 2, form_data: { datasource: '27__table', metric: 'brokerage' } },
      chose('turnover'),
    ),
  ).toEqual({ metric: 'turnover' });
});

test('leaves charts alone outside scope, on other datasets, or with no choice', () => {
  const formData = { datasource: '27__table', metrics: ['brokerage'] };
  expect(
    applyDynamicMetrics(
      [control],
      { id: 9, form_data: formData },
      chose('orders'),
    ),
  ).toEqual({});
  expect(
    applyDynamicMetrics(
      [control],
      { id: 1, form_data: { ...formData, datasource: '6__table' } },
      chose('orders'),
    ),
  ).toEqual({});
  expect(
    applyDynamicMetrics([control], { id: 1, form_data: formData }, chose(null)),
  ).toEqual({});
  // Only the measures the editors allowed.
  expect(
    applyDynamicMetrics(
      [control],
      { id: 1, form_data: formData },
      chose('secret_margin'),
    ),
  ).toEqual({});
});

const props = (overrides: Partial<DynamicMetricProps> = {}) =>
  ({
    formData: {
      datasource: '27__table',
      viz_type: 'chart_customization_dynamic_metric',
      nativeFilterId: control.id,
      metricChoices: ['turnover', 'orders'],
      metricLabels: { turnover: 'Turnover', orders: 'Orders' },
    },
    filterState: {},
    height: 40,
    width: 300,
    setDataMask: jest.fn(),
    ...overrides,
  }) as DynamicMetricProps;

test('viewers choose a measure by its name', async () => {
  const p = props();
  render(<DynamicMetricPlugin {...p} />);
  await userEvent.click(screen.getByRole('combobox', { name: 'Measure' }));
  const options = await screen.findAllByText('Orders', {
    selector: '.ant-select-item-option-content',
  });
  await userEvent.click(options[options.length - 1]);
  expect(p.setDataMask).toHaveBeenLastCalledWith({
    // A change here is what re-runs the charts in scope.
    extraFormData: { custom_form_data: { mdp_metric: 'orders' } },
    filterState: { value: ['orders'], label: 'Orders' },
  });
});

test('"Clear all" goes back to each chart’s own measure', () => {
  const onClearAllComplete = jest.fn();
  const p = props({
    filterState: { value: ['orders'] },
    clearAllTrigger: true,
    onClearAllComplete,
  });
  render(<DynamicMetricPlugin {...p} />);
  expect(p.setDataMask).toHaveBeenCalledWith({
    extraFormData: {},
    filterState: { value: null },
  });
  expect(onClearAllComplete).toHaveBeenCalledWith(control.id);
});
