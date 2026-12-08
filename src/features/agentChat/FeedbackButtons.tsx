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
import { useTheme } from '@apache-superset/core/theme';
import { Button, Flex, Input, Typography } from '@superset-ui/core/components';
import { rateAnswer } from 'src/features/agentLog/ask';

/** "Helpful" / "Not helpful" under an answer, with a note when not (ag14). */
export default function FeedbackButtons({ messageId }: { messageId: string }) {
  const theme = useTheme();
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [note, setNote] = useState('');
  const [noteSent, setNoteSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (helpful: boolean | null, text = '') => {
    setError(null);
    try {
      const saved = await rateAnswer(messageId, helpful, text);
      setRating(saved.feedback);
      return true;
    } catch (ex) {
      setError((ex as Error).message);
      return false;
    }
  };

  const toggle = (helpful: boolean) => {
    const value = helpful ? 1 : -1;
    setNoteSent(false);
    send(rating === value ? null : helpful);
  };

  return (
    <Flex vertical gap={theme.sizeUnit}>
      <Flex gap={theme.sizeUnit} align="center">
        <Button
          buttonSize="xsmall"
          buttonStyle={rating === 1 ? 'primary' : 'secondary'}
          aria-pressed={rating === 1}
          onClick={() => toggle(true)}
        >
          {t('Helpful')}
        </Button>
        <Button
          buttonSize="xsmall"
          buttonStyle={rating === -1 ? 'primary' : 'secondary'}
          aria-pressed={rating === -1}
          onClick={() => toggle(false)}
        >
          {t('Not helpful')}
        </Button>
        {rating !== null && (
          <Typography.Text type="secondary">{t('Thanks')}</Typography.Text>
        )}
      </Flex>
      {rating === -1 && !noteSent && (
        <Flex gap={theme.sizeUnit}>
          <Input
            aria-label={t('What was wrong?')}
            placeholder={t('What was wrong? (optional)')}
            value={note}
            maxLength={1000}
            onChange={e => setNote(e.target.value)}
          />
          <Button
            buttonSize="xsmall"
            buttonStyle="secondary"
            disabled={!note.trim()}
            onClick={async () => setNoteSent(await send(false, note))}
          >
            {t('Send')}
          </Button>
        </Flex>
      )}
      {error && <Typography.Text type="danger">{error}</Typography.Text>}
    </Flex>
  );
}
