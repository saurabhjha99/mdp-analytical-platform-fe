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
import { Alert } from '@apache-superset/core/components';
import { Flex, Input, Modal, Typography } from '@superset-ui/core/components';
import { createWorkspace, updateWorkspace, Workspace } from './api';

interface Props {
  show: boolean;
  /** The workspace to edit; a new one is created when absent. */
  workspace?: Workspace;
  onHide: () => void;
  onSaved: (workspace: Workspace) => void;
}

/** Create a workspace, or rename one and change its description. */
export default function WorkspaceFormModal({
  show,
  workspace,
  onHide,
  onSaved,
}: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (show) {
      setName(workspace?.name ?? '');
      setDescription(workspace?.description ?? '');
      setError(null);
    }
  }, [show, workspace]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = workspace
        ? await updateWorkspace(workspace.uuid, name.trim(), description)
        : await createWorkspace(name.trim(), description);
      onSaved(saved);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={workspace ? t('Workspace settings') : t('New workspace')}
      primaryButtonName={workspace ? t('Save') : t('Create')}
      onHandledPrimaryAction={save}
      disablePrimaryButton={!name.trim()}
      primaryButtonLoading={saving}
      width={520}
      destroyOnHidden
    >
      <Flex vertical gap="middle">
        {!workspace && (
          <Typography.Text type="secondary">
            {t(
              'A workspace holds dashboards, charts and datasets for a team. You become its admin and can add people with a role.',
            )}
          </Typography.Text>
        )}
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Name')}</Typography.Text>
          <Input
            value={name}
            maxLength={250}
            onChange={e => setName(e.target.value)}
            placeholder={t('For example: Equity desk')}
            aria-label={t('Workspace name')}
            autoFocus
          />
        </Flex>
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Description')}</Typography.Text>
          <Input.TextArea
            value={description}
            maxLength={2000}
            rows={3}
            onChange={e => setDescription(e.target.value)}
            aria-label={t('Workspace description')}
          />
        </Flex>
        {error && <Alert type="error" message={error} />}
      </Flex>
    </Modal>
  );
}
