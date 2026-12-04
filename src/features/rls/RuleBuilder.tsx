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
import { Dispatch, SetStateAction, useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import {
  AsyncSelect,
  Button,
  Icons,
  Input,
  Radio,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { searchDatasets } from 'src/features/personalData/api';
import {
  Attribute,
  emptyCondition,
  loadColumns,
  Operator,
  Rule,
  RuleCondition,
  Source,
} from './ruleApi';

const Box = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 2}px;
    .rb-condition {
      display: flex;
      flex-direction: column;
      gap: ${theme.sizeUnit * 2}px;
      padding: ${theme.sizeUnit * 2}px;
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadius}px;
    }
    .rb-row {
      display: flex;
      gap: ${theme.sizeUnit * 2}px;
      align-items: center;
    }
    .rb-row > * {
      flex: 1;
      min-width: 0;
    }
    .rb-row > .rb-fixed {
      flex: 0 0 auto;
    }
  `}
`;

const OPERATORS: { value: Operator; label: string }[] = [
  { value: 'eq', label: t('equals') },
  { value: 'neq', label: t('does not equal') },
  { value: 'in', label: t('is one of') },
  { value: 'not_in', label: t('is not one of') },
  { value: 'starts_with', label: t('starts with') },
  { value: 'contains', label: t('contains') },
  { value: 'gt', label: t('is greater than') },
  { value: 'gte', label: t('is at least') },
  { value: 'lt', label: t('is less than') },
  { value: 'lte', label: t('is at most') },
  { value: 'is_null', label: t('is empty') },
  { value: 'not_null', label: t('is not empty') },
];

const SOURCES: { value: Source; label: string }[] = [
  { value: 'value', label: t('a fixed value') },
  { value: 'attribute', label: t('about the user') },
  { value: 'mapping', label: t("the user's values in a dataset") },
];

const ATTRIBUTES: { value: Attribute; label: string }[] = [
  { value: 'username', label: t('Username') },
  { value: 'email', label: t('Email') },
  { value: 'id', label: t('User ID') },
  { value: 'roles', label: t('Roles') },
];

const LIST: Operator[] = ['in', 'not_in'];
const EMPTY: Operator[] = ['is_null', 'not_null'];

/** Operators that make sense for what the column is compared with. */
const operatorsFor = (c: RuleCondition): Operator[] | null => {
  if (c.source === 'mapping') return LIST;
  if (c.source === 'attribute') {
    return c.attribute === 'roles' ? LIST : ['eq', 'neq'];
  }
  return null;
};

const adjust = (c: RuleCondition): RuleCondition => {
  const allowed = operatorsFor(c);
  const fixed =
    allowed && !allowed.includes(c.operator) && !EMPTY.includes(c.operator)
      ? { ...c, operator: allowed[0] }
      : c;
  return !LIST.includes(fixed.operator) && fixed.values.length > 1
    ? { ...fixed, values: fixed.values.slice(0, 1) }
    : fixed;
};

const options = (names: string[]) =>
  names.map(name => ({ value: name, label: name }));

function MappingFields({
  condition,
  onChange,
}: {
  condition: RuleCondition;
  onChange: (change: Partial<RuleCondition>) => void;
}) {
  const mapping = condition.mapping ?? {};
  const [columns, setColumns] = useState<string[]>([]);
  const [name, setName] = useState<string>();

  useEffect(() => {
    if (!mapping.dataset_id) return;
    loadColumns(mapping.dataset_id)
      .then(setColumns)
      .catch(() => setColumns([]));
  }, [mapping.dataset_id]);

  return (
    <>
      <AsyncSelect
        ariaLabel={t('Mapping dataset')}
        placeholder={t('Dataset listing what each user may see')}
        options={searchDatasets}
        value={
          mapping.dataset_id
            ? {
                value: mapping.dataset_id,
                label: name ?? t('Dataset %s', mapping.dataset_id),
              }
            : undefined
        }
        onChange={picked => {
          const option = picked as { value: number; label: string } | undefined;
          setName(option ? String(option.label) : undefined);
          setColumns([]);
          onChange({
            mapping: option ? { dataset_id: option.value } : null,
          });
        }}
      />
      <div className="rb-row">
        <Select
          ariaLabel={t('User column')}
          placeholder={t('Column with the user')}
          options={options(columns)}
          value={mapping.user_column}
          onChange={value =>
            onChange({ mapping: { ...mapping, user_column: String(value) } })
          }
        />
        <Select
          ariaLabel={t('Value column')}
          placeholder={t('Column with the allowed value')}
          options={options(columns)}
          value={mapping.value_column}
          onChange={value =>
            onChange({ mapping: { ...mapping, value_column: String(value) } })
          }
        />
      </div>
    </>
  );
}

