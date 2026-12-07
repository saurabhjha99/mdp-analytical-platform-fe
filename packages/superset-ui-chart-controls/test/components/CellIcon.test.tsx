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
import '@testing-library/jest-dom';
import { render, screen } from '@superset-ui/core/spec';
import userEvent from '@testing-library/user-event';
import { decorateCell } from '../../src';

test('puts the icon before or after the value, or instead of it', () => {
  const { rerender } = render(
    <div data-test="cell">
      {decorateCell('42', { icon: { icon: 'arrow-up', position: 'before' } })}
    </div>,
  );
  expect(screen.getByRole('img', { name: 'Arrow up' })).toBeInTheDocument();
  expect(screen.getByTestId('cell')).toHaveTextContent('42');
  rerender(
    <div data-test="cell">
      {decorateCell('42', { icon: { icon: 'dot-red', position: 'only' } })}
    </div>,
  );
  expect(screen.getByRole('img', { name: 'Red light' })).toBeInTheDocument();
  expect(screen.getByTestId('cell')).not.toHaveTextContent('42');
});

test('links open safely without reaching the cell', async () => {
  const onCellClick = jest.fn();
  render(
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div onClick={onCellClick}>
      {decorateCell('Acme', {
        link: { href: 'https://crm.example.com/c/1', newTab: true },
      })}
    </div>,
  );
  const link = screen.getByRole('link', { name: 'Acme' });
  expect(link).toHaveAttribute('href', 'https://crm.example.com/c/1');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  link.addEventListener('click', e => e.preventDefault());
  await userEvent.click(link);
  expect(onCellClick).not.toHaveBeenCalled();
});

test('leaves plain values alone', () => {
  render(<div data-test="cell">{decorateCell('7', {})}</div>);
  expect(screen.getByTestId('cell').innerHTML).toBe('7');
});

test('announces each icon once, and can size it to the text', () => {
  render(
    <div style={{ fontSize: 80 }}>
      {decorateCell(
        '4.0%',
        { icon: { icon: 'arrow-up', position: 'before' } },
        { fit: true },
      )}
    </div>,
  );
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(screen.getByRole('img', { name: 'Arrow up' })).toHaveStyle({
    fontSize: '0.6em',
  });
});
