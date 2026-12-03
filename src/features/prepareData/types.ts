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
import type {
  ColumnDefinition,
  Condition,
  Scalar,
} from 'src/features/columnBuilder/types';

/** Types of the recipe engine (superset/mdp/prepare/definition.py). */
export type TargetType =
  | 'STRING'
  | 'INTEGER'
  | 'FLOAT'
  | 'BOOLEAN'
  | 'DATE'
  | 'TIMESTAMP';

interface StepBase {
  enabled?: boolean;
  note?: string | null;
}

export interface SortKey {
  column: string;
  descending?: boolean;
}

export interface Aggregation {
  column?: string | null;
  function: 'sum' | 'avg' | 'min' | 'max' | 'count' | 'count_distinct';
  name: string;
}

export interface JoinKey {
  left: string;
  right: string;
}

export type Step = StepBase &
  (
    | { type: 'choose_columns'; columns: string[] }
    | { type: 'rename_columns'; renames: Record<string, string> }
    | { type: 'change_type'; column: string; to: TargetType }
    | {
        type: 'filter_rows';
        conditions: Condition[];
        match?: 'all' | 'any';
      }
    | { type: 'remove_duplicates'; columns: string[] }
    | {
        type: 'keep_rows';
        position?: 'top' | 'bottom';
        count: number;
        order_by: SortKey[];
      }
    | {
        type: 'replace_values';
        column: string;
        find: Scalar;
        replace_with: Scalar;
      }
    | { type: 'replace_nulls'; column: string; value: Scalar }
    | {
        type: 'transform_text';
        columns: string[];
        operation: 'trim' | 'upper' | 'lower';
      }
    | {
        type: 'fill';
        column: string;
        direction?: 'down' | 'up';
        order_by: SortKey[];
      }
    | { type: 'add_column'; name: string; definition: ColumnDefinition }
    | { type: 'group_by'; columns: string[]; aggregations: Aggregation[] }
    | {
        type: 'unpivot';
        columns: string[];
        name_column?: string;
        value_column?: string;
      }
    | {
        type: 'pivot';
        column: string;
        values: Scalar[];
        value_column: string;
        function?: 'sum' | 'avg' | 'min' | 'max' | 'count';
      }
    | {
        type: 'merge';
        dataset_id: number;
        how?: 'inner' | 'left' | 'right' | 'full';
        on: JoinKey[];
        columns?: string[] | null;
        prefix?: string;
        ignore_case?: boolean;
        ignore_spaces?: boolean;
        /** Fuzzy merge (dp17): match by similarity, 0.3 to 1. */
        similarity_threshold?: number | null;
      }
    | { type: 'append'; dataset_ids: number[] }
  );

export type StepType = Step['type'];
export type StepOf<T extends StepType> = Extract<Step, { type: T }>;

export interface Recipe {
  dataset_id: number;
  steps: Step[];
}

export interface PreviewColumn {
  name: string;
  type: TargetType;
}

export type PreviewRow = Record<string, string | number | boolean | null>;

export interface PreviewResult {
  columns: PreviewColumn[];
  data: PreviewRow[];
  sql: string;
}

/** Quality and statistics of one column (superset/mdp/prepare/profile.py). */
export interface ColumnStats {
  name: string;
  type: TargetType;
  count: number;
  valid: number;
  empty: number; // blank text
  nulls: number;
  distinct: number;
  min: Scalar;
  max: Scalar;
  mean: number | null;
}

export interface ProfileScope {
  /** True: the first ``sample_rows`` rows only. */
  sample: boolean;
  sample_rows: number;
}

export interface TableProfile extends ProfileScope {
  row_count: number;
  columns: ColumnStats[];
  profiled_columns: number;
  total_columns: number;
}

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
}

export interface ColumnProfile extends ColumnStats, ProfileScope {
  unique: number;
  top_values: { value: Scalar; count: number }[];
  histogram: HistogramBin[] | null;
}

export const PREPARE_EXTRA_KEY = 'mdp_prepare';
