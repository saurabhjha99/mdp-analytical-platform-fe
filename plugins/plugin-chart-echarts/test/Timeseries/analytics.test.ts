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
import { init, type SeriesOption } from 'echarts';
import { ChartDataResponseResult, DataRecord } from '@superset-ui/core';
import {
  applyAnalytics,
  errorRange,
  linearFit,
  percentile,
  statistic,
} from '../../src/Timeseries/analytics';
import transformProps from '../../src/Timeseries/transformProps';
import { DEFAULT_FORM_DATA } from '../../src/Timeseries/constants';
import {
  EchartsTimeseriesChartProps,
  EchartsTimeseriesFormData,
} from '../../src/Timeseries/types';
import { StackControlsValue } from '../../src/constants';
import { createEchartsTimeseriesTestChartProps } from '../helpers';
import { BASE_TIMESTAMP, createTestData } from './helpers';

const DAY = 86400000;

const lineSeries = (name: string, ys: number[]): SeriesOption => ({
  type: 'line',
  name,
  data: ys.map((y, i) => [BASE_TIMESTAMP + i * DAY, y]),
  itemStyle: { color: '#123456' },
});

const markData = (series: SeriesOption) =>
  ((series as { markLine?: { data?: Record<string, unknown>[] } }).markLine
    ?.data ?? []) as Record<string, unknown>[];

test('statistics of a series', () => {
  const values = [4, 1, 3, 2, 10];
  expect(statistic(values, { kind: 'average' })).toBe(4);
  expect(statistic(values, { kind: 'median' })).toBe(3);
  expect(statistic(values, { kind: 'min' })).toBe(1);
  expect(statistic(values, { kind: 'max' })).toBe(10);
  expect(statistic(values, { kind: 'constant', value: 7 })).toBe(7);
  expect(statistic([], { kind: 'average' })).toBeNull();
  expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
  expect(percentile([10, 20, 30], 90)).toBeCloseTo(28);
  expect(percentile([1, 2], 150)).toBe(2);
});

test('a least-squares trend', () => {
  const fit = linearFit([
    [0, 1],
    [1, 3],
    [2, 5],
  ]);
  expect(fit?.at(3)).toBeCloseTo(7);
  // Categories are placed by their order: two equal values, a flat trend.
  expect(
    linearFit([
      ['a', 2],
      ['b', 2],
    ])?.at(1),
  ).toBe(2);
  expect(linearFit([[0, 1]])).toBeNull();
});

test('error ranges', () => {
  expect(errorRange(100, 'percent', 10, 0)).toEqual([90, 110]);
  expect(errorRange(-100, 'percent', 10, 0)).toEqual([-110, -90]);
  expect(errorRange(5, 'fixed', 2, 0)).toEqual([3, 7]);
  expect(errorRange(5, 'stddev', 2, 1.5)).toEqual([2, 8]);
  expect(errorRange(5, 'none', 2, 1.5)).toBeNull();
});

test('reference lines go on the series they describe', () => {
  const [revenue, cost, forecast] = applyAnalytics(
    [
      lineSeries('Revenue', [1, 2, 3, 6]),
      lineSeries('Cost', [5, 5, 5, 5]),
      lineSeries('Revenue__yhat', [7, 8]),
    ],
    {
      lines: [
        { kind: 'average' },
        { kind: 'max', series: 'Revenue', label: 'Peak' },
      ],
    },
    { isHorizontal: false, formatValue: v => `${v}`, errorBarsAllowed: true },
  );
  expect(markData(revenue)).toEqual([
    expect.objectContaining({
      yAxis: '3',
      label: expect.objectContaining({
        formatter: 'Average: 3',
        position: 'insideStartTop',
      }),
    }),
    expect.objectContaining({
      yAxis: '6',
      label: expect.objectContaining({
        formatter: 'Peak: 6',
        position: 'insideEndTop',
      }),
    }),
  ]);
  expect(markData(cost)).toEqual([expect.objectContaining({ yAxis: '5' })]);
  // Forecast bands aren't observations.
  expect(markData(forecast)).toEqual([]);
});

test('turned charts put reference lines on the x-axis', () => {
  const [bars] = applyAnalytics(
    [
      {
        type: 'bar',
        name: 'Sales',
        data: [
          [10, 'a'],
          [20, 'b'],
        ],
      },
    ],
    { lines: [{ kind: 'median' }] },
    { isHorizontal: true, formatValue: v => `${v}`, errorBarsAllowed: true },
  );
  expect(markData(bars)).toEqual([expect.objectContaining({ xAxis: '15' })]);
});

