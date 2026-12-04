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
 * In-place drill (va11): drill down and up through a semantic model hierarchy
 * inside a chart, as in Power BI's drill mode. Steps are applied to the chart's
 * form data; the chart is never changed itself.
 */
import type { QueryFormData } from '@superset-ui/core';
import type { DatasetHierarchy } from 'src/features/semanticModel/hierarchyApi';

/** Controls that hold a chart's dimension, by priority. */
export const DIMENSION_CONTROLS = [
  'x_axis',
  'groupbyRows',
  'groupby',
  'columns',
];

export type DrillStepKind = 'point' | 'next' | 'expand';

export interface DrillStep {
  kind: DrillStepKind;
  hierarchy: string;
  /** The level drilled from. */
  from: string;
  /** The level shown after the step. */
  to: string;
  /** Drilling into a data point: the value it keeps as a filter. */
  value?: string | number | boolean | null;
}

export interface DrillLevel {
  control: string;
  column: string;
  hierarchy: DatasetHierarchy;
  index: number;
}

const columnName = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const v = value as { column_name?: string; sqlExpression?: string };
    return v.column_name ?? v.sqlExpression ?? null;
  }
  return null;
};

const values = (current: unknown): unknown[] =>
  Array.isArray(current) ? current : current ? [current] : [];

/** The hierarchy level a chart shows, deepest level first if it shows several. */
export function currentLevel(
  formData: QueryFormData,
  hierarchies: DatasetHierarchy[],
): DrillLevel | null {
  for (const control of DIMENSION_CONTROLS) {
    const names = values(formData[control]).map(columnName);
    for (const hierarchy of hierarchies) {
      const levels = hierarchy.levels.map(level => level.column);
      const found = names
        .map(name => (name ? levels.indexOf(name) : -1))
        .filter(index => index >= 0);
      if (found.length) {
        const index = Math.max(...found);
        return { control, column: levels[index], hierarchy, index };
      }
    }
  }
  return null;
}

/** The level below, if the hierarchy has one. */
export const nextLevel = (level: DrillLevel): string | null =>
  level.hierarchy.levels[level.index + 1]?.column ?? null;

/** Whether "expand" (keep this level, add the next) suits this control. */
export const canExpand = (level: DrillLevel): boolean =>
  level.control !== 'x_axis';

function replaceIn(current: unknown, from: string, to: string): unknown {
  if (!Array.isArray(current))
    return columnName(current) === from ? to : current;
  return current.map(value => (columnName(value) === from ? to : value));
}

function insertAfter(current: unknown, after: string, added: string): unknown {
  const list = values(current);
  const at = list.findIndex(value => columnName(value) === after);
  const next = [...list];
  next.splice(at + 1, 0, added);
  return next;
}

/** ``formData`` with the drill steps applied. */
export function applyDrill(
  formData: QueryFormData,
  hierarchies: DatasetHierarchy[],
  steps: DrillStep[],
): QueryFormData {
  let result = formData;
  for (const step of steps) {
    const level = currentLevel(result, hierarchies);
    if (!level || level.column !== step.from) break;
    const control = level.control;
    const filters = [...values(result.adhoc_filters)];
    if (step.kind === 'point') {
      filters.push({
        expressionType: 'SIMPLE',
        subject: step.from,
        operator: step.value === null ? 'IS NULL' : 'IN',
        comparator: step.value === null ? undefined : [step.value],
        clause: 'WHERE',
        isExtra: false,
        filterOptionName: `drill_${step.from}`,
      });
    }
    result = {
      ...result,
      [control]:
        step.kind === 'expand'
          ? insertAfter(result[control], step.from, step.to)
          : replaceIn(result[control], step.from, step.to),
      adhoc_filters: filters as QueryFormData['adhoc_filters'],
    };
  }
  return result;
}

/** A step for drilling into the value clicked on the current level. */
export function pointStep(
  level: DrillLevel,
  value: DrillStep['value'],
): DrillStep | null {
  const to = nextLevel(level);
  return to
    ? {
        kind: 'point',
        hierarchy: level.hierarchy.id,
        from: level.column,
        to,
        value,
      }
    : null;
}

/** Labels for a breadcrumb: "Segment: Prop › City". */
export function breadcrumb(
  steps: DrillStep[],
  hierarchies: DatasetHierarchy[],
): string {
  const label = (column: string) =>
    hierarchies
      .flatMap(h => h.levels)
      .find(level => level.column === column)
      ?.label.split(' › ')
      .pop() ?? column;
  return steps
    .map(step =>
      step.kind === 'point'
        ? `${label(step.from)}: ${String(step.value)}`
        : step.kind === 'expand'
          ? `+ ${label(step.to)}`
          : label(step.to),
    )
    .join(' › ');
}
