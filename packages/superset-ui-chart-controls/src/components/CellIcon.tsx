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
import { ReactNode } from 'react';
import { useTheme } from '@apache-superset/core/theme';
import { Icons } from '@superset-ui/core/components/Icons';
import {
  CELL_ICONS,
  CellIconName,
  CellIconPosition,
} from '../utils/cellRules';

const GLYPHS: Record<CellIconName, keyof typeof Icons | 'dot'> = {
  'arrow-up': 'ArrowUpOutlined',
  'arrow-down': 'ArrowDownOutlined',
  'arrow-flat': 'ArrowRightOutlined',
  'caret-up': 'CaretUpFilled',
  'caret-down': 'CaretDownFilled',
  'dot-green': 'dot',
  'dot-amber': 'dot',
  'dot-red': 'dot',
  'dot-grey': 'dot',
  check: 'CheckCircleFilled',
  cross: 'CloseCircleFilled',
  warning: 'ExclamationCircleFilled',
  flag: 'FlagFilled',
  star: 'StarFilled',
};

/**
 * A conditional-formatting icon (va04), coloured by what it means. ``fit``
 * sizes it to the surrounding text (for large numbers) instead of the
 * small fixed size used in table cells.
 */
export function CellIcon({
  name,
  fit = false,
}: {
  name: CellIconName;
  fit?: boolean;
}) {
  const theme = useTheme();
  const meta = CELL_ICONS[name];
  if (!meta) return null;
  const color = {
    success: theme.colorSuccess,
    warning: theme.colorWarning,
    error: theme.colorError,
    neutral: theme.colorTextTertiary,
  }[meta.tone];
  const glyph = GLYPHS[name];
  const Glyph = glyph === 'dot' ? null : Icons[glyph];
  return (
    <span
      role="img"
      aria-label={meta.label}
      className="cell-icon"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        ...(fit ? { fontSize: '0.6em' } : {}),
      }}
    >
      {/* The label above names the icon; the glyph itself isn't announced. */}
      <span aria-hidden="true" style={{ display: 'inline-flex' }}>
        {Glyph ? (
          <Glyph
            iconColor={color}
            {...(fit
              ? { style: { color, fontSize: '1em' } }
              : { iconSize: 's' as const })}
          />
        ) : (
          <span
            style={{
              display: 'inline-block',
              width: '0.7em',
              height: '0.7em',
              borderRadius: '50%',
              background: color,
            }}
          />
        )}
      </span>
    </span>
  );
}

export default CellIcon;

/**
 * A value with its rule's icon and link (va04). A link's click doesn't reach
 * the cell, so following it doesn't also cross-filter.
 */
export function decorateCell(
  content: ReactNode,
  {
    icon,
    link,
  }: {
    icon?: { icon: CellIconName; position: CellIconPosition };
    link?: { href: string; newTab: boolean };
  },
  { fit = false }: { fit?: boolean } = {},
): ReactNode {
  if (!icon && !link) return content;
  const glyph = icon ? <CellIcon name={icon.icon} fit={fit} /> : null;
  const body = icon?.position === 'only' ? glyph : content;
  const linked = link ? (
    <a
      href={link.href}
      className="cell-link"
      {...(link.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      onClick={event => event.stopPropagation()}
    >
      {body}
    </a>
  ) : (
    body
  );
  if (!icon || icon.position === 'only') return linked;
  return icon.position === 'after' ? (
    <>
      {linked} {glyph}
    </>
  ) : (
    <>
      {glyph} {linked}
    </>
  );
}
