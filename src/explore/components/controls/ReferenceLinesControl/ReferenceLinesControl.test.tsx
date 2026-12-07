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
import ReferenceLinesControl, { describeLine } from '.';

const choose = async (label: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  const options = await screen.findAllByText(option, {
    selector: '.ant-select-item-option-content',
  });
  await userEvent.click(options[options.length - 1]);
};

test('describes each line', () => {
  expect(describeLine({ kind: 'average' })).toBe('Average');
  expect(describeLine({ kind: 'percentile', percentile: 75 })).toBe(
    '75th percentile',
  );
  expect(
    describeLine({
      kind: 'constant',
      value: 100,
      label: 'Target',
      series: 'Turnover',
    }),
  ).toBe('Target (Constant 100) · Turnover');
});

test('adds a percentile line for one series', async () => {
  const onChange = jest.fn();
  render(
    <ReferenceLinesControl
      name="analytics_lines"
      label="Reference lines"
      seriesChoices={[
        { value: 'turnover', label: 'turnover' },
        { value: 'orders', label: 'orders' },
      ]}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByText('Add reference line'));
  await choose('Line', 'Percentile');
  const share = screen.getByRole('spinbutton', { name: 'Percentile' });
  await userEvent.clear(share);
  await userEvent.type(share, '75');
  await choose('Series', 'orders');
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(onChange).toHaveBeenLastCalledWith([
      { kind: 'percentile', percentile: 75, series: 'orders' },
    ]),
  );
  expect(screen.getByText('75th percentile · orders')).toBeInTheDocument();
});

test('a constant line needs its value', async () => {
  render(
    <ReferenceLinesControl
      name="analytics_lines"
      label="Reference lines"
      seriesChoices={[]}
      onChange={jest.fn()}
    />,
  );
  await userEvent.click(screen.getByText('Add reference line'));
  await choose('Line', 'Constant');
  expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  await userEvent.type(screen.getByRole('spinbutton', { name: 'Value' }), '50');
  expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled();
});
