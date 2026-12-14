import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, RefreshCw, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  properties?: Property[];
  extracted_filters?: Record<string, unknown>;
  suggested_nearby?: boolean;
  llm_mode?: string;
}

export const AssistantPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sessionToken] = useState(() => `sess-${Math.random().toString(36).slice(2, 10)}`);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Assalam-o-Alaikum! I am **Pakistan Property AI Assistant**. Tell me what property you want to buy or rent—including city, housing society, Marla/Kanal size, and PKR budget—and I will search our live database for real listings.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeContext, setActiveContext] = useState<Record<string, unknown>>({});
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialQuerySent = useRef(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: trimmed },
    ]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        conversation_id: string;
        reply: string;
        extracted_filters: Record<string, unknown>;
        missing_fields: string[];
        suggested_nearby: boolean;
        properties: Property[];
        llm_mode: string;
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          conversation_id: conversationId,
          session_token: sessionToken,
        }),
      });

      setConversationId(res.conversation_id);
      setActiveContext(res.extracted_filters || {});
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          properties: res.properties,
          extracted_filters: res.extracted_filters,
          suggested_nearby: res.suggested_nearby,
          llm_mode: res.llm_mode,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to reach AI Property Assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = searchParams.get('q');
    if (q && !initialQuerySent.current) {
      initialQuerySent.current = true;
      sendMessage(q);
    }
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleReset = () => {
    setConversationId(null);
    setActiveContext({});
    setMessages([
      {
        id: 'reset',
        role: 'assistant',
        content: 'Conversation memory cleared. What property in Pakistan are you looking for now?',
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Pakistan Property AI Assistant</h1>
            <p className="text-xs text-slate-500">
              Connected directly to PostgreSQL/SQLite property search • Remembers context • Never fabricates prices
            </p>
          </div>
        </div>
        <button
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> New Search
        </button>
      </div>

      {/* Remembered Context Pills */}
      {Object.keys(activeContext).length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-xs">
          <span className="font-bold text-brand-900">Remembered Search Context:</span>
          {Boolean(activeContext.listing_type) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              Mode: {String(activeContext.listing_type).toUpperCase()}
            </span>
          )}
          {Boolean(activeContext.city) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              City: {String(activeContext.city)}
            </span>
          )}
          {Boolean(activeContext.area) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              Area: {String(activeContext.area)}
            </span>
          )}
          {Boolean(activeContext.property_type) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              Type: {String(activeContext.property_type)}
            </span>
          )}
          {Boolean(activeContext.size_value) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              Size: {String(activeContext.size_value)} {String(activeContext.size_unit)}
            </span>
          )}
          {Boolean(activeContext.max_budget) && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-brand-800 shadow-sm">
              Max Budget: {formatPKR(Number(activeContext.max_budget))}
            </span>
          )}
        </div>
      )}

      {/* Chat Stream */}
      <div className="mt-4 space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="max-h-[60vh] space-y-6 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div key={m.id} className="space-y-4">
              <div className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'assistant' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.content.replace(/\*\*/g, '')}</p>
                  {m.llm_mode && (
                    <span className="mt-2 inline-block text-[10px] font-semibold uppercase text-slate-400">
                      Engine: {m.llm_mode}
                    </span>
                  )}
                </div>
                {m.role === 'user' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                    <UserIcon className="h-4 w-4" />
                  </div>
                )}
              </div>

              {m.properties && m.properties.length > 0 && (
                <div className="pl-0 sm:pl-12">
                  {m.suggested_nearby && (
                    <p className="mb-2 text-xs font-bold text-amber-700">
                      Expanded to nearby areas / closest alternatives in our database:
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {m.properties.map((prop) => (
                      <PropertyCard key={prop.id} property={prop} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Bot className="h-4 w-4 animate-pulse text-brand-700" />
              Searching live property database...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Example Quick Prompts */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {[
            'I want to buy a 5 Marla house near Raiwind Road, Lahore, with a budget of 1 Crore.',
            'I want to rent a flat in Islamabad under 1 Lakh',
            'Show houses in Bahria Town Lahore',
          ].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => sendMessage(ex)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 hover:border-brand-600 hover:text-brand-800"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your property needs (e.g. '5 Marla house in Lahore under 1.5 Crore')..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:border-brand-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
