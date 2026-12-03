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
import { Flex, Select, Typography } from '@superset-ui/core/components';
import { Frequency, Schedule, WEEKDAYS } from './schedule';

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'hourly', label: t('Every hour') },
  { value: 'daily', label: t('Every day') },
  { value: 'weekdays', label: t('Every weekday') },
  { value: 'weekly', label: t('Every week') },
  { value: 'monthly', label: t('Every month') },
];

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, h) => ({
  value: h,
  label: `${pad(h)}:00`,
}));
const MINUTES = [0, 15, 30, 45].map(m => ({ value: m, label: pad(m) }));
const MONTH_DAYS = Array.from({ length: 28 }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}));

interface ScheduleFieldsProps {
  value: Schedule;
  onChange: (schedule: Schedule) => void;
  timezone: string;
  frequencies?: Frequency[];
}

/** Frequency, day and time pickers for a subscription or alert schedule. */
export function ScheduleFields({
  value,
  onChange,
  timezone,
  frequencies,
}: ScheduleFieldsProps) {
  const set = (changes: Partial<Schedule>) =>
    onChange({ ...value, ...changes });
  const options = frequencies
    ? FREQUENCIES.filter(f => frequencies.includes(f.value))
    : FREQUENCIES;
  return (
    <Flex vertical gap="small">
      <Flex gap="small" wrap="wrap" align="center">
        <div style={{ width: 170 }}>
          <Select
            ariaLabel={t('Repeat')}
            value={value.frequency}
            options={options}
            onChange={frequency => set({ frequency: frequency as Frequency })}
          />
        </div>
        {value.frequency === 'weekly' && (
          <div style={{ width: 140 }}>
            <Select
              ariaLabel={t('Day of the week')}
              value={value.weekday}
              options={WEEKDAYS.map((label, index) => ({
                value: index,
                label,
              }))}
              onChange={weekday => set({ weekday: Number(weekday) })}
            />
          </div>
        )}
        {value.frequency === 'monthly' && (
          <Flex gap={4} align="center">
            <Typography.Text>{t('on day')}</Typography.Text>
            <div style={{ width: 80 }}>
              <Select
                ariaLabel={t('Day of the month')}
                value={value.monthDay}
                options={MONTH_DAYS}
                onChange={monthDay => set({ monthDay: Number(monthDay) })}
              />
            </div>
          </Flex>
        )}
        {value.frequency !== 'hourly' ? (
          <Flex gap={4} align="center">
            <Typography.Text>{t('at')}</Typography.Text>
            <div style={{ width: 100 }}>
              <Select
                ariaLabel={t('Hour')}
                value={value.hour}
                options={HOURS}
                onChange={hour => set({ hour: Number(hour) })}
              />
            </div>
            <Typography.Text>:</Typography.Text>
            <div style={{ width: 80 }}>
              <Select
                ariaLabel={t('Minute')}
                value={value.minute}
                options={MINUTES}
                onChange={minute => set({ minute: Number(minute) })}
              />
            </div>
          </Flex>
        ) : (
          <Flex gap={4} align="center">
            <Typography.Text>{t('at minute')}</Typography.Text>
            <div style={{ width: 80 }}>
              <Select
                ariaLabel={t('Minute')}
                value={value.minute}
                options={MINUTES}
                onChange={minute => set({ minute: Number(minute) })}
              />
            </div>
          </Flex>
        )}
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t('Times are in %s.', timezone)}
      </Typography.Text>
    </Flex>
  );
}
