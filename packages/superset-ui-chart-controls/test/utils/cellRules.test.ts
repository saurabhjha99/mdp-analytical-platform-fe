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
  cellIcon,
  cellLink,
  Comparator,
  ICON_SETS,
  IconRule,
  meetsCondition,
  safeUrl,
} from '../../src';

test('conditions compare numbers, text and emptiness', () => {
  expect(
    meetsCondition(5, { operator: Comparator.GreaterThan, targetValue: 3 }),
  ).toBe(true);
  expect(
    meetsCondition('5', { operator: Comparator.GreaterThan, targetValue: '3' }),
  ).toBe(true);
  expect(
    meetsCondition(3, { operator: Comparator.GreaterThan, targetValue: 3 }),
  ).toBe(false);
  expect(
    meetsCondition(50, {
      operator: Comparator.BetweenOrLeftEqual,
      targetValueLeft: 50,
      targetValueRight: 100,
    }),
  ).toBe(true);
  expect(
    meetsCondition(100, {
      operator: Comparator.BetweenOrLeftEqual,
      targetValueLeft: 50,
      targetValueRight: 100,
    }),
  ).toBe(false);
  expect(
    meetsCondition('Cash', { operator: Comparator.Equal, targetValue: 'Cash' }),
  ).toBe(true);
  expect(
    meetsCondition('F&O desk', {
      operator: Comparator.Containing,
      targetValue: 'F&O',
    }),
  ).toBe(true);
  expect(meetsCondition(null, { operator: Comparator.IsNull })).toBe(true);
  expect(
    meetsCondition(null, { operator: Comparator.GreaterThan, targetValue: 0 }),
  ).toBe(false);
  expect(
    meetsCondition('abc', { operator: Comparator.LessThan, targetValue: 1 }),
  ).toBe(false);
});

test('the first matching rule of the column wins', () => {
  const rules: IconRule[] = ICON_SETS.find(s => s.id === 'traffic')!.rules.map(
    r => ({ ...r, column: 'score' }),
  );
  expect(cellIcon(rules, 'score', 120)?.icon).toBe('dot-green');
  expect(cellIcon(rules, 'score', 70)?.icon).toBe('dot-amber');
  expect(cellIcon(rules, 'score', 10)).toEqual({
    icon: 'dot-red',
    position: 'before',
  });
  expect(cellIcon(rules, 'other', 120)).toBeUndefined();
  expect(cellIcon(rules, 'score', null)).toBeUndefined();
});

test('only web, email and same-site links are made', () => {
  expect(safeUrl('https://example.com/a')).toBe('https://example.com/a');
  expect(safeUrl(' mailto:desk@example.com ')).toBe('mailto:desk@example.com');
  expect(safeUrl('/dashboard/11/')).toBe('/dashboard/11/');
  expect(safeUrl('javascript:alert(1)')).toBeUndefined();
  expect(safeUrl('JAVASCRIPT:alert(1)')).toBeUndefined();
  expect(safeUrl('//evil.example.com')).toBeUndefined();
  expect(safeUrl('data:text/html,x')).toBeUndefined();
  expect(safeUrl(42)).toBeUndefined();
});

test('links come from the value or a template filled from the row', () => {
  expect(
    cellLink([{ column: 'site', mode: 'value' }], 'site', 'https://a.example'),
  ).toEqual({
    href: 'https://a.example',
    newTab: true,
  });
  expect(
    cellLink([{ column: 'site', mode: 'value' }], 'site', 'javascript:x'),
  ).toBeUndefined();
  const template = [
    {
      column: 'client_name',
      mode: 'template' as const,
      template: 'https://crm.example.com/c/{client_code}?q={value}',
      newTab: false,
    },
  ];
  expect(
    cellLink(template, 'client_name', 'A & B', { client_code: 'C/01' }),
  ).toEqual({
    href: 'https://crm.example.com/c/C%2F01?q=A%20%26%20B',
    newTab: false,
  });
  // A missing value makes no link rather than a broken one.
  expect(cellLink(template, 'client_name', 'A', {})).toBeUndefined();
  // A value can't turn a template into a script link.
  expect(
    cellLink(
      [{ column: 'x', mode: 'template', template: '{value}' }],
      'x',
      'javascript:alert(1)',
    ),
  ).toBeUndefined();
});
