import { useState, useRef, useEffect } from 'react';
import { cn } from './utils/cn';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface Chat {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
}

export function App() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('shrybot_api_key') || '');
  const [showSettings, setShowSettings] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const currentChat = chats.find(c => c.id === currentChatId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentChat?.messages]);

  const createNewChat = () => {
    const newChat: Chat = {
      id: crypto.randomUUID(),
      title: 'New Chat',
      messages: [],
      createdAt: new Date(),
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    setInput('');
  };

  const deleteChat = (chatId: string) => {
    setChats(prev => prev.filter(c => c.id !== chatId));
    if (currentChatId === chatId) {
      setCurrentChatId(null);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    let chatId = currentChatId;
    
    if (!chatId) {
      const newChat: Chat = {
        id: crypto.randomUUID(),
        title: input.slice(0, 30) + (input.length > 30 ? '...' : ''),
        messages: [],
        createdAt: new Date(),
      };
      setChats(prev => [newChat, ...prev]);
      chatId = newChat.id;
      setCurrentChatId(chatId);
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setChats(prev => prev.map(chat => {
      if (chat.id === chatId) {
        const updatedMessages = [...chat.messages, userMessage];
        return {
          ...chat,
          messages: updatedMessages,
          title: chat.messages.length === 0 ? input.slice(0, 30) + (input.length > 30 ? '...' : '') : chat.title,
        };
      }
      return chat;
    }));

    setInput('');
    setIsLoading(true);

    try {
      const response = await getAIResponse(input.trim(), chatId, apiKey);
      
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response,
        timestamp: new Date(),
      };

      setChats(prev => prev.map(chat => {
        if (chat.id === chatId) {
          return {
            ...chat,
            messages: [...chat.messages, assistantMessage],
          };
        }
        return chat;
      }));
    } catch (error) {
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Failed to get response. Please check your API key in settings.'}`,
        timestamp: new Date(),
      };

      setChats(prev => prev.map(chat => {
        if (chat.id === chatId) {
          return {
            ...chat,
            messages: [...chat.messages, errorMessage],
          };
        }
        return chat;
      }));
    }

    setIsLoading(false);
  };

  const getAIResponse = async (message: string, chatId: string, key: string): Promise<string> => {
    const chat = chats.find(c => c.id === chatId);
    const messages = [
      { role: 'system', content: 'You are Shry Bot, a helpful, friendly, and intelligent AI assistant. You provide clear, accurate, and thoughtful responses.' },
      ...(chat?.messages.map(m => ({ role: m.role, content: m.content })) || []),
      { role: 'user', content: message }
    ];

    // Try OpenRouter API first (free models available)
    if (key) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${key}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': window.location.origin,
            'X-Title': 'Shry Bot',
          },
          body: JSON.stringify({
            model: 'openrouter/auto',
            messages,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          return data.choices[0]?.message?.content || 'No response generated.';
        }
      } catch {
        // Fall through to demo mode
      }
    }

    // Demo mode with simulated responses
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000));
    
    const responses = [
      `That's a great question! Let me help you with that.\n\nBased on what you've asked about "${message.slice(0, 50)}...", here's my take:\n\nI'd be happy to assist you further. To get the full AI experience with GPT-4 and other powerful models, you can add your OpenRouter API key in the settings (gear icon).\n\nYou can get a free API key at [openrouter.ai](https://openrouter.ai) - they offer free credits and access to various AI models.`,
      `Hello! I'm Shry Bot, your AI assistant.\n\nYou asked: "${message.slice(0, 50)}${message.length > 50 ? '...' : ''}"\n\nI'm currently running in demo mode. For the best experience with real AI responses, please add your OpenRouter API key in settings.\n\nIn the meantime, I'm happy to chat with you! Feel free to ask me anything.`,
      `Thanks for your message!\n\nThis is a demo response from Shry Bot. To unlock the full power of AI with models like GPT-4, Claude, and more:\n\n1. Click the gear icon in the sidebar\n2. Add your OpenRouter API key\n3. Get your free key at [openrouter.ai](https://openrouter.ai)\n\nHow else can I help you today?`,
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const saveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem('shrybot_api_key', key);
    setShowSettings(false);
  };

  return (
    <div className="flex h-screen bg-[#212121] text-white">
      {/* Sidebar */}
      <div className={cn(
        "flex flex-col bg-[#171717] transition-all duration-300",
        sidebarOpen ? "w-64" : "w-0 overflow-hidden"
      )}>
        <div className="p-3">
          <button
            onClick={createNewChat}
            className="flex w-full items-center gap-2 rounded-lg border border-white/20 px-3 py-3 text-sm transition hover:bg-white/10"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3">
          {chats.map(chat => (
            <div
              key={chat.id}
              className={cn(
                "group mb-1 flex items-center rounded-lg px-3 py-2 text-sm transition hover:bg-white/10 cursor-pointer",
                currentChatId === chat.id && "bg-white/10"
              )}
              onClick={() => setCurrentChatId(chat.id)}
            >
              <svg className="mr-2 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span className="flex-1 truncate">{chat.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteChat(chat.id);
                }}
                className="opacity-0 group-hover:opacity-100 transition p-1 hover:text-red-400"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                </svg>
              </button>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={() => setShowSettings(true)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition hover:bg-white/10"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
            Settings
          </button>
          <div className="mt-3 flex items-center gap-2 px-3 py-2 text-xs text-white/50">
            <div className={cn(
              "h-2 w-2 rounded-full",
              apiKey ? "bg-green-500" : "bg-yellow-500"
            )} />
            {apiKey ? 'API Key Set' : 'Demo Mode'}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-lg p-2 transition hover:bg-white/10"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12h18M3 6h18M3 18h18" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-blue-500">
                <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
              </div>
              <span className="text-lg font-semibold">Shry Bot</span>
              <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-xs text-purple-400">Pro</span>
            </div>
          </div>
          <button
            onClick={() => setShowSettings(true)}
            className="rounded-lg p-2 transition hover:bg-white/10 md:hidden"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          {!currentChat || currentChat.messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4">
              <div className="mb-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500">
                <svg className="h-10 w-10 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
              </div>
              <h1 className="mb-2 text-2xl font-semibold">How can I help you today?</h1>
              <p className="mb-8 text-center text-white/50">I'm Shry Bot, your AI assistant. Ask me anything!</p>
              <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
                {[
                  "Explain quantum computing in simple terms",
                  "Write a creative story about space exploration",
                  "Help me debug my JavaScript code",
                  "What are the best practices for React?"
                ].map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setInput(suggestion);
                      inputRef.current?.focus();
                    }}
                    className="rounded-xl border border-white/10 px-4 py-3 text-left text-sm transition hover:bg-white/5"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl px-4 py-6">
              {currentChat.messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "mb-6 flex gap-4",
                    message.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  {message.role === 'assistant' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-blue-500">
                      <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                      </svg>
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-3",
                      message.role === 'user'
                        ? "bg-purple-600 text-white"
                        : "bg-[#2f2f2f] text-white"
                    )}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                  </div>
                  {message.role === 'user' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500">
                      <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                      </svg>
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="mb-6 flex gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-blue-500">
                    <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                    </svg>
                  </div>
                  <div className="rounded-2xl bg-[#2f2f2f] px-4 py-3">
                    <div className="flex gap-1">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-white/50" style={{ animationDelay: '0ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-white/50" style={{ animationDelay: '150ms' }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-white/50" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-white/10 p-4">
          <div className="mx-auto max-w-3xl">
            <div className="relative flex items-end rounded-2xl bg-[#2f2f2f]">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message Shry Bot..."
                rows={1}
                className="max-h-48 min-h-[52px] w-full resize-none bg-transparent px-4 py-3 pr-12 text-sm outline-none placeholder:text-white/40"
                style={{ height: 'auto' }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = 'auto';
                  target.style.height = Math.min(target.scrollHeight, 192) + 'px';
                }}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className={cn(
                  "absolute bottom-3 right-3 rounded-lg p-2 transition",
                  input.trim() && !isLoading
                    ? "bg-purple-600 hover:bg-purple-700"
                    : "bg-white/10 cursor-not-allowed"
                )}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-white/40">
              Shry Bot can make mistakes. Consider checking important information.
            </p>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowSettings(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#2f2f2f] p-6" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Settings</h2>
              <button onClick={() => setShowSettings(false)} className="rounded-lg p-2 hover:bg-white/10">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="mb-4">
              <label className="mb-2 block text-sm text-white/70">OpenRouter API Key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-or-..."
                className="w-full rounded-lg border border-white/10 bg-[#171717] px-4 py-3 text-sm outline-none focus:border-purple-500"
              />
              <p className="mt-2 text-xs text-white/50">
                Get your free API key at{' '}
                <a href="https://openrouter.ai" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline">
                  openrouter.ai
                </a>
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => saveApiKey('')}
                className="flex-1 rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10"
              >
                Clear Key
              </button>
              <button
                onClick={() => saveApiKey(apiKey)}
                className="flex-1 rounded-lg bg-purple-600 px-4 py-2 text-sm hover:bg-purple-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
