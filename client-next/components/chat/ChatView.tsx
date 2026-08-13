'use client';
import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Plus, Send, Trash2, Bot, User, Loader2 } from 'lucide-react';
import { chatApi, type ChatSession, type ChatMessage } from '../../services/api';
import { streamChat } from '../../lib/chatStream';
import { cn } from '../../lib/utils';

export function ChatView() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatApi.getSessions().then(setSessions).catch(() => setSessions([]));
  }, []);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    chatApi.getMessages(activeId).then(setMessages).catch(() => setMessages([]));
  }, [activeId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  async function handleNewSession() {
    const session = await chatApi.createSession();
    setSessions((prev) => [session, ...prev]);
    setActiveId(session.id);
  }

  async function handleDeleteSession(id: string) {
    await chatApi.deleteSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeId === id) setActiveId(null);
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || streamingText !== null) return;

    let sessionId = activeId;
    if (!sessionId) {
      const session = await chatApi.createSession();
      setSessions((prev) => [session, ...prev]);
      setActiveId(session.id);
      sessionId = session.id;
    }

    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, sessionId, role: 'user', content: text, createdAt: new Date().toISOString() },
    ]);
    setStreamingText('');

    let accumulated = '';
    try {
      await streamChat(sessionId, text, (chunk) => {
        accumulated += chunk;
        setStreamingText(accumulated);
      });
    } catch {
      accumulated = accumulated || '（出错了，请重试）';
    } finally {
      setMessages((prev) => [
        ...prev,
        { id: `local-${Date.now()}-a`, sessionId: sessionId!, role: 'assistant', content: accumulated, createdAt: new Date().toISOString() },
      ]);
      setStreamingText(null);
      // Session title may have been auto-set from the first message server-side.
      chatApi.getSessions().then(setSessions).catch(() => {});
    }
  }

  return (
    <div className="flex h-full">
      {/* ── Session rail ─────────────────────────────────── */}
      <div className="w-[260px] shrink-0 border-r border-[var(--border-subtle)] flex flex-col">
        <div className="p-3 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={handleNewSession}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent-blue)]/85 text-white text-sm font-medium hover:bg-[var(--accent-blue)] transition-colors"
          >
            <Plus className="w-4 h-4" />
            新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.map((s) => (
            <div
              key={s.id}
              onClick={() => setActiveId(s.id)}
              className={cn(
                'group flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors',
                activeId === s.id
                  ? 'bg-[var(--accent-blue)]/10 text-[var(--accent-blue)] dark:text-blue-400'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]',
              )}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
              <span className="flex-1 truncate">{s.title || '新对话'}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSession(s.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-red-400 transition-opacity"
                aria-label="删除对话"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Thread ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && streamingText === null && (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-sm">
              问点什么吧，比如"最近有什么值得关注的 AI 热点"
            </div>
          )}
          {messages.map((m) => <MessageBubble key={m.id} message={m} />)}
          {streamingText !== null && (
            <MessageBubble
              message={{ id: 'streaming', sessionId: activeId ?? '', role: 'assistant', content: streamingText, createdAt: '' }}
              isStreaming={streamingText === ''}
            />
          )}
          <div ref={threadEndRef} />
        </div>

        <div className="p-4 border-t border-[var(--border-subtle)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="输入你的问题..."
              aria-label="聊天输入框"
              disabled={streamingText !== null}
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-blue-500/50 transition-colors"
            />
            <button
              type="submit"
              disabled={streamingText !== null || !input.trim()}
              aria-label="发送"
              className="px-4 py-2.5 rounded-xl bg-[var(--accent-blue)]/85 text-white flex items-center gap-1.5 hover:bg-[var(--accent-blue)] transition-colors disabled:opacity-50"
            >
              {streamingText !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message, isStreaming }: { message: ChatMessage; isStreaming?: boolean }) {
  const isUser = message.role === 'user';
  return (
    <div className={cn('flex gap-2.5 max-w-[80%]', isUser ? 'ml-auto flex-row-reverse' : '')}>
      <div
        className={cn(
          'w-7 h-7 rounded-full flex items-center justify-center shrink-0',
          isUser ? 'bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
        )}
      >
        {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
      </div>
      <div
        className={cn(
          'rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed',
          isUser
            ? 'bg-[var(--accent-blue)]/85 text-white'
            : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]',
        )}
      >
        {isStreaming ? <Loader2 className="w-3.5 h-3.5 animate-spin opacity-60" /> : message.content}
      </div>
    </div>
  );
}
