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
import fetchMock from 'fetch-mock';
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import { MySubscription } from './api';
import { KpiAlertModal } from './KpiAlertModal';
import { SubscribeModal } from './SubscribeModal';

const LIST = 'glob:*/api/v1/my_subscription/?*';
const MINE = 'glob:*/api/v1/my_subscription/';
const ONE = 'glob:*/api/v1/my_subscription/7';
const KPI = 'glob:*/api/v1/my_subscription/kpi_alert';

const subscription: MySubscription = {
  id: 7,
  kind: 'subscription',
  name: 'Trading Desk · ana',
  active: true,
  crontab: '0 8 * * 1',
  timezone: 'Asia/Kolkata',
  report_format: 'PDF',
  dashboard_id: 3,
  chart_id: null,
  kpi_chart_id: null,
  op: null,
  threshold: null,
  last_state: null,
  last_eval_dttm: null,
  last_value: null,
};
const alert: MySubscription = {
  ...subscription,
  id: 8,
  kind: 'kpi_alert',
  name: 'Turnover > 5,000,000 · ana',
  crontab: '0 * * * *',
  report_format: 'PNG',
  kpi_chart_id: 61,
  op: '>',
  threshold: 5000000,
};

const listReturns = (items: MySubscription[]) => {
  fetchMock.removeRoute('list');
  fetchMock.get(LIST, { result: items }, { name: 'list' });
};

beforeEach(() => {
  fetchMock.clearHistory();
  fetchMock.removeRoutes();
  listReturns([]);
});

const body = (name: string) =>
  JSON.parse(fetchMock.callHistory.calls(name)[0].options.body as string);

test('subscribing sends the schedule and format for the dashboard', async () => {
  fetchMock.post(MINE, { result: subscription }, { name: 'subscribe' });
  render(
    <SubscribeModal
      show
      kind="dashboard"
      target={{ dashboardId: 3 }}
      title="Trading Desk"
      onHide={jest.fn()}
    />,
    { useRedux: true },
  );
  expect(
    await screen.findByText('Get this dashboard by email on a schedule.'),
  ).toBeInTheDocument();
  userEvent.click(screen.getByTestId('subscribe-save'));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('subscribe')).toHaveLength(1),
  );
  expect(body('subscribe')).toMatchObject({
    dashboard_id: 3,
    crontab: '0 9 * * 1-5',
    report_format: 'PDF',
  });
});

test('an existing subscription can be changed or removed', async () => {
  listReturns([subscription, alert]);
  fetchMock.delete(ONE, { message: 'OK' }, { name: 'delete' });
  render(
    <SubscribeModal
      show
      kind="dashboard"
      target={{ dashboardId: 3 }}
      title="Trading Desk"
      onHide={jest.fn()}
    />,
    { useRedux: true },
  );
  expect(
    await screen.findByText('You get this dashboard by email.'),
  ).toBeInTheDocument();
  expect(screen.getByTestId('subscribe-save')).toHaveTextContent(
    'Save changes',
  );
  // The user's KPI alerts on the dashboard are listed too.
  expect(screen.getByText('Turnover > 5,000,000 · ana')).toBeInTheDocument();
  expect(
    screen.getByText(
      'When the value is above 5M · checked every hour at minute 00',
    ),
  ).toBeInTheDocument();
  userEvent.click(screen.getByTestId('unsubscribe'));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('delete')).toHaveLength(1),
  );
});

test('a KPI alert needs a threshold and is bound to its dashboard', async () => {
  fetchMock.post(
    KPI,
    { result: { ...alert, current_value: 10032628.8 } },
    { name: 'kpi' },
  );
  render(
    <KpiAlertModal
      show
      chartId={61}
      chartName="Turnover"
      dashboardId={3}
      onHide={jest.fn()}
    />,
    { useRedux: true },
  );
  const save = screen.getByTestId('kpi-alert-save');
  expect(save).toBeDisabled();
  const input = screen.getByLabelText('Threshold');
  userEvent.type(input, '5000000');
  await waitFor(() => expect(input).toHaveValue('5000000'));
  userEvent.tab(); // commit the number
  await waitFor(() => expect(save).toBeEnabled());
  userEvent.click(save);
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('kpi')).toHaveLength(1),
  );
  expect(body('kpi')).toMatchObject({
    chart_id: 61,
    dashboard_id: 3,
    op: '>',
    threshold: 5000000,
    crontab: '0 * * * *',
  });
});

test('a summary can be asked for at the top of each email (ai06)', async () => {
  fetchMock.post(MINE, { result: subscription }, { name: 'subscribe' });
  render(
    <SubscribeModal
      show
      kind="chart"
      target={{ chartId: 61 }}
      title="Turnover"
      onHide={jest.fn()}
    />,
    { useRedux: true },
  );
  const box = await screen.findByRole('checkbox', {
    name: 'Add a short summary at the top of each email',
  });
  expect(box).not.toBeChecked();
  await userEvent.click(box);
  await userEvent.click(screen.getByTestId('subscribe-save'));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('subscribe')).toHaveLength(1),
  );
  expect(body('subscribe')).toMatchObject({ chart_id: 61, ai_summary: true });
});

test('an existing subscription shows and changes its summary (ai06)', async () => {
  listReturns([{ ...subscription, ai_summary: true }]);
  fetchMock.put(ONE, { result: subscription }, { name: 'update' });
  render(
    <SubscribeModal
      show
      kind="dashboard"
      target={{ dashboardId: 3 }}
      title="Trading Desk"
      onHide={jest.fn()}
    />,
    { useRedux: true },
  );
  const box = await screen.findByRole('checkbox', {
    name: 'Add a short summary at the top of each email',
  });
  await waitFor(() => expect(box).toBeChecked());
  await userEvent.click(box);
  await userEvent.click(screen.getByTestId('subscribe-save'));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('update')).toHaveLength(1),
  );
  expect(body('update')).toMatchObject({ ai_summary: false });
});
