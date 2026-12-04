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
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import IconFormattingControl from './IconFormattingControl';
import LinkFormattingControl from './LinkFormattingControl';

const columns = [
  { value: 'turnover', label: 'Turnover' },
  { value: 'client_name', label: 'Client' },
];

const choose = async (label: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  const options = await screen.findAllByText(option, {
    selector:
      '.ant-select-item-option-content, .ant-select-item-option-content *',
  });
  await userEvent.click(options[options.length - 1]);
};

test('adds an icon set as one rule per icon', async () => {
  const onChange = jest.fn();
  render(
    <IconFormattingControl
      name="icon_formatting"
      label="Icons"
      columns={columns}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByText('Add icon rule'));
  await choose('Column', 'Turnover');
  await choose('Start from', 'Traffic lights (≥ 100 / 50–100 / < 50)');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  const rules = onChange.mock.calls.at(-1)[0];
  expect(rules.map((r: { icon: string }) => r.icon)).toEqual([
    'dot-green',
    'dot-amber',
    'dot-red',
  ]);
  expect(rules.every((r: { column: string }) => r.column === 'turnover')).toBe(
    true,
  );
  expect(screen.getAllByRole('img', { name: /light/ })).toHaveLength(3);
});

test('adds a single icon rule with its value', async () => {
  const onChange = jest.fn();
  render(
    <IconFormattingControl
      name="icon_formatting"
      label="Icons"
      columns={columns}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByText('Add icon rule'));
  await choose('Column', 'Turnover');
  const apply = screen.getByRole('button', { name: 'Apply' });
  expect(apply).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '500');
  await userEvent.click(apply);
  await waitFor(() =>
    expect(onChange).toHaveBeenLastCalledWith([
      {
        column: 'turnover',
        operator: '>',
        icon: 'arrow-up',
        position: 'before',
        targetValue: 500,
      },
    ]),
  );
});

test('refuses a link that is not to the web, email or this site', async () => {
  const onChange = jest.fn();
  render(
    <LinkFormattingControl
      name="link_formatting"
      label="Web links"
      columns={columns}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByText('Add link'));
  await choose('Column', 'Client');
  const link = screen.getByRole('textbox', { name: 'Link' });
  await userEvent.type(link, 'javascript:alert({{value})');
  expect(
    screen.getByText('Start the link with https://, http://, mailto: or /'),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  await userEvent.clear(link);
  await userEvent.type(link, 'https://crm.example.com/c/{{client_name}');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(onChange).toHaveBeenLastCalledWith([
      {
        column: 'client_name',
        mode: 'template',
        newTab: true,
        template: 'https://crm.example.com/c/{client_name}',
      },
    ]),
  );
  expect(
    screen.getByText('Client → https://crm.example.com/c/{client_name}'),
  ).toBeInTheDocument();
});
