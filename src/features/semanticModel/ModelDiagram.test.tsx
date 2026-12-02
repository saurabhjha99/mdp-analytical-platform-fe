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
import { fireEvent, render, screen } from 'spec/helpers/testing-library';
import { checkProblem, ModelDiagram } from './ModelDiagram';
import { RelationshipEditor } from './RelationshipEditor';
import { Relationship, TableInfo } from './types';

const infos: Record<number, TableInfo> = {
  1: {
    id: 1,
    table_name: 'cm_trades',
    columns: [
      { name: 'trade_id', type: 'VARCHAR', calculated: false },
      { name: 'client_code', type: 'VARCHAR', calculated: false },
      { name: 'big_trade', type: null, calculated: true },
    ],
  },
  2: {
    id: 2,
    table_name: 'cm_clients',
    columns: [
      { name: 'client_code', type: 'VARCHAR', calculated: false },
      { name: 'client_name', type: 'VARCHAR', calculated: false },
    ],
  },
};

const relationship: Relationship = {
  id: 'r1',
  from_dataset_id: 1,
  from_column: 'client_code',
  to_dataset_id: 2,
  to_column: 'client_code',
  cardinality: 'many_to_one',
  active: true,
  assume_integrity: false,
};

const noop = () => {};

test('the diagram shows tables, the fact table and relationship ends', () => {
  const onSelect = jest.fn();
  const onSetFact = jest.fn();
  render(
    <ModelDiagram
      tables={[
        { dataset_id: 1, x: 40, y: 40 },
        { dataset_id: 2, x: 400, y: 40 },
      ]}
      infos={infos}
      factId={1}
      relationships={[relationship]}
      checks={{}}
      selected={null}
      onMove={noop}
      onConnect={noop}
      onSelect={onSelect}
      onSetFact={onSetFact}
      onRemove={noop}
    />,
  );
  expect(screen.getByText('Fact')).toBeInTheDocument();
  expect(screen.getByText('ƒ big_trade')).toBeInTheDocument();
  // Calculated columns can't be related.
  expect(screen.queryByLabelText('Relate big_trade')).not.toBeInTheDocument();
  expect(screen.getByText('*')).toBeInTheDocument();
  expect(screen.getByText('1')).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('relationship-r1'));
  expect(onSelect).toHaveBeenCalledWith('r1');
  fireEvent.click(screen.getByLabelText('Make cm_clients the fact table'));
  expect(onSetFact).toHaveBeenCalledWith(2);
});

test('check results read as one line', () => {
  expect(checkProblem(undefined)).toBeNull();
  expect(
    checkProblem({
      id: 'r',
      unique: true,
      duplicate_keys: 0,
      unmatched_rows: 0,
    }),
  ).toBeNull();
  expect(
    checkProblem({
      id: 'r',
      unique: false,
      duplicate_keys: 3,
      unmatched_rows: 5,
    }),
  ).toBe('3 duplicate keys on the one side · 5 rows find no match');
});

test('the editor swaps sides and toggles integrity', () => {
  const onChange = jest.fn();
  render(
    <RelationshipEditor
      relationship={relationship}
      infos={infos}
      onChange={onChange}
      onDelete={noop}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Swap sides/ }));
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ from_dataset_id: 2, to_dataset_id: 1 }),
  );
  fireEvent.click(screen.getByRole('checkbox'));
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ assume_integrity: true }),
  );
});
