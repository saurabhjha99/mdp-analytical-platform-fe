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
import type { ClipboardEvent } from 'react';
import { useMemo, useState } from 'react';
import rison from 'rison';
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  AsyncSelect,
  Button,
  Flex,
  Input,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export interface Grid {
  columns: string[];
  rows: string[][];
}

const emptyGrid = (): Grid => ({
  columns: ['column_1', 'column_2'],
  rows: [
    ['', ''],
    ['', ''],
  ],
});

/** Text copied from a spreadsheet: rows on lines, cells split by tabs. */
export function parseClipboard(text: string): string[][] {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\n$/, '')
    .split('\n')
    .map(line => line.split('\t'));
}

/** Paste a block of cells into the grid, growing it when needed. */
export function pasteInto(
  grid: Grid,
  block: string[][],
  row: number,
  column: number,
): Grid {
  const width = Math.max(
    grid.columns.length,
    column + Math.max(...block.map(line => line.length)),
  );
  const columns = [...grid.columns];
  while (columns.length < width) columns.push(`column_${columns.length + 1}`);
  const rows = grid.rows.map(cells => [
    ...cells,
    ...Array(width - cells.length).fill(''),
  ]);
  // Pasting into the header row takes the first line as column names.
  let lines = block;
  let firstRow = row;
  if (row < 0) {
    block[0].forEach((name, i) => {
      columns[column + i] = name.trim() || columns[column + i];
    });
    lines = block.slice(1);
    firstRow = 0;
  }
  lines.forEach((line, i) => {
    while (rows.length <= firstRow + i) rows.push(Array(width).fill(''));
    line.forEach((value, j) => {
      rows[firstRow + i][column + j] = value;
    });
  });
  return { columns, rows };
}

const csvCell = (value: string) =>
  /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export function toCsv(grid: Grid): string {
  const used = grid.rows.filter(cells => cells.some(cell => cell !== ''));
  return [grid.columns, ...used]
    .map(cells => cells.map(csvCell).join(','))
    .join('\n');
}

export function gridProblem(grid: Grid): string | null {
  const names = grid.columns.map(name => name.trim());
  if (names.some(name => !NAME_PATTERN.test(name)))
    return t(
      'Column names use letters, numbers and underscores, starting with a letter.',
    );
  if (new Set(names.map(name => name.toLowerCase())).size !== names.length)
    return t('Each column needs a different name.');
  if (!grid.rows.some(cells => cells.some(cell => cell !== '')))
    return t('Type or paste at least one row.');
  return null;
}

function loadUploadDatabases(search = '', page = 0, pageSize = 50) {
  const query = rison.encode_uri({
    filters: [
      { col: 'allow_file_upload', opr: 'eq', value: true },
      ...(search ? [{ col: 'database_name', opr: 'ct', value: search }] : []),
    ],
    page,
    page_size: pageSize,
  });
  return SupersetClient.get({ endpoint: `/api/v1/database/?q=${query}` }).then(
    ({ json }) => ({
      data: (json.result as { id: number; database_name: string }[]).map(
        item => ({ value: item.id, label: item.database_name }),
      ),
      totalCount: json.count as number,
    }),
  );
}

export interface EnterDataModalProps {
  show: boolean;
  onHide: () => void;
  /** Called with the new dataset's id. */
  onCreated: (datasetId: number, tableName: string) => void;
}

