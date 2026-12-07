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
import { buildQueryContext, BuildQuery } from '@superset-ui/core';
import {
  clampN,
  PluginFilterTopNQueryFormData,
  TOPN_DEFAULTS,
  TopNOwnState,
} from './types';

/**
 * The column's values ranked by the metric: the first N, highest first for
 * "top" and lowest first for "bottom". A viewer's own N and direction win.
 */
const buildQuery: BuildQuery<PluginFilterTopNQueryFormData> = (
  formData,
  options,
) => {
  const own = (options?.ownState ?? {}) as TopNOwnState;
  const n = clampN(own.n ?? formData.topN, TOPN_DEFAULTS.topN);
  const direction =
    own.direction ?? formData.topDirection ?? TOPN_DEFAULTS.topDirection;
  const { rankMetric } = formData;
  return buildQueryContext(formData, baseQueryObject => [
    {
      ...baseQueryObject,
      metrics: rankMetric ? [rankMetric] : [],
      orderby: rankMetric ? [[rankMetric, direction === 'bottom']] : [],
      row_limit: n,
    },
  ]);
};

export default buildQuery;
