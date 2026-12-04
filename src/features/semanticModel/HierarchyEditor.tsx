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
import { css, styled } from '@apache-superset/core/theme';
import {
  Button,
  Flex,
  Input,
  Select,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { Hierarchy, ModelColumn, SemanticModel } from './types';

/** Shown when the model has a calendar (added by the server on save). */
export const DATE_HIERARCHIES: Hierarchy[] = [
  {
    id: 'date',
    name: t('Date'),
    levels: ['date__year', 'date__quarter', 'date__month_name', 'date__day'],
  },
  {
    id: 'fiscal_date',
    name: t('Fiscal date'),
    levels: ['date__fiscal_year', 'date__fiscal_quarter', 'date__fiscal_month'],
  },
];

/** Shown when the model has a retail calendar (added by the server on save). */
export const retailHierarchy = (retail: { pattern: string }): Hierarchy => ({
  id: 'retail_date',
  name: t('Retail date'),
  levels: [
    'date__retail_year',
    ...(retail.pattern === '13' ? [] : ['date__retail_quarter']),
    'date__retail_period',
    'date__retail_week',
  ],
});

const Box = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 2}px;
  `}
`;

let counter = 0;
const newId = () => {
  counter += 1;
  return `h${Date.now().toString(36)}${counter}`;
};

interface HierarchyEditorProps {
  model: SemanticModel;
  fields: ModelColumn[];
  onChange: (hierarchies: Hierarchy[]) => void;
}

/** Power BI's hierarchies: drag-free, ordered levels for drill-down. */
export function HierarchyEditor({
  model,
  fields,
  onChange,
}: HierarchyEditorProps) {
  const hierarchies = model.hierarchies ?? [];
  const labelOf = (name: string) =>
    fields.find(field => field.name === name)?.label ?? name;
  const options = fields
    .filter(field => !field.name.startsWith('date__is_'))
    .map(field => ({ value: field.name, label: field.label }));

  const replace = (index: number, next: Hierarchy) =>
    onChange(hierarchies.map((h, i) => (i === index ? next : h)));
  const move = (levels: string[], from: number, to: number) => {
    const next = [...levels];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  };

  const add = () => {
    // Start from descriptive fields of a joined table (e.g. segment > city),
    // not the fact table's ids.
    const text = fields.filter(
      f =>
        (f.type === 'STRING' || !f.type) &&
        f.name.includes('__') &&
        !f.name.startsWith('date__') &&
        !/(_id|_code|_key)$/i.test(f.name),
    );
    const start = (text.length >= 2 ? text : fields).slice(0, 2);
    if (start.length < 2) return;
    onChange([
      ...hierarchies,
      {
        id: newId(),
        name: t('Hierarchy %s', hierarchies.length + 1),
        levels: start.map(field => field.name),
      },
    ]);
  };

  return (
    <Flex vertical gap="small" data-test="hierarchy-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Hierarchies')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          onClick={add}
          disabled={fields.length < 2}
        >
          {t('New hierarchy')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Charts offer "Drill down" from one level to the next, keeping the clicked value as a filter.',
        )}
      </Typography.Text>
      {model.calendar &&
        [
          ...DATE_HIERARCHIES,
          ...(model.calendar.retail
            ? [retailHierarchy(model.calendar.retail)]
            : []),
        ].map(hierarchy => (
          <Box key={hierarchy.id}>
            <Flex gap="small" align="center">
              <Typography.Text strong>{hierarchy.name}</Typography.Text>
              <Tag>{t('automatic')}</Tag>
            </Flex>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {hierarchy.levels
                .map(level => labelOf(level).replace('Date › ', ''))
                .join(' › ')}
            </Typography.Text>
          </Box>
        ))}
      {hierarchies.map((hierarchy, index) => (
        <Box key={hierarchy.id} data-test={`hierarchy-${index}`}>
          <Flex vertical gap={6}>
            <Flex gap="small" align="center">
              <Input
                aria-label={t('Hierarchy name')}
                value={hierarchy.name}
                onChange={event =>
                  replace(index, { ...hierarchy, name: event.target.value })
                }
              />
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                aria-label={t('Delete hierarchy %s', hierarchy.name)}
                icon={<Icons.DeleteOutlined iconSize="m" />}
                onClick={() =>
                  onChange(hierarchies.filter((_, i) => i !== index))
                }
              />
            </Flex>
            {hierarchy.levels.map((level, position) => (
              <Flex key={`${level}-${position}`} gap={4} align="center">
                <Typography.Text type="secondary" style={{ width: 16 }}>
                  {position + 1}
                </Typography.Text>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Select
                    ariaLabel={t('Level %s', position + 1)}
                    value={level}
                    options={options}
                    showSearch
                    onChange={value =>
                      replace(index, {
                        ...hierarchy,
                        levels: hierarchy.levels.map((l, i) =>
                          i === position ? String(value) : l,
                        ),
                      })
                    }
                  />
                </div>
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  aria-label={t('Move level %s up', position + 1)}
                  disabled={position === 0}
                  icon={<Icons.UpOutlined iconSize="s" />}
                  onClick={() =>
                    replace(index, {
                      ...hierarchy,
                      levels: move(hierarchy.levels, position, position - 1),
                    })
                  }
                />
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  aria-label={t('Remove level %s', position + 1)}
                  disabled={hierarchy.levels.length <= 2}
                  icon={<Icons.CloseOutlined iconSize="s" />}
                  onClick={() =>
                    replace(index, {
                      ...hierarchy,
                      levels: hierarchy.levels.filter((_, i) => i !== position),
                    })
                  }
                />
              </Flex>
            ))}
            <Button
              buttonStyle="link"
              buttonSize="xsmall"
              icon={<Icons.PlusOutlined iconSize="s" />}
              disabled={hierarchy.levels.length >= 10}
              onClick={() => {
                const unused = options.find(
                  o => !hierarchy.levels.includes(o.value),
                );
                if (unused) {
                  replace(index, {
                    ...hierarchy,
                    levels: [...hierarchy.levels, unused.value],
                  });
                }
              }}
            >
              {t('Add level')}
            </Button>
          </Flex>
        </Box>
      ))}
    </Flex>
  );
}
