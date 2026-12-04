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
import fetchMock from 'fetch-mock';
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import { CalculatedTablesEditor, tableProblem } from './CalculatedTablesEditor';
import { conditionValue, parseValue } from './ConditionsEditor';
import { CalculatedTable, ModelColumn, SemanticModel } from './types';

const fields: ModelColumn[] = [
  { name: 'city', type: 'STRING', label: 'Clients › City', dataset_id: 1 },
  { name: 'value', type: 'FLOAT', label: 'Trades › Value', dataset_id: 1 },
];
const base: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};
const summary: CalculatedTable = {
  id: 'c1',
  name: 'by_city',
  kind: 'summarize',
  fields: ['city'],
  measures: ['turnover'],
  filters: [{ field: 'value', op: '>', value: 10 }],
  dataset_id: 77,
};

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('typed values and condition values', () => {
  expect(parseValue('42')).toBe(42);
  expect(parseValue(' 4.5 ')).toBe(4.5);
  expect(parseValue('Mumbai')).toBe('Mumbai');
  expect(conditionValue('IN', 'Mumbai, Pune, 3')).toEqual([
    'Mumbai',
    'Pune',
    3,
  ]);
  expect(conditionValue('IS NULL', 'x')).toBeNull();
  expect(conditionValue('==', '7')).toBe(7);
});

test('what a table still needs', () => {
  expect(tableProblem(summary)).toBeNull();
  expect(tableProblem({ ...summary, name: '1bad' })).toMatch(/Name/);
  expect(tableProblem({ ...summary, fields: [] })).toMatch(/field/);
  expect(tableProblem({ ...summary, kind: 'top_n', limit: null })).toMatch(
    /measure and N/,
  );
  expect(tableProblem({ ...summary, kind: 'filter', fields: [] })).toBeNull();
});

test('adds a summary table', async () => {
  const onChange = jest.fn();
  render(
    <CalculatedTablesEditor
      model={base}
      fields={fields}
      datasetId={null}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: /New table/ }));
  const [[added]] = onChange.mock.calls[0];
  expect(added).toMatchObject({ name: 'table_1', kind: 'summarize' });
  // It starts with a field, so the model stays valid while it is edited.
  expect(added.fields).toHaveLength(1);
  expect(tableProblem(added)).toBeNull();
});

test('previews a saved model table and links its dataset', async () => {
  fetchMock.get('glob:*/api/v1/dataset/5?*', {
    result: {
      metrics: [{ metric_name: 'turnover', verbose_name: 'Turnover' }],
    },
  });
  fetchMock.post('glob:*/api/v1/semantic_model/calculated_table/preview', {
    result: {
      columns: ['city', 'turnover'],
      data: [{ city: 'Mumbai', turnover: 160 }],
      sql: 'SELECT 1',
    },
  });
  render(
    <CalculatedTablesEditor
      model={{ ...base, calculated_tables: [summary] }}
      fields={fields}
      datasetId={5}
      onChange={jest.fn()}
    />,
  );
  expect(screen.getByRole('link', { name: 'Open dataset' })).toHaveAttribute(
    'href',
    '/explore/?datasource_type=table&datasource_id=77',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(await screen.findByText('Mumbai')).toBeInTheDocument();
  const body = JSON.parse(
    fetchMock.callHistory.lastCall(
      'glob:*/api/v1/semantic_model/calculated_table/preview',
    )?.options.body as string,
  );
  expect(body).toMatchObject({ dataset_id: 5, table: { name: 'by_city' } });
});

test('asks to save the model before previewing', async () => {
  render(
    <CalculatedTablesEditor
      model={{ ...base, calculated_tables: [{ ...summary, dataset_id: null }] }}
      fields={fields}
      datasetId={null}
      onChange={jest.fn()}
    />,
  );
  expect(
    screen.getByText(/Save the model to preview tables/),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled(),
  );
});
