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
import { useState } from 'react';
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import { formatValue, MeasureEditor, slug } from './MeasureEditor';
import { Measure, ModelColumn, SemanticModel } from './types';

const FIELDS: ModelColumn[] = [
  { name: 'trade_value', type: 'FLOAT', label: 'Trade value', dataset_id: 1 },
  { name: 'side', type: 'STRING', label: 'Side', dataset_id: 1 },
];
const METRICS = [{ name: 'turnover', label: 'Turnover' }];
const MODEL: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};

let latest: Measure[] = [];

function Harness({ initial = [] }: { initial?: Measure[] }) {
  const [measures, setMeasures] = useState<Measure[]>(initial);
  latest = measures;
  return (
    <MeasureEditor
      model={{ ...MODEL, measures }}
      fields={FIELDS}
      metrics={METRICS}
      onChange={setMeasures}
    />
  );
}

/** The option in the dropdown opened last (earlier ones stay in the page). */
async function choose(option: string, select: string) {
  await userEvent.click(screen.getByRole('combobox', { name: select }));
  const matches = await screen.findAllByTitle(option);
  await userEvent.click(matches[matches.length - 1]);
}

beforeEach(() => fetchMock.clearHistory().removeRoutes());

test('names measures from their label', () => {
  expect(slug('Net take %')).toBe('net_take');
  expect(slug('2024 sales')).toBe('m_2024_sales');
});

test('adds an aggregate measure with a filter', async () => {
  render(<Harness />);
  await userEvent.click(screen.getByRole('button', { name: /New measure/ }));
  const apply = screen.getByRole('button', { name: 'Apply' });
  expect(apply).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Measure name'), 'Buy value');
  await choose('Trade value', 'Field');
  await userEvent.click(
    screen.getByRole('button', { name: /Only rows where/ }),
  );
  await choose('Side', 'Filter field');
  await userEvent.type(screen.getByLabelText('Filter value'), 'BUY');
  await userEvent.click(apply);
  expect(latest).toEqual([
    expect.objectContaining({
      name: 'buy_value',
      label: 'Buy value',
      kind: 'aggregate',
      aggregation: 'sum',
      column: 'trade_value',
      filters: [{ column: 'side', operator: 'eq', values: ['BUY'] }],
    }),
  ]);
});

test('previews a formula measure', async () => {
  fetchMock.post('glob:*/api/v1/semantic_model/measure_preview', {
    result: { sql: 'SUM(x)', total: 1234.5, rows: [] },
  });
  render(<Harness />);
  await userEvent.click(screen.getByRole('button', { name: /New measure/ }));
  await userEvent.type(screen.getByLabelText('Measure name'), 'Twice');
  await userEvent.click(screen.getByRole('radio', { name: 'Formula' }));
  await userEvent.type(
    screen.getByLabelText('Formula text'),
    '[[Turnover] * 2',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(await screen.findByText('1,234.5')).toBeInTheDocument();
  const [call] = fetchMock.callHistory.calls();
  expect(JSON.parse(call.options?.body as string).measure).toMatchObject({
    kind: 'formula',
    formula: '[Turnover] * 2',
  });
});

test('refuses a name already in use and deletes measures', async () => {
  render(
    <Harness
      initial={[
        {
          name: 'sales',
          label: 'Sales',
          kind: 'aggregate',
          aggregation: 'sum',
          column: 'trade_value',
          filters: [],
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: /New measure/ }));
  await userEvent.type(screen.getByLabelText('Measure name'), 'Turnover');
  expect(
    screen.getByText('A field or measure is already called turnover.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(
    screen.getByRole('button', { name: 'Delete measure Sales' }),
  );
  await waitFor(() => expect(latest).toEqual([]));
});

test('adds a quick measure named after its base', async () => {
  render(<Harness />);
  await userEvent.click(screen.getByRole('button', { name: /New measure/ }));
  await userEvent.click(screen.getByRole('radio', { name: 'Quick measure' }));
  await choose('% change from previous year', 'Calculation');
  await choose('Turnover', 'Base measure');
  expect(screen.getByLabelText('Measure name')).toHaveValue('Turnover YoY %');
  expect(screen.getByText(/Use in charts by Date › Year/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(latest).toEqual([
    expect.objectContaining({
      name: 'turnover_yoy',
      label: 'Turnover YoY %',
      kind: 'quick',
      quick: 'pct_change_prev_year',
      base: 'turnover',
      format: '.1%',
    }),
  ]);
});

test('a running total needs the field it runs along', async () => {
  render(<Harness />);
  await userEvent.click(screen.getByRole('button', { name: /New measure/ }));
  await userEvent.click(screen.getByRole('radio', { name: 'Quick measure' }));
  await choose('Running total', 'Calculation');
  await choose('Turnover', 'Base measure');
  const apply = screen.getByRole('button', { name: 'Apply' });
  expect(apply).toBeDisabled();
  await choose('Side', 'Runs along');
  expect(apply).toBeEnabled();
});

test("previews values in the measure's format", () => {
  expect(formatValue('.1%', 12.5363)).toBe('1253.6%');
  expect(formatValue(',.0f', 1234.5)).toBe('1,235');
  expect(formatValue(null, 1234.5)).toBe('1,234.5');
});
