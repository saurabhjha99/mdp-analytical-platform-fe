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
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import PersonalDataEditor from './PersonalDataEditor';
import { DatasetRules, example } from './api';

const dataset: DatasetRules = {
  id: 13,
  table_name: 'clients',
  schema: 'public',
  database: 'examples',
  is_virtual: false,
  columns: [
    { name: 'pan_no', type: 'VARCHAR', is_calculated: false },
    { name: 'email', type: 'VARCHAR', is_calculated: false },
    { name: 'amount', type: 'FLOAT', is_calculated: false },
  ],
  rules: { email: { rule: 'email' } },
  exempt_roles: [],
  suggestions: { pan_no: { rule: 'partial', first: 0, last: 4 } },
};

test('example shows how a rule looks', () => {
  expect(example({ rule: 'partial', first: 0, last: 4 })).toBe('••••••3210');
  expect(example({ rule: 'partial', first: 2, last: 2 })).toBe('98••••••10');
  expect(example({ rule: 'partial', first: 6, last: 6 })).toBe('••••••');
  expect(example({ rule: 'email' })).toBe('•••@company.com');
  expect(example({ rule: 'hash' })).toMatch(/^tok_/);
  expect(example(undefined)).toBe('9876543210');
});

test('lists columns with their protection and flags personal-looking ones', () => {
  render(
    <PersonalDataEditor
      dataset={dataset}
      roles={[]}
      saving={false}
      onSave={jest.fn()}
    />,
  );
  expect(screen.getByText('pan_no')).toBeInTheDocument();
  expect(screen.getByText('Looks personal')).toBeInTheDocument();
  expect(screen.getByText('•••@company.com')).toBeInTheDocument();
  expect(
    screen.getByText(/look like personal data: pan_no/),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('applying suggestions and saving sends the rules', async () => {
  const onSave = jest.fn();
  render(
    <PersonalDataEditor
      dataset={dataset}
      roles={['Alpha']}
      saving={false}
      onSave={onSave}
    />,
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Apply suggestions' }),
  );
  expect(screen.queryByText('Looks personal')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledWith(
    {
      pan_no: { rule: 'partial', first: 0, last: 4 },
      email: { rule: 'email' },
    },
    [],
  );
});

test('warns about virtual datasets', () => {
  render(
    <PersonalDataEditor
      dataset={{ ...dataset, is_virtual: true }}
      roles={[]}
      saving={false}
      onSave={jest.fn()}
    />,
  );
  expect(screen.getByText(/This is a virtual dataset/)).toBeInTheDocument();
});