test('trend lines and error bars are series of their own', () => {
  const result = applyAnalytics(
    [lineSeries('Revenue', [1, 3, 5])],
    { trendLine: true, errorBars: 'fixed', errorValue: 1 },
    { isHorizontal: false, formatValue: v => `${v}`, errorBarsAllowed: true },
  );
  expect(result).toHaveLength(3);
  const trend = result[1] as {
    id: string;
    data: [number, number][];
    lineStyle: { color: string; type: string };
  };
  expect(trend.id).toBe('Revenue__trend');
  expect(trend.data[0][1]).toBeCloseTo(1);
  expect(trend.data[1][1]).toBeCloseTo(5);
  expect(trend.lineStyle).toMatchObject({ color: '#123456', type: 'dashed' });
  const bars = result[2] as { type: string; data: unknown[] };
  expect(bars.type).toBe('custom');
  expect(bars.data[0]).toEqual([BASE_TIMESTAMP, 0, 2]);
});

test('error bars are left off where they would mislead', () => {
  const result = applyAnalytics(
    [lineSeries('A', [1, 2]), lineSeries('B', [3, 4])],
    { errorBars: 'percent', errorValue: 10 },
    { isHorizontal: false, formatValue: v => `${v}`, errorBarsAllowed: false },
  );
  expect(result).toHaveLength(2);
});

const chartProps = (formData: Partial<EchartsTimeseriesFormData>) =>
  createEchartsTimeseriesTestChartProps<
    EchartsTimeseriesFormData,
    EchartsTimeseriesChartProps
  >({
    defaultFormData: DEFAULT_FORM_DATA,
    defaultVizType: 'echarts_timeseries_line',
    defaultQueriesData: [
      {
        data: createTestData(
          [
            { 'San Francisco': 1, 'New York': 2 },
            { 'San Francisco': 3, 'New York': 4 },
          ],
          { intervalMs: 300000000 },
        ) as DataRecord[],
        colnames: [],
        coltypes: [],
      } as unknown as ChartDataResponseResult,
    ],
    formData: {
      colorScheme: 'bnbColors',
      datasource: '3__table',
      granularity_sqla: 'ds',
      metric: 'sum__num',
      groupby: ['foo', 'bar'],
      viz_type: 'echarts_timeseries_line',
      ...formData,
    },
  });

test('the chart draws the analytics, and leaves them off stacked charts', () => {
  const settings = {
    analyticsLines: [{ kind: 'average' as const }],
    analyticsTrendLine: true,
  };
  const series = transformProps(chartProps(settings)).echartOptions
    .series as SeriesOption[];
  const sf = series.find(s => s.name === 'San Francisco')!;
  expect(markData(sf)).toEqual([expect.objectContaining({ yAxis: '2' })]);
  expect(series.map(s => s.id)).toEqual(
    expect.arrayContaining(['San Francisco__trend', 'New York__trend']),
  );
  const legend = transformProps(chartProps(settings)).echartOptions.legend as {
    data?: string[];
  };
  expect(legend.data).toEqual(['San Francisco', 'New York']);

  const stacked = transformProps(
    chartProps({ ...settings, stack: StackControlsValue.Stack }),
  ).echartOptions.series as SeriesOption[];
  expect(stacked.some(s => String(s.id).endsWith('__trend'))).toBe(false);
  expect(markData(stacked.find(s => s.name === 'San Francisco')!)).toEqual([]);
});

test('a line is drawn exactly at its value, however small', () => {
  // ECharts 6.1 drew a numeric 4.5% limit at 4.1% (the data's average).
  const [bars] = applyAnalytics(
    [
      {
        type: 'bar',
        name: 'Rejection rate',
        data: [
          ['a', 0.04],
          ['b', 0.042],
        ],
      },
    ],
    { lines: [{ kind: 'constant', value: 0.045 }] },
    { isHorizontal: false, formatValue: v => `${v}`, errorBarsAllowed: true },
  );
  const chart = init(null, null, {
    renderer: 'svg',
    ssr: true,
    width: 400,
    height: 300,
  });
  chart.setOption({
    animation: false,
    xAxis: { type: 'category' },
    yAxis: { type: 'value', min: 0, max: 0.06 },
    series: [bars],
  });
  const drawn = [
    ...chart
      .renderToSVGString()
      .matchAll(
        /<path d="M[\d.]+ ([\d.]+)L[\d.]+ [\d.]+"[^>]*stroke-dasharray/g,
      ),
  ].map(match => Number(match[1]));
  const expected = chart.convertToPixel({ yAxisIndex: 0 }, 0.045) as number;
  chart.dispose();
  expect(drawn).toHaveLength(1);
  expect(Math.abs(drawn[0] - expected)).toBeLessThan(1.5);
});
