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
import { show } from './AnswerView';

test('formats numbers, including numbers sent as text', () => {
  expect(show(169602946.37)).toBe((169602946.37).toLocaleString());
  expect(show('169602946.37')).toBe((169602946.37).toLocaleString());
  expect(show('-4496')).toBe((-4496).toLocaleString());
  expect(show('Cash')).toBe('Cash');
  expect(show('2026-12-01')).toBe('2026-12-01');
  expect(show(null)).toBe('');
});
