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
import { withModelMeasures } from './api';
import { Measure, ModelMeasure, SemanticModel } from './types';

const measure = (name: string, label: string): Measure => ({
  name,
  label,
  kind: 'aggregate',
  aggregation: 'sum',
  column: 'amount',
  filters: [],
});

const model = (measures: Measure[]): SemanticModel => ({
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
  measures,
});

const SAVED: ModelMeasure[] = [
  { name: 'turnover', label: 'Turnover' },
  { name: 'turnover__fytd', label: 'Turnover FYTD' },
  { name: 'old', label: 'Old', fromMeasure: true },
  { name: 'old__fytd', label: 'Old FYTD' },
  { name: 'kept', label: 'Kept', fromMeasure: true },
];

test('adds measures not saved yet and drops removed ones', () => {
  const result = withModelMeasures(
    SAVED,
    model([measure('kept', 'Kept renamed'), measure('fresh', 'Fresh')]),
  );
  expect(result.map(m => [m.name, m.label])).toEqual([
    ['turnover', 'Turnover'],
    ['turnover__fytd', 'Turnover FYTD'],
    ['kept', 'Kept renamed'],
    ['fresh', 'Fresh'],
  ]);
});

test('works before the model is ever saved', () => {
  expect(withModelMeasures([], model([measure('a', 'A')]))).toEqual([
    { name: 'a', label: 'A', fromMeasure: true },
  ]);
});
