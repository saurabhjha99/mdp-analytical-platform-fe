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
import getBootstrapData from 'src/utils/getBootstrapData';

export const DEFAULT_BRAND_NAME = 'MDP Analytical Platform';

/**
 * The product name set in Admin console > Branding (sent with the page as the
 * theme's brandAppName), for text outside React components.
 */
export function brandName(): string {
  const theme = getBootstrapData()?.common?.theme as
    | { default?: { token?: { brandAppName?: string } } }
    | undefined;
  return theme?.default?.token?.brandAppName || DEFAULT_BRAND_NAME;
}
