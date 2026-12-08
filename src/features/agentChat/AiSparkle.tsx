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
import { css } from '@apache-superset/core/theme';
import { ai, aiGradient } from './aiTheme';

/** The sparkle mark used for the AI agent (button, panel, answers). */
export function AiSparkle({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 2.5l1.9 5.6a3 3 0 0 0 1.9 1.9l5.6 1.9-5.6 1.9a3 3 0 0 0-1.9 1.9L12 21.3l-1.9-5.6a3 3 0 0 0-1.9-1.9L2.6 11.9l5.6-1.9a3 3 0 0 0 1.9-1.9z" />
      <path d="M19 2l.7 2.1L21.8 5l-2.1.7L19 7.8l-.7-2.1L16.2 5l2.1-.9z" />
    </svg>
  );
}

/** The agent's avatar: the sparkle on the AI gradient, with a soft glow. */
export function AiAvatar({
  size = 32,
  ring = false,
}: {
  size?: number;
  ring?: boolean;
}) {
  return (
    <span
      css={css`
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: ${size}px;
        height: ${size}px;
        border-radius: ${Math.round(size * 0.32)}px;
        color: #fff;
        background: ${aiGradient};
        box-shadow: 0 4px 14px ${ai.glow}
          ${ring ? `, 0 0 0 3px rgba(255, 255, 255, 0.18)` : ''};
      `}
    >
      <AiSparkle size={Math.round(size * 0.55)} />
    </span>
  );
}
