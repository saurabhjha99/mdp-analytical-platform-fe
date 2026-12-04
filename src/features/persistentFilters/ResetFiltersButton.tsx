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
import { useDispatch, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { DataMaskStateWithId, Filters } from '@superset-ui/core';
import { Button, Tooltip } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { addSuccessToast } from 'src/components/MessageToasts/actions';
import {
  clearDataMask,
  removeDataMask,
  updateDataMask,
} from 'src/dataMask/actions';
import { RootState } from 'src/dashboard/types';
import { forgetFilters } from './api';
import { crossFilterIds, defaultMasks, showsDefaults } from './filters';
import {
  setPersistentFilterStatus,
  usePersistentFilterStatus,
} from './usePersistentFilters';

/**
 * "Reset to default" (sd08): puts the dashboard's filters back to the values
 * its author set, clears cross-filters and forgets the reader's saved ones.
 */
export default function ResetFiltersButton({
  dashboardId,
}: {
  dashboardId: number;
}) {
  const dispatch = useDispatch();
  const dataMask = useSelector(
    (state: RootState) => state.dataMask,
  ) as DataMaskStateWithId;
  const filters = useSelector(
    (state: RootState) => state.nativeFilters.filters,
  ) as Filters;
  const status = usePersistentFilterStatus();
  if (!status.enabled || status.dashboardId !== dashboardId) return null;

  const crossFilters = crossFilterIds(dataMask);
  const changed =
    status.saved ||
    crossFilters.length > 0 ||
    !showsDefaults(dataMask, filters);

  const reset = () => {
    defaultMasks(filters).forEach(([id, mask]) => {
      // Remove first: updating merges into the current state.
      dispatch(removeDataMask(id));
      dispatch(updateDataMask(id, mask));
    });
    crossFilters.forEach(id => dispatch(clearDataMask(id)));
    forgetFilters(dashboardId)
      .then(() => setPersistentFilterStatus({ ...status, saved: false }))
      .catch(() => {
        // The filters are reset on screen; the saved ones are kept until the
        // next change succeeds in replacing them.
      });
    dispatch(addSuccessToast(t('Filters reset to the dashboard defaults')));
  };

  return (
    <Tooltip
      title={
        changed
          ? t('Put the filters back to the values the author set')
          : t('The filters show their default values')
      }
    >
      <Button
        buttonStyle="secondary"
        className="action-button"
        data-test="reset-filters-button"
        icon={<Icons.RollbackOutlined iconSize="m" />}
        disabled={!changed}
        onClick={reset}
        aria-label={t('Reset to default')}
      >
        {t('Reset to default')}
      </Button>
    </Tooltip>
  );
}
