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
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { ModelColumn, Perspective, SemanticModel } from './types';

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
  return `p${Date.now().toString(36)}${counter}`;
};

interface PerspectivesEditorProps {
  model: SemanticModel;
  fields: ModelColumn[];
  onChange: (perspectives: Perspective[]) => void;
}

/** Power BI's perspectives: named subsets of fields for an audience. */
export function PerspectivesEditor({
  model,
  fields,
  onChange,
}: PerspectivesEditorProps) {
  const perspectives = model.perspectives ?? [];
  const options = fields
    .filter(field => !field.name.startsWith('date__is_'))
    .map(field => ({ value: field.name, label: field.label }));
  const replace = (index: number, next: Perspective) =>
    onChange(perspectives.map((p, i) => (i === index ? next : p)));

  return (
    <Flex vertical gap="small" data-test="perspectives-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Perspectives')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          disabled={!fields.length || perspectives.length >= 30}
          onClick={() =>
            onChange([
              ...perspectives,
              {
                id: newId(),
                name: t('Perspective %s', perspectives.length + 1),
                fields: [],
                measures: 'related',
              },
            ])
          }
        >
          {t('New perspective')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'A shorter list of fields for one audience. In Explore, people pick a perspective to see only its fields; it does not restrict access.',
        )}
      </Typography.Text>
      {perspectives.map((perspective, index) => (
        <Box key={perspective.id} data-test={`perspective-${index}`}>
          <Flex vertical gap={6}>
            <Flex gap="small" align="center">
              <Input
                aria-label={t('Perspective name')}
                value={perspective.name}
                onChange={event =>
                  replace(index, { ...perspective, name: event.target.value })
                }
              />
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                aria-label={t('Delete perspective %s', perspective.name)}
                icon={<Icons.DeleteOutlined iconSize="m" />}
                onClick={() =>
                  onChange(perspectives.filter((_, i) => i !== index))
                }
              />
            </Flex>
            <Select
              ariaLabel={t('Fields in %s', perspective.name)}
              mode="multiple"
              value={perspective.fields}
              options={options}
              placeholder={t('Choose fields')}
              onChange={value =>
                replace(index, { ...perspective, fields: value as string[] })
              }
            />
            <Select
              ariaLabel={t('Measures in %s', perspective.name)}
              value={perspective.measures}
              options={[
                {
                  value: 'related',
                  label: t('Measures built on these fields'),
                },
                { value: 'all', label: t('All measures') },
              ]}
              onChange={value =>
                replace(index, {
                  ...perspective,
                  measures: value as Perspective['measures'],
                })
              }
            />
          </Flex>
        </Box>
      ))}
    </Flex>
  );
}
