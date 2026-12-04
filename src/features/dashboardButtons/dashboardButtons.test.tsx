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
import DashboardButton from './DashboardButton';
import { PageNavigator } from './Navigators';
import { actionProblem, DEFAULT_BUTTON, isSafeUrl } from './types';
import { currentFilterValues } from './useButtonAction';

const LAYOUT = {
  ROOT_ID: { id: 'ROOT_ID', type: 'ROOT', children: ['TABS-1'] },
  'TABS-1': {
    id: 'TABS-1',
    type: 'TABS',
    children: ['TAB-a', 'TAB-b'],
    parents: ['ROOT_ID'],
  },
  'TAB-a': {
    id: 'TAB-a',
    type: 'TAB',
    children: [],
    parents: ['ROOT_ID', 'TABS-1'],
    meta: { text: 'Overview' },
  },
  'TAB-b': {
    id: 'TAB-b',
    type: 'TAB',
    children: [],
    parents: ['ROOT_ID', 'TABS-1'],
    meta: { text: 'Detail' },
  },
};
const STATE = {
  dashboardLayout: { past: [], present: LAYOUT, future: [] },
  dashboardState: { activeTabs: ['TAB-a'] },
  dashboardInfo: { id: 6 },
  dataMask: {},
  nativeFilters: { filters: {} },
};

test('only safe web addresses', () => {
  expect(isSafeUrl('https://example.com/x')).toBe(true);
  expect(isSafeUrl('/dashboard/5/')).toBe(true);
  expect(isSafeUrl('javascript:alert(1)')).toBe(false);
  expect(isSafeUrl('//evil.example')).toBe(false);
  expect(isSafeUrl('data:text/html,x')).toBe(false);
});

test('a button needs a label and a complete action', () => {
  expect(actionProblem(DEFAULT_BUTTON)).toBe('label');
  expect(actionProblem({ ...DEFAULT_BUTTON, label: 'Go' })).toBe('tab');
  expect(
    actionProblem({
      label: 'Go',
      style: 'primary',
      action: { type: 'tab', tabId: 'TAB-b' },
    }),
  ).toBeNull();
});

test('current filter values come from the applied filters', () => {
  expect(
    currentFilterValues({
      f1: {
        extraFormData: {
          filters: [{ col: 'region', op: 'IN', val: ['North'] }],
        },
      },
      f2: { extraFormData: {} },
    } as never),
  ).toEqual([{ col: 'region', val: 'North' }]);
});

test('page navigator lists the top-level tabs and shows the active one', () => {
  render(<PageNavigator dashboardData={{} as never} />, {
    useRedux: true,
    initialState: STATE,
  });
  expect(screen.getByRole('button', { name: 'Overview' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('button', { name: 'Detail' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('a button is set up in edit mode', async () => {
  const updateMeta = jest.fn();
  render(
    <DashboardButton
      dashboardData={{} as never}
      meta={{}}
      editMode
      updateMeta={updateMeta}
    />,
    { useRedux: true, initialState: STATE },
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Button settings' }),
  );
  await userEvent.type(screen.getByLabelText('Button text'), 'See detail');
  await userEvent.click(screen.getByRole('combobox', { name: 'Page' }));
  await userEvent.click((await screen.findAllByTitle('Detail')).pop()!);
  await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(updateMeta).toHaveBeenCalledWith('button', {
    label: 'See detail',
    style: 'primary',
    action: { type: 'tab', tabId: 'TAB-b' },
  });
});
