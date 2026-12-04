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
import { GenericDataType } from '@apache-superset/core/common';
import { createAdhocMetricFromColumn } from 'src/explore/components/controls/DndColumnSelectControl/DndMetricSelect';
import { categoryHtml } from '../../../plugins/plugin-chart-table/src/utils/formatValue';
import { foldFieldProperties, liftFieldProperties, suggestCategory } from '.';

test('suggests categories from column names', () => {
  expect(suggestCategory('store_lat')).toBe('latitude');
  expect(suggestCategory('product_image_url')).toBe('image_url');
  expect(suggestCategory('CITY_NAME')).toBe('city');
  expect(suggestCategory('amount')).toBeNull();
});

test('lifts properties out of extra and folds them back', () => {
  const extra = { mdp_category: 'city', certification: { details: 'x' } };
  const column = liftFieldProperties({ column_name: 'city' }, extra);
  expect(column.mdp_category).toBe('city');
  const edited = { ...column, mdp_category: '', mdp_format: ',.2f' };
  expect(foldFieldProperties(edited, extra)).toEqual({
    certification: { details: 'x' },
    mdp_format: ',.2f',
  });
  // a column never lifted leaves extra as it was
  expect(foldFieldProperties({}, extra)).toEqual(extra);
});

test('web, image and email values become links, pictures and mail links', () => {
  expect(categoryHtml('web_url', 'https://example.com/a?b=1')).toBe(
    '<a href="https://example.com/a?b=1" target="_blank">https://example.com/a?b=1</a>',
  );
  expect(categoryHtml('image_url', 'https://example.com/p.png')).toContain(
    '<img src="https://example.com/p.png"',
  );
  expect(categoryHtml('email', 'a@b.co')).toBe(
    '<a href="mailto:a@b.co">a@b.co</a>',
  );
  // anything unsafe stays plain text
  expect(categoryHtml('web_url', 'javascript:alert(1)')).toBeNull();
  expect(categoryHtml('image_url', '"><script>')).toBeNull();
  expect(categoryHtml('city', 'Pune')).toBeNull();
  expect(categoryHtml('web_url', 42)).toBeNull();
});

test('dropping a field on a metric uses its default summarization', () => {
  const column = (summarize?: string) => ({
    column_name: 'price',
    type_generic: GenericDataType.Numeric,
    ...(summarize ? { mdp_properties: { summarize } } : {}),
  });
  expect(createAdhocMetricFromColumn(column('avg') as never).aggregate).toBe(
    'AVG',
  );
  expect(
    createAdhocMetricFromColumn(column('none') as never).aggregate,
  ).toBeFalsy();
  expect(createAdhocMetricFromColumn(column() as never).aggregate).toBe('SUM');
});
