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
import {
  Button,
  Dropdown,
  Flex,
  Input,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { loadModelMeasures, withModelMeasures } from './api';
import { ConditionRows } from './ConditionsEditor';
import {
  CalculationGroup,
  CalculationItem,
  ModelColumn,
  ModelMeasure,
  SemanticModel,
} from './types';

const Box = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 2}px;
  `}
`;

const Item = styled.div`
  ${({ theme }) => css`
    border-left: 2px solid ${theme.colorPrimaryBorder};
    padding-left: ${theme.sizeUnit * 2}px;
  `}
`;

/** Ready-made items (superset/mdp/model/calculation_groups.py PRESETS). */
export const PRESETS: Omit<CalculationItem, 'id'>[] = [
  {
    name: t('% of total'),
    kind: 'expression',
    expression: '[measure] * 1.0 / NULLIF(SUM([measure]) OVER (), 0)',
    filters: [],
    format: '.1%',
  },
  {
    name: t('Rank'),
    kind: 'expression',
    expression: 'RANK() OVER (ORDER BY [measure] DESC)',
    filters: [],
    format: ',d',
  },
  {
    name: t('In lakhs'),
    kind: 'expression',
    expression: '[measure] / 100000.0',
    filters: [],
    format: ',.2f',
  },
  {
    name: t('In crores'),
    kind: 'expression',
    expression: '[measure] / 10000000.0',
    filters: [],
    format: ',.2f',
  },
];

