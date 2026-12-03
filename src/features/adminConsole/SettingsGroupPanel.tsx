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
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import {
  Button,
  Flex,
  Input,
  Select,
  Switch,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import {
  AdminSettings,
  diff,
  readFile,
  removeImage,
  saveSettings,
  sendTestAi,
  sendTestEmail,
  SettingItem,
  SettingsGroup,
  toForm,
  uploadImage,
} from './api';

const Row = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: minmax(200px, 280px) 1fr;
    gap: ${theme.sizeUnit * 4}px;
    padding: ${theme.sizeUnit * 4}px 0;
    border-bottom: 1px solid ${theme.colorBorderSecondary};
    .setting-help {
      color: ${theme.colorTextSecondary};
      font-size: ${theme.fontSizeSM}px;
    }
    .setting-preview {
      max-height: ${theme.sizeUnit * 12}px;
      max-width: ${theme.sizeUnit * 60}px;
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadius}px;
      padding: ${theme.sizeUnit}px;
      background: ${theme.colorBgContainer};
    }
  `}
`;

interface Props {
  group: SettingsGroup;
  onSaved: (settings: AdminSettings) => void;
}

function ImageField({
  item,
  onSaved,
}: {
  item: SettingItem;
  onSaved: (settings: AdminSettings) => void;
}) {
  const { addDangerToast, addSuccessToast } = useToasts();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onSaved(await uploadImage(item.key, await readFile(file)));
      addSuccessToast(t('%s updated', item.label));
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <Flex gap="middle" align="center" wrap="wrap">
      {item.value ? (
        <img
          className="setting-preview"
          src={String(item.value)}
          alt={item.label}
        />
      ) : (
        <Typography.Text type="secondary">{t('Default')}</Typography.Text>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/svg+xml,image/jpeg,image/x-icon"
        style={{ display: 'none' }}
        aria-label={t('Upload %s', item.label)}
        onChange={e => pick(e.target.files?.[0])}
      />
      <Button
        buttonStyle="secondary"
        buttonSize="small"
        loading={busy}
        onClick={() => input.current?.click()}
      >
        {t('Upload')}
      </Button>
      {Boolean(item.value) && (
        <Button
          buttonStyle="link"
          buttonSize="small"
          onClick={() =>
            removeImage(item.key)
              .then(onSaved)
              .catch(e => addDangerToast((e as Error).message))
          }
        >
          {t('Use default')}
        </Button>
      )}
    </Flex>
  );
}

/** One group of settings as a form with a Save button. */
export default function SettingsGroupPanel({ group, onSaved }: Props) {
  const { addDangerToast, addSuccessToast } = useToasts();
  const initial = useMemo(
    () => Object.fromEntries(group.settings.map(s => [s.key, toForm(s)])),
    [group],
  );
  const [form, setForm] = useState<Record<string, unknown>>(initial);
  const [saving, setSaving] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testingAi, setTestingAi] = useState(false);

  useEffect(() => setForm(initial), [initial]);

  const changes = diff(group.settings, form);
  const dirty = Object.keys(changes).length > 0;
  const set = (key: string, value: unknown) =>
    setForm(current => ({ ...current, [key]: value }));

  const save = async (body: Parameters<typeof saveSettings>[0]) => {
    setSaving(true);
    try {
      onSaved(await saveSettings(body));
      addSuccessToast(t('Saved'));
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const control = (item: SettingItem) => {
    const value = form[item.key];
    switch (item.kind) {
      case 'image':
        return <ImageField item={item} onSaved={onSaved} />;
      case 'bool':
        return (
          <Switch
            checked={Boolean(value)}
            onChange={checked => set(item.key, checked)}
            aria-label={item.label}
            style={{ alignSelf: 'flex-start' }}
          />
        );
      case 'int':
        return (
          <Input
            type="number"
            value={String(value ?? '')}
            onChange={e =>
              set(item.key, e.target.value === '' ? '' : Number(e.target.value))
            }
            aria-label={item.label}
            style={{ maxWidth: 200 }}
          />
        );
      case 'color':
        return (
          <Flex gap="small" align="center">
            <input
              type="color"
              value={String(value || '#20a7c9')}
              onChange={e => set(item.key, e.target.value)}
              aria-label={item.label}
            />
            <Input
              value={String(value ?? '')}
              placeholder={t('Theme default')}
              onChange={e => set(item.key, e.target.value)}
              style={{ maxWidth: 160 }}
              aria-label={t('%s (hex)', item.label)}
            />
          </Flex>
        );
      case 'secret':
        return (
          <Input.Password
            value={String(value ?? '')}
            placeholder={
              item.is_set ? t('Set (leave empty to keep)') : t('Not set')
            }
            onChange={e => set(item.key, e.target.value)}
            aria-label={item.label}
            autoComplete="new-password"
          />
        );
      case 'json':
      case 'textarea':
        return (
          <Input.TextArea
            value={String(value ?? '')}
            onChange={e => set(item.key, e.target.value)}
            rows={item.kind === 'json' ? 6 : 3}
            style={
              item.kind === 'json' ? { fontFamily: 'monospace' } : undefined
            }
            aria-label={item.label}
          />
        );
      case 'select':
        return (
          <Select
            ariaLabel={item.label}
            value={value as string}
            onChange={v => set(item.key, v)}
            options={item.choices.map(c => ({ value: c, label: c }))}
          />
        );
      default:
        return (
          <Input
            value={String(value ?? '')}
            onChange={e => set(item.key, e.target.value)}
            aria-label={item.label}
          />
        );
    }
  };

  return (
    <Flex vertical data-test={`settings-${group.id}`}>
      {group.settings.map(item => (
        <Row key={item.key}>
          <Flex vertical gap={4}>
            <Typography.Text strong>{item.label}</Typography.Text>
            <Flex gap={4} wrap="wrap">
              {item.changed && <Tag color="processing">{t('Changed')}</Tag>}
              {item.restart && (
                <Tag color="warning">{t('Needs a restart')}</Tag>
              )}
            </Flex>
          </Flex>
          <Flex vertical gap={6}>
            {control(item)}
            {item.help && <span className="setting-help">{item.help}</span>}
            {item.changed && item.kind !== 'image' && (
              <Typography.Link
                className="setting-help"
                onClick={() => save({ reset: [item.key] })}
              >
                {t('Reset to the installation value')}
              </Typography.Link>
            )}
          </Flex>
        </Row>
      ))}
      {group.id === 'email' && (
        <Row>
          <Typography.Text strong>{t('Send a test email')}</Typography.Text>
          <Flex gap="small">
            <Input
              value={testTo}
              onChange={e => setTestTo(e.target.value)}
              placeholder="name@company.com"
              aria-label={t('Test email address')}
              style={{ maxWidth: 320 }}
            />
            <Button
              buttonStyle="secondary"
              onClick={() =>
                sendTestEmail(testTo.trim())
                  .then(r => addSuccessToast(r.message))
                  .catch(e => addDangerToast((e as Error).message))
              }
              disabled={dirty}
              tooltip={dirty ? t('Save first') : undefined}
            >
              {t('Send')}
            </Button>
          </Flex>
        </Row>
      )}
      {group.id === 'ai' && (
        <Row>
          <Typography.Text strong>{t('Test the model')}</Typography.Text>
          <Flex gap="small" align="center">
            <Button
              buttonStyle="secondary"
              loading={testingAi}
              onClick={() => {
                setTestingAi(true);
                sendTestAi()
                  .then(r => addSuccessToast(r.message))
                  .catch(e => addDangerToast((e as Error).message))
                  .finally(() => setTestingAi(false));
              }}
              disabled={dirty}
              tooltip={dirty ? t('Save first') : undefined}
              data-test="settings-test-ai"
            >
              {t('Send a test request')}
            </Button>
            <span className="setting-help">
              {t('Sends one short sentence, no data.')}
            </span>
          </Flex>
        </Row>
      )}
      <Flex gap="small" style={{ marginTop: 16 }}>
        <Button
          buttonStyle="primary"
          onClick={() => {
            try {
              const parsed = Object.fromEntries(
                Object.entries(changes).map(([key, value]) => {
                  const item = group.settings.find(s => s.key === key);
                  return [
                    key,
                    item?.kind === 'json' ? JSON.parse(String(value)) : value,
                  ];
                }),
              );
              save({ changes: parsed });
            } catch {
              addDangerToast(t('One of the JSON values is not valid JSON'));
            }
          }}
          disabled={!dirty}
          loading={saving}
          data-test="settings-save"
        >
          {t('Save')}
        </Button>
        <Button
          buttonStyle="secondary"
          onClick={() => setForm(initial)}
          disabled={!dirty}
        >
          {t('Discard changes')}
        </Button>
      </Flex>
    </Flex>
  );
}
