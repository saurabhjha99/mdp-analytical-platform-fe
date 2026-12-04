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
import { DataMaskStateWithId, SupersetClient } from '@superset-ui/core';

export interface SavedFilters {
  /** False when the dashboard's editors switched persistent filters off. */
  enabled: boolean;
  data_mask: DataMaskStateWithId | null;
  saved_on: string | null;
}

const endpoint = (dashboardId: number) =>
  `/api/v1/dashboard_my_filters/${dashboardId}`;

export const loadSavedFilters = async (
  dashboardId: number,
  signal?: AbortSignal,
): Promise<SavedFilters> =>
  (
    (await SupersetClient.get({ endpoint: endpoint(dashboardId), signal }))
      .json as { result: SavedFilters }
  ).result;

export const saveFilters = (
  dashboardId: number,
  dataMask: DataMaskStateWithId,
) =>
  SupersetClient.put({
    endpoint: endpoint(dashboardId),
    jsonPayload: { data_mask: dataMask },
  });

export const forgetFilters = (dashboardId: number) =>
  SupersetClient.delete({ endpoint: endpoint(dashboardId) });
