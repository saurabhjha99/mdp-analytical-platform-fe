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
  gridProblem,
  parseClipboard,
  pasteInto,
  toCsv,
} from './EnterDataModal';

test('cells copied from a spreadsheet split into rows and columns', () => {
  expect(parseClipboard('a\tb\r\n1\t2\r\n')).toEqual([
    ['a', 'b'],
    ['1', '2'],
  ]);
});

test('pasting into the header takes the first line as column names', () => {
  const grid = pasteInto(
    { columns: ['column_1'], rows: [['']] },
    [
      ['region', 'target'],
      ['North', '100'],
      ['South', '80'],
    ],
    -1,
    0,
  );
  expect(grid).toEqual({
    columns: ['region', 'target'],
    rows: [
      ['North', '100'],
      ['South', '80'],
    ],
  });
});

test('pasting into a cell grows the grid from there', () => {
  const grid = pasteInto(
    { columns: ['a', 'b'], rows: [['x', '']] },
    [['1', '2', '3']],
    1,
    0,
  );
  expect(grid.columns).toEqual(['a', 'b', 'column_3']);
  expect(grid.rows).toEqual([
    ['x', '', ''],
    ['1', '2', '3'],
  ]);
});

test('CSV quotes what needs quoting and skips empty rows', () => {
  expect(
    toCsv({
      columns: ['name', 'note'],
      rows: [
        ['Pune, MH', 'say "hi"'],
        ['', ''],
      ],
    }),
  ).toBe('name,note\n"Pune, MH","say ""hi"""');
});

test('column names must be valid and different, with some data', () => {
  expect(gridProblem({ columns: ['a', 'A'], rows: [['1', '2']] })).toMatch(
    'different',
  );
  expect(gridProblem({ columns: ['1a'], rows: [['1']] })).toMatch('letters');
  expect(gridProblem({ columns: ['a'], rows: [['']] })).toMatch('at least');
  expect(gridProblem({ columns: ['a'], rows: [['1']] })).toBeNull();
});
