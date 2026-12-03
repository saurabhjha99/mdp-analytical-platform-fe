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
import { ChartMetadata, ChartPlugin } from '@superset-ui/core';
import { buildInsightQuery } from '../insights/api';
import { insightControlPanel } from '../insights/controlPanel';
import transformProps from '../insights/transformProps';
import thumbnail from './images/thumbnail.png';
import thumbnailDark from './images/thumbnail-dark.png';

const metadata = new ChartMetadata({
  category: t('Ranking'),
  name: t('Decomposition tree'),
  description: t(
    'Break a measure down one level at a time by the dimensions you choose, or let it pick the highest value. Every level is computed on the server, so ratios and averages stay right.',
  ),
  tags: [t('Hierarchical'), t('Ranking'), t('Description')],
  thumbnail,
  thumbnailDark,
});

/** Power BI's decomposition tree (ai04). */
export default class DecompositionTreeChartPlugin extends ChartPlugin {
  constructor() {
    super({
      metadata,
      buildQuery: buildInsightQuery,
      transformProps,
      loadChart: () => import('./DecompositionTree'),
      controlPanel: insightControlPanel(
        t('Explain by'),
        t('The dimensions people can break the measure down by.'),
      ),
    });
  }
}
