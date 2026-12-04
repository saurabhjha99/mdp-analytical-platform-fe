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
import { Button, Flex, Tooltip } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import ButtonSettingsModal from './ButtonSettingsModal';
import { DynamicComponentProps } from './dynamicProps';
import { actionProblem, ButtonSettings, DEFAULT_BUTTON } from './types';
import { useButtonAction } from './useButtonAction';

/** Power BI's button: a label and an action, placed on the dashboard. */
export default function DashboardButton({
  meta,
  editMode,
  updateMeta,
}: DynamicComponentProps) {
  const settings =
    (meta?.button as ButtonSettings | undefined) ?? DEFAULT_BUTTON;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = useButtonAction();
  const { addDangerToast } = useToasts();
  const problem = actionProblem(settings);
  const label = settings.label || t('Button');

  const onClick = async () => {
    if (editMode) {
      setEditing(true);
      return;
    }
    setBusy(true);
    try {
      const message = await run(settings.action);
      if (message) addDangerToast(message);
    } catch (e) {
      addDangerToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Flex
      align="center"
      gap="small"
      data-test="dashboard-button"
      css={theme => css`
        padding: ${theme.sizeUnit * 2}px;
        height: 100%;
      `}
    >
      <Button
        buttonStyle={settings.style}
        loading={busy}
        disabled={!editMode && Boolean(problem)}
        onClick={onClick}
      >
        {label}
      </Button>
      {editMode && (
        <Tooltip title={t('Button settings')}>
          <Button
            buttonStyle="link"
            aria-label={t('Button settings')}
            icon={<Icons.SettingOutlined iconSize="m" />}
            onClick={() => setEditing(true)}
          />
        </Tooltip>
      )}
      {editMode && problem && (
        <Tooltip title={t('Choose what the button does')}>
          <Icons.WarningOutlined iconSize="m" />
        </Tooltip>
      )}
      {editing && (
        <ButtonSettingsModal
          initial={settings}
          onHide={() => setEditing(false)}
          onSave={next => {
            updateMeta?.('button', next);
            setEditing(false);
          }}
        />
      )}
    </Flex>
  );
}
