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
import { Button, Flex, Select, Typography } from '@superset-ui/core/components';
import { definitionFromExtra } from './api';
import { ColumnBuilderModal } from './ColumnBuilderModal';
import { BuiltColumn, SourceColumn } from './types';

/** The parts of a dataset column the launcher reads and writes. */
export interface EditableColumn extends SourceColumn {
  id?: number;
  expression?: string | null;
  extra?: string | null;
}

export interface ColumnBuilderLauncherProps<T extends EditableColumn> {
  datasourceId?: number;
  /** Columns the builder can read from (saved in the dataset). */
  sourceColumns: SourceColumn[];
  calculatedColumns: T[];
  allColumnNames: string[];
  onChange: (columns: T[]) => void;
}

/**
 * Buttons in the dataset editor's "Calculated columns" tab that open the
 * Column Builder to add a column, or to reopen one made with the builder.
 */
export function ColumnBuilderLauncher<T extends EditableColumn>({
  datasourceId,
  sourceColumns,
  calculatedColumns,
  allColumnNames,
  onChange,
}: ColumnBuilderLauncherProps<T>) {
  const [editing, setEditing] = useState<T | null>(null);
  const [creating, setCreating] = useState(false);

  if (!datasourceId) {
    return (
      <Typography.Text type="secondary">
        {t('Save the dataset first to build columns without SQL.')}
      </Typography.Text>
    );
  }

  const builderColumns = calculatedColumns.filter(column =>
    definitionFromExtra(column.extra),
  );

  const close = () => {
    setEditing(null);
    setCreating(false);
  };

  const save = (built: BuiltColumn) => {
    if (editing) {
      onChange(
        calculatedColumns.map(column =>
          column === editing ? ({ ...column, ...built } as T) : column,
        ),
      );
    } else {
      onChange([...calculatedColumns, built as unknown as T]);
    }
    close();
  };

  const initial = editing
    ? {
        columnName: editing.column_name,
        verboseName: editing.verbose_name,
        definition: definitionFromExtra(editing.extra)!,
        extra: editing.extra,
      }
    : undefined;

  return (
    <Flex gap="small" align="center" wrap="wrap">
      <Button buttonStyle="primary" onClick={() => setCreating(true)}>
        {t('Create column with builder')}
      </Button>
      {builderColumns.length > 0 && (
        <Select
          ariaLabel={t('Edit a builder column')}
          placeholder={t('Edit a builder column')}
          options={builderColumns.map(column => ({
            value: column.column_name,
            label: column.verbose_name || column.column_name,
          }))}
          value={null}
          onChange={name =>
            setEditing(
              builderColumns.find(column => column.column_name === name) ??
                null,
            )
          }
        />
      )}
      {(creating || editing) && (
        <ColumnBuilderModal
          show
          onHide={close}
          datasourceId={datasourceId}
          columns={sourceColumns}
          existingNames={allColumnNames}
          onSave={save}
          initial={initial}
        />
      )}
    </Flex>
  );
}

export default ColumnBuilderLauncher;