/** Power BI's Enter data: type or paste a small table and save it. */
export function EnterDataModal({
  show,
  onHide,
  onCreated,
}: EnterDataModalProps) {
  const [grid, setGrid] = useState<Grid>(emptyGrid);
  const [tableName, setTableName] = useState('');
  const [databaseId, setDatabaseId] = useState<number | null>(null);
  const [schemas, setSchemas] = useState<string[]>([]);
  const [schema, setSchema] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const problem = useMemo(() => {
    if (!tableName || !NAME_PATTERN.test(tableName))
      return t('Name the table with letters, numbers and underscores.');
    if (!databaseId) return t('Choose a database.');
    return gridProblem(grid);
  }, [grid, tableName, databaseId]);

  const chooseDatabase = (id: number) => {
    setDatabaseId(id);
    setSchema(null);
    SupersetClient.get({
      endpoint: `/api/v1/database/${id}/schemas/?q=(upload_allowed:!t)`,
    })
      .then(({ json }) => {
        const list = json.result as string[];
        setSchemas(list);
        setSchema(list[0] ?? null);
      })
      .catch(() => setSchemas([]));
  };

  const setCell = (row: number, column: number, value: string) =>
    setGrid({
      ...grid,
      rows: grid.rows.map((cells, r) =>
        r === row ? cells.map((c, i) => (i === column ? value : c)) : cells,
      ),
    });

  const onPaste =
    (row: number, column: number) =>
    (event: ClipboardEvent<HTMLInputElement>) => {
      const text = event.clipboardData.getData('text');
      if (!/[\t\n]/.test(text)) return; // a single value: paste as usual
      event.preventDefault();
      setGrid(pasteInto(grid, parseClipboard(text), row, column));
    };

  const create = async () => {
    if (problem || !databaseId) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append(
        'file',
        new File([toCsv(grid)], `${tableName}.csv`, { type: 'text/csv' }),
      );
      form.append('type', 'csv');
      form.append('table_name', tableName);
      form.append('delimiter', ',');
      form.append('already_exists', 'fail');
      if (schema) form.append('schema', schema);
      await SupersetClient.post({
        endpoint: `/api/v1/database/${databaseId}/upload/`,
        body: form,
        headers: { Accept: 'application/json' },
      });
      const query = rison.encode_uri({
        filters: [
          { col: 'table_name', opr: 'eq', value: tableName },
          { col: 'database', opr: 'rel_o_m', value: databaseId },
        ],
        columns: ['id'],
      });
      const { json } = await SupersetClient.get({
        endpoint: `/api/v1/dataset/?q=${query}`,
      });
      const [created] = json.result as { id: number }[];
      if (!created) throw new Error(t('The table was saved but not found.'));
      setGrid(emptyGrid());
      setTableName('');
      onCreated(created.id, tableName);
    } catch (response) {
      if (response instanceof Error) {
        setError(response.message);
      } else {
        const clientError = await getClientErrorObject(response as Response);
        const { message } = clientError as { message?: unknown };
        setError(
          typeof message === 'string'
            ? message
            : message
              ? JSON.stringify(message)
              : clientError.error || t('Could not save the table.'),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('Enter data')}
      primaryButtonName={t('Create table')}
      onHandledPrimaryAction={create}
      disablePrimaryButton={Boolean(problem) || busy}
      primaryButtonLoading={busy}
      width="900px"
    >
      <Flex vertical gap="middle">
        <Typography.Text type="secondary">
          {t(
            'Type values, or copy cells from Excel and paste them into a cell. The table is saved to the database and becomes a dataset.',
          )}
        </Typography.Text>
        <Flex gap="middle" wrap="wrap">
          <Flex vertical gap="small" flex="1 1 200px">
            <Typography.Text strong>{t('Table name')}</Typography.Text>
            <Input
              aria-label={t('Table name')}
              value={tableName}
              onChange={event => setTableName(event.target.value)}
              placeholder={t('e.g. sales_targets')}
            />
          </Flex>
          <Flex vertical gap="small" flex="1 1 200px">
            <Typography.Text strong>{t('Database')}</Typography.Text>
            <AsyncSelect
              ariaLabel={t('Database')}
              options={loadUploadDatabases}
              onChange={value =>
                chooseDatabase(
                  Number((value as { value?: number })?.value ?? value),
                )
              }
            />
          </Flex>
          <Flex vertical gap="small" flex="1 1 160px">
            <Typography.Text strong>{t('Schema')}</Typography.Text>
            <Select
              ariaLabel={t('Schema')}
              options={schemas.map(name => ({ value: name, label: name }))}
              value={schema}
              onChange={value => setSchema(value ? String(value) : null)}
              disabled={!schemas.length}
            />
          </Flex>
        </Flex>

        <Flex vertical gap={4} style={{ overflowX: 'auto' }}>
          <Flex gap={4} align="center">
            {grid.columns.map((name, column) => (
              <Flex key={column} flex="0 0 160px" gap={2}>
                <Input
                  aria-label={t('Column %s name', column + 1)}
                  value={name}
                  onChange={event =>
                    setGrid({
                      ...grid,
                      columns: grid.columns.map((c, i) =>
                        i === column ? event.target.value : c,
                      ),
                    })
                  }
                  onPaste={onPaste(-1, column)}
                  style={{ fontWeight: 600 }}
                />
                {grid.columns.length > 1 && (
                  <Button
                    buttonStyle="link"
                    buttonSize="xsmall"
                    aria-label={t('Remove column %s', column + 1)}
                    icon={<Icons.CloseOutlined iconSize="s" />}
                    onClick={() =>
                      setGrid({
                        columns: grid.columns.filter((_, i) => i !== column),
                        rows: grid.rows.map(cells =>
                          cells.filter((_, i) => i !== column),
                        ),
                      })
                    }
                  />
                )}
              </Flex>
            ))}
            <Button
              buttonStyle="link"
              onClick={() =>
                setGrid({
                  columns: [
                    ...grid.columns,
                    `column_${grid.columns.length + 1}`,
                  ],
                  rows: grid.rows.map(cells => [...cells, '']),
                })
              }
            >
              {t('+ Column')}
            </Button>
          </Flex>
          {grid.rows.map((cells, row) => (
            <Flex key={row} gap={4} align="center">
              {cells.map((value, column) => (
                <Flex key={column} flex="0 0 160px">
                  <Input
                    aria-label={t('Row %s, column %s', row + 1, column + 1)}
                    value={value}
                    onChange={event => setCell(row, column, event.target.value)}
                    onPaste={onPaste(row, column)}
                  />
                </Flex>
              ))}
            </Flex>
          ))}
          <Flex>
            <Button
              buttonStyle="link"
              onClick={() =>
                setGrid({
                  ...grid,
                  rows: [...grid.rows, Array(grid.columns.length).fill('')],
                })
              }
            >
              {t('+ Row')}
            </Button>
          </Flex>
        </Flex>
        {problem && tableName && (
          <Typography.Text type="secondary">{problem}</Typography.Text>
        )}
        {error && <Alert type="error" message={error} />}
      </Flex>
    </Modal>
  );
}
