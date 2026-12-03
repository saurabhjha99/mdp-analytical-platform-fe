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
  DTTM_ALIAS,
  QueryObject,
  SqlaFormData,
  VizType,
} from '@superset-ui/core';
import { anomaliesOperator } from '@superset-ui/chart-controls';

const formData: SqlaFormData = {
  metrics: ['count(*)'],
  time_range: '2015 : 2016',
  granularity_sqla: 'ds',
  datasource: 'foo',
  viz_type: VizType.Line,
};
const queryObject: QueryObject = { metrics: ['count(*)'] };

test('nothing unless anomaly detection is on', () => {
  expect(anomaliesOperator(formData, queryObject)).toBeUndefined();
});

test('anomalies on the x-axis, medium by default', () => {
  expect(
    anomaliesOperator({ ...formData, anomaliesEnabled: true }, queryObject),
  ).toEqual({
    operation: 'anomalies',
    options: { index: DTTM_ALIAS, sensitivity: 'medium' },
  });
  expect(
    anomaliesOperator(
      {
        ...formData,
        anomaliesEnabled: true,
        anomaliesSensitivity: 'high',
        x_axis: 'order_date',
      },
      queryObject,
    ),
  ).toEqual({
    operation: 'anomalies',
    options: { index: 'order_date', sensitivity: 'high' },
  });
  expect(
    anomaliesOperator(
      { ...formData, anomaliesEnabled: true, anomaliesSensitivity: 'extreme' },
      queryObject,
    )?.options,
  ).toMatchObject({ sensitivity: 'medium' });
});
