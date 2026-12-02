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
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { navigateTo } from 'src/utils/navigationUtils';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import { SupersetClient } from '@superset-ui/core';
import { Button, Flex } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import rison from 'rison';
import { DRILL_FROM_PARAM } from './api';

/** Shown on a dashboard opened by drill-through: what it shows and a way back. */
export function DrillThroughBanner() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const from = Number(params.get(DRILL_FROM_PARAM));
  const [title, setTitle] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!from) return;
    SupersetClient.get({ endpoint: `/api/v1/dashboard/${from}` })
      .then(({ json }) =>
        setTitle(
          (json as { result: { dashboard_title: string } }).result
            .dashboard_title,
        ),
      )
      .catch(() => setTitle(null));
  }, [from]);

  if (!from || hidden) return null;

  let filters = '';
  try {
    const decoded = rison.decode(params.get('f') ?? '()') as Record<
      string,
      unknown
    >;
    filters = Object.entries(decoded)
      .map(
        ([col, val]) => `${col} = ${Array.isArray(val) ? val.join(', ') : val}`,
      )
      .join(' · ');
  } catch {
    filters = '';
  }

  return (
    <Alert
      type="info"
      showIcon
      data-test="drill-through-banner"
      message={
        <Flex justify="space-between" align="center" gap="middle" wrap="wrap">
          <span>
            {title ? t('Drilled through from %s', title) : t('Drilled through')}
            {filters && ` · ${filters}`}
          </span>
          <Flex gap="small">
            <Button
              buttonStyle="secondary"
              buttonSize="small"
              icon={<Icons.LeftOutlined iconSize="s" />}
              onClick={() =>
                window.history.length > 1
                  ? window.history.back()
                  : navigateTo(`/dashboard/${from}/`, { assign: true })
              }
              data-test="drill-through-back"
            >
              {t('Back')}
            </Button>
            <Button
              buttonStyle="link"
              buttonSize="small"
              onClick={() => setHidden(true)}
            >
              {t('Dismiss')}
            </Button>
          </Flex>
        </Flex>
      }
    />
  );
}
