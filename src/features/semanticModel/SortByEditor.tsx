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
import {
  Button,
  Flex,
  Select,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { ModelColumn, SemanticModel } from './types';

/** Calendar names ordered by their numbers (set by the server on save). */
export const CALENDAR_SORT_BY: Record<string, string> = {
  date__month_name: 'date__month',
  date__weekday_name: 'date__weekday',
};

interface SortByEditorProps {
  model: SemanticModel;
  fields: ModelColumn[];
  onChange: (sortBy: Record<string, string>) => void;
}

/** Power BI's "Sort by column": order a field's values by another field. */
export function SortByEditor({ model, fields, onChange }: SortByEditorProps) {
  const sortBy = model.sort_by ?? {};
  const labelOf = (name: string) =>
    fields.find(field => field.name === name)?.label ?? name;
  const options = fields.map(field => ({
    value: field.name,
    label: field.label,
  }));
  const entries = Object.entries(sortBy);

  const set = (from: string, to: string, previous?: string) => {
    const next = { ...sortBy };
    if (previous && previous !== from) delete next[previous];
    next[from] = to;
    onChange(next);
  };

  const add = () => {
    const field = fields.find(
      f => !(f.name in sortBy) && !(f.name in CALENDAR_SORT_BY),
    );
    const by = fields.find(f => f.name !== field?.name);
    if (field && by) set(field.name, by.name);
  };

  return (
    <Flex vertical gap="small" data-test="sort-by-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Sort by column')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          onClick={add}
          disabled={fields.length < 2}
        >
          {t('Add')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Charts, tables and filters show the field in the order of another one (e.g. month names by month number).',
        )}
      </Typography.Text>
      {model.calendar &&
        Object.entries(CALENDAR_SORT_BY).map(([from, to]) => (
          <Flex key={from} gap="small" align="center">
            <Typography.Text style={{ fontSize: 12 }}>
              {t('%s by %s', labelOf(from), labelOf(to))}
            </Typography.Text>
            <Tag>{t('automatic')}</Tag>
          </Flex>
        ))}
      {entries.map(([from, to]) => (
        <Flex key={from} gap={4} align="center" data-test="sort-by-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <Select
              ariaLabel={t('Field to sort')}
              value={from}
              options={options}
              showSearch
              onChange={value => set(String(value), to, from)}
            />
          </div>
          <Typography.Text type="secondary">{t('by')}</Typography.Text>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Select
              ariaLabel={t('Sort by field')}
              value={to}
              options={options.filter(option => option.value !== from)}
              showSearch
              onChange={value => set(from, String(value))}
            />
          </div>
          <Button
            buttonStyle="link"
            buttonSize="xsmall"
            aria-label={t('Remove sort of %s', labelOf(from))}
            icon={<Icons.CloseOutlined iconSize="s" />}
            onClick={() => {
              const next = { ...sortBy };
              delete next[from];
              onChange(next);
            }}
          />
        </Flex>
      ))}
    </Flex>
  );
}
