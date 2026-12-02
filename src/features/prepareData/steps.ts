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
import { t } from '@apache-superset/core/translation';
import { starterDefinition } from 'src/features/columnBuilder/DefinitionForms';
import type { Condition, SourceColumn } from 'src/features/columnBuilder/types';
import { PreviewColumn, Step, StepType } from './types';

export const toSourceColumns = (columns: PreviewColumn[]): SourceColumn[] =>
  columns.map(column => ({ column_name: column.name, type: column.type }));

export interface StepInfo {
  type: StepType;
  label: string;
  group: string;
  help: string;
}

export const STEP_GROUPS = [
  t('Columns'),
  t('Rows'),
  t('Values'),
  t('Shape'),
  t('Combine'),
];

export const STEPS: StepInfo[] = [
  {
    type: 'choose_columns',
    label: t('Choose columns'),
    group: t('Columns'),
    help: t('Keep only the columns you pick, in that order.'),
  },
  {
    type: 'rename_columns',
    label: t('Rename columns'),
    group: t('Columns'),
    help: t('Give columns new names.'),
  },
  {
    type: 'change_type',
    label: t('Change type'),
    group: t('Columns'),
    help: t('Read a column as text, a whole or decimal number, a date…'),
  },
  {
    type: 'add_column',
    label: t('Add column'),
    group: t('Columns'),
    help: t('Add a column from conditions, groups, bins, dates or a formula.'),
  },
  {
    type: 'filter_rows',
    label: t('Filter rows'),
    group: t('Rows'),
    help: t('Keep only the rows that match conditions.'),
  },
  {
    type: 'remove_duplicates',
    label: t('Remove duplicates'),
    group: t('Rows'),
    help: t('Keep one row for each combination of values.'),
  },
  {
    type: 'keep_rows',
    label: t('Keep top rows'),
    group: t('Rows'),
    help: t('Keep the first or last rows in a given order.'),
  },
  {
    type: 'replace_values',
    label: t('Replace values'),
    group: t('Values'),
    help: t('Replace one value with another in a column.'),
  },
  {
    type: 'replace_nulls',
    label: t('Replace empty values'),
    group: t('Values'),
    help: t('Put a value in the empty cells of a column.'),
  },
  {
    type: 'transform_text',
    label: t('Format text'),
    group: t('Values'),
    help: t('Trim spaces, or make text UPPER or lower case.'),
  },
  {
    type: 'fill',
    label: t('Fill down / up'),
    group: t('Values'),
    help: t('Fill empty cells with the value above or below.'),
  },
  {
    type: 'group_by',
    label: t('Group by'),
    group: t('Shape'),
    help: t('One row per group, with sums, averages, counts…'),
  },
  {
    type: 'unpivot',
    label: t('Unpivot columns'),
    group: t('Shape'),
    help: t('Turn columns into attribute–value rows.'),
  },
  {
    type: 'pivot',
    label: t('Pivot column'),
    group: t('Shape'),
    help: t('Turn the values of a column into columns.'),
  },
  {
    type: 'merge',
    label: t('Merge queries'),
    group: t('Combine'),
    help: t('Bring in columns from another dataset by matching values.'),
  },
  {
    type: 'append',
    label: t('Append queries'),
    group: t('Combine'),
    help: t('Add the rows of other datasets below these.'),
  },
];

export const stepInfo = (type: StepType): StepInfo =>
  STEPS.find(step => step.type === type) ?? {
    type,
    label: type,
    group: '',
    help: '',
  };

