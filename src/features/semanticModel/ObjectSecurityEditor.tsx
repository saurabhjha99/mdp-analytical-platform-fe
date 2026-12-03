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
import { Button, Flex, Select, Typography } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { loadRoles } from './api';
import { ModelColumn, SemanticModel } from './types';

const Box = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 2}px;
  `}
`;

interface ObjectSecurityEditorProps {
  model: SemanticModel;
  fields: ModelColumn[];
  onChange: (rules: Record<string, string[]>) => void;
  /** For tests: skip loading roles from the server. */
  roles?: string[];
}

/** Power BI's object-level security: hide fields from roles. */
export function ObjectSecurityEditor({
  model,
  fields,
  onChange,
  roles: givenRoles,
}: ObjectSecurityEditorProps) {
  const [roles, setRoles] = useState<string[]>(givenRoles ?? []);
  useEffect(() => {
    if (givenRoles) return;
    loadRoles()
      .then(setRoles)
      .catch(() => setRoles([]));
  }, [givenRoles]);

  const rules = model.object_security ?? {};
  const used = Object.keys(rules);
  const free = roles.filter(role => !used.includes(role));
  const options = fields
    .filter(field => !field.name.startsWith('date__is_'))
    .map(field => ({ value: field.name, label: field.label }));

  const set = (role: string, hidden: string[], previous?: string) => {
    const next = { ...rules };
    if (previous && previous !== role) delete next[previous];
    next[role] = hidden;
    onChange(next);
  };

  return (
    <Flex vertical gap="small" data-test="object-security-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Object-level security')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.LockOutlined iconSize="s" />}
          disabled={!free.length}
          onClick={() => set(free[0], [])}
        >
          {t('Add role')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Hide columns and measures from roles. Charts, filters and exports that use a hidden field are refused; measures built on it are hidden too. Admins and the dataset’s editors see everything.',
        )}
      </Typography.Text>
      {used.map(role => (
        <Box key={role} data-test={`ols-${role}`}>
          <Flex vertical gap={6}>
            <Flex gap="small" align="center">
              <div style={{ flex: 1 }}>
                <Select
                  ariaLabel={t('Role')}
                  value={role}
                  options={[role, ...free].map(name => ({
                    value: name,
                    label: name,
                  }))}
                  onChange={value => set(String(value), rules[role], role)}
                />
              </div>
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                aria-label={t('Remove rules for %s', role)}
                icon={<Icons.DeleteOutlined iconSize="m" />}
                onClick={() => {
                  const next = { ...rules };
                  delete next[role];
                  onChange(next);
                }}
              />
            </Flex>
            <Select
              ariaLabel={t('Fields hidden from %s', role)}
              mode="multiple"
              placeholder={t('Fields to hide')}
              value={rules[role]}
              options={options}
              onChange={value => set(role, value as string[])}
            />
          </Flex>
        </Box>
      ))}
    </Flex>
  );
}
