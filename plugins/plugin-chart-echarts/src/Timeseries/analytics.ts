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
/**
 * The analytics pane (va06), as in Power BI: reference lines (average,
 * median, percentile, minimum, maximum, constant), a linear trend line and
 * error bars, drawn over a time-series chart's own series.
 */
import { t } from '@apache-superset/core/translation';
import type {
  CustomSeriesOption,
  CustomSeriesRenderItem,
  LineSeriesOption,
  SeriesOption,
} from 'echarts';

export type ReferenceKind =
  | 'average'
  | 'median'
  | 'percentile'
  | 'min'
  | 'max'
  | 'constant';

export interface ReferenceLine {
  kind: ReferenceKind;
  /** The series (or metric) it is drawn for; empty for every series. */
  series?: string;
  /** 0–100, for a percentile line. */
  percentile?: number;
  /** The value of a constant line. */
  value?: number;
  /** Replaces the default label, e.g. "Target". */
  label?: string;
}

export type ErrorBarKind = 'none' | 'percent' | 'fixed' | 'stddev';

export interface AnalyticsSettings {
  lines?: ReferenceLine[];
  trendLine?: boolean;
  errorBars?: ErrorBarKind;
  /** Percent or fixed amount; standard deviations for "stddev". */
  errorValue?: number;
}

export const REFERENCE_KINDS: { value: ReferenceKind; label: string }[] = [
  { value: 'average', label: t('Average') },
  { value: 'median', label: t('Median') },
  { value: 'percentile', label: t('Percentile') },
  { value: 'min', label: t('Minimum') },
  { value: 'max', label: t('Maximum') },
  { value: 'constant', label: t('Constant') },
];

type Point = [number | string, number];

// Statistics label on the left, bounds and constants on the right, so lines
// close to each other (a median near a target) don't print over each other.
const LABEL_POSITIONS: Record<
  ReferenceKind,
  'insideStartTop' | 'insideEndTop' | 'insideEndBottom'
> = {
  average: 'insideStartTop',
  median: 'insideStartTop',
  percentile: 'insideStartTop',
  max: 'insideEndTop',
  constant: 'insideEndTop',
  min: 'insideEndBottom',
};

const FORECAST_SUFFIXES = ['__yhat', '__yhat_lower', '__yhat_upper'];

/** A series point as [x, y], whichever way the chart stores and turns it. */
function pointOf(datum: unknown, isHorizontal: boolean): Point | null {
  const raw =
    datum && typeof datum === 'object' && !Array.isArray(datum)
      ? (datum as { value?: unknown }).value
      : datum;
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const [a, b] = raw as [unknown, unknown];
  const x = isHorizontal ? b : a;
  const y = isHorizontal ? a : b;
  if (typeof y !== 'number' || !Number.isFinite(y)) return null;
  if (typeof x !== 'number' && typeof x !== 'string') return null;
  return [x, y];
}

export function points(series: SeriesOption, isHorizontal: boolean): Point[] {
  const data = (series as { data?: unknown[] }).data ?? [];
  return data
    .map(datum => pointOf(datum, isHorizontal))
    .filter((p): p is Point => p !== null);
}

/** The value at a percentile (0–100), interpolating between neighbours. */
export function percentile(values: number[], share: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (Math.min(Math.max(share, 0), 100) / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

export function statistic(
  values: number[],
  line: ReferenceLine,
): number | null {
  if (line.kind === 'constant')
    return typeof line.value === 'number' && Number.isFinite(line.value)
      ? line.value
      : null;
  if (!values.length) return null;
  switch (line.kind) {
    case 'average':
      return values.reduce((sum, v) => sum + v, 0) / values.length;
    case 'median':
      return percentile(values, 50);
    case 'percentile':
      return percentile(values, line.percentile ?? 90);
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    default:
      return null;
  }
}

export function lineName(line: ReferenceLine): string {
  if (line.label) return line.label;
  if (line.kind === 'percentile')
    return t('%sth percentile', line.percentile ?? 90);
  return REFERENCE_KINDS.find(k => k.value === line.kind)?.label ?? line.kind;
}

/** Least-squares fit of y on x; x is time, a number, or the point's index. */
export function linearFit(
  pts: Point[],
): { at: (x: number) => number; xs: number[] } | null {
  if (pts.length < 2) return null;
  const xs = pts.map(([x], i) => (typeof x === 'number' ? x : i));
  const n = pts.length;
  const meanX = xs.reduce((s, x) => s + x, 0) / n;
  const meanY = pts.reduce((s, [, y]) => s + y, 0) / n;
  let num = 0;
  let den = 0;
  pts.forEach(([, y], i) => {
    num += (xs[i] - meanX) * (y - meanY);
    den += (xs[i] - meanX) ** 2;
  });
  if (den === 0) return null;
  const slope = num / den;
  return { at: x => meanY + slope * (x - meanX), xs };
}

function standardDeviation(values: number[]): number {
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(
    values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length,
  );
}

export function errorRange(
  y: number,
  kind: ErrorBarKind,
  amount: number,
  deviation: number,
): [number, number] | null {
  switch (kind) {
    case 'percent':
      return [
        y - Math.abs(y) * (amount / 100),
        y + Math.abs(y) * (amount / 100),
      ];
    case 'fixed':
      return [y - amount, y + amount];
    case 'stddev':
      return [y - deviation * amount, y + deviation * amount];
    default:
      return null;
  }
}

const isObservation = (series: SeriesOption) => {
  const name = String(series.name ?? series.id ?? '');
  return (
    ['line', 'bar', 'scatter'].includes(String(series.type)) &&
    !FORECAST_SUFFIXES.some(suffix => name.endsWith(suffix))
  );
};

const appliesTo = (line: ReferenceLine, name: string) =>
  !line.series || name === line.series || name.startsWith(`${line.series}, `);

const colorOf = (series: SeriesOption): string | undefined => {
  const style = (series as { itemStyle?: { color?: unknown } }).itemStyle;
  return typeof style?.color === 'string' ? style.color : undefined;
};

/** Vertical (or, turned, horizontal) whiskers with caps at each point. */
function errorBarSeries(
  name: string,
  bars: [number | string, number, number][],
  isHorizontal: boolean,
  color?: string,
): CustomSeriesOption {
  const renderItem: CustomSeriesRenderItem = (_params, api) => {
    const x = api.value(0);
    const low = api.value(1) as number;
    const high = api.value(2) as number;
    const at = (v: number) =>
      api.coord(isHorizontal ? [v, x] : [x, v]) as [number, number];
    const [a, b] = [at(low), at(high)];
    const cap = 4;
    const style = {
      stroke: color ?? (api.visual('color') as string),
      lineWidth: 1.2,
    };
    const capLine = (p: [number, number]) =>
      isHorizontal
        ? { x1: p[0], y1: p[1] - cap, x2: p[0], y2: p[1] + cap }
        : { x1: p[0] - cap, y1: p[1], x2: p[0] + cap, y2: p[1] };
    return {
      type: 'group',
      children: [
        {
          type: 'line',
          shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] },
          style,
        },
        { type: 'line', shape: capLine(a), style },
        { type: 'line', shape: capLine(b), style },
      ],
    };
  };
  return {
    type: 'custom',
    id: `${name}__error_bars`,
    name: t('%s (error bars)', name),
    renderItem,
    data: bars,
    encode: isHorizontal ? { y: 0, x: [1, 2] } : { x: 0, y: [1, 2] },
    silent: true,
    z: 4,
    tooltip: { show: false },
    ...(color ? { itemStyle: { color } } : {}),
  };
}

