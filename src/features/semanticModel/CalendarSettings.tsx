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
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  Checkbox,
  Flex,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { checkProblem } from './ModelDiagram';
import {
  Calendar,
  RelationshipCheck,
  RetailCalendar,
  SemanticModel,
  TableInfo,
  TimeVariant,
} from './types';

const MONTHS = [
  t('January'),
  t('February'),
  t('March'),
  t('April'),
  t('May'),
  t('June'),
  t('July'),
  t('August'),
  t('September'),
  t('October'),
  t('November'),
  t('December'),
];

export const VARIANTS: { value: TimeVariant; label: string }[] = [
  { value: 'mtd', label: t('Month to date') },
  { value: 'qtd', label: t('Quarter to date') },
  { value: 'ytd', label: t('Year to date') },
  { value: 'fytd', label: t('Fiscal year to date') },
  { value: 'fytd_ly', label: t('Same period last fiscal year') },
  { value: 'fytd_yoy', label: t('Fiscal YTD vs last year %') },
];

const WEEKDAYS = [
  t('Monday'),
  t('Tuesday'),
  t('Wednesday'),
  t('Thursday'),
  t('Friday'),
  t('Saturday'),
  t('Sunday'),
];

export const PATTERNS: {
  value: RetailCalendar['pattern'] | '';
  label: string;
}[] = [
  { value: '', label: t('None') },
  { value: '445', label: t('4-4-5 weeks') },
  { value: '454', label: t('4-5-4 weeks') },
  { value: '544', label: t('5-4-4 weeks') },
  { value: '13', label: t('13 periods of 4 weeks') },
];

/** The NRF retail calendar: Sunday nearest 1 February, 4-4-5. */
const DEFAULT_RETAIL: RetailCalendar = {
  pattern: '445',
  week_start: 6,
  rule: 'nearest',
  named_by: 'start',
};

const DATE_TYPE = /date|time/i;

/** Date columns first: the likely choices for a calendar. */
export function dateColumns(info?: TableInfo) {
  const columns = (info?.columns ?? []).filter(c => !c.calculated);
  return [
    ...columns.filter(c => DATE_TYPE.test(c.type ?? '')),
    ...columns.filter(c => !DATE_TYPE.test(c.type ?? '')),
  ];
}

function RetailSettings({
  retail,
  month,
  onChange,
}: {
  retail: RetailCalendar | null;
  month: string;
  onChange: (retail: RetailCalendar | null) => void;
}) {
  return (
    <Flex vertical gap={4} data-test="retail-calendar">
      <Typography.Text>{t('Retail calendar')}</Typography.Text>
      <Select
        ariaLabel={t('Retail calendar')}
        value={retail?.pattern ?? ''}
        options={PATTERNS}
        sortComparator={() => 0}
        onChange={value =>
          onChange(
            value
              ? {
                  ...(retail ?? DEFAULT_RETAIL),
                  pattern: value as RetailCalendar['pattern'],
                }
              : null,
          )
        }
      />
      {retail && (
        <>
          <Flex gap="small">
            <Select
              ariaLabel={t('Weeks start on')}
              value={retail.week_start}
              options={WEEKDAYS.map((label, index) => ({
                value: index,
                label: t('Weeks start on %s', label),
              }))}
              sortComparator={() => 0}
              onChange={value =>
                onChange({ ...retail, week_start: Number(value) })
              }
            />
          </Flex>
          <Select
            ariaLabel={t('Year starts')}
            value={retail.rule}
            options={[
              {
                value: 'nearest',
                label: t(
                  'Year starts on the %s nearest 1 %s',
                  WEEKDAYS[retail.week_start],
                  month,
                ),
              },
              {
                value: 'on_or_after',
                label: t(
                  'Year starts on the first %s from 1 %s',
                  WEEKDAYS[retail.week_start],
                  month,
                ),
              },
            ]}
            sortComparator={() => 0}
            onChange={value =>
              onChange({ ...retail, rule: value as RetailCalendar['rule'] })
            }
          />
          <Select
            ariaLabel={t('Year named by')}
            value={retail.named_by}
            options={[
              { value: 'start', label: t('Named by the year it starts in') },
              { value: 'end', label: t('Named by the year it ends in') },
            ]}
            onChange={value =>
              onChange({
                ...retail,
                named_by: value as RetailCalendar['named_by'],
              })
            }
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t(
              'Adds Retail year, quarter, period and week. Years have 52 weeks, or 53 when needed; the extra week joins the last period. Uses the fiscal start month above.',
            )}
          </Typography.Text>
        </>
      )}
    </Flex>
  );
}

