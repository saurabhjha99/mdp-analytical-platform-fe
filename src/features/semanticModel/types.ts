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
/** Semantic model (superset/mdp/model/definition.py). */
export interface ModelTable {
  dataset_id: number;
  x: number;
  y: number;
}

export type Cardinality = 'many_to_one' | 'one_to_one';

/** ``from`` is the many side, ``to`` the one side. */
export interface Relationship {
  id: string;
  from_dataset_id: number;
  from_column: string;
  to_dataset_id: number;
  to_column: string;
  cardinality: Cardinality;
  active: boolean;
  assume_integrity: boolean;
}

export type TimeVariant =
  | 'mtd'
  | 'qtd'
  | 'ytd'
  | 'fytd'
  | 'fytd_ly'
  | 'fytd_yoy';

/** A retail 4-4-5 calendar (md16). */
export interface RetailCalendar {
  pattern: '445' | '454' | '544' | '13';
  /** 0 = Monday … 6 = Sunday. */
  week_start: number;
  rule: 'nearest' | 'on_or_after';
  named_by: 'start' | 'end';
}

/** The model's date table and fiscal calendar (md04, md16). */
export interface Calendar {
  dataset_id: number;
  column: string;
  fiscal_year_start_month: number;
  time_intelligence: TimeVariant[];
  /** md16: also a retail calendar. */
  retail?: RetailCalendar | null;
}

/** A drill path through the model's fields, top level first (md06). */
export interface Hierarchy {
  id: string;
  name: string;
  levels: string[];
}

export type Aggregation =
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'count'
  | 'count_distinct'
  | 'rows';

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'in'
  | 'not_in'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is_null'
  | 'not_null';

/** A quick measure's calculation (md03). */
export type QuickKind =
  | 'pct_of_total'
  | 'rank'
  | 'running_total'
  | 'change_prev_year'
  | 'pct_change_prev_year'
  | 'change_prev_month'
  | 'pct_change_prev_month'
  | 'mtd'
  | 'qtd'
  | 'ytd'
  | 'fytd'
  | 'weighted_avg';

export interface MeasureFilter {
  column: string;
  operator: FilterOperator;
  values: (string | number)[];
}

/** A reusable calculation saved with the model (md02). */
export interface Measure {
  name: string;
  label: string;
  description?: string | null;
  /** A d3 format, e.g. ",.2f" or ".1%". */
  format?: string | null;
  kind: 'aggregate' | 'ratio' | 'formula' | 'quick';
  aggregation: Aggregation;
  column?: string | null;
  filters: MeasureFilter[];
  numerator?: string | null;
  denominator?: string | null;
  formula?: string | null;
  /** md03: a quick measure built on ``base``. */
  quick?: QuickKind | null;
  base?: string | null;
  /** Running total: the field it runs along. */
  along?: string | null;
  /** Weighted average: the weight field (``column`` is the value). */
  weight?: string | null;
}

export interface SemanticModel {
  tables: ModelTable[];
  fact_dataset_id: number;
  relationships: Relationship[];
  calendar?: Calendar | null;
  hierarchies?: Hierarchy[];
  /** md08: field → the field that orders its values. */
  sort_by?: Record<string, string>;
  /** md14: role name → fields hidden from that role. */
  object_security?: Record<string, string[]>;
  /** md02: reusable measures. */
  measures?: Measure[];
}

/** A dataset as the diagram shows it. */
export interface TableInfo {
  id: number;
  table_name: string;
  columns: { name: string; type: string | null; calculated: boolean }[];
}

export interface ModelColumn {
  name: string;
  type: string;
  label: string;
  dataset_id: number;
}

/** A metric measures can refer to as [Name]. */
export interface ModelMetric {
  name: string;
  label: string;
}

export interface ModelPreview {
  columns: ModelColumn[];
  data: Record<string, string | number | boolean | null>[];
  sql: string;
  metrics?: ModelMetric[];
  /** The first measure that doesn't compile, if any. */
  measure_error?: string | null;
}

export interface MeasurePreview {
  sql: string;
  total: number | null;
  rows: { group: string | number | null; value: number | null }[];
}

export interface RelationshipCheck {
  id: string;
  one_side_rows?: number;
  duplicate_keys?: number;
  unique?: boolean;
  unmatched_rows?: number;
  /** Date table check only. */
  missing_dates?: number;
  error?: string;
}

export type Suggestion = Pick<
  Relationship,
  'from_dataset_id' | 'from_column' | 'to_dataset_id' | 'to_column'
>;

export const MODEL_EXTRA_KEY = 'mdp_model';
