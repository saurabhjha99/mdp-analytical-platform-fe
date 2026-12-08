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

test('shows labelled figures only, keeps line breaks and every column', () => {
  const { render, screen } = jest.requireActual('spec/helpers/testing-library');
  const AnswerView = jest.requireActual('./AnswerView').default;
  render(
    <AnswerView
      answer={{
        status: 'answered',
        text: 'Estimates:\n- December: 6,357',
        figures: [
          { label: '', value: 6357, query_id: 'q1' },
          { label: 'December', value: 6357, query_id: 'q1' },
        ],
        chart: null,
        queries: [
          {
            id: 'q1',
            tool: 'forecast',
            arguments: {},
            row_count: 2,
            rows: [
              { period: '2026-11-01', kind: 'actual', value: 6258 },
              {
                period: '2026-12-01',
                kind: 'estimate',
                value: 6357,
                low: 5939,
                high: 6766,
              },
            ],
          },
        ],
        usage: {
          input_tokens: 1,
          output_tokens: 1,
          model: 'm',
          milliseconds: 1,
          tool_calls: 1,
        },
        error: null,
      }}
    />,
  );
  expect(screen.getAllByText(/December: 6,357/)).toHaveLength(2);
  // A scrolling table renders its header twice (one copy measures widths).
  expect(screen.getAllByText('low').length).toBeGreaterThan(0);
  expect(screen.getAllByText('high').length).toBeGreaterThan(0);
});