interface CalendarSettingsProps {
  model: SemanticModel;
  infos: Record<number, TableInfo>;
  check?: RelationshipCheck;
  onChange: (calendar: Calendar | null) => void;
}

/** Power BI's date table: mark it, pick the fiscal year, choose time intelligence. */
export function CalendarSettings({
  model,
  infos,
  check,
  onChange,
}: CalendarSettingsProps) {
  const calendar = model.calendar ?? null;
  const tableOf = (id: number) => infos[id]?.table_name ?? String(id);

  const choose = (datasetId: number | null) => {
    if (datasetId === null) {
      onChange(null);
      return;
    }
    const column = dateColumns(infos[datasetId])[0]?.name ?? '';
    onChange({
      dataset_id: datasetId,
      column,
      fiscal_year_start_month: calendar?.fiscal_year_start_month ?? 4,
      time_intelligence: calendar?.time_intelligence ?? [
        'mtd',
        'fytd',
        'fytd_ly',
        'fytd_yoy',
      ],
    });
  };
  const set = (changes: Partial<Calendar>) =>
    calendar && onChange({ ...calendar, ...changes });
  const problem = checkProblem(check);

  return (
    <Flex vertical gap="small" data-test="calendar-settings">
      <Typography.Text strong>{t('Calendar')}</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Adds Date fields (year, quarter, month, fiscal year…) and time-intelligence measures to the model.',
        )}
      </Typography.Text>
      <Flex vertical gap={4}>
        <Typography.Text>{t('Dates from')}</Typography.Text>
        <Select
          ariaLabel={t('Date table')}
          value={calendar?.dataset_id ?? 0}
          options={[
            { value: 0, label: t('No calendar') },
            ...model.tables.map(table => ({
              value: table.dataset_id,
              label:
                table.dataset_id === model.fact_dataset_id
                  ? t('%s (fact table dates)', tableOf(table.dataset_id))
                  : t('%s (mark as date table)', tableOf(table.dataset_id)),
            })),
          ]}
          onChange={value => choose(Number(value) || null)}
        />
      </Flex>
      {calendar && (
        <>
          <Flex vertical gap={4}>
            <Typography.Text>{t('Date column')}</Typography.Text>
            <Select
              ariaLabel={t('Date column')}
              value={calendar.column}
              options={dateColumns(infos[calendar.dataset_id]).map(c => ({
                value: c.name,
                label: c.type ? `${c.name} (${c.type.toLowerCase()})` : c.name,
              }))}
              onChange={value => set({ column: String(value) })}
            />
          </Flex>
          <Flex vertical gap={4}>
            <Typography.Text>{t('Fiscal year starts in')}</Typography.Text>
            <Select
              ariaLabel={t('Fiscal year starts in')}
              value={calendar.fiscal_year_start_month}
              options={MONTHS.map((label, index) => ({
                value: index + 1,
                label,
              }))}
              onChange={value =>
                set({ fiscal_year_start_month: Number(value) })
              }
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t(
                'A fiscal year is named by the year it ends (FY 2027 = April 2026 to March 2027).',
              )}
            </Typography.Text>
          </Flex>
          <RetailSettings
            retail={calendar.retail ?? null}
            month={MONTHS[calendar.fiscal_year_start_month - 1]}
            onChange={retail => set({ retail })}
          />
          <Flex vertical gap={4}>
            <Typography.Text>
              {t('Time intelligence for every measure (as of today)')}
            </Typography.Text>
            <Checkbox.Group
              value={calendar.time_intelligence}
              onChange={values =>
                set({ time_intelligence: values as TimeVariant[] })
              }
              style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
              options={VARIANTS}
            />
          </Flex>
          {calendar.dataset_id !== model.fact_dataset_id && check && (
            <Alert
              type={problem ? 'warning' : 'success'}
              message={
                problem ??
                t('Valid date table: one row per date and no missing dates.')
              }
            />
          )}
        </>
      )}
    </Flex>
  );
}
