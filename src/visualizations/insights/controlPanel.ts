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
  ControlPanelSectionConfig,
  getStandardizedControls,
  sharedControls,
} from '@superset-ui/chart-controls';

const query = (extra: ControlPanelSectionConfig['controlSetRows'] = []) => ({
  label: t('Query'),
  expanded: true,
  controlSetRows: [['metric'], ['groupby'], ['adhoc_filters'], ...extra],
});

const format = {
  label: t('Options'),
  expanded: true,
  controlSetRows: [
    [
      {
        name: 'number_format',
        config: {
          ...sharedControls.y_axis_format,
          label: t('Number format'),
        },
      },
    ],
  ],
};

/** Control panels of the decomposition tree and key influencers (ai04). */
export function insightControlPanel(
  explainLabel: string,
  explainDescription: string,
  extra: ControlPanelSectionConfig['controlSetRows'] = [],
): ControlPanelConfig {
  return {
    controlPanelSections: [query(extra), format],
    controlOverrides: {
      groupby: {
        label: explainLabel,
        description: explainDescription,
        multiple: true,
      },
    },
    formDataOverrides: formData => ({
      ...formData,
      metric: getStandardizedControls().shiftMetric(),
      groupby: getStandardizedControls().popAllColumns(),
    }),
  };
}
