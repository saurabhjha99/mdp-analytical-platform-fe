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
  DEFAULT_SCHEDULE,
  describeCron,
  fromCron,
  Schedule,
  toCron,
} from './schedule';

const at = (changes: Partial<Schedule>): Schedule => ({
  ...DEFAULT_SCHEDULE,
  ...changes,
});

test.each([
  [at({ frequency: 'hourly', minute: 15 }), '15 * * * *'],
  [at({ frequency: 'daily', hour: 18, minute: 30 }), '30 18 * * *'],
  [at({ frequency: 'weekdays', hour: 9 }), '0 9 * * 1-5'],
  [at({ frequency: 'weekly', hour: 8, weekday: 5 }), '0 8 * * 5'],
  [at({ frequency: 'monthly', hour: 7, monthDay: 1 }), '0 7 1 * *'],
])('schedule %#: to cron and back', (schedule, cron) => {
  expect(toCron(schedule)).toBe(cron);
  expect(toCron(fromCron(cron)!)).toBe(cron);
});

test('cron this UI does not write is kept as text', () => {
  expect(fromCron('*/5 * * * *')).toBeNull();
  expect(fromCron('0 9 * 1 *')).toBeNull();
  expect(describeCron('*/5 * * * *')).toBe('Custom schedule (*/5 * * * *)');
});

test('schedules read like Power BI', () => {
  expect(describeCron('0 9 * * 1-5')).toBe('Every weekday at 09:00');
  expect(describeCron('30 18 * * *')).toBe('Every day at 18:30');
  expect(describeCron('0 8 * * 5')).toBe('Every Friday at 08:00');
  expect(describeCron('0 7 1 * *')).toBe('On day 1 of every month at 07:00');
  expect(describeCron('0 * * * *')).toBe('Every hour at minute 00');
});
