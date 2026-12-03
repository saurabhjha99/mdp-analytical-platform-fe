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
import {
  Button,
  Input,
  Loading,
  Select,
  Typography,
} from '@superset-ui/core/components';
import {
  EntryValue,
  FieldDef,
  loadForm,
  WritebackForm,
  writeEntry,
} from 'src/features/writeback/api';
import type { InputFormProps } from '.';

const Wrapper = styled.div`
  ${({ theme }) => css`
    overflow: auto;
    padding: ${theme.sizeUnit * 3}px;
    .wb-form {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: ${theme.sizeUnit * 3}px;
      margin-bottom: ${theme.sizeUnit * 3}px;
    }
    .wb-actions {
      display: flex;
      align-items: center;
      gap: ${theme.sizeUnit * 3}px;
      margin-bottom: ${theme.sizeUnit * 4}px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: ${theme.sizeUnit * 2}px;
      text-align: left;
      border-bottom: 1px solid ${theme.colorBorderSecondary};
    }
  `}
`;

/** A value as people read it; dates come as text or as epoch milliseconds. */
export const show = (value: unknown, kind?: FieldDef['type'] | 'time') => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean' || kind === 'boolean')
    return value ? t('Yes') : t('No');
  if (kind === 'date')
    return typeof value === 'number'
      ? new Date(value).toISOString().slice(0, 10)
      : String(value).slice(0, 10);
  if (kind === 'time') {
    // Entries are stamped in UTC, without a zone.
    const date =
      typeof value === 'number'
        ? new Date(value)
        : new Date(`${String(value).replace(' ', 'T').slice(0, 19)}Z`);
    return date.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  return String(value);
};

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.type === 'choice' || field.type === 'boolean') {
    const options =
      field.type === 'boolean'
        ? [
            { value: 'yes', label: t('Yes') },
            { value: 'no', label: t('No') },
          ]
        : field.options.map(o => ({ value: o, label: o }));
    return (
      <Select
        ariaLabel={field.label}
        value={value || undefined}
        options={options}
        allowClear
        onChange={v => onChange(v ? String(v) : '')}
      />
    );
  }
  const types = { number: 'number', integer: 'number', date: 'date' } as const;
  return (
    <Input
      aria-label={field.label}
      type={types[field.type as keyof typeof types] ?? 'text'}
      step={field.type === 'number' ? 'any' : undefined}
      maxLength={1000}
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  );
}

/** A form on a write-back table, with its latest entries (va28). */
export default function InputForm({
  width,
  height,
  datasetId,
  rows,
}: InputFormProps) {
  const [form, setForm] = useState<WritebackForm | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<Record<string, EntryValue>[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(null);
    setMessage(undefined);
    loadForm(datasetId)
      .then(setForm)
      .catch(e => setMessage({ ok: false, text: (e as Error).message }));
  }, [datasetId]);
  // Fresh data from the server has the entries added here.
  useEffect(() => setAdded([]), [rows]);

  const columns = Object.keys(rows[0] ?? added[0] ?? {}).filter(
    c => c !== 'entry_id',
  );
  const label = (name: string) =>
    ({ entered_by: t('Entered by'), entered_at: t('Entered at') })[name] ??
    form?.fields.find(f => f.name === name)?.label ??
    name;
  const kind = (name: string) =>
    name === 'entered_at'
      ? 'time'
      : form?.fields.find(f => f.name === name)?.type;
  const keys = form?.key_fields ?? [];
  const replaced = (row: Record<string, unknown>) =>
    keys.length > 0 &&
    keys.every(k => k in row) &&
    added.some(a =>
      keys.every(k => show(a[k], kind(k)) === show(row[k], kind(k))),
    );
  const shown = [...added, ...rows.filter(row => !replaced(row))];

  const submit = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const entry = await writeEntry(form.id, values);
      setAdded(current => [
        entry,
        ...current.filter(
          a => !keys.length || !keys.every(k => a[k] === entry[k]),
        ),
      ]);
      setValues({});
      setMessage({ ok: true, text: t('Saved') });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Wrapper style={{ width, height }} data-test="input-form">
      {!form && !message && <Loading position="inline-centered" />}
      {form?.can_write && (
        <div className="wb-form">
          {form.fields.map(field => (
            <div key={field.name}>
              <Typography.Text>
                {field.label}
                {(field.required || keys.includes(field.name)) && ' *'}
              </Typography.Text>
              <FieldInput
                field={field}
                value={values[field.name] ?? ''}
                onChange={value =>
                  setValues(current => ({ ...current, [field.name]: value }))
                }
              />
            </div>
          ))}
        </div>
      )}
      <div className="wb-actions">
        {form?.can_write && (
          <Button buttonStyle="primary" loading={saving} onClick={submit}>
            {t('Save entry')}
          </Button>
        )}
        {form && !form.can_write && (
          <Typography.Text type="secondary">
            {t('You can read these entries but not add to them.')}
          </Typography.Text>
        )}
        {message && (
          <Typography.Text type={message.ok ? 'success' : 'danger'}>
            {message.text}
          </Typography.Text>
        )}
        {form?.can_write && keys.length > 0 && (
          <Typography.Text type="secondary">
            {t(
              'One entry per %s: saving replaces the previous one.',
              keys.map(label).join(', '),
            )}
          </Typography.Text>
        )}
      </div>
      {shown.length > 0 && (
        <table>
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c}>{label(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr key={i}>
                {columns.map(c => (
                  <td key={c}>{show(row[c], kind(c))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Wrapper>
  );
}
