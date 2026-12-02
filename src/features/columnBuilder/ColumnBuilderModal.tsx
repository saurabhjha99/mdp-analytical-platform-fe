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
import { useMemo, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Input,
  Modal,
  Radio,
  Table,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import {
  compileColumn,
  extraWithDefinition,
  previewColumn,
  PREVIEW_COLUMN,
  PreviewRow,
  referencedColumns,
} from './api';
import {
  BinsForm,
  ConditionalForm,
  DatePartForm,
  GroupsForm,
  starterDefinition,
  TextForm,
} from './DefinitionForms';
import { FormulaForm } from './FormulaForm';
import {
  BuiltColumn,
  ColumnDefinition,
  CompiledColumn,
  DefinitionType,
  SourceColumn,
} from './types';

export interface ColumnBuilderModalProps {
  show: boolean;
  onHide: () => void;
  datasourceId: number;
  /** Columns the new column can read from. */
  columns: SourceColumn[];
  /** Names already used in the dataset, to prevent duplicates. */
  existingNames: string[];
  onSave: (column: BuiltColumn) => void;
  /** Reopen a column made with the builder. */
  initial?: {
    columnName: string;
    verboseName?: string | null;
    definition: ColumnDefinition;
    extra?: string | null;
  };
}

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

const SQL_TYPES: Record<CompiledColumn['type'], string> = {
  STRING: 'VARCHAR',
  INTEGER: 'INTEGER',
  FLOAT: 'FLOAT',
  BOOLEAN: 'BOOLEAN',
};

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function ColumnBuilderModal({
  show,
  onHide,
  datasourceId,
  columns,
  existingNames,
  onSave,
  initial,
}: ColumnBuilderModalProps) {
  const [definition, setDefinition] = useState<ColumnDefinition>(
    initial?.definition ?? starterDefinition('conditional', columns),
  );
  const [columnName, setColumnName] = useState(initial?.columnName ?? '');
  const [label, setLabel] = useState(initial?.verboseName ?? '');
  const [compiled, setCompiled] = useState<CompiledColumn | null>(null);
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSql, setShowSql] = useState(false);

  const help = TYPES.find(type => type.value === definition.type)?.help;
  const taken = useMemo(
    () =>
      new Set(
        existingNames
          .filter(name => name !== initial?.columnName)
          .map(name => name.toLowerCase()),
      ),
    [existingNames, initial?.columnName],
  );
  const nameProblem = !columnName
    ? t('Give the column a name.')
    : !NAME_PATTERN.test(columnName)
      ? t('Use letters, numbers and underscores, starting with a letter.')
      : taken.has(columnName.toLowerCase())
        ? t('A column with this name already exists.')
        : null;

  const changeDefinition = (next: ColumnDefinition) => {
    setDefinition(next);
    setCompiled(null);
    setRows(null);
    setError(null);
  };

  const preview = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await compileColumn(datasourceId, definition);
      setCompiled(result);
      setRows(
        await previewColumn(
          datasourceId,
          result.expression,
          referencedColumns(definition),
        ),
      );
    } catch (ex) {
      setError((ex as Error).message);
      setRows(null);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (nameProblem) {
      setError(nameProblem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result =
        compiled ?? (await compileColumn(datasourceId, definition));
      onSave({
        column_name: columnName,
        verbose_name: label || null,
        expression: result.expression,
        type: SQL_TYPES[result.type],
        is_dttm: false,
        filterable: true,
        groupby: true,
        extra: extraWithDefinition(initial?.extra, definition),
      });
    } catch (ex) {
      setError((ex as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const formProps = { columns, onChange: changeDefinition };
  const previewColumns = rows?.length
    ? Object.keys(rows[0]).map(key => ({
        key,
        dataIndex: key,
        title: key === PREVIEW_COLUMN ? columnName || t('New column') : key,
        render: (value: unknown) =>
          value === null || value === undefined ? (
            <Typography.Text type="secondary">{t('empty')}</Typography.Text>
          ) : (
            String(value)
          ),
      }))
    : [];

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={initial ? t('Edit column') : t('New column')}
      width="900px"
      primaryButtonName={initial ? t('Update column') : t('Add column')}
      onHandledPrimaryAction={save}
      primaryButtonLoading={busy}
      disablePrimaryButton={Boolean(nameProblem) || busy}
      primaryTooltipMessage={nameProblem}
      destroyOnHidden
    >
      <Flex vertical gap="large">
        <Flex gap="middle" wrap="wrap">
          <Flex vertical gap="small" flex="1">
            <Typography.Text strong>{t('Column name')}</Typography.Text>
            <Input
              aria-label={t('Column name')}
              value={columnName}
              onChange={event => setColumnName(event.target.value.trim())}
              placeholder={t('e.g. deal_category')}
              status={columnName && nameProblem ? 'error' : undefined}
            />
            {columnName && nameProblem && (
              <Typography.Text type="danger">{nameProblem}</Typography.Text>
            )}
          </Flex>
          <Flex vertical gap="small" flex="1">
            <Typography.Text strong>{t('Label (optional)')}</Typography.Text>
            <Input
              aria-label={t('Label')}
              value={label}
              onChange={event => setLabel(event.target.value)}
              placeholder={t('e.g. Deal category')}
            />
          </Flex>
        </Flex>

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
              changeDefinition(
                starterDefinition(
                  event.target.value as DefinitionType,
                  columns,
                ),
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

        <Flex gap="small" align="center">
          <Button buttonStyle="secondary" onClick={preview} loading={busy}>
            {t('Preview')}
          </Button>
          {compiled && (
            <Button buttonStyle="link" onClick={() => setShowSql(!showSql)}>
              {showSql ? t('Hide SQL') : t('Show SQL')}
            </Button>
          )}
        </Flex>

        {error && (
          <Alert
            type="error"
            message={t('This column can’t be built yet')}
            description={error}
          />
        )}
        {compiled && showSql && (
          <Typography.Paragraph code copyable>
            {compiled.expression}
          </Typography.Paragraph>
        )}
        {rows && (
          <Table
            data={rows.map((row, index) => ({ ...row, key: index }))}
            columns={previewColumns}
            size={TableSize.Small}
            usePagination={false}
            locale={{ emptyText: t('No rows in this dataset') }}
          />
        )}
      </Flex>
    </Modal>
  );
}

export default ColumnBuilderModal;
