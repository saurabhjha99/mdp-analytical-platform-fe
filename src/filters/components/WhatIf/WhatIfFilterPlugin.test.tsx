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
import WhatIfFilterPlugin from './WhatIfFilterPlugin';
import {
  PluginFilterWhatIfProps,
  PluginFilterWhatIfQueryFormData,
  resolveWhatIf,
  whatIfMask,
} from './types';

const formData = {
  datasource: '',
  viz_type: 'filter_whatif',
  nativeFilterId: 'NATIVE_FILTER-price',
  paramName: 'price_change',
  paramMin: -20,
  paramMax: 20,
  paramStep: 1,
  paramDefault: 5,
} as unknown as PluginFilterWhatIfQueryFormData;

const props = (overrides: Partial<PluginFilterWhatIfProps> = {}) =>
  ({
    formData,
    height: 40,
    width: 300,
    filterState: {},
    setDataMask: jest.fn(),
    setFocusedFilter: jest.fn(),
    unsetFocusedFilter: jest.fn(),
    setHoveredFilter: jest.fn(),
    unsetHoveredFilter: jest.fn(),
    setFilterActive: jest.fn(),
    ...overrides,
  }) as PluginFilterWhatIfProps;

test('settings are completed and kept in range', () => {
  expect(resolveWhatIf({ paramName: 'p' })).toEqual({
    name: 'p',
    min: 0,
    max: 100,
    step: 1,
    defaultValue: 0,
  });
  expect(
    resolveWhatIf({
      paramMin: 10,
      paramMax: 5,
      paramStep: -1,
      paramDefault: 99,
    }),
  ).toMatchObject({ min: 10, max: 10, step: 1, defaultValue: 10 });
});

test('the value travels as a whatif: filter', () => {
  expect(whatIfMask('price_change', 7)).toEqual({
    extraFormData: {
      filters: [{ col: 'whatif:price_change', op: '==', val: 7 }],
    },
    filterState: { value: [7], label: '7' },
  });
});

test('starts at its default', async () => {
  const p = props();
  render(<WhatIfFilterPlugin {...p} />);
  await waitFor(() =>
    expect(p.setDataMask).toHaveBeenCalledWith(whatIfMask('price_change', 5)),
  );
});

test('a viewer types a value, kept within range', async () => {
  const p = props({ filterState: { value: [5] } });
  render(<WhatIfFilterPlugin {...p} />);
  const input = screen.getByRole('spinbutton', { name: 'Value' });
  await userEvent.clear(input);
  await userEvent.type(input, '12');
  expect(p.setDataMask).toHaveBeenLastCalledWith(
    whatIfMask('price_change', 12),
  );
  expect(p.setDataMask).not.toHaveBeenCalledWith(whatIfMask('price_change', 5));
});

test('"Clear all" puts it back to the default', async () => {
  const onClearAllComplete = jest.fn();
  const p = props({
    filterState: { value: [12] },
    clearAllTrigger: true,
    onClearAllComplete,
  });
  render(<WhatIfFilterPlugin {...p} />);
  await waitFor(() =>
    expect(p.setDataMask).toHaveBeenCalledWith(whatIfMask('price_change', 5)),
  );
  expect(onClearAllComplete).toHaveBeenCalledWith('NATIVE_FILTER-price');
});

test('asks for a name when it has none', () => {
  render(
    <WhatIfFilterPlugin
      {...props({ formData: { ...formData, paramName: 'not a name' } })}
    />,
  );
  expect(
    screen.getByText('Name the parameter in its settings.'),
  ).toBeInTheDocument();
});