let counter = 0;
const newId = (prefix: string) => {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}`;
};

/** What's missing before a group can be saved, if anything. */
export function groupProblem(group: CalculationGroup): string | null {
  if (!group.name.trim()) return t('Name the group');
  if (!group.items.length) return t('%s: add an item', group.name);
  const names = group.items.map(i => i.name.trim().toLowerCase());
  if (new Set(names).size !== names.length)
    return t('%s: two items have the same name', group.name);
  for (const item of group.items) {
    if (!item.name.trim()) return t('%s: name every item', group.name);
    if (item.kind === 'expression' && !item.expression?.includes('[measure]'))
      return t(
        '%s › %s: use [measure] in the expression',
        group.name,
        item.name,
      );
    if (item.kind === 'filter' && !item.filters.length)
      return t('%s › %s: add a condition', group.name, item.name);
  }
  return null;
}

interface Props {
  model: SemanticModel;
  fields: ModelColumn[];
  datasetId: number | null;
  onChange: (groups: CalculationGroup[]) => void;
}

/** Power BI's calculation groups: one item, many measures. */
export function CalculationGroupsEditor({
  model,
  fields,
  datasetId,
  onChange,
}: Props) {
  const groups = model.calculation_groups ?? [];
  const [measures, setMeasures] = useState<ModelMeasure[]>([]);
  useEffect(() => {
    if (!datasetId) return;
    loadModelMeasures(datasetId)
      .then(setMeasures)
      .catch(() => setMeasures([]));
  }, [datasetId]);

  const fieldOptions = fields
    .filter(f => !f.name.startsWith('date__is_'))
    .map(f => ({ value: f.name, label: f.label }));
  // A group applies to measures, not to other groups' variants ("A · B").
  const measureOptions = withModelMeasures(measures, model)
    .filter(m => !m.label.includes(' · '))
    .map(m => ({ value: m.name, label: m.label }));
  const replace = (index: number, next: CalculationGroup) =>
    onChange(groups.map((g, i) => (i === index ? next : g)));
  const setItem = (index: number, position: number, next: CalculationItem) =>
    replace(index, {
      ...groups[index],
      items: groups[index].items.map((item, i) =>
        i === position ? next : item,
      ),
    });

  return (
    <Flex vertical gap="small" data-test="calculation-groups-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Calculation groups')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          disabled={groups.length >= 20}
          onClick={() =>
            onChange([
              ...groups,
              {
                id: newId('g'),
                name: t('Group %s', groups.length + 1),
                items: [{ ...PRESETS[0], id: newId('i') }],
                measures: [],
              },
            ])
          }
        >
          {t('New group')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Each item gives every measure of the group a variant (e.g. Turnover · In lakhs), added when you save the model. Write [measure] where the measure goes.',
        )}
      </Typography.Text>
      {groups.map((group, index) => (
        <Box key={group.id} data-test={`calculation-group-${index}`}>
          <Flex vertical gap={6}>
            <Flex gap="small" align="center">
              <Input
                aria-label={t('Group name')}
                value={group.name}
                onChange={event =>
                  replace(index, { ...group, name: event.target.value })
                }
              />
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                aria-label={t('Delete group %s', group.name)}
                icon={<Icons.DeleteOutlined iconSize="m" />}
                onClick={() => onChange(groups.filter((_, i) => i !== index))}
              />
            </Flex>
            <Select
              ariaLabel={t('Measures of %s', group.name)}
              mode="multiple"
              value={group.measures}
              options={measureOptions}
              disabled={!measureOptions.length}
              placeholder={
                measureOptions.length
                  ? t('All measures of the fact table')
                  : t('All measures (save the model to choose)')
              }
              onChange={value =>
                replace(index, { ...group, measures: value as string[] })
              }
            />
            {group.items.map((item, position) => (
              <Item key={item.id} data-test={`calculation-item-${position}`}>
                <Flex vertical gap={4}>
                  <Flex gap="small" align="center">
                    <Input
                      aria-label={t('Item name')}
                      value={item.name}
                      onChange={event =>
                        setItem(index, position, {
                          ...item,
                          name: event.target.value,
                        })
                      }
                    />
                    <div style={{ width: 130 }}>
                      <Select
                        ariaLabel={t('Kind of %s', item.name)}
                        value={item.kind}
                        options={[
                          { value: 'expression', label: t('Expression') },
                          { value: 'filter', label: t('Filter') },
                        ]}
                        onChange={value =>
                          setItem(index, position, {
                            ...item,
                            kind: value as CalculationItem['kind'],
                            expression:
                              value === 'expression'
                                ? (item.expression ?? '[measure]')
                                : null,
                            filters:
                              value === 'filter' &&
                              !item.filters.length &&
                              fieldOptions.length
                                ? [
                                    {
                                      field: fieldOptions[0].value,
                                      op: '==',
                                      value: '',
                                    },
                                  ]
                                : item.filters,
                          })
                        }
                      />
                    </div>
                    <Button
                      buttonStyle="link"
                      buttonSize="xsmall"
                      aria-label={t('Remove item %s', item.name)}
                      icon={<Icons.CloseOutlined iconSize="s" />}
                      disabled={group.items.length <= 1}
                      onClick={() =>
                        replace(index, {
                          ...group,
                          items: group.items.filter((_, i) => i !== position),
                        })
                      }
                    />
                  </Flex>
                  {item.kind === 'expression' ? (
                    <Input
                      aria-label={t('Expression of %s', item.name)}
                      value={item.expression ?? ''}
                      style={{ fontFamily: 'monospace' }}
                      status={
                        item.expression?.includes('[measure]')
                          ? undefined
                          : 'error'
                      }
                      onChange={event =>
                        setItem(index, position, {
                          ...item,
                          expression: event.target.value,
                        })
                      }
                    />
                  ) : (
                    <>
                      <ConditionRows
                        conditions={item.filters}
                        fieldOptions={fieldOptions}
                        onChange={filters =>
                          setItem(index, position, { ...item, filters })
                        }
                      />
                      <Button
                        buttonStyle="link"
                        buttonSize="xsmall"
                        icon={<Icons.PlusOutlined iconSize="s" />}
                        disabled={!fieldOptions.length}
                        onClick={() =>
                          setItem(index, position, {
                            ...item,
                            filters: [
                              ...item.filters,
                              {
                                field: fieldOptions[0].value,
                                op: '==',
                                value: '',
                              },
                            ],
                          })
                        }
                      >
                        {t('Add condition')}
                      </Button>
                    </>
                  )}
                  <Input
                    aria-label={t('Format of %s', item.name)}
                    value={item.format ?? ''}
                    placeholder={t(
                      "Number format, e.g. .1% (the measure's if empty)",
                    )}
                    onChange={event =>
                      setItem(index, position, {
                        ...item,
                        format: event.target.value || null,
                      })
                    }
                  />
                </Flex>
              </Item>
            ))}
            <Dropdown
              menu={{
                items: [
                  ...PRESETS.map((preset, i) => ({
                    key: `preset-${i}`,
                    label: preset.name,
                  })),
                  { key: 'expression', label: t('Custom expression') },
                  { key: 'filter', label: t('Filter') },
                ],
                onClick: ({ key }) => {
                  const preset = key.startsWith('preset-')
                    ? PRESETS[Number(key.slice(7))]
                    : null;
                  const next: CalculationItem = preset
                    ? { ...preset, id: newId('i') }
                    : key === 'filter'
                      ? {
                          id: newId('i'),
                          name: t('Item %s', group.items.length + 1),
                          kind: 'filter',
                          filters: fieldOptions.length
                            ? [
                                {
                                  field: fieldOptions[0].value,
                                  op: '==',
                                  value: '',
                                },
                              ]
                            : [],
                        }
                      : {
                          id: newId('i'),
                          name: t('Item %s', group.items.length + 1),
                          kind: 'expression',
                          expression: '[measure]',
                          filters: [],
                        };
                  replace(index, { ...group, items: [...group.items, next] });
                },
              }}
              trigger={['click']}
              disabled={group.items.length >= 20}
            >
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                icon={<Icons.PlusOutlined iconSize="s" />}
              >
                {t('Add item')}
              </Button>
            </Dropdown>
            {groupProblem(group) && (
              <Typography.Text type="warning" style={{ fontSize: 12 }}>
                {groupProblem(group)}
              </Typography.Text>
            )}
          </Flex>
        </Box>
      ))}
    </Flex>
  );
}
