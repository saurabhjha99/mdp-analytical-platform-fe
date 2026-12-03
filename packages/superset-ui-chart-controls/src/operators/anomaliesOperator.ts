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
import { getXAxisLabel, PostProcessingAnomalies } from '@superset-ui/core';
import { PostProcessingFactory } from './types';

const SENSITIVITIES = ['low', 'medium', 'high'] as const;

/** Anomaly detection (ai03): marks values outside their expected range. */
export const anomaliesOperator: PostProcessingFactory<
  PostProcessingAnomalies
> = formData => {
  const xAxisLabel = getXAxisLabel(formData);
  if (!formData.anomaliesEnabled || !xAxisLabel) return undefined;
  const sensitivity = SENSITIVITIES.includes(formData.anomaliesSensitivity)
    ? formData.anomaliesSensitivity
    : 'medium';
  return {
    operation: 'anomalies',
    options: { index: xAxisLabel, sensitivity },
  };
};
