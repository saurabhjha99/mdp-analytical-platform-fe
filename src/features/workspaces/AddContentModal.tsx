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
  Checkbox,
  Flex,
  Modal,
  Typography,
} from '@superset-ui/core/components';
import { Radio } from '@superset-ui/core/components/Radio';
import {
  addItem,
  AddResult,
  ItemType,
  itemTypeLabel,
  searchItems,
  Workspace,
} from './api';

interface Props {
  show: boolean;
  workspace: Workspace;
  onHide: () => void;
  onAdded: (result: AddResult) => void;
}

const TYPES: ItemType[] = ['dashboard', 'chart', 'dataset'];

/** Put an existing dashboard, chart or dataset in the workspace. */
export default function AddContentModal({
  show,
  workspace,
  onHide,
  onAdded,
}: Props) {
  const [type, setType] = useState<ItemType>('dashboard');
  const [item, setItem] = useState<{ value: number; label: string } | null>(
    null,
  );
  const [withRelated, setWithRelated] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (show) {
      setItem(null);
      setError(null);
    }
  }, [show]);

  const options = useCallback(
    (search: string, page: number, pageSize: number) =>
      searchItems(type, search, page, pageSize),
    [type],
  );

  const add = async () => {
    if (!item) return;
    setSaving(true);
    setError(null);
    try {
      onAdded(await addItem(workspace.uuid, type, item.value, withRelated));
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
      title={t('Add content to %s', workspace.name)}
      primaryButtonName={t('Add')}
      onHandledPrimaryAction={add}
      disablePrimaryButton={!item}
      primaryButtonLoading={saving}
      width={560}
      destroyOnHidden
    >
      <Flex vertical gap="middle">
        <Radio.GroupWrapper
          optionType="button"
          buttonStyle="solid"
          value={type}
          onChange={event => {
            setType(event.target.value as ItemType);
            setItem(null);
          }}
          options={TYPES.map(value => ({
            value,
            label: itemTypeLabel(value),
          }))}
        />
        <AsyncSelect
          key={type}
          ariaLabel={t('Item to add')}
          placeholder={t('Search by name')}
          options={options}
          value={item}
          labelInValue
          onChange={value =>
            setItem(value as { value: number; label: string } | null)
          }
          allowClear
        />
        {type !== 'dataset' && (
          <Checkbox
            checked={withRelated}
            onChange={e => setWithRelated(e.target.checked)}
          >
            {type === 'dashboard'
              ? t('Also add its charts and their datasets')
              : t('Also add its dataset')}
          </Checkbox>
        )}
        <Typography.Text type="secondary">
          {t(
            'Workspace members get access by their role: viewers can see it, the other roles can edit it. You can only add items you can edit, and an item can be in one workspace.',
          )}
        </Typography.Text>
        {error && <Alert type="error" message={error} />}
      </Flex>
    </Modal>
  );
}
