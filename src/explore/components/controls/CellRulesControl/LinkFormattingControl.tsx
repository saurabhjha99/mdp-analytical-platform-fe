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
import { useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { LinkMode, LinkRule, safeUrl } from '@superset-ui/chart-controls';
import {
  Button,
  Checkbox,
  Flex,
  Input,
  Radio,
  Select,
  Typography,
} from '@superset-ui/core/components';
import RuleListControl, {
  ColumnChoice,
  RuleFormProps,
} from './RuleListControl';

/** Whether a template would make a link the browser may open. */
export const templateProblem = (template: string): string | undefined => {
  const sample = template.replace(/\{[^{}]+\}/g, 'x');
  return safeUrl(sample)
    ? undefined
    : t('Start the link with https://, http://, mailto: or /');
};

function LinkRuleForm({ rule, columns, onSave }: RuleFormProps<LinkRule>) {
  const [column, setColumn] = useState(rule?.column);
  const [mode, setMode] = useState<LinkMode>(rule?.mode ?? 'template');
  const [template, setTemplate] = useState(rule?.template ?? '');
  const [newTab, setNewTab] = useState(rule?.newTab !== false);
  const problem =
    mode === 'template' && template ? templateProblem(template) : undefined;
  const ready = !!column && (mode === 'value' || (!!template && !problem));

  return (
    <Flex vertical gap="small">
      <Typography.Text strong>{t('Column')}</Typography.Text>
      <Select
        ariaLabel={t('Column')}
        options={columns}
        value={column}
        onChange={value => setColumn(value as string)}
      />
      <Radio.Group
        value={mode}
        onChange={e => setMode(e.target.value)}
        aria-label={t('Link from')}
      >
        <Radio value="template">{t('Build the link from the row')}</Radio>
        <Radio value="value">{t('The column’s values are links')}</Radio>
      </Radio.Group>
      {mode === 'template' && (
        <>
          <Input
            aria-label={t('Link')}
            placeholder="https://crm.example.com/clients/{client_code}"
            value={template}
            onChange={e => setTemplate(e.target.value)}
            status={problem ? 'error' : undefined}
          />
          <Typography.Text type={problem ? 'danger' : 'secondary'}>
            {problem ??
              t(
                'Use {column} for any column of the row, or {value} for this cell. Values are encoded for the link.',
              )}
          </Typography.Text>
        </>
      )}
      <Checkbox checked={newTab} onChange={e => setNewTab(e.target.checked)}>
        {t('Open in a new tab')}
      </Checkbox>
      <Flex justify="flex-end">
        <Button
          buttonStyle="primary"
          disabled={!ready}
          onClick={() =>
            column &&
            onSave([
              {
                column,
                mode,
                newTab,
                ...(mode === 'template' ? { template } : {}),
              },
            ])
          }
        >
          {t('Apply')}
        </Button>
      </Flex>
    </Flex>
  );
}

export function describeLinkRule(rule: LinkRule, columns: ColumnChoice[]) {
  const column =
    columns.find(c => c.value === rule.column)?.label ?? rule.column;
  return rule.mode === 'template'
    ? `${column} → ${rule.template}`
    : t('%s → its value', column);
}

/** Web links on a chart's values (va04). */
export default function LinkFormattingControl(
  props: { columns?: ColumnChoice[] } & Record<string, unknown>,
) {
  const columns = props.columns ?? [];
  return (
    <RuleListControl<LinkRule>
      {...props}
      columns={columns}
      describe={rule => describeLinkRule(rule, columns)}
      addLabel={t('Add link')}
      Form={LinkRuleForm}
    />
  );
}
