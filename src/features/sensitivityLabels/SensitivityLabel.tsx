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
import { Alert } from '@apache-superset/core/components';
import {
  Flex,
  Input,
  Modal,
  Select,
  Tag,
  Tooltip,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import {
  ItemLabel,
  Kind,
  Label,
  loadCatalog,
  loadLabel,
  lowers,
  policyText,
  saveLabel,
} from './api';

interface Props {
  kind: Kind;
  id: number;
  /** Show "Add label" to editors when the item has none. */
  showEmpty?: boolean;
  /** Open the picker right away (e.g. from a list's row action). */
  editOnly?: boolean;
  onClose?: () => void;
}

/**
 * The item's sensitivity label as a coloured tag; its editors click it to
 * change the label (with a reason when lowering it).
 */
export default function SensitivityLabel({
  kind,
  id,
  showEmpty = true,
  editOnly = false,
  onClose,
}: Props) {
  const [state, setState] = useState<ItemLabel | null>(null);
  const [labels, setLabels] = useState<Label[]>([]);
  const [open, setOpen] = useState(editOnly);
  const [choice, setChoice] = useState<string>('none');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    () =>
      loadLabel(kind, id)
        .then(setState)
        .catch(() => setState(null)),
    [kind, id],
  );

  useEffect(() => {
    load();
    loadCatalog()
      .then(setLabels)
      .catch(() => setLabels([]));
  }, [load]);

  useEffect(() => {
    if (open) {
      setChoice(state?.label?.id ?? 'none');
      setReason('');
      setError(null);
    }
  }, [open, state]);

  const close = () => {
    setOpen(false);
    onClose?.();
  };

  const picked = labels.find(l => l.id === choice) ?? null;
  const needsReason = lowers(state?.label ?? null, picked);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      setState(await saveLabel(kind, id, picked?.id ?? null, reason));
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const shown = state?.effective;
  const tooltip = shown ? (
    <Flex vertical gap={4}>
      <span>{shown.description}</span>
      {state?.inherited_from && (
        <span>{t('From %s', state.inherited_from)}</span>
      )}
      <span>{policyText(shown)}</span>
      {state?.can_set && <span>{t('Click to change')}</span>}
    </Flex>
  ) : (
    t('No sensitivity label. Click to add one.')
  );

  let tag = null;
  if (!editOnly && state && (shown || (showEmpty && state.can_set))) {
    tag = (
      <Tooltip title={tooltip}>
        <Tag
          color={shown?.color}
          icon={<Icons.LockOutlined iconSize="s" />}
          onClick={state.can_set ? () => setOpen(true) : undefined}
          style={{ cursor: state.can_set ? 'pointer' : 'default', margin: 0 }}
          data-test="sensitivity-label"
        >
          {shown ? shown.name : t('Add label')}
        </Tag>
      </Tooltip>
    );
  }

  return (
    <>
      {tag}
      {open && (
        <Modal
          show
          onHide={close}
          title={t('Sensitivity label')}
          primaryButtonName={t('Save')}
          onHandledPrimaryAction={save}
          disablePrimaryButton={needsReason && reason.trim().length < 5}
          primaryButtonLoading={saving}
          width={480}
        >
          <Flex vertical gap="middle">
            <Select
              ariaLabel={t('Sensitivity label')}
              value={choice}
              onChange={value => setChoice(String(value))}
              options={[
                { value: 'none', label: t('No label') },
                ...labels.map(l => ({ value: l.id, label: l.name })),
              ]}
            />
            {picked && (
              <Typography.Text type="secondary">
                {picked.description} {policyText(picked)}
              </Typography.Text>
            )}
            {state?.inherited_from && state.effective && (
              <Alert
                type="info"
                message={t(
                  '%s applies anyway, from %s: an item is at least as sensitive as what it is built on.',
                  state.effective.name,
                  state.inherited_from,
                )}
              />
            )}
            {needsReason && (
              <Flex vertical gap="small">
                <Typography.Text strong>
                  {t('Why are you lowering the label?')}
                </Typography.Text>
                <Input.TextArea
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  aria-label={t('Reason for lowering the label')}
                />
              </Flex>
            )}
            {error && <Alert type="error" message={error} />}
          </Flex>
        </Modal>
      )}
    </>
  );
}
