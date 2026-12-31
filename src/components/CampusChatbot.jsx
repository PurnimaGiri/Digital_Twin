import { useEffect, useRef, useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { getAssistantReply } from '../utils/campusAssistant';

const QUICK_PROMPTS = [
  'Active alerts',
  'Sabse zyada power?',
  'Khali rooms with waste',
  'Campus occupancy',
];

export default function CampusChatbot({
  campusData,
  alerts,
  isOpen = false,
  onClose,
}) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Ask me about campus power, occupancy, idle waste, or alerts.',
    },
  ]);
  const messageListRef = useRef(null);
  const nextMessageId = useRef(0);

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, isOpen]);

  const sendMessage = (message = query) => {
    const text = message.trim();
    if (!text) return;

    const messageId = nextMessageId.current;
    nextMessageId.current += 1;
    const userMessage = {
      id: `${messageId}-user`,
      role: 'user',
      text,
    };
    const assistantMessage = {
      id: `${messageId}-assistant`,
      role: 'assistant',
      text: getAssistantReply({ query: text, campusData, alerts }),
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);
    setQuery('');
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label="CampusTwin Assistant chat"
          className="fixed bottom-20 right-4 z-50 flex max-h-[70vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:right-5 sm:w-[360px]"
        >
          <header className="flex items-center justify-between bg-[#0B1727] px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">CampusTwin Assistant</h2>
                <p className="text-[11px] text-slate-300">Campus insights · English / Hinglish</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label="Close CampusTwin Assistant"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div
            ref={messageListRef}
            className="flex min-h-48 flex-1 flex-col gap-3 overflow-y-auto bg-slate-50 p-4"
            aria-live="polite"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  message.role === 'user'
                    ? 'self-end rounded-br-md bg-cyan-700 text-white'
                    : 'self-start rounded-bl-md border border-slate-200 bg-white text-slate-700'
                }`}
              >
                {message.text}
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 bg-white px-3 py-3">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-800"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
            >
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ask about your campus..."
                aria-label="Ask CampusTwin Assistant"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
              <button
                type="submit"
                disabled={!query.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-700 text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
