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

/**
 * Simple schedules for subscriptions and alerts, as Power BI offers them
 * (hourly, daily, weekdays, weekly, monthly at a time), mapped to and from the
 * cron expressions report schedules store.
 */
export type Frequency = 'hourly' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Schedule {
  frequency: Frequency;
  hour: number; // 0-23
  minute: number; // 0-59
  weekday: number; // cron day of week, 0 = Sunday
  monthDay: number; // 1-28
}

export const DEFAULT_SCHEDULE: Schedule = {
  frequency: 'weekdays',
  hour: 9,
  minute: 0,
  weekday: 1,
  monthDay: 1,
};

export const WEEKDAYS = [
  t('Sunday'),
  t('Monday'),
  t('Tuesday'),
  t('Wednesday'),
  t('Thursday'),
  t('Friday'),
  t('Saturday'),
];

export function toCron(schedule: Schedule): string {
  const { frequency, hour, minute, weekday, monthDay } = schedule;
  switch (frequency) {
    case 'hourly':
      return `${minute} * * * *`;
    case 'daily':
      return `${minute} ${hour} * * *`;
    case 'weekdays':
      return `${minute} ${hour} * * 1-5`;
    case 'weekly':
      return `${minute} ${hour} * * ${weekday}`;
    default:
      return `${minute} ${hour} ${monthDay} * *`;
  }
}

const INT = /^\d+$/;

/** The schedule a cron expression stands for, if it is one this UI writes. */
export function fromCron(cron: string): Schedule | null {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const [minute, hour, day, month, weekday] = parts;
  if (!INT.test(minute) || month !== '*') return null;
  const base = { ...DEFAULT_SCHEDULE, minute: Number(minute) };
  if (hour === '*' && day === '*' && weekday === '*') {
    return { ...base, frequency: 'hourly' };
  }
  if (!INT.test(hour)) return null;
  const at = { ...base, hour: Number(hour) };
  if (day === '*' && weekday === '*') return { ...at, frequency: 'daily' };
  if (day === '*' && weekday === '1-5') return { ...at, frequency: 'weekdays' };
  if (day === '*' && INT.test(weekday) && Number(weekday) < 7) {
    return { ...at, frequency: 'weekly', weekday: Number(weekday) };
  }
  if (INT.test(day) && weekday === '*') {
    return { ...at, frequency: 'monthly', monthDay: Number(day) };
  }
  return null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "Every weekday at 09:00", or the cron text for other schedules. */
export function describeCron(cron: string): string {
  const schedule = fromCron(cron);
  if (!schedule) return t('Custom schedule (%s)', cron);
  const time = `${pad(schedule.hour)}:${pad(schedule.minute)}`;
  switch (schedule.frequency) {
    case 'hourly':
      return t('Every hour at minute %s', pad(schedule.minute));
    case 'daily':
      return t('Every day at %s', time);
    case 'weekdays':
      return t('Every weekday at %s', time);
    case 'weekly':
      return t('Every %s at %s', WEEKDAYS[schedule.weekday], time);
    default:
      return t('On day %s of every month at %s', schedule.monthDay, time);
  }
}

/** The viewer's time zone, e.g. "Asia/Kolkata". */
export const browserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};
