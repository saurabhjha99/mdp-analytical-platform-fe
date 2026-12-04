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
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { DatasourceType, QueryFormData } from '@superset-ui/core';
import { Button, Dropdown, Typography } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import {
  DatasetHierarchy,
  loadDatasetHierarchies,
} from 'src/features/semanticModel/hierarchyApi';

/** Controls a hierarchy's levels go into, by priority (pivot rows first). */
export const HIERARCHY_TARGETS = ['groupbyRows', 'groupby', 'columns'];

const Bar = styled.div`
  ${({ theme }) => css`
    padding: 0 ${theme.sizeUnit * 4}px ${theme.sizeUnit * 2}px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${theme.sizeUnit}px;
  `}
`;

/** The control a hierarchy is added to in this chart, if it has one. */
export function hierarchyTarget(formData: QueryFormData): string | null {
  return HIERARCHY_TARGETS.find(name => name in formData) ?? null;
}

/** ``current`` with the hierarchy's levels appended, top level first. */
export function withLevels(current: unknown, levels: string[]): string[] {
  const values = Array.isArray(current) ? current : current ? [current] : [];
  const present = new Set(values.filter(v => typeof v === 'string'));
  return [...values, ...levels.filter(level => !present.has(level))];
}

interface Props {
  datasourceId: number;
  datasourceType: DatasourceType;
  formData?: QueryFormData;
  setControlValue: (name: string, value: unknown) => void;
}

/** A semantic model's hierarchies (md06), added to a chart in one step. */
export default function HierarchyBar({
  datasourceId,
  datasourceType,
  formData,
  setControlValue,
}: Props) {
  const [hierarchies, setHierarchies] = useState<DatasetHierarchy[]>([]);
  useEffect(() => {
    if (datasourceType !== DatasourceType.Table) return undefined;
    let current = true;
    loadDatasetHierarchies(datasourceId)
      .then(found => current && setHierarchies(found))
      .catch(() => current && setHierarchies([]));
    return () => {
      current = false;
    };
  }, [datasourceId, datasourceType]);

  const target = formData ? hierarchyTarget(formData) : null;
  if (!formData || !hierarchies.length || !target) return null;

  return (
    <Bar data-test="hierarchy-bar">
      <Typography.Text type="secondary">{t('Hierarchies')}</Typography.Text>
      {hierarchies.map(hierarchy => (
        <Dropdown
          key={hierarchy.id}
          trigger={['click']}
          menu={{
            items: [
              {
                key: 'add',
                label: t('Add all levels to the chart'),
              },
              ...hierarchy.levels.map((level, index) => ({
                key: `level-${index}`,
                label: t('Add down to %s', level.label),
              })),
            ],
            onClick: ({ key }) => {
              const depth =
                key === 'add'
                  ? hierarchy.levels.length
                  : Number(key.slice('level-'.length)) + 1;
              setControlValue(
                target,
                withLevels(
                  formData[target],
                  hierarchy.levels.slice(0, depth).map(l => l.column),
                ),
              );
            },
          }}
        >
          <Button
            buttonSize="xsmall"
            buttonStyle="secondary"
            icon={<Icons.ApartmentOutlined iconSize="s" />}
            aria-label={t('Add hierarchy %s', hierarchy.name)}
          >
            {hierarchy.name}
          </Button>
        </Dropdown>
      ))}
    </Bar>
  );
}
