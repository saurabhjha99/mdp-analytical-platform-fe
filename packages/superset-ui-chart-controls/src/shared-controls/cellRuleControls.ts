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
/** The icon and link rule controls (va04), shared by table, pivot and card. */
import { t } from '@apache-superset/core/translation';
import {
  ensureIsArray,
  getColumnLabel,
  getMetricLabel,
  QueryFormColumn,
  QueryFormMetric,
} from '@superset-ui/core';
import { ControlPanelState, CustomControlItem, Dataset, isDataset } from '../types';

export interface FormattingColumn {
  value: string;
  label: string;
}

/**
 * The columns a rule can apply to: the last query's columns, or (before any
 * query) the chart's dimensions and metrics, then the dataset's columns.
 */
export function formattingColumns(
  state: ControlPanelState,
  chart?: { queriesResponse?: { colnames?: string[] }[] | null },
): FormattingColumn[] {
  const datasource = state?.datasource;
  const verbose =
    datasource && isDataset(datasource)
      ? ((datasource as Dataset).verbose_map ?? {})
      : {};
  let names = ensureIsArray(chart?.queriesResponse?.[0]?.colnames);
  if (!names.length) {
    const formData = state?.form_data ?? {};
    names = [
      ...['groupby', 'groupbyRows', 'groupbyColumns', 'all_columns', 'columns']
        .flatMap(key => ensureIsArray(formData[key] as QueryFormColumn[]))
        .map(column => getColumnLabel(column)),
      ...['metrics', 'metric']
        .flatMap(key => ensureIsArray(formData[key] as QueryFormMetric[]))
        .map(metric => getMetricLabel(metric)),
    ];
  }
  if (!names.length && datasource && isDataset(datasource)) {
    names = ensureIsArray((datasource as Dataset).columns).map(
      column => column.column_name,
    );
  }
  return [...new Set(names)].map(name => ({
    value: name,
    label: verbose[name] ?? name,
  }));
}

const columnsProp = {
  shouldMapStateToProps: () => true,
  mapStateToProps: (
    state: ControlPanelState,
    _: unknown,
    chart?: { queriesResponse?: { colnames?: string[] }[] | null },
  ) => ({ columns: formattingColumns(state, chart) }),
};

export const iconFormattingControl: CustomControlItem = {
  name: 'icon_formatting',
  config: {
    type: 'IconFormattingControl',
    renderTrigger: true,
    label: t('Icons'),
    description: t(
      'Show icons next to values that meet a condition, such as arrows or traffic lights. The first matching rule of a column wins.',
    ),
    default: [],
    ...columnsProp,
  },
};

export const linkFormattingControl: CustomControlItem = {
  name: 'link_formatting',
  config: {
    type: 'LinkFormattingControl',
    renderTrigger: true,
    label: t('Web links'),
    description: t(
      'Make a column’s values links: from the values themselves, or built from the row.',
    ),
    default: [],
    ...columnsProp,
  },
};