interface Props {
  rule: Rule;
  datasetId?: number;
  /** Takes updates as functions, so quick successive edits don't overwrite each other. */
  onChange: Dispatch<SetStateAction<Rule>>;
}

/** Row-level security conditions, without SQL. */
export default function RuleBuilder({ rule, datasetId, onChange }: Props) {
  const [columns, setColumns] = useState<string[]>([]);

  useEffect(() => {
    if (!datasetId) {
      setColumns([]);
      return undefined;
    }
    let current = true;
    loadColumns(datasetId)
      .then(found => current && setColumns(found))
      .catch(() => current && setColumns([]));
    return () => {
      current = false;
    };
  }, [datasetId]);

  if (!datasetId) {
    return (
      <Typography.Text type="secondary">
        {t('Choose a dataset first.')}
      </Typography.Text>
    );
  }

  const update = (index: number, change: Partial<RuleCondition>) =>
    onChange(current => ({
      ...current,
      conditions: current.conditions.map((c, i) =>
        i === index ? adjust({ ...c, ...change }) : c,
      ),
    }));

  return (
    <Box>
      {rule.conditions.length > 1 && (
        <Radio.Group
          value={rule.match}
          onChange={e => {
            const match = e.target.value;
            onChange(current => ({ ...current, match }));
          }}
          options={[
            { value: 'all', label: t('Match all conditions') },
            { value: 'any', label: t('Match any condition') },
          ]}
        />
      )}
      {rule.conditions.map((condition, index) => {
        const allowed = operatorsFor(condition);
        const list = LIST.includes(condition.operator);
        return (
          // Conditions have no identity of their own and are never reordered.
          // eslint-disable-next-line react/no-array-index-key
          <div className="rb-condition" key={index}>
            <div className="rb-row">
              <Select
                ariaLabel={t('Column')}
                placeholder={t('Column')}
                options={options(columns)}
                value={condition.column || undefined}
                onChange={value => update(index, { column: String(value) })}
              />
              <Select
                ariaLabel={t('Operator')}
                options={
                  allowed
                    ? OPERATORS.filter(o => allowed.includes(o.value))
                    : OPERATORS
                }
                value={condition.operator}
                onChange={value =>
                  update(index, { operator: value as Operator })
                }
                sortComparator={() => 0}
              />
              {rule.conditions.length > 1 && (
                <Button
                  className="rb-fixed"
                  buttonStyle="link"
                  aria-label={t('Remove condition')}
                  icon={<Icons.DeleteOutlined iconSize="m" />}
                  onClick={() =>
                    onChange(current => ({
                      ...current,
                      conditions: current.conditions.filter(
                        (_, i) => i !== index,
                      ),
                    }))
                  }
                />
              )}
            </div>
            {!EMPTY.includes(condition.operator) && (
              <>
                <div className="rb-row">
                  <Select
                    ariaLabel={t('Compare with')}
                    options={SOURCES}
                    value={condition.source}
                    onChange={value =>
                      update(index, {
                        source: value as Source,
                        attribute:
                          value === 'value'
                            ? null
                            : (condition.attribute ?? 'username'),
                      })
                    }
                    sortComparator={() => 0}
                  />
                  {condition.source === 'value' && list && (
                    <Select
                      ariaLabel={t('Values')}
                      placeholder={t('Type a value and press Enter')}
                      mode="multiple"
                      allowNewOptions
                      options={options(condition.values.map(String))}
                      value={condition.values.map(String)}
                      onChange={value =>
                        update(index, { values: value as string[] })
                      }
                    />
                  )}
                  {condition.source === 'value' && !list && (
                    <Input
                      aria-label={t('Value')}
                      placeholder={t('Value')}
                      value={String(condition.values[0] ?? '')}
                      onChange={e =>
                        update(index, { values: [e.target.value] })
                      }
                    />
                  )}
                  {condition.source !== 'value' && (
                    <Select
                      ariaLabel={t('User attribute')}
                      options={
                        condition.source === 'mapping'
                          ? ATTRIBUTES.map(a =>
                              a.value === 'roles'
                                ? { ...a, label: t('Any of their roles') }
                                : a,
                            )
                          : ATTRIBUTES
                      }
                      value={condition.attribute ?? undefined}
                      onChange={value =>
                        update(index, { attribute: value as Attribute })
                      }
                      sortComparator={() => 0}
                    />
                  )}
                </div>
                {condition.source === 'mapping' && (
                  <MappingFields
                    condition={condition}
                    onChange={change => update(index, change)}
                  />
                )}
              </>
            )}
          </div>
        );
      })}
      <div>
        <Button
          buttonStyle="link"
          buttonSize="small"
          icon={<Icons.PlusOutlined iconSize="s" />}
          onClick={() =>
            onChange(current => ({
              ...current,
              conditions: [...current.conditions, emptyCondition()],
            }))
          }
        >
          {t('Another condition')}
        </Button>
      </div>
    </Box>
  );
}