/** A new step of a type, filled in with sensible first choices. */
export function starterStep(type: StepType, columns: PreviewColumn[]): Step {
  const first = columns[0]?.name ?? '';
  const names = columns.map(column => column.name);
  switch (type) {
    case 'choose_columns':
      return { type, columns: names };
    case 'rename_columns':
      return { type, renames: {} };
    case 'change_type':
      return { type, column: first, to: 'STRING' };
    case 'filter_rows':
      return {
        type,
        match: 'all',
        conditions: [{ column: first, operator: '==', value: '' }],
      };
    case 'remove_duplicates':
      return { type, columns: [] };
    case 'keep_rows':
      return {
        type,
        position: 'top',
        count: 10,
        order_by: [{ column: first, descending: true }],
      };
    case 'replace_values':
      return { type, column: first, find: '', replace_with: '' };
    case 'replace_nulls':
      return { type, column: first, value: '' };
    case 'transform_text':
      return { type, columns: [], operation: 'trim' };
    case 'fill':
      return {
        type,
        column: first,
        direction: 'down',
        order_by: [{ column: first }],
      };
    case 'add_column':
      return {
        type,
        name: '',
        definition: starterDefinition('conditional', toSourceColumns(columns)),
      };
    case 'group_by':
      return {
        type,
        columns: [],
        aggregations: [{ function: 'count', name: 'rows' }],
      };
    case 'unpivot':
      return {
        type,
        columns: [],
        name_column: 'attribute',
        value_column: 'value',
      };
    case 'pivot':
      return {
        type,
        column: first,
        values: [],
        value_column: columns[1]?.name ?? first,
        function: 'sum',
      };
    case 'merge':
      return {
        type,
        dataset_id: 0,
        how: 'left',
        on: [{ left: first, right: '' }],
        prefix: '',
      };
    case 'append':
      return { type, dataset_ids: [] };
    default:
      throw new Error(`Unknown step ${type}`);
  }
}

const list = (items: string[], max = 3) =>
  items.length > max
    ? `${items.slice(0, max).join(', ')} ${t('+%s more', items.length - max)}`
    : items.join(', ');

const OPERATOR_TEXT: Record<Condition['operator'], string> = {
  '==': '=',
  '!=': '≠',
  '>': '>',
  '>=': '≥',
  '<': '<',
  '<=': '≤',
  in: t('in'),
  not_in: t('not in'),
  contains: t('contains'),
  starts_with: t('starts with'),
  ends_with: t('ends with'),
  is_null: t('is empty'),
  is_not_null: t('is not empty'),
};

const conditionText = (condition: Condition) => {
  const operator = OPERATOR_TEXT[condition.operator] ?? condition.operator;
  if (condition.operator === 'is_null' || condition.operator === 'is_not_null')
    return `${condition.column} ${operator}`;
  const value = Array.isArray(condition.value)
    ? condition.value.join(', ')
    : String(condition.value ?? '');
  return `${condition.column} ${operator} ${value}`;
};

/** One line describing what a step does, shown in the applied-steps list. */
export function summarize(
  step: Step,
  names: Record<number, string> = {},
): string {
  const named = (id: number) => names[id] ?? t('dataset %s', id);
  switch (step.type) {
    case 'choose_columns':
      return list(step.columns);
    case 'rename_columns':
      return list(
        Object.entries(step.renames).map(([from, to]) => `${from} → ${to}`),
      );
    case 'change_type':
      return `${step.column} → ${step.to}`;
    case 'filter_rows':
      return step.conditions
        .map(conditionText)
        .join(step.match === 'any' ? t(' or ') : t(' and '));
    case 'remove_duplicates':
      return step.columns.length ? list(step.columns) : t('all columns');
    case 'keep_rows':
      return t(
        '%s %s by %s',
        step.position === 'bottom' ? t('Bottom') : t('Top'),
        step.count,
        list(step.order_by.map(key => key.column)),
      );
    case 'replace_values':
      return `${step.column}: ${String(step.find)} → ${String(step.replace_with)}`;
    case 'replace_nulls':
      return `${step.column}: ${String(step.value)}`;
    case 'transform_text':
      return `${step.operation}: ${list(step.columns)}`;
    case 'fill':
      return `${step.column} (${step.direction ?? 'down'})`;
    case 'add_column':
      return step.name;
    case 'group_by':
      return step.columns.length
        ? t('by %s', list(step.columns))
        : t('all rows');
    case 'unpivot':
      return list(step.columns);
    case 'pivot':
      return `${step.column} → ${list(step.values.map(String))}`;
    case 'merge':
      return step.similarity_threshold
        ? t(
            '%s, fuzzy %s join (%s%%)',
            named(step.dataset_id),
            step.how ?? 'left',
            Math.round(step.similarity_threshold * 100),
          )
        : t('%s, %s join', named(step.dataset_id), step.how ?? 'left');
    case 'append':
      return list(step.dataset_ids.map(named));
    default:
      return '';
  }
}
