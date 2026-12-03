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
import { ObjectSecurityEditor } from './ObjectSecurityEditor';
import { ModelColumn, SemanticModel } from './types';

const fields: ModelColumn[] = [
  { name: 'client_name', label: 'Client', type: 'STRING', dataset_id: 1 },
  { name: 'brokerage', label: 'Brokerage', type: 'FLOAT', dataset_id: 1 },
];
const model: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};

test('adding a role starts with nothing hidden', () => {
  const onChange = jest.fn();
  render(
    <ObjectSecurityEditor
      model={model}
      fields={fields}
      roles={['Gamma', 'Alpha']}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Add role/ }));
  expect(onChange).toHaveBeenCalledWith({ Gamma: [] });
});

test('rules show the hidden fields and can be removed', () => {
  const onChange = jest.fn();
  render(
    <ObjectSecurityEditor
      model={{ ...model, object_security: { Gamma: ['client_name'] } }}
      fields={fields}
      roles={['Gamma']}
      onChange={onChange}
    />,
  );
  expect(screen.getByText('Client')).toBeInTheDocument();
  // Every role already has rules: nothing left to add.
  expect(screen.getByRole('button', { name: /Add role/ })).toBeDisabled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove rules for Gamma' }),
  );
  expect(onChange).toHaveBeenCalledWith({});
});
