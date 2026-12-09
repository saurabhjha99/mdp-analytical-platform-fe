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
import rison from 'rison';
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { makeUrl } from 'src/utils/navigationUtils';

/** Asking a dashboard's agent, with its progress streamed (ag05, ag08). */
export interface AgentQuery {
  id: string;
  tool: string;
  arguments: { request?: Record<string, unknown> } & Record<string, unknown>;
  row_count: number;
  rows: Record<string, unknown>[];
}

/** One step the agent took: a tool call (with its outcome) or a note. */
export interface AgentStep {
  id?: string;
  text: string;
  tool?: string;
  arguments?: Record<string, unknown>;
  status: 'running' | 'done' | 'failed' | 'note';
  rows?: number;
  milliseconds?: number;
  error?: string | null;
}

/** A chart change or new chart the agent proposes; saved only on request (ag20). */
export interface AgentProposal {
  id?: string;
  kind: 'change' | 'new';
  chart_id: number | null;
  dataset_id: number;
  title: string;
  summary: string;
  viz_type: string;
  form_data: Record<string, unknown>;
  query_id: string;
}

export interface SavedProposal {
  saved_as: 'in_place' | 'copy' | 'new';
  chart_id: number;
  url: string;
}

/** A dashboard or chart find_reports found (ag23), as a link. */
export interface AgentReport {
  kind: 'dashboard' | 'chart';
  id: number;
  title: string;
  url: string;
  dataset_id?: number;
  ai_ready?: boolean;
  /** The chart the answer read its numbers from. */
  answered_from?: boolean;
}

/** A filter value the agent proposes for the dashboard (ag18). */
export interface AgentFilter {
  filter_id: string;
  filter: string;
  kind: 'select' | 'time';
  value: string[] | string | null;
  column?: string;
}

export interface AgentAnswer {
  status: 'answered' | 'cannot_answer' | 'needs_clarification' | 'failed';
  text: string;
  figures: { label: string; value: number | string; query_id: string }[];
  chart: {
    type: 'bar' | 'line' | 'table' | 'number';
    query_id: string;
    x?: string;
    y?: string[];
  } | null;
  queries: AgentQuery[];
  apply_filters?: AgentFilter[];
  proposals?: AgentProposal[];
  reports?: AgentReport[];
  usage: {
    input_tokens: number;
    output_tokens: number;
    model: string;
    milliseconds: number;
    tool_calls: number;
  };
  error: string | null;
  conversation_id?: string;
  message_id?: string;
}

/** Split server-sent events: returns the complete events and what's left over. */
export const parseEvents = (
  buffer: string,
): { events: { type: string; data: unknown }[]; rest: string } => {
  const chunks = buffer.split('\n\n');
  const rest = chunks.pop() ?? '';
  const events = chunks.flatMap(chunk => {
    const type = /^event: (.*)$/m.exec(chunk)?.[1];
    const data = /^data: (.*)$/m.exec(chunk)?.[1];
    if (!type || data === undefined) return [];
    try {
      return [{ type, data: JSON.parse(data) }];
    } catch {
      return [];
    }
  });
  return { events, rest };
};

/**
 * Ask a question; ``onStep`` gets each progress line as it arrives.
 * Throws with the server's message when the question is refused (agents
 * off, no access, today's limit spent).
 */
