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
  buildQueryContext,
  ChartMetadata,
  ChartPlugin,
  ChartProps,
  ensureIsArray,
  QueryFormData,
} from '@superset-ui/core';
import { ControlPanelConfig } from '@superset-ui/chart-controls';
import thumbnail from './images/thumbnail.png';
import thumbnailDark from './images/thumbnail-dark.png';

export interface InputFormProps {
  width: number;
  height: number;
  datasetId: number;
  rows: Record<string, string | number | boolean | null>[];
}

/** The latest entries, newest first, as the viewer may see them. */
export const buildQuery = (formData: QueryFormData) =>
  buildQueryContext(formData, base => [
    {
      ...base,
      metrics: [],
      columns: ensureIsArray(formData.all_columns),
      orderby: [['entered_at', false]],
      row_limit: Number(formData.row_limit) || 20,
    },
  ]);

export function transformProps(chartProps: ChartProps): InputFormProps {
  const { width, height, queriesData } = chartProps;
  return {
    width,
    height,
    datasetId: parseInt(String(chartProps.rawFormData.datasource), 10),
    rows: (queriesData?.[0]?.data ?? []) as InputFormProps['rows'],
  };
}

const controlPanel: ControlPanelConfig = {
  controlPanelSections: [
    {
      label: t('Latest entries'),
      expanded: true,
      controlSetRows: [
        [
          {
            name: 'all_columns',
            config: {
              type: 'SelectControl',
              label: t('Columns'),
              multi: true,
              freeForm: false,
              valueKey: 'column_name',
              default: [],
              description: t(
                'What to show of each entry. The form always has every field of the write-back table.',
              ),
              mapStateToProps: state => {
                const names = (
                  (state.datasource?.columns ?? []) as { column_name: string }[]
                )
                  .map(c => c.column_name)
                  .filter(name => name !== 'entry_id');
                return {
                  choices: names.map(name => [name, name]),
                  default: names,
                };
              },
            },
          },
        ],
        ['adhoc_filters'],
        ['row_limit'],
      ],
    },
  ],
  controlOverrides: { row_limit: { default: 20 } },
};

/** Writes entries to a write-back table from a report (va28). */
export default class InputFormChartPlugin extends ChartPlugin {
  constructor() {
    super({
      metadata: new ChartMetadata({
        category: t('Table'),
        name: t('Input form'),
        description: t(
          'A form that writes entries (targets, comments, approvals) to a write-back table, with its latest entries. Use it on the dataset of a write-back table.',
        ),
        tags: [t('Tabular'), t('Text')],
        thumbnail,
        thumbnailDark,
        // The first entry is written when there are none yet.
        enableNoResults: false,
      }),
      buildQuery,
      transformProps,
      loadChart: () => import('./InputForm'),
      controlPanel,
    });
  }
}
