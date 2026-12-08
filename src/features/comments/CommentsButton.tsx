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
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SupersetClient } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Badge,
  Button,
  Checkbox,
  Drawer,
  Flex,
  Loading,
  Popconfirm,
  Select,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import {
  addComment,
  CommentItem,
  deleteComment,
  editComment,
  listComments,
  onOpenComments,
  segments,
  setResolved,
  Thread,
  Threads,
  Where,
} from './api';
import Composer from './Composer';

const Card = styled.div<{ focused: boolean; resolved: boolean }>`
  ${({ theme, focused, resolved }) => css`
    border: 1px solid
      ${focused ? theme.colorPrimary : theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 3}px;
    opacity: ${resolved ? 0.7 : 1};
    .comment-reply {
      margin-top: ${theme.sizeUnit * 3}px;
      padding-left: ${theme.sizeUnit * 3}px;
      border-left: 2px solid ${theme.colorBorderSecondary};
    }
    .comment-body {
      white-space: pre-wrap;
      word-break: break-word;
      margin: ${theme.sizeUnit}px 0;
    }
    .comment-mention {
      color: ${theme.colorPrimary};
      font-weight: ${theme.fontWeightStrong};
    }
  `}
`;

interface Props {
  dashboardId?: number;
  chartId?: number;
  /** Icon only, with a tooltip (the dashboard header). */
  compact?: boolean;
}

