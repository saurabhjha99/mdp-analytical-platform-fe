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
import { useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import {
  AsyncSelect,
  Flex,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { searchDatasets } from 'src/features/personalData/api';
import {
  DatasetHierarchy,
  loadDatasetHierarchies,
} from 'src/features/semanticModel/hierarchyApi';

export interface HierarchySlicer {
  dataset: { value: number; label: string };
  levels: { column: string; label: string }[];
}

interface Props {
  show: boolean;
  onHide: () => void;
  onAdd: (slicer: HierarchySlicer) => void;
}

/** Pick a semantic model and one of its hierarchies to add as cascading filters. */
export default function HierarchySlicerModal({ show, onHide, onAdd }: Props) {
  const [dataset, setDataset] = useState<{ value: number; label: string }>();
  const [hierarchies, setHierarchies] = useState<DatasetHierarchy[] | null>(
    null,
  );
  const [chosen, setChosen] = useState<string>();

  useEffect(() => {
    setHierarchies(null);
    setChosen(undefined);
    if (!dataset) return undefined;
    let current = true;
    loadDatasetHierarchies(dataset.value)
      .then(found => {
        if (!current) return;
        setHierarchies(found);
        setChosen(found[0]?.id);
      })
      .catch(() => current && setHierarchies([]));
    return () => {
      current = false;
    };
  }, [dataset]);

  const hierarchy = hierarchies?.find(h => h.id === chosen);
  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('Add hierarchy slicer')}
      primaryButtonName={t('Add filters')}
      disablePrimaryButton={!dataset || !hierarchy}
      onHandledPrimaryAction={() => {
        if (dataset && hierarchy) onAdd({ dataset, levels: hierarchy.levels });
      }}
    >
      <Flex vertical gap="middle">
        <Typography.Text>
          {t(
            'Adds one filter per level of a semantic model hierarchy. Each level only offers values within the level above it, like a Power BI hierarchy slicer.',
          )}
        </Typography.Text>
        <AsyncSelect
          ariaLabel={t('Semantic model')}
          placeholder={t('Semantic model dataset')}
          options={searchDatasets}
          value={dataset}
          onChange={value =>
            setDataset(
              value
                ? {
                    value: (value as { value: number }).value,
                    label: String((value as { label: unknown }).label),
                  }
                : undefined,
            )
          }
        />
        {hierarchies && !hierarchies.length && (
          <Alert
            type="info"
            message={t(
              'This dataset has no hierarchies. Define them on its semantic model.',
            )}
          />
        )}
        {hierarchies && hierarchies.length > 0 && (
          <Select
            ariaLabel={t('Hierarchy')}
            value={chosen}
            options={hierarchies.map(h => ({ value: h.id, label: h.name }))}
            onChange={value => setChosen(String(value))}
          />
        )}
        {hierarchy && (
          <Typography.Text type="secondary">
            {hierarchy.levels.map(level => level.label).join(' › ')}
          </Typography.Text>
        )}
      </Flex>
    </Modal>
  );
}
