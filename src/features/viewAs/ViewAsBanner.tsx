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
import { css } from '@apache-superset/core/theme';
import { Button, Icons } from '@superset-ui/core/components';
import { navigateTo } from 'src/utils/navigationUtils';
import { Principal, stopViewAs } from './api';

/** Always on screen while an administrator views as someone else. */
export default function ViewAsBanner({ viewing }: { viewing?: Principal }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!viewing) return null;

  const stop = async () => {
    setBusy(true);
    try {
      await stopViewAs();
      navigateTo('/superset/welcome/', { assign: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div
      aria-live="polite"
      data-test="view-as-banner"
      css={theme => css`
        position: sticky;
        top: 0;
        z-index: ${theme.zIndexPopupBase + 1};
        display: flex;
        align-items: center;
        justify-content: center;
        gap: ${theme.sizeUnit * 3}px;
        padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 4}px;
        background: ${theme.colorWarningBg};
        border-bottom: 1px solid ${theme.colorWarningBorder};
        color: ${theme.colorText};
      `}
    >
      <Icons.EyeOutlined iconSize="m" />
      <span>
        {viewing.kind === 'role'
          ? t('Viewing as the role %s. Read-only.', viewing.name)
          : t('Viewing as %s. Read-only.', viewing.name)}
      </span>
      {error && <strong>{error}</strong>}
      <Button buttonSize="small" loading={busy} onClick={stop}>
        {t('Stop viewing')}
      </Button>
    </div>
  );
}