/** "Comments" button for a dashboard or chart, with the comments panel. */
export default function CommentsButton({
  dashboardId,
  chartId,
  compact = false,
}: Props) {
  const { addDangerToast, addSuccessToast } = useToasts();
  const where: Where = useMemo(
    () => (dashboardId ? { dashboard_id: dashboardId } : { chart_id: chartId }),
    [dashboardId, chartId],
  );
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Threads | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [about, setAbout] = useState<number | 'all'>('all');
  const [charts, setCharts] = useState<{ id: number; name: string }[]>([]);
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);

  const load = useCallback(
    () =>
      listComments(where)
        .then(result => {
          setData(result);
          setError(null);
        })
        .catch(e => setError((e as Error).message)),
    [where],
  );

  useEffect(() => {
    load();
  }, [load]);

  // A link to a comment (from an email) opens the panel on it.
  useEffect(() => {
    const id = Number(
      new URLSearchParams(window.location.search).get('comments'),
    );
    if (id) {
      setFocus(id);
      setOpen(true);
    }
  }, []);

  // "Comment" on a chart of the dashboard opens the panel about that chart.
  useEffect(
    () =>
      onOpenComments(({ chartId: about_ }) => {
        if (about_) setAbout(about_);
        setOpen(true);
      }),
    [],
  );

  useEffect(() => {
    if (!open || !dashboardId || charts.length) return;
    SupersetClient.get({ endpoint: `/api/v1/dashboard/${dashboardId}/charts` })
      .then(({ json }) =>
        setCharts(
          (json.result as { id: number; slice_name: string }[]).map(c => ({
            id: c.id,
            name: c.slice_name,
          })),
        ),
      )
      .catch(() => setCharts([]));
  }, [open, dashboardId, charts.length]);

  useEffect(() => {
    if (open && focus) {
      document
        .getElementById(`comment-${focus}`)
        ?.scrollIntoView({ block: 'center' });
    }
  }, [open, focus, data]);

  const apply = (result: Threads) => {
    setData(result);
    if (result.emailed) {
      addSuccessToast(
        result.emailed === 1
          ? t('1 person was notified by email')
          : t('%s people were notified by email', result.emailed),
      );
    }
  };

  const run = (work: Promise<Threads>) =>
    work.then(apply).catch(e => {
      addDangerToast((e as Error).message);
      throw e;
    });

  const threads = (data?.result ?? []).filter(
    thread => showResolved || !thread.resolved,
  );
  const openCount = (data?.result ?? []).filter(t_ => !t_.resolved).length;

  const body = (item: CommentItem) => (
    <div className="comment-body">
      {segments(item.body, item.mentions).map((part, i) =>
        part.mention ? (
          <span key={i} className="comment-mention">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </div>
  );

  const header = (item: CommentItem) => (
    <Flex gap="small" align="baseline" wrap="wrap">
      <Typography.Text strong>{item.author.name}</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {item.created}
        {item.edited ? ` · ${t('edited')}` : ''}
      </Typography.Text>
    </Flex>
  );

  const actions = (item: CommentItem, thread?: Thread) => (
    <Flex gap={4} wrap="wrap">
      {thread && !thread.resolved && (
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          onClick={() => setReplyTo(thread.id)}
        >
          {t('Reply')}
        </Button>
      )}
      {item.can_edit && (
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          onClick={() => setEditing(item.id)}
        >
          {t('Edit')}
        </Button>
      )}
      {thread?.can_resolve && (
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          onClick={() => run(setResolved(where, thread.id, !thread.resolved))}
        >
          {thread.resolved ? t('Reopen') : t('Resolve')}
        </Button>
      )}
      {item.can_delete && (
        <Popconfirm
          title={thread ? t('Delete this thread?') : t('Delete this reply?')}
          okText={t('Delete')}
          okButtonProps={{ danger: true }}
          onConfirm={() => run(deleteComment(where, item.id))}
        >
          <Button buttonStyle="link" buttonSize="xsmall">
            {t('Delete')}
          </Button>
        </Popconfirm>
      )}
    </Flex>
  );

  const editor = (item: CommentItem) => (
    <Composer
      where={where}
      placeholder={t('Edit comment')}
      submitLabel={t('Save')}
      initialText={item.body}
      initialMentions={item.mentions}
      onCancel={() => setEditing(null)}
      onSubmit={(text, mentions) =>
        run(
          editComment(
            where,
            item.id,
            text,
            mentions.map(m => m.id),
          ),
        ).then(() => setEditing(null))
      }
    />
  );

  const comment = (item: CommentItem, thread?: Thread) =>
    editing === item.id ? (
      editor(item)
    ) : (
      <>
        {header(item)}
        {body(item)}
        {actions(item, thread)}
      </>
    );

  return (
    <>
      <Button
        buttonStyle="secondary"
        onClick={() => setOpen(true)}
        data-test="comments-button"
        aria-label={t('Comments')}
        tooltip={compact ? t('Comments') : undefined}
      >
        <Badge count={openCount} size="small" offset={[6, -4]}>
          <Icons.CommentOutlined iconSize="m" />
        </Badge>
        {!compact && t('Comments')}
      </Button>
      <Drawer
        title={t('Comments')}
        placement="right"
        width={420}
        open={open}
        onClose={() => setOpen(false)}
        destroyOnHidden
      >
        <Flex vertical gap="middle" data-test="comments-panel">
          <Composer
            where={where}
            placeholder={t('Add a comment')}
            submitLabel={t('Post')}
            extra={
              dashboardId && charts.length ? (
                <Select
                  ariaLabel={t('About')}
                  value={about}
                  onChange={value => setAbout(value as number | 'all')}
                  options={[
                    { value: 'all', label: t('Whole dashboard') },
                    ...charts.map(c => ({ value: c.id, label: c.name })),
                  ]}
                  css={css`
                    min-width: 180px;
                  `}
                />
              ) : null
            }
            onSubmit={(text, mentions) =>
              run(
                addComment(
                  about === 'all' ? where : { ...where, chart_id: about },
                  text,
                  mentions.map(m => m.id),
                ),
              ).then(() => undefined)
            }
          />
          <Checkbox
            checked={showResolved}
            onChange={e => setShowResolved(e.target.checked)}
          >
            {t('Show resolved')}
          </Checkbox>
          {error && <Alert type="error" message={error} />}
          {!data && !error && <Loading position="inline-centered" />}
          {data && threads.length === 0 && (
            <Typography.Text type="secondary">
              {t('No comments yet. Start the conversation.')}
            </Typography.Text>
          )}
          {threads.map(thread => (
            <Card
              key={thread.id}
              id={`comment-${thread.id}`}
              focused={focus === thread.id}
              resolved={thread.resolved}
              data-test="comment-thread"
            >
              <Flex gap="small" wrap="wrap" style={{ marginBottom: 4 }}>
                {thread.chart && (
                  <Tag icon={<Icons.BarChartOutlined iconSize="s" />}>
                    {thread.chart.name}
                  </Tag>
                )}
                {thread.resolved && <Tag color="success">{t('Resolved')}</Tag>}
              </Flex>
              {comment(thread, thread)}
              {thread.replies.map(reply => (
                <div
                  key={reply.id}
                  id={`comment-${reply.id}`}
                  className="comment-reply"
                >
                  {comment(reply)}
                </div>
              ))}
              {replyTo === thread.id && (
                <div className="comment-reply">
                  <Composer
                    where={where}
                    placeholder={t('Reply')}
                    submitLabel={t('Reply')}
                    onCancel={() => setReplyTo(null)}
                    onSubmit={(text, mentions) =>
                      run(
                        addComment(
                          where,
                          text,
                          mentions.map(m => m.id),
                          thread.id,
                        ),
                      ).then(() => setReplyTo(null))
                    }
                  />
                </div>
              )}
            </Card>
          ))}
        </Flex>
      </Drawer>
    </>
  );
}
