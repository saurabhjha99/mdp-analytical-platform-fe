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
import { ColumnBuilderModal } from './ColumnBuilderModal';
import {
  definitionFromExtra,
  extraWithDefinition,
  referencedColumns,
} from './api';
import { parseScalar, starterDefinition } from './DefinitionForms';
import { BUILDER_EXTRA_KEY, ColumnDefinition, SourceColumn } from './types';

const COLUMNS: SourceColumn[] = [
  { column_name: 'deal_size', type: 'TEXT' },
  { column_name: 'sales', type: 'FLOAT' },
  { column_name: 'order_date', type: 'DATETIME', is_dttm: true },
];

const COMPILE = 'glob:*/api/v1/column_builder/compile';

afterEach(() => {
  fetchMock.clearHistory().removeRoutes();
});

const renderModal = (
  props: Partial<Parameters<typeof ColumnBuilderModal>[0]> = {},
) => {
  const onSave = jest.fn();
  render(
    <ColumnBuilderModal
      show
      onHide={jest.fn()}
      datasourceId={7}
      columns={COLUMNS}
      existingNames={['deal_size', 'sales', 'order_date']}
      onSave={onSave}
      {...props}
    />,
    { useRedux: true },
  );
  return { onSave };
};

test('stores and reads the definition in a column extra without losing keys', () => {
  const definition: ColumnDefinition = {
    type: 'date_part',
    column: 'order_date',
    part: 'year',
  };
  const extra = extraWithDefinition('{"certified_by":"Ana"}', definition);
  expect(JSON.parse(extra)).toEqual({
    certified_by: 'Ana',
    [BUILDER_EXTRA_KEY]: definition,
  });
  expect(definitionFromExtra(extra)).toEqual(definition);
  expect(definitionFromExtra('{"other":1}')).toBeNull();
  expect(definitionFromExtra('not json')).toBeNull();
  expect(definitionFromExtra(null)).toBeNull();
});

test('lists every column a definition reads from', () => {
  expect(
    referencedColumns({
      type: 'conditional',
      rules: [
        {
          conditions: [
            { column: 'deal_size', operator: '==', value: 'Large' },
            { column: 'sales', operator: '>', value: 10 },
          ],
          output: { column: 'deal_size' },
        },
      ],
      otherwise: { column: 'order_date' },
    }).sort(),
  ).toEqual(['deal_size', 'order_date', 'sales']);
});

test('typed numbers become numbers, other text stays text', () => {
  expect(parseScalar('12')).toBe(12);
  expect(parseScalar('1.5')).toBe(1.5);
  expect(parseScalar('Large')).toBe('Large');
  expect(parseScalar('')).toBe('');
});

test('starter definitions pick a suitable column', () => {
  expect(starterDefinition('bins', COLUMNS)).toMatchObject({ column: 'sales' });
  expect(starterDefinition('date_part', COLUMNS)).toMatchObject({
    column: 'order_date',
    part: 'year',
  });
});

test('asks for a valid, unique column name before saving', async () => {
  renderModal();
  const addButton = screen.getByRole('button', { name: 'Add column' });
  expect(addButton).toBeDisabled();

  await userEvent.type(screen.getByLabelText('Column name'), 'sales');
  expect(
    screen.getByText('A column with this name already exists.'),
  ).toBeVisible();

  await userEvent.clear(screen.getByLabelText('Column name'));
  await userEvent.type(screen.getByLabelText('Column name'), '1bad');
  expect(
    screen.getByText(
      'Use letters, numbers and underscores, starting with a letter.',
    ),
  ).toBeVisible();
});

test('compiles the definition and hands back a calculated column', async () => {
  fetchMock.post(COMPILE, {
    result: {
      expression: `CASE WHEN "deal_size" = 'Large' THEN 'Key' END`,
      type: 'STRING',
      dialect: 'sqlite',
    },
  });
  const { onSave } = renderModal();
  await userEvent.type(screen.getByLabelText('Column name'), 'deal_category');
  await userEvent.type(screen.getByLabelText('Label'), 'Deal category');
  await userEvent.click(screen.getByRole('button', { name: 'Add column' }));

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  const [[column]] = onSave.mock.calls;
  expect(column).toMatchObject({
    column_name: 'deal_category',
    verbose_name: 'Deal category',
    expression: `CASE WHEN "deal_size" = 'Large' THEN 'Key' END`,
    type: 'VARCHAR',
    filterable: true,
    groupby: true,
  });
  expect(definitionFromExtra(column.extra)?.type).toBe('conditional');

  const request = JSON.parse(
    String(fetchMock.callHistory.lastCall(COMPILE)?.options.body),
  );
  expect(request.datasource_id).toBe(7);
  expect(request.definition.type).toBe('conditional');
});

test('shows the server message when the column cannot be compiled', async () => {
  fetchMock.post(COMPILE, {
    status: 422,
    body: { message: "Splitting text isn't supported on SQLite." },
  });
  const { onSave } = renderModal();
  await userEvent.type(screen.getByLabelText('Column name'), 'first_name');
  await userEvent.click(screen.getByRole('button', { name: 'Add column' }));

  expect(
    await screen.findByText("Splitting text isn't supported on SQLite."),
  ).toBeVisible();
  expect(onSave).not.toHaveBeenCalled();
});

test('reopens a builder column with its definition and name', () => {
  renderModal({
    initial: {
      columnName: 'order_year',
      verboseName: 'Order year',
      definition: { type: 'date_part', column: 'order_date', part: 'year' },
    },
    existingNames: ['order_year', 'sales'],
  });
  expect(screen.getByText('Edit column')).toBeInTheDocument();
  expect(screen.getByLabelText('Column name')).toHaveValue('order_year');
  expect(screen.getByRole('button', { name: 'Update column' })).toBeEnabled();
});

test('reads column references out of a formula', () => {
  expect(
    referencedColumns({
      type: 'formula',
      formula: "IF([sales] > 10, [deal_size], '[not a column]')",
    }).sort(),
  ).toEqual(['deal_size', 'not a column', 'sales'].sort());
});

test('sends a formula definition when building a formula column', async () => {
  fetchMock.post(COMPILE, {
    result: {
      expression: 'ROUND("sales" * 1.18, 2)',
      type: 'FLOAT',
      dialect: 'sqlite',
    },
  });
  const { onSave } = renderModal();
  await userEvent.type(screen.getByLabelText('Column name'), 'sales_incl_tax');
  await userEvent.click(screen.getByText('Formula'));
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Formula' }),
    'ROUND([[sales] * 1.18, 2)',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Add column' }));

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  const request = JSON.parse(
    String(fetchMock.callHistory.lastCall(COMPILE)?.options.body),
  );
  expect(request.definition).toEqual({
    type: 'formula',
    formula: 'ROUND([sales] * 1.18, 2)',
  });
  expect(onSave.mock.calls[0][0]).toMatchObject({ type: 'FLOAT' });
});
