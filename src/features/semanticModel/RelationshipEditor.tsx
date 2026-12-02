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
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Checkbox,
  Flex,
  Select,
  Switch,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { checkProblem } from './ModelDiagram';
import { Relationship, RelationshipCheck, TableInfo } from './types';

interface RelationshipEditorProps {
  relationship: Relationship;
  infos: Record<number, TableInfo>;
  check?: RelationshipCheck;
  onChange: (relationship: Relationship) => void;
  onDelete: () => void;
}

const columnOptions = (info?: TableInfo) =>
  (info?.columns ?? [])
    .filter(column => !column.calculated)
    .map(column => ({ value: column.name, label: column.name }));

/** Power BI's "Edit relationship" pane. */
export function RelationshipEditor({
  relationship,
  infos,
  check,
  onChange,
  onDelete,
}: RelationshipEditorProps) {
  const many = infos[relationship.from_dataset_id];
  const one = infos[relationship.to_dataset_id];
  const set = (changes: Partial<Relationship>) =>
    onChange({ ...relationship, ...changes });
  const problem = checkProblem(check);
  return (
    <Flex vertical gap="small" data-test="relationship-editor">
      <Typography.Text strong>{t('Edit relationship')}</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t('Filters flow from the one side to the many side.')}
      </Typography.Text>
      <Flex vertical gap={4}>
        <Typography.Text>
          {t('Many side')}: <b>{many?.table_name}</b>
        </Typography.Text>
        <Select
          ariaLabel={t('Many-side column')}
          value={relationship.from_column}
          options={columnOptions(many)}
          onChange={value => set({ from_column: String(value) })}
        />
      </Flex>
      <Flex vertical gap={4}>
        <Typography.Text>
          {t('One side')}: <b>{one?.table_name}</b>
        </Typography.Text>
        <Select
          ariaLabel={t('One-side column')}
          value={relationship.to_column}
          options={columnOptions(one)}
          onChange={value => set({ to_column: String(value) })}
        />
      </Flex>
      <Flex vertical gap={4}>
        <Typography.Text>{t('Cardinality')}</Typography.Text>
        <Select
          ariaLabel={t('Cardinality')}
          value={relationship.cardinality}
          options={[
            { value: 'many_to_one', label: t('Many to one (*:1)') },
            { value: 'one_to_one', label: t('One to one (1:1)') },
          ]}
          onChange={value =>
            set({ cardinality: value as Relationship['cardinality'] })
          }
        />
      </Flex>
      <Flex gap={6} align="center">
        <Switch
          size="small"
          checked={relationship.active}
          onChange={active => set({ active })}
          aria-label={t('Make this relationship active')}
        />
        <Typography.Text>{t('Active')}</Typography.Text>
      </Flex>
      <Checkbox
        checked={relationship.assume_integrity}
        onChange={event => set({ assume_integrity: event.target.checked })}
      >
        {t('Assume referential integrity (skip rows with no match)')}
      </Checkbox>
      {check && (
        <Alert
          type={problem ? 'warning' : 'success'}
          message={
            problem ??
            t('Keys are unique on the one side and every row finds a match.')
          }
        />
      )}
      <Flex gap="small">
        <Button
          buttonStyle="secondary"
          icon={<Icons.SyncOutlined iconSize="m" />}
          onClick={() =>
            set({
              from_dataset_id: relationship.to_dataset_id,
              from_column: relationship.to_column,
              to_dataset_id: relationship.from_dataset_id,
              to_column: relationship.from_column,
            })
          }
        >
          {t('Swap sides')}
        </Button>
        <Button
          buttonStyle="danger"
          icon={<Icons.DeleteOutlined iconSize="m" />}
          onClick={onDelete}
        >
          {t('Delete')}
        </Button>
      </Flex>
    </Flex>
  );
}
