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
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';

export type PrincipalKind = 'user' | 'role';

export interface Principal {
  kind: PrincipalKind;
  id: number;
  name: string;
  username?: string | null;
}

const BASE = '/api/v1/view_as/';

export async function call<T>(
  request: () => Promise<{ json: unknown }>,
): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export async function findPrincipals(
  kind: PrincipalKind,
  search: string,
): Promise<Principal[]> {
  const params = new URLSearchParams({ kind, search });
  const json = await call<{ result: Principal[] }>(() =>
    SupersetClient.get({ endpoint: `${BASE}options?${params}` }),
  );
  return json.result;
}

export async function startViewAs(
  kind: PrincipalKind,
  id: number,
): Promise<void> {
  await call(() =>
    SupersetClient.post({ endpoint: BASE, jsonPayload: { kind, id } }),
  );
}

export async function stopViewAs(): Promise<void> {
  await call(() => SupersetClient.delete({ endpoint: BASE }));
}
