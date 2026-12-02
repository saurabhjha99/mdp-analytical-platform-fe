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
import {
  Flex,
  Input,
  Loading,
  Modal,
  Typography,
} from '@superset-ui/core/components';
import { StepForm } from './StepForm';
import { stepInfo } from './steps';
import { PreviewColumn, Step } from './types';

export interface StepModalProps {
  /** The step being added or edited; nothing shown when null. */
  step: Step | null;
  isNew: boolean;
  /** Columns as they are just before this step. */
  columns: PreviewColumn[] | null;
  onHide: () => void;
  onSave: (step: Step) => void;
}

export function StepModal({
  step,
  isNew,
  columns,
  onHide,
  onSave,
}: StepModalProps) {
  // Remounted (by key) for each step opened, so the draft starts from it.
  const [draft, setDraft] = useState<Step | null>(step);
  if (!step || !draft) return null;
  const info = stepInfo(step.type);
  return (
    <Modal
      show
      onHide={onHide}
      title={
        isNew ? t('Add step: %s', info.label) : t('Edit step: %s', info.label)
      }
      primaryButtonName={isNew ? t('Add step') : t('Update step')}
      onHandledPrimaryAction={() => onSave(draft)}
      width="760px"
      destroyOnHidden
    >
      <Flex vertical gap="middle">
        <Typography.Text type="secondary">{info.help}</Typography.Text>
        {columns === null ? (
          <Loading position="inline-centered" />
        ) : (
          <StepForm step={draft} onChange={setDraft} columns={columns} />
        )}
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Note (optional)')}</Typography.Text>
          <Input
            aria-label={t('Step note')}
            value={draft.note ?? ''}
            onChange={event =>
              setDraft({ ...draft, note: event.target.value || null })
            }
            placeholder={t('Why this step is here')}
          />
        </Flex>
      </Flex>
    </Modal>
  );
}
