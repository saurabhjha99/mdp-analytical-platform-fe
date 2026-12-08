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

/**
 * The AI experience's own palette: indigo to violet, so the agent reads as
 * one product across the button, the panel, tool steps and answers. Change
 * these values to restyle all of it.
 */
export const ai = {
  indigo: '#4F46E5',
  violet: '#7C3AED',
  fuchsia: '#C026D3',
  ink: '#1E1B4B',
  inkSoft: '#312E81',
  text: '#27235A',
  muted: '#6B6894',
  surface: '#F7F6FE',
  tint: '#EEEBFF',
  line: '#E3DFFB',
  glow: 'rgba(99, 70, 229, 0.28)',
  success: '#0E9F6E',
  successTint: '#E7F8F1',
  danger: '#DC2626',
  dangerTint: '#FDECEC',
};

export const aiGradient = `linear-gradient(135deg, ${ai.indigo} 0%, ${ai.violet} 60%, ${ai.fuchsia} 100%)`;
export const aiHeaderGradient = `linear-gradient(120deg, ${ai.ink} 0%, ${ai.inkSoft} 55%, #4C1D95 100%)`;
