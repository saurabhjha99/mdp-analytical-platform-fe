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
import { useCallback, useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Checkbox,
  Flex,
  Input,
  Loading,
  Modal,
  Select,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import SubMenu from 'src/features/home/SubMenu';
import {
  closeTable,
  createTable,
  FieldDef,
  FieldType,
  loadSetup,
  WritebackSetup,
  WritebackTable,
} from 'src/features/writeback/api';
import { ensureAppRoot } from 'src/utils/navigationUtils';

const Body = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px;
    .wb-card {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
  `}
`;

const TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: t('Text') },
  { value: 'number', label: t('Number') },
  { value: 'integer', label: t('Whole number') },
  { value: 'date', label: t('Date') },
  { value: 'boolean', label: t('Yes / no') },
  { value: 'choice', label: t('Choice from a list') },
];

/** "Client name" → client_name */
export const toName = (label: string) => {
  const name = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (/^[a-z]/.test(name) ? name : `f_${name}`).slice(0, 63);
};

const emptyField = (): FieldDef => ({
  name: '',
  label: '',
  type: 'text',
  required: false,
  options: [],
});

interface FormProps {
  setup: WritebackSetup;
  onClose: () => void;
  onCreated: () => void;
}

function CreateForm({ setup, onClose, onCreated }: FormProps) {
  const writable = setup.databases.filter(d => d.allow_dml);
  const [label, setLabel] = useState('');
  const [database, setDatabase] = useState<number | undefined>(writable[0]?.id);
  const [schema, setSchema] = useState('');
  const [fields, setFields] = useState<FieldDef[]>([emptyField()]);
  const [keys, setKeys] = useState<number[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const change = (index: number, part: Partial<FieldDef>) =>
    setFields(all => all.map((f, i) => (i === index ? { ...f, ...part } : f)));

  const save = async () => {
    setSaving(true);
    setError(null);
    const named = fields.map(f => ({ ...f, name: toName(f.label) }));
    try {
      await createTable({
        name: toName(label),
        label,
        database_id: Number(database),
        schema: schema.trim() || null,
        fields: named,
        key_fields: keys.map(i => named[i].name),
        write_roles: roles,
      });
      onCreated();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      show
      onHide={onClose}
      name="writeback-create"
      title={t('New write-back table')}
      width={820}
      footer={
        <>
          <Button buttonStyle="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            buttonStyle="primary"
            loading={saving}
            disabled={
              !label.trim() || !database || fields.some(f => !f.label.trim())
            }
            onClick={save}
          >
            {t('Create table')}
          </Button>
        </>
      }
    >
      <Flex vertical gap="middle">
        {error && <Alert type="error" message={error} />}
        {!writable.length && (
          <Alert
            type="warning"
            message={t(
              'No database allows writing. Turn on "Allow DDL and DML" in a database’s settings first.',
            )}
          />
        )}
        <Flex gap="middle">
          <Input
            aria-label={t('Table name')}
            placeholder={t('Name, e.g. Client targets')}
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
          <div style={{ width: 260, flexShrink: 0 }}>
            <Select
              ariaLabel={t('Database')}
              placeholder={t('Database')}
              value={database}
              options={writable.map(d => ({ value: d.id, label: d.name }))}
              onChange={v => setDatabase(Number(v))}
            />
          </div>
          <Input
            aria-label={t('Schema')}
            placeholder={t('Schema (optional)')}
            value={schema}
            onChange={e => setSchema(e.target.value)}
          />
        </Flex>
        <Typography.Text strong>{t('Fields')}</Typography.Text>
        {fields.map((field, index) => (
          <Flex key={index} gap="small" align="center">
            <Input
              aria-label={t('Field %s name', index + 1)}
              placeholder={t('Field name')}
              value={field.label}
              onChange={e => change(index, { label: e.target.value })}
            />
            <div style={{ width: 170, flexShrink: 0 }}>
              <Select
                ariaLabel={t('Field %s type', index + 1)}
                value={field.type}
                options={TYPES}
                onChange={v => change(index, { type: v as FieldType })}
              />
            </div>
            {field.type === 'choice' && (
              <Input
                aria-label={t('Field %s choices', index + 1)}
                placeholder={t('Draft, Approved')}
                defaultValue={field.options.join(', ')}
                onChange={e =>
                  change(index, {
                    options: e.target.value
                      .split(',')
                      .map(o => o.trim())
                      .filter(Boolean),
                  })
                }
              />
            )}
            <Checkbox
              checked={field.required}
              onChange={e => change(index, { required: e.target.checked })}
            >
              {t('Required')}
            </Checkbox>
            <Checkbox
              checked={keys.includes(index)}
              onChange={e =>
                setKeys(all =>
                  e.target.checked
                    ? [...all, index]
                    : all.filter(i => i !== index),
                )
              }
            >
              {t('Key')}
            </Checkbox>
            <Button
              buttonStyle="link"
              buttonSize="small"
              disabled={fields.length === 1}
              onClick={() => {
                setFields(all => all.filter((_, i) => i !== index));
                setKeys(all =>
                  all
                    .filter(i => i !== index)
                    .map(i => (i > index ? i - 1 : i)),
                );
              }}
            >
              {t('Remove')}
            </Button>
          </Flex>
        ))}
        <div>
          <Button
            buttonStyle="secondary"
            buttonSize="small"
            disabled={fields.length >= 50}
            onClick={() => setFields(all => [...all, emptyField()])}
          >
            {t('Add field')}
          </Button>
        </div>
        <Typography.Text type="secondary">
          {t(
            'With key fields, an entry replaces the previous one with the same key. Without, every entry is kept. Who wrote each entry and when is always recorded.',
          )}
        </Typography.Text>
        <Typography.Text strong>{t('Roles that may write')}</Typography.Text>
        <Select
          ariaLabel={t('Roles that may write')}
          mode="multiple"
          value={roles}
          placeholder={t('Only Admins')}
          options={setup.roles.map(r => ({ value: r, label: r }))}
          onChange={v => setRoles(v as string[])}
        />
      </Flex>
    </Modal>
  );
}

/** System administrators manage the tables reports may write to (va28). */
export default function WritebackTables() {
  const { addDangerToast, addSuccessToast } = useToasts();
  const [setup, setSetup] = useState<WritebackSetup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [closing, setClosing] = useState<WritebackTable | null>(null);
  const load = useCallback(
    () =>
      loadSetup()
        .then(setSetup)
        .catch(e => setError((e as Error).message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const close = () => {
    if (!closing) return;
    closeTable(closing.id)
      .then(() => {
        addSuccessToast(t('%s is closed', closing.label));
        load();
      })
      .catch(e => addDangerToast((e as Error).message))
      .finally(() => setClosing(null));
  };

  return (
    <>
      <SubMenu
        name={t('Write-back tables')}
        buttons={[
          {
            name: t('New table'),
            buttonStyle: 'primary',
            onClick: () => setCreating(true),
          },
        ]}
      />
      <Body>
        <Flex vertical gap="middle">
          <Typography.Text type="secondary">
            {t(
              'Tables people may write to from reports. Add an Input form chart on a table’s dataset to collect entries. Source tables are never written to.',
            )}
          </Typography.Text>
          {error && <Alert type="error" message={error} />}
          {!error && !setup && <Loading position="inline-centered" />}
          {setup?.result.length === 0 && (
            <Typography.Text>{t('No write-back tables yet.')}</Typography.Text>
          )}
          {setup?.result.map(table => (
            <div className="wb-card" key={table.id}>
              <Flex justify="space-between" align="center">
                <Flex vertical gap={4}>
                  <Typography.Text strong>{table.label}</Typography.Text>
                  <Typography.Text type="secondary">
                    {setup.databases.find(d => d.id === table.database_id)
                      ?.name ?? ''}
                    {' · '}
                    {table.schema ? `${table.schema}.` : ''}
                    {table.name}
                    {' · '}
                    {t(
                      'Written by: %s',
                      ['Admin', ...table.write_roles].join(', '),
                    )}
                  </Typography.Text>
                  <Flex gap={4} wrap="wrap">
                    {table.fields.map(f => (
                      <Tag key={f.name}>
                        {f.label}
                        {table.key_fields.includes(f.name) && ` (${t('key')})`}
                      </Tag>
                    ))}
                  </Flex>
                </Flex>
                <Flex gap="small">
                  <Typography.Link
                    href={ensureAppRoot(
                      `/explore/?datasource_type=table&datasource_id=${table.dataset_id}&viz_type=mdp_input_form`,
                    )}
                  >
                    {t('Make a form')}
                  </Typography.Link>
                  <Typography.Link onClick={() => setClosing(table)}>
                    {t('Close table')}
                  </Typography.Link>
                </Flex>
              </Flex>
            </div>
          ))}
        </Flex>
      </Body>
      {creating && setup && (
        <CreateForm
          setup={setup}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            addSuccessToast(t('Table created'));
            load();
          }}
        />
      )}
      {closing && (
        <Modal
          show
          onHide={() => setClosing(null)}
          name="writeback-close"
          title={t('Close %s?', closing.label)}
          primaryButtonName={t('Close table')}
          onHandledPrimaryAction={close}
        >
          {t(
            'Forms stop writing to it. Its entries and dataset are kept, but it can’t be opened again.',
          )}
        </Modal>
      )}
    </>
  );
}
