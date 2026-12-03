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
import { useEffect, useMemo, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Input,
  Select,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import {
  ColumnRule,
  ColumnRules,
  DatasetColumn,
  DatasetRules,
  example,
  RuleKind,
} from './api';

const NONE = 'none';

export const RULE_OPTIONS: { value: RuleKind | typeof NONE; label: string }[] =
  [
    { value: NONE, label: t('Not protected') },
    { value: 'mask', label: t('Mask fully') },
    { value: 'partial', label: t('Mask partially') },
    { value: 'email', label: t('Email: show domain only') },
    { value: 'hash', label: t('Replace with a token') },
    { value: 'hide', label: t('Hide the column') },
  ];

interface Props {
  dataset: DatasetRules;
  roles: string[];
  saving: boolean;
  onSave: (columns: ColumnRules, exemptRoles: string[]) => void;
}

function KeepInputs({
  rule,
  onChange,
}: {
  rule: ColumnRule;
  onChange: (rule: ColumnRule) => void;
}) {
  const number = (value: string) =>
    Math.min(Math.max(Number(value) || 0, 0), 20);
  return (
    <Flex gap="small" align="center">
      <Typography.Text type="secondary">{t('Keep first')}</Typography.Text>
      <Input
        type="number"
        min={0}
        max={20}
        value={rule.first ?? 0}
        onChange={e => onChange({ ...rule, first: number(e.target.value) })}
        aria-label={t('Characters to keep at the start')}
        style={{ width: 64 }}
      />
      <Typography.Text type="secondary">{t('last')}</Typography.Text>
      <Input
        type="number"
        min={0}
        max={20}
        value={rule.last ?? 0}
        onChange={e => onChange({ ...rule, last: number(e.target.value) })}
        aria-label={t('Characters to keep at the end')}
        style={{ width: 64 }}
      />
    </Flex>
  );
}

/** A dataset's columns with how each one is protected. */
export default function PersonalDataEditor({
  dataset,
  roles,
  saving,
  onSave,
}: Props) {
  const [rules, setRules] = useState<ColumnRules>(dataset.rules);
  const [exempt, setExempt] = useState<string[]>(dataset.exempt_roles);
  useEffect(() => {
    setRules(dataset.rules);
    setExempt(dataset.exempt_roles);
  }, [dataset]);

  const dirty = useMemo(
    () =>
      JSON.stringify(rules) !== JSON.stringify(dataset.rules) ||
      JSON.stringify(exempt) !== JSON.stringify(dataset.exempt_roles),
    [rules, exempt, dataset],
  );
  const pending = Object.keys(dataset.suggestions).filter(k => !rules[k]);

  const setRule = (name: string, rule?: ColumnRule) =>
    setRules(current => {
      const next = { ...current };
      if (rule) next[name] = rule;
      else delete next[name];
      return next;
    });

  const columns = [
    {
      title: t('Column'),
      key: 'name',
      render: (_: unknown, column: DatasetColumn) => (
        <Flex vertical gap={2}>
          <Flex gap="small" align="center" wrap="wrap">
            <Typography.Text strong>{column.name}</Typography.Text>
            {dataset.suggestions[column.name] && !rules[column.name] && (
              <Tag color="warning">{t('Looks personal')}</Tag>
            )}
          </Flex>
          <Typography.Text type="secondary">
            {column.type || t('Calculated')}
          </Typography.Text>
        </Flex>
      ),
    },
    {
      title: t('Protection'),
      key: 'rule',
      width: 420,
      render: (_: unknown, column: DatasetColumn) => {
        const rule = rules[column.name];
        return (
          <Flex vertical gap="small">
            <Select
              ariaLabel={t('Protection for %s', column.name)}
              value={rule?.rule ?? NONE}
              options={RULE_OPTIONS}
              onChange={value =>
                setRule(
                  column.name,
                  value === NONE
                    ? undefined
                    : {
                        rule: value as RuleKind,
                        ...(value === 'partial' ? { first: 0, last: 4 } : {}),
                      },
                )
              }
            />
            {rule?.rule === 'partial' && (
              <KeepInputs
                rule={rule}
                onChange={next => setRule(column.name, next)}
              />
            )}
          </Flex>
        );
      },
    },
    {
      title: t('People see'),
      key: 'example',
      width: 200,
      render: (_: unknown, column: DatasetColumn) => {
        const rule = rules[column.name];
        if (rule?.rule === 'hide')
          return (
            <Typography.Text type="secondary">{t('Nothing')}</Typography.Text>
          );
        return (
          <Typography.Text
            code={Boolean(rule)}
            type={rule ? undefined : 'secondary'}
          >
            {rule ? example(rule) : t('The value')}
          </Typography.Text>
        );
      },
    },
  ];

  return (
    <Flex vertical gap="middle" data-test="personal-data-editor">
      {dataset.is_virtual && (
        <Alert
          type="warning"
          message={t(
            'This is a virtual dataset. Protect the physical dataset it reads too: anyone who can edit this SQL could rename a column around its rule.',
          )}
        />
      )}
      {pending.length > 0 && (
        <Alert
          type="info"
          message={t(
            '%s column(s) look like personal data: %s',
            pending.length,
            pending.join(', '),
          )}
          action={
            <Button
              buttonSize="small"
              buttonStyle="secondary"
              onClick={() =>
                setRules(current => ({
                  ...Object.fromEntries(
                    pending.map(k => [k, dataset.suggestions[k]]),
                  ),
                  ...current,
                }))
              }
            >
              {t('Apply suggestions')}
            </Button>
          }
        />
      )}
      <Table<DatasetColumn>
        data={dataset.columns}
        columns={columns}
        rowKey="name"
        size={TableSize.Small}
        pagination={false}
      />
      <Flex vertical gap={4}>
        <Typography.Text strong>
          {t('Roles that see the real values')}
        </Typography.Text>
        <Typography.Text type="secondary">
          {t(
            "System administrators always do. Everyone else, including the dataset's owners, sees protected values.",
          )}
        </Typography.Text>
        <Select
          ariaLabel={t('Exempt roles')}
          mode="multiple"
          value={exempt}
          options={roles.map(r => ({ value: r, label: r }))}
          onChange={value => setExempt(value as string[])}
          placeholder={t('No role')}
        />
      </Flex>
      <Flex gap="small">
        <Button
          buttonStyle="primary"
          disabled={!dirty}
          loading={saving}
          onClick={() => onSave(rules, exempt)}
          data-test="personal-data-save"
        >
          {t('Save')}
        </Button>
        <Button
          buttonStyle="secondary"
          disabled={!dirty}
          onClick={() => {
            setRules(dataset.rules);
            setExempt(dataset.exempt_roles);
          }}
        >
          {t('Discard changes')}
        </Button>
      </Flex>
    </Flex>
  );
}
