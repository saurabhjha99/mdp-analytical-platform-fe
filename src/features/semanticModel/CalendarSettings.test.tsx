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
import { CalendarSettings, dateColumns } from './CalendarSettings';
import { SemanticModel, TableInfo } from './types';

const infos: Record<number, TableInfo> = {
  1: {
    id: 1,
    table_name: 'cm_trades',
    columns: [
      { name: 'trade_id', type: 'VARCHAR(16)', calculated: false },
      { name: 'trade_date', type: 'DATE', calculated: false },
      { name: 'trade_time', type: 'DATETIME', calculated: false },
    ],
  },
  2: {
    id: 2,
    table_name: 'dim_date',
    columns: [{ name: 'calendar_date', type: 'DATE', calculated: false }],
  },
};

const base: SemanticModel = {
  tables: [
    { dataset_id: 1, x: 0, y: 0 },
    { dataset_id: 2, x: 300, y: 0 },
  ],
  fact_dataset_id: 1,
  relationships: [],
};

test('date columns come first', () => {
  expect(dateColumns(infos[1]).map(c => c.name)).toEqual([
    'trade_date',
    'trade_time',
    'trade_id',
  ]);
});

test('without a calendar only the source choice is shown', () => {
  render(<CalendarSettings model={base} infos={infos} onChange={jest.fn()} />);
  expect(screen.getByText('No calendar')).toBeInTheDocument();
  expect(screen.queryByText('Fiscal year starts in')).not.toBeInTheDocument();
});

test('a marked date table shows its settings and its check', () => {
  render(
    <CalendarSettings
      model={{
        ...base,
        calendar: {
          dataset_id: 2,
          column: 'calendar_date',
          fiscal_year_start_month: 4,
          time_intelligence: ['fytd', 'fytd_ly'],
        },
      }}
      infos={infos}
      check={{
        id: 'calendar',
        unique: true,
        duplicate_keys: 0,
        missing_dates: 3,
      }}
      onChange={jest.fn()}
    />,
  );
  expect(screen.getByText('dim_date (mark as date table)')).toBeInTheDocument();
  expect(screen.getByText('April')).toBeInTheDocument();
  expect(screen.getByLabelText('Fiscal year to date')).toBeChecked();
  expect(screen.getByLabelText('Month to date')).not.toBeChecked();
  expect(screen.getByText('3 dates are missing')).toBeInTheDocument();
});

const withCalendar: SemanticModel = {
  ...base,
  calendar: {
    dataset_id: 1,
    column: 'trade_date',
    fiscal_year_start_month: 2,
    time_intelligence: [],
  },
};

/** The option in the dropdown opened last (earlier ones stay in the page). */
async function choose(option: string, select: string) {
  await userEvent.click(screen.getByRole('combobox', { name: select }));
  const matches = await screen.findAllByTitle(option);
  await userEvent.click(matches[matches.length - 1]);
}

test('turns on an NRF-style retail calendar', async () => {
  const onChange = jest.fn();
  render(
    <CalendarSettings model={withCalendar} infos={infos} onChange={onChange} />,
  );
  await choose('4-4-5 weeks', 'Retail calendar');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      retail: {
        pattern: '445',
        week_start: 6,
        rule: 'nearest',
        named_by: 'start',
      },
    }),
  );
});

test('describes the retail year in words', () => {
  render(
    <CalendarSettings
      model={{
        ...withCalendar,
        calendar: {
          ...withCalendar.calendar!,
          retail: {
            pattern: '13',
            week_start: 0,
            rule: 'on_or_after',
            named_by: 'end',
          },
        },
      }}
      infos={infos}
      onChange={jest.fn()}
    />,
  );
  expect(
    screen.getByText('Year starts on the first Monday from 1 February'),
  ).toBeInTheDocument();
  expect(screen.getByText('Named by the year it ends in')).toBeInTheDocument();
});
