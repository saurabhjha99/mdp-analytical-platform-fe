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
import { categoryHtml } from '../src/utils/formatValue';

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
});

test('anything unsafe or uncategorised stays plain text', () => {
  expect(categoryHtml('web_url', 'javascript:alert(1)')).toBeNull();
  expect(categoryHtml('image_url', '"><script>')).toBeNull();
  expect(
    categoryHtml('web_url', 'https://x.example/"onmouseover=1'),
  ).toBeNull();
  expect(categoryHtml('city', 'Pune')).toBeNull();
  expect(categoryHtml('web_url', 42)).toBeNull();
  expect(categoryHtml(undefined, 'https://example.com')).toBeNull();
});