/**
 * Add the analytics to a chart's series: reference lines go on the series
 * they describe (so they share its colour and legend toggle), trend lines and
 * error bars are series of their own.
 */
export function applyAnalytics(
  series: SeriesOption[],
  settings: AnalyticsSettings,
  {
    isHorizontal,
    formatValue,
    errorBarsAllowed,
  }: {
    isHorizontal: boolean;
    formatValue: (value: number) => string;
    errorBarsAllowed: boolean;
  },
): SeriesOption[] {
  const lines = (settings.lines ?? []).filter(line =>
    REFERENCE_KINDS.some(k => k.value === line.kind),
  );
  const errorKind = settings.errorBars ?? 'none';
  const errorAmount = Number(settings.errorValue ?? 0);
  const wantsErrors =
    errorBarsAllowed &&
    errorKind !== 'none' &&
    Number.isFinite(errorAmount) &&
    errorAmount > 0;
  if (!lines.length && !settings.trendLine && !wantsErrors) return series;

  const added: SeriesOption[] = [];
  const result = series.map(entry => {
    if (!isObservation(entry)) return entry;
    const name = String(entry.name ?? '');
    const pts = points(entry, isHorizontal);
    const values = pts.map(([, y]) => y);
    const color = colorOf(entry);

    const marks = lines
      .filter(line => appliesTo(line, name))
      .map(line => {
        const value = statistic(values, line);
        if (value === null) return null;
        return {
          name: lineName(line),
          // As text: ECharts 6.1 can misplace a numeric line value (a 4.5%
          // limit was drawn at 4.1%, the data's average); text is exact.
          [isHorizontal ? 'xAxis' : 'yAxis']: String(value),
          label: {
            show: true,
            position: LABEL_POSITIONS[line.kind],
            formatter: `${lineName(line)}: ${formatValue(value)}`,
          },
        };
      })
      .filter(Boolean);

    if (settings.trendLine) {
      const fit = linearFit(pts);
      if (fit) {
        const [[first]] = pts;
        const [last] = pts[pts.length - 1];
        const ends: Point[] = [
          [first, fit.at(fit.xs[0])],
          [last, fit.at(fit.xs[fit.xs.length - 1])],
        ];
        const trend: LineSeriesOption = {
          type: 'line',
          id: `${name}__trend`,
          name: t('%s (trend)', name),
          data: ends.map(([x, y]) => (isHorizontal ? [y, x] : [x, y])),
          symbol: 'none',
          silent: true,
          z: 3,
          lineStyle: {
            type: 'dashed',
            width: 1.5,
            ...(color ? { color } : {}),
          },
          itemStyle: color ? { color } : undefined,
          tooltip: { show: false },
          ...((entry as LineSeriesOption).yAxisIndex !== undefined
            ? { yAxisIndex: (entry as LineSeriesOption).yAxisIndex }
            : {}),
        };
        added.push(trend);
      }
    }

    if (wantsErrors && values.length) {
      const deviation = standardDeviation(values);
      const bars = pts
        .map(([x, y]) => {
          const range = errorRange(y, errorKind, errorAmount, deviation);
          return range ? [x, range[0], range[1]] : null;
        })
        .filter(Boolean) as [number | string, number, number][];
      added.push(errorBarSeries(name, bars, isHorizontal, color));
    }

    if (!marks.length) return entry;
    const existing = (entry as { markLine?: { data?: unknown[] } }).markLine;
    return {
      ...entry,
      markLine: {
        symbol: 'none',
        silent: true,
        lineStyle: { type: 'dashed', width: 1 },
        ...existing,
        data: [...(existing?.data ?? []), ...marks],
      },
    } as SeriesOption;
  });
  return [...result, ...added];
}
