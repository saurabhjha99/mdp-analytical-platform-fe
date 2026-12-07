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
  ensureIsArray,
  getMetricLabel,
  legacyValidateNumber,
  QueryFormMetric,
} from '@superset-ui/core';
import { ControlPanelSectionConfig, ControlPanelState } from '../types';

/** The series a reference line can describe: the chart's metrics. */
export const analyticsSeriesChoices = (state: ControlPanelState) =>
  ensureIsArray(state?.form_data?.metrics as QueryFormMetric[]).map(metric => {
    const label = getMetricLabel(metric);
    return { value: label, label };
  });

/**
 * The analytics pane (va06), as in Power BI: reference lines, a trend line
 * and error bars over a time-series chart's own series.
 */
export const analyticsPaneControls: ControlPanelSectionConfig = {
  label: t('Analytics'),
  expanded: false,
  tabOverride: 'data',
  description: t(
    'Reference lines, trend lines and error bars. Not drawn on stacked charts.',
  ),
  controlSetRows: [
    [
      {
        name: 'analytics_lines',
        config: {
          type: 'ReferenceLinesControl',
          renderTrigger: true,
          label: t('Reference lines'),
          description: t(
            'Average, median, percentile, minimum, maximum or a constant value, for every series or one.',
          ),
          default: [],
          shouldMapStateToProps: () => true,
          mapStateToProps: (state: ControlPanelState) => ({
            seriesChoices: analyticsSeriesChoices(state),
          }),
        },
      },
    ],
    [
      {
        name: 'analytics_trend_line',
        config: {
          type: 'CheckboxControl',
          renderTrigger: true,
          label: t('Trend line'),
          description: t('A straight line fitted to each series (least squares).'),
          default: false,
        },
      },
    ],
    [
      {
        name: 'analytics_error_bars',
        config: {
          type: 'SelectControl',
          renderTrigger: true,
          clearable: false,
          label: t('Error bars'),
          description: t(
            'Show each value’s range: a percentage of it, a fixed amount, or standard deviations of the series.',
          ),
          default: 'none',
          choices: [
            ['none', t('None')],
            ['percent', t('Percentage of the value')],
            ['fixed', t('Fixed amount')],
            ['stddev', t('Standard deviations')],
          ],
        },
      },
      {
        name: 'analytics_error_value',
        config: {
          type: 'TextControl',
          renderTrigger: true,
          isFloat: true,
          label: t('Error amount'),
          description: t(
            'The percentage, the amount, or the number of standard deviations.',
          ),
          default: 5,
          validators: [legacyValidateNumber],
          visibility: ({ controls }) =>
            Boolean(controls?.analytics_error_bars?.value) &&
            controls?.analytics_error_bars?.value !== 'none',
        },
      },
    ],
  ],
};
