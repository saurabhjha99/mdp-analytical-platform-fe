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
import { t } from '@apache-superset/core/translation';
import { AnswerStatus } from 'src/features/agentLog/api';

/** How agent answers are labelled and numbers shown (ag06, ag13). */
export const STATUS: Record<AnswerStatus, { label: string; color: string }> = {
  answered: { label: t('Answered'), color: 'success' },
  cannot_answer: { label: t("Couldn't answer"), color: 'default' },
  needs_clarification: { label: t('Asked to clarify'), color: 'processing' },
  failed: { label: t('Failed'), color: 'error' },
};

export const seconds = (ms: number | null | undefined) =>
  ms === null || ms === undefined || Number.isNaN(ms)
    ? '—'
    : `${(Math.round(ms / 100) / 10).toFixed(1)} s`;
export const thousands = (n: number) => n.toLocaleString();
