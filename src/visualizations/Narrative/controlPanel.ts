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
import {
  ControlPanelConfig,
  getStandardizedControls,
} from '@superset-ui/chart-controls';

const controlPanel: ControlPanelConfig = {
  controlPanelSections: [
    {
      label: t('Query'),
      expanded: true,
      controlSetRows: [
        ['x_axis'],
        ['time_grain_sqla'],
        ['metrics'],
        ['groupby'],
        ['adhoc_filters'],
        ['row_limit'],
      ],
    },
    {
      label: t('Narrative'),
      expanded: true,
      controlSetRows: [
        [
          {
            name: 'use_ai',
            config: {
              type: 'CheckboxControl',
              label: t('Written by AI when available'),
              default: true,
              renderTrigger: true,
              description: t(
                'Uses the language model when an administrator has turned AI on (the chart’s rows, personal data masked, are sent to it). Otherwise, or when off, the text comes from statistics.',
              ),
            },
          },
        ],
        [
          {
            name: 'font_size',
            config: {
              type: 'SelectControl',
              label: t('Text size'),
              default: 'medium',
              renderTrigger: true,
              clearable: false,
              choices: [
                ['small', t('Small')],
                ['medium', t('Medium')],
                ['large', t('Large')],
              ],
            },
          },
        ],
      ],
    },
  ],
  controlOverrides: {
    x_axis: {
      label: t('Over time (optional)'),
      description: t('Describe the change along this column, usually a date.'),
      validators: [],
      clearable: true,
    },
    groupby: {
      label: t('Breakdown (optional)'),
      description: t('Describe the leaders and their share of the total.'),
      multiple: false,
    },
    metrics: {
      description: t('Up to three measures to describe.'),
    },
    row_limit: { default: 1000 },
  },
  formDataOverrides: formData => ({
    ...formData,
    metrics: getStandardizedControls().popAllMetrics(),
    groupby: getStandardizedControls().popAllColumns(),
  }),
};

export default controlPanel;
