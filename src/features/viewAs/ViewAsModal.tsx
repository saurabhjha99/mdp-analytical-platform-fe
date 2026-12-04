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
import { Alert } from '@apache-superset/core/components';
import { Flex, Modal, Typography } from '@superset-ui/core/components';
import { navigateTo } from 'src/utils/navigationUtils';
import { startViewAs } from './api';
import PrincipalPicker, { PickedPrincipal } from './PrincipalPicker';

interface Props {
  show: boolean;
  onHide: () => void;
}

export default function ViewAsModal({ show, onHide }: Props) {
  const [who, setWho] = useState<PickedPrincipal>({ kind: 'user', id: null });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (who.id === null) return;
    setBusy(true);
    setError(null);
    try {
      await startViewAs(who.kind, who.id);
      // A full load, so nothing fetched as the administrator stays on screen.
      navigateTo('/superset/welcome/', { assign: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('View as')}
      primaryButtonName={t('View as')}
      primaryButtonLoading={busy}
      disablePrimaryButton={who.id === null || busy}
      onHandledPrimaryAction={start}
    >
      <Flex vertical gap="middle">
        <Typography.Text>
          {t(
            'See the platform as a person or role does: their menus, dashboards, rows and masked values. Nothing can be changed while you do, and the action log records that it was you.',
          )}
        </Typography.Text>
        <PrincipalPicker value={who} onChange={setWho} />
        {who.kind === 'role' && (
          <Typography.Text type="secondary">
            {t(
              'This shows what someone with only this role sees. Rules about a specific person, such as their username, match no rows.',
            )}
          </Typography.Text>
        )}
        {error && <Alert type="error" message={error} />}
      </Flex>
    </Modal>
  );
}