export async function askAgent(
  body: {
    dashboard_id?: number;
    chart_id?: number;
    dataset_id?: number;
    question: string;
    conversation_id?: string;
  },
  onSteps: (steps: AgentStep[]) => void,
): Promise<AgentAnswer> {
  let steps: AgentStep[] = [];
  const publish = (next: AgentStep[]) => {
    steps = next;
    onSteps(steps);
  };
  const csrf = await SupersetClient.getCSRFToken();
  const response = await fetch(makeUrl('/api/v1/agent/ask'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(csrf ? { 'X-CSRFToken': csrf } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok || !response.body) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || response.statusText);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer: AgentAnswer | null = null;
  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseEvents(buffer);
    buffer = parsed.rest;
    parsed.events.forEach(event => {
      const data = event.data as {
        id?: string;
        text?: string;
        tool?: string;
        arguments?: Record<string, unknown>;
        ok?: boolean;
        error?: string | null;
        rows?: number;
        milliseconds?: number;
        answer?: AgentAnswer;
      };
      if (event.type === 'step' && data.text) {
        publish([
          ...steps,
          {
            id: data.id,
            text: data.text,
            tool: data.tool,
            arguments: data.arguments,
            status: data.tool ? 'running' : 'note',
          },
        ]);
      }
      if (event.type === 'tool_done' && data.id) {
        publish(
          steps.map(step =>
            step.id === data.id
              ? {
                  ...step,
                  status: data.ok ? 'done' : 'failed',
                  rows: data.rows,
                  milliseconds: data.milliseconds,
                  error: data.error,
                }
              : step,
          ),
        );
      }
      if (event.type === 'answer' && data.answer) answer = data.answer;
    });
  }
  if (!answer) throw new Error('The agent stopped without an answer.');
  return answer;
}

/** Dashboards whose title contains the search, for the picker. */
export async function searchDashboards(
  search: string,
  page: number,
  pageSize: number,
): Promise<{ data: { label: string; value: number }[]; totalCount: number }> {
  const q = rison.encode({
    columns: ['id', 'dashboard_title'],
    filters: search
      ? [{ col: 'dashboard_title', opr: 'ct', value: search }]
      : undefined,
    order_column: 'dashboard_title',
    order_direction: 'asc',
    page,
    page_size: pageSize,
  });
  try {
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/dashboard/?q=${q}`,
    });
    const { result, count } = json as {
      result: { id: number; dashboard_title: string }[];
      count: number;
    };
    return {
      data: result.map(d => ({ label: d.dashboard_title, value: d.id })),
      totalCount: count,
    };
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

/** Rate one of your answers (ag14); null clears the rating. */
export async function rateAnswer(
  messageId: string,
  helpful: boolean | null,
  note = '',
): Promise<{ feedback: 1 | -1 | null; note: string | null }> {
  try {
    const { json } = await SupersetClient.put({
      endpoint: `/api/v1/agent/messages/${messageId}/feedback`,
      jsonPayload: { helpful, note },
    });
    return (
      json as { result: { feedback: 1 | -1 | null; note: string | null } }
    ).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

/** Save a proposal: in place if you can edit the chart, else as your copy. */
export async function saveProposal(id: string): Promise<SavedProposal> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: `/api/v1/agent/proposals/${id}/save`,
    });
    return (json as { result: SavedProposal }).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export async function discardProposal(id: string): Promise<void> {
  await SupersetClient.post({
    endpoint: `/api/v1/agent/proposals/${id}/discard`,
  });
}

/** Where Ask AI can answer (a chart, or across reports) and what to ask. */
export interface ChartAgent {
  available: boolean;
  reason: string | null;
  sample_questions: string[];
}

/** Whether Ask AI can answer about one chart, and what to suggest asking. */
export async function loadChartAgent(chartId: number): Promise<ChartAgent> {
  try {
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/agent/chart/${chartId}`,
    });
    return (json as { result: ChartAgent }).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

/** Whether Ask AI can answer across reports, for the Ask reports page. */
export async function loadReportsAgent(): Promise<ChartAgent> {
  try {
    const { json } = await SupersetClient.get({
      endpoint: '/api/v1/agent/reports',
    });
    return (json as { result: ChartAgent }).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export interface AskableDataset {
  id: number;
  name: string;
  description: string;
}

/** The datasets approved for AI that you can ask about directly (ag24). */
export async function loadAskableDatasets(): Promise<AskableDataset[]> {
  try {
    const { json } = await SupersetClient.get({
      endpoint: '/api/v1/agent/datasets',
    });
    return (json as { result: AskableDataset[] }).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}
