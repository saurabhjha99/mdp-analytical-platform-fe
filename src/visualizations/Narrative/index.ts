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
import buildQuery from './buildQuery';
import controlPanel from './controlPanel';
import transformProps from './transformProps';
import thumbnail from './images/thumbnail.png';
import thumbnailDark from './images/thumbnail-dark.png';

const metadata = new ChartMetadata({
  category: t('KPI'),
  name: t('Narrative'),
  description: t(
    'A few sentences about the data: what changed, the peak, the leaders and their share. Written by the language model when AI is turned on, otherwise from statistics.',
  ),
  tags: [t('Text'), t('Description'), t('Highly-used')],
  thumbnail,
  thumbnailDark,
});

/** Power BI's narrative visual (ai02). */
export default class NarrativeChartPlugin extends ChartPlugin {
  constructor() {
    super({
      metadata,
      buildQuery,
      transformProps,
      loadChart: () => import('./Narrative'),
      controlPanel,
    });
  }
}
