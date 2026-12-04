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

/*
  Preset dashboard components (in addition to basic components like row, column, chart, etc...)
 */

import { t } from '@apache-superset/core/translation';
import DashboardComponentsRegistry, {
  DashboardComponentsRegistryMetadata,
} from '../dashboardComponents/DashboardComponentsRegistry';

const dashboardComponents = DashboardComponentsRegistry([
  // va14: Power BI's buttons and navigators.
  {
    key: 'mdp_button',
    item: {
      metadata: <DashboardComponentsRegistryMetadata>{
        name: t('Button'),
        iconName: 'PlayCircleOutlined',
        description: t(
          'Go to a page, open a bookmark or a web address, or drill through.',
        ),
      },
      loadComponent: () =>
        import('src/features/dashboardButtons/DashboardButton'),
    },
  },
  {
    key: 'mdp_page_navigator',
    item: {
      metadata: <DashboardComponentsRegistryMetadata>{
        name: t('Page navigator'),
        iconName: 'ProfileOutlined',
        description: t('A button for each tab of the dashboard.'),
      },
      loadComponent: () =>
        import('src/features/dashboardButtons/PageNavigator'),
    },
  },
  {
    key: 'mdp_bookmark_navigator',
    item: {
      metadata: <DashboardComponentsRegistryMetadata>{
        name: t('Bookmark navigator'),
        iconName: 'BookOutlined',
        description: t('A button for each report bookmark.'),
      },
      loadComponent: () =>
        import('src/features/dashboardButtons/BookmarkNavigator'),
    },
  },
]);

export default dashboardComponents;
