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
import { ReactNode, useCallback, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import {
  AsyncSelect,
  Button,
  Flex,
  Input,
  Tag,
} from '@superset-ui/core/components';
import { findPeople, Person, Where } from './api';

interface Props {
  where: Where;
  placeholder: string;
  submitLabel: string;
  initialText?: string;
  initialMentions?: Person[];
  /** Extra controls shown before the buttons (e.g. which chart). */
  extra?: ReactNode;
  onSubmit: (text: string, mentions: Person[]) => Promise<void>;
  onCancel?: () => void;
}

/** Write a comment and mention people who can see the item. */
export default function Composer({
  where,
  placeholder,
  submitLabel,
  initialText = '',
  initialMentions = [],
  extra,
  onSubmit,
  onCancel,
}: Props) {
  const [text, setText] = useState(initialText);
  const [mentions, setMentions] = useState<Person[]>(initialMentions);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);

  const options = useCallback(
    async (search: string) => {
      const found = await findPeople(where, search);
      return {
        data: found
          .filter(p => !mentions.some(m => m.id === p.id))
          .map(p => ({ value: p.id, label: p.name })),
        totalCount: found.length,
      };
    },
    [where, mentions],
  );

  const mention = (person: Person) => {
    setMentions([...mentions, person]);
    const tag = `@${person.name}`;
    if (!text.includes(tag)) {
      setText(
        current =>
          `${current}${current && !current.endsWith(' ') ? ' ' : ''}${tag} `,
      );
    }
    setPicking(false);
  };

  const submit = async () => {
    setBusy(true);
    try {
      // Keep only the people still named in the text.
      await onSubmit(
        text,
        mentions.filter(m => text.includes(`@${m.name}`)),
      );
      setText('');
      setMentions([]);
    } catch {
      // The error is shown by the caller; keep the text to try again.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Flex vertical gap="small">
      <Input.TextArea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoSize={{ minRows: 2, maxRows: 8 }}
        maxLength={4000}
        data-test="comment-text"
      />
      {mentions.length > 0 && (
        <Flex gap="small" wrap="wrap">
          {mentions.map(person => (
            <Tag
              key={person.id}
              closable
              onClose={() =>
                setMentions(mentions.filter(m => m.id !== person.id))
              }
            >
              @{person.name}
            </Tag>
          ))}
        </Flex>
      )}
      {picking && (
        <AsyncSelect
          ariaLabel={t('Person to mention')}
          placeholder={t('People who can see this')}
          options={options}
          autoFocus
          onChange={value => {
            const picked = value as { value: number; label: string } | null;
            if (picked)
              mention({ id: picked.value, name: String(picked.label) });
          }}
          labelInValue
          onBlur={() => setPicking(false)}
        />
      )}
      <Flex gap="small" align="center" wrap="wrap">
        {extra}
        <Button
          buttonStyle="link"
          buttonSize="small"
          onClick={() => setPicking(true)}
          data-test="comment-mention"
        >
          @ {t('Mention')}
        </Button>
        <Flex gap="small" style={{ marginLeft: 'auto' }}>
          {onCancel && (
            <Button
              buttonStyle="secondary"
              buttonSize="small"
              onClick={onCancel}
            >
              {t('Cancel')}
            </Button>
          )}
          <Button
            buttonStyle="primary"
            buttonSize="small"
            onClick={submit}
            loading={busy}
            disabled={!text.trim()}
            data-test="comment-submit"
          >
            {submitLabel}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
