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
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { Button, Drawer, Flex, Typography } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { RootState } from 'src/dashboard/types';
import { CHART_TYPE } from 'src/dashboard/util/componentTypes';
import { useHiddenCharts } from './useHiddenCharts';

/** Power BI's selection pane: show or hide each chart of the dashboard. */
export default function SelectionPane({ onClose }: { onClose: () => void }) {
  const layout = useSelector(
    (state: RootState) => state.dashboardLayout.present,
  );
  const slices = useSelector(
    (state: RootState) => state.sliceEntities?.slices ?? {},
  );
  const { hidden, setHidden } = useHiddenCharts();
  const charts = useMemo(
    () =>
      Object.values(layout)
        .filter(item => item?.type === CHART_TYPE && item.meta?.chartId)
        .map(item => {
          const id = Number(item.meta.chartId);
          return {
            id,
            name:
              item.meta.sliceNameOverride ||
              slices[id]?.slice_name ||
              item.meta.sliceName ||
              String(id),
          };
        }),
    [layout, slices],
  );
  const toggle = (id: number) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setHidden(next);
  };
  return (
    <Drawer
      open
      onClose={onClose}
      title={t('Show or hide charts')}
      width={320}
      data-test="selection-pane"
    >
      <Flex vertical gap="small">
        <Typography.Text type="secondary">
          {t(
            'Hidden charts are left out of this view. Bookmark the view to keep it.',
          )}
        </Typography.Text>
        {charts.map(chart => {
          const isHidden = hidden.has(chart.id);
          return (
            <Flex key={chart.id} justify="space-between" align="center">
              <Typography.Text
                type={isHidden ? 'secondary' : undefined}
                delete={isHidden}
              >
                {chart.name}
              </Typography.Text>
              <Button
                buttonStyle="link"
                aria-label={
                  isHidden ? t('Show %s', chart.name) : t('Hide %s', chart.name)
                }
                aria-pressed={!isHidden}
                icon={
                  isHidden ? (
                    <Icons.EyeInvisibleOutlined iconSize="m" />
                  ) : (
                    <Icons.EyeOutlined iconSize="m" />
                  )
                }
                onClick={() => toggle(chart.id)}
              />
            </Flex>
          );
        })}
        {hidden.size > 0 && (
          <Button
            buttonStyle="secondary"
            buttonSize="small"
            onClick={() => setHidden(new Set())}
          >
            {t('Show all')}
          </Button>
        )}
      </Flex>
    </Drawer>
  );
}
