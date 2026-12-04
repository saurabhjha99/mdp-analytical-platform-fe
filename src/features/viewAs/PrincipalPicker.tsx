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
import { useCallback } from 'react';
import { t } from '@apache-superset/core/translation';
import { AsyncSelect, Flex, Radio } from '@superset-ui/core/components';
import { findPrincipals, PrincipalKind } from './api';

export interface PickedPrincipal {
  kind: PrincipalKind;
  id: number | null;
  name?: string;
}

interface Props {
  value: PickedPrincipal;
  onChange: (value: PickedPrincipal) => void;
}

/** Choose a person or a role, administrators left out. */
export default function PrincipalPicker({ value, onChange }: Props) {
  const { kind } = value;
  const load = useCallback(
    async (search: string) => {
      const found = await findPrincipals(kind, search);
      return {
        data: found.map(p => ({
          value: p.id,
          label: p.username ? `${p.name} (${p.username})` : p.name,
        })),
        totalCount: found.length,
      };
    },
    [kind],
  );

  return (
    <Flex vertical gap="small">
      <Radio.Group
        value={kind}
        onChange={e =>
          onChange({ kind: e.target.value as PrincipalKind, id: null })
        }
        options={[
          { value: 'user', label: t('Person') },
          { value: 'role', label: t('Role') },
        ]}
      />
      <AsyncSelect
        key={kind}
        ariaLabel={kind === 'user' ? t('Choose a person') : t('Choose a role')}
        placeholder={
          kind === 'user' ? t('Choose a person') : t('Choose a role')
        }
        options={load}
        value={
          value.id === null
            ? undefined
            : { value: value.id, label: value.name ?? String(value.id) }
        }
        onChange={picked => {
          const option = picked as { value: number; label: string } | undefined;
          onChange({
            kind,
            id: option?.value ?? null,
            name: option ? String(option.label) : undefined,
          });
        }}
      />
    </Flex>
  );
}
