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
  AsyncSelect,
  Flex,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import {
  addMember,
  findCandidates,
  roleHelp,
  roleLabel,
  ROLES,
  Workspace,
  WorkspaceRole,
} from './api';

interface Props {
  show: boolean;
  workspace: Workspace;
  onHide: () => void;
  onAdded: (workspace: Workspace) => void;
}

/** Roles the current user may give: admins any, members up to member. */
export function grantableRoles(workspace: Workspace): WorkspaceRole[] {
  return workspace.my_role === 'admin'
    ? ROLES
    : ROLES.filter(role => role !== 'admin');
}

export function roleOptions(roles: WorkspaceRole[]) {
  return roles.map(role => ({ value: role, label: roleLabel(role) }));
}

/** Add a person to the workspace with a role. */
export default function AddMemberModal({
  show,
  workspace,
  onHide,
  onAdded,
}: Props) {
  const [person, setPerson] = useState<{ value: number; label: string } | null>(
    null,
  );
  const [role, setRole] = useState<WorkspaceRole>('viewer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (show) {
      setPerson(null);
      setRole('viewer');
      setError(null);
    }
  }, [show]);

  const options = useCallback(
    async (search: string) => {
      const found = await findCandidates(workspace.uuid, search);
      return {
        data: found.map(c => ({
          value: c.user_id,
          label: `${c.name} (${c.username})`,
        })),
        totalCount: found.length,
      };
    },
    [workspace.uuid],
  );

  const add = async () => {
    if (!person) return;
    setSaving(true);
    setError(null);
    try {
      onAdded(await addMember(workspace.uuid, person.value, role));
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
      title={t('Add people to %s', workspace.name)}
      primaryButtonName={t('Add')}
      onHandledPrimaryAction={add}
      disablePrimaryButton={!person}
      primaryButtonLoading={saving}
      width={520}
      destroyOnHidden
    >
      <Flex vertical gap="middle">
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Person')}</Typography.Text>
          <AsyncSelect
            ariaLabel={t('Person to add')}
            placeholder={t('Search by name or username')}
            options={options}
            value={person}
            labelInValue
            onChange={value =>
              setPerson(value as { value: number; label: string } | null)
            }
            allowClear
          />
        </Flex>
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Role')}</Typography.Text>
          <Select
            ariaLabel={t('Workspace role')}
            value={role}
            onChange={value => setRole(value as WorkspaceRole)}
            options={roleOptions(grantableRoles(workspace))}
          />
          <Typography.Text type="secondary">{roleHelp(role)}</Typography.Text>
        </Flex>
        {error && <Alert type="error" message={error} />}
      </Flex>
    </Modal>
  );
}
