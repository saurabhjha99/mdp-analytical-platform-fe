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
import { ControlPanelSectionConfig } from '../types';
import { displayTimeRelatedControls } from '../utils';

/** Power BI's "Find anomalies" on line charts (ai03). */
export const anomalyDetectionControls: ControlPanelSectionConfig = {
  label: t('Anomaly detection'),
  expanded: false,
  visibility: displayTimeRelatedControls,
  controlSetRows: [
    [
      {
        name: 'anomaliesEnabled',
        config: {
          type: 'CheckboxControl',
          label: t('Find anomalies'),
          renderTrigger: false,
          default: false,
          description: t(
            'Mark the values outside their expected range and shade that range. The expected value is the median of the neighbouring points.',
          ),
        },
      },
    ],
    [
      {
        name: 'anomaliesSensitivity',
        config: {
          type: 'SelectControl',
          label: t('Sensitivity'),
          default: 'medium',
          clearable: false,
          renderTrigger: false,
          choices: [
            ['low', t('Low: only clear outliers')],
            ['medium', t('Medium')],
            ['high', t('High: more points marked')],
          ],
          visibility: ({ controls }) =>
            Boolean(controls?.anomaliesEnabled?.value),
        },
      },
    ],
  ],
};
