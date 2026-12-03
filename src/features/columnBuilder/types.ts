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
 * Column Builder definitions. These mirror the backend's pydantic models in
 * superset/mdp/column_builder/definition.py (mdp-analytical-platform-be).
 */

export type Scalar = string | number | boolean | null;

export interface ColumnRef {
  column: string;
}

export type Output = ColumnRef | Scalar;

export type ConditionOperator =
  | '=='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | 'in'
  | 'not_in'
  | 'is_null'
  | 'is_not_null'
  | 'contains'
  | 'starts_with'
  | 'ends_with';

export interface Condition {
  column: string;
  operator: ConditionOperator;
  value?: Scalar | Scalar[];
}

export interface Rule {
  conditions: Condition[];
  output: Output;
}

export interface ConditionalColumn {
  type: 'conditional';
  rules: Rule[];
  otherwise?: Output;
}

export interface BinRange {
  label: string;
  min?: number | null;
  max?: number | null;
}

export interface BinsColumn {
  type: 'bins';
  column: string;
  size?: number | null;
  ranges?: BinRange[] | null;
  otherwise?: string | null;
}

export interface ValueGroup {
  label: string;
  values: Scalar[];
}

export interface GroupsColumn {
  type: 'groups';
  column: string;
  groups: ValueGroup[];
  otherwise?: string | null;
}

export type DatePart =
  | 'year'
  | 'quarter'
  | 'month'
  | 'month_name'
  | 'day'
  | 'weekday'
  | 'weekday_name'
  | 'hour'
  | 'fiscal_year'
  | 'fiscal_quarter';

export interface DatePartColumn {
  type: 'date_part';
  column: string;
  part: DatePart;
  fiscal_year_start_month?: number;
}

export type TextOperation =
  | 'upper'
  | 'lower'
  | 'trim'
  | 'length'
  | 'left'
  | 'substring'
  | 'replace'
  | 'concat'
  | 'split_part';

export interface TextColumn {
  type: 'text';
  operation: TextOperation;
  column: string;
  count?: number | null;
  start?: number | null;
  find?: string | null;
  replace_with?: string | null;
  delimiter?: string | null;
  part?: number | null;
  values?: (ColumnRef | string)[] | null;
}

/** Power BI's Custom Column: a formula over [columns]. */
export interface FormulaColumn {
  type: 'formula';
  formula: string;
}

export type ColumnDefinition =
  | ConditionalColumn
  | BinsColumn
  | GroupsColumn
  | DatePartColumn
  | TextColumn
  | FormulaColumn;

export type DefinitionType = ColumnDefinition['type'];

/** A column of the dataset the builder can read from. */
export interface SourceColumn {
  column_name: string;
  verbose_name?: string | null;
  type?: string | null;
  is_dttm?: boolean | null;
}

export interface CompiledColumn {
  expression: string;
  type: 'STRING' | 'INTEGER' | 'FLOAT' | 'BOOLEAN';
  dialect: string;
}

/** What the builder hands back to the dataset editor on save. */
export interface BuiltColumn {
  column_name: string;
  verbose_name: string | null;
  expression: string;
  type: string;
  is_dttm: boolean;
  filterable: boolean;
  groupby: boolean;
  extra: string;
}

/** Key under which the definition is stored in a column's `extra` JSON. */
export const BUILDER_EXTRA_KEY = 'mdp_column_builder';
