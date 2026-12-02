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
import { Flex, Radio, Typography } from '@superset-ui/core/components';
import {
  BinsForm,
  ConditionalForm,
  DatePartForm,
  GroupsForm,
  starterDefinition,
  TextForm,
} from './DefinitionForms';
import { FormulaForm } from './FormulaForm';
import { ColumnDefinition, DefinitionType, SourceColumn } from './types';

const TYPES: { value: DefinitionType; label: string; help: string }[] = [
  {
    value: 'conditional',
    label: t('Conditional'),
    help: t('If a condition is true, show one value; otherwise another.'),
  },
  {
    value: 'groups',
    label: t('Groups'),
    help: t('Put values into named groups, e.g. countries into regions.'),
  },
  {
    value: 'bins',
    label: t('Bins'),
    help: t('Turn numbers into bands, e.g. sales into 0–1k, 1k–5k, 5k+.'),
  },
  {
    value: 'date_part',
    label: t('Date part'),
    help: t(
      'Take the year, quarter, month, weekday or fiscal period of a date.',
    ),
  },
  {
    value: 'formula',
    label: t('Formula'),
    help: t(
      'Write a formula with columns and functions, e.g. ROUND([sales] * 1.18, 2).',
    ),
  },
  {
    value: 'text',
    label: t('Text'),
    help: t('Change text: case, trim, first characters, replace, join, split.'),
  },
];

export interface DefinitionEditorProps {
  definition: ColumnDefinition;
  columns: SourceColumn[];
  onChange: (definition: ColumnDefinition) => void;
}

/** The column-type picker and the form for the chosen type. */
export function DefinitionEditor({
  definition,
  columns,
  onChange,
}: DefinitionEditorProps) {
  const help = TYPES.find(type => type.value === definition.type)?.help;
  const formProps = { columns, onChange };
  return (
    <>
      <Flex vertical gap="small">
        <Radio.Group
          aria-label={t('Column type')}
          optionType="button"
          buttonStyle="solid"
          options={TYPES.map(({ value, label: typeLabel }) => ({
            value,
            label: typeLabel,
          }))}
          value={definition.type}
          onChange={event =>
            onChange(
              starterDefinition(event.target.value as DefinitionType, columns),
            )
          }
        />
        <Typography.Text type="secondary">{help}</Typography.Text>
      </Flex>

      {definition.type === 'conditional' && (
        <ConditionalForm {...formProps} value={definition} />
      )}
      {definition.type === 'groups' && (
        <GroupsForm {...formProps} value={definition} />
      )}
      {definition.type === 'bins' && (
        <BinsForm {...formProps} value={definition} />
      )}
      {definition.type === 'date_part' && (
        <DatePartForm {...formProps} value={definition} />
      )}
      {definition.type === 'text' && (
        <TextForm {...formProps} value={definition} />
      )}
      {definition.type === 'formula' && (
        <FormulaForm {...formProps} value={definition} />
      )}
    </>
  );
}
