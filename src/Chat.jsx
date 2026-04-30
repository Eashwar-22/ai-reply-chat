import React, { useState, useRef, useEffect } from 'react';
import './Chat.css';

export default function Chat() {
  const [messages, setMessages] = useState([
    { id: 1, role: 'user', content: 'Hey, can you explain React hooks?' },
    { id: 2, role: 'assistant', content: 'Hooks let you use state and side effects in functional components. useState manages component state, useEffect handles side effects.' },
    { id: 3, role: 'user', content: 'What about useContext?', replyTo: 2, replyText: 'Hooks let you use state and side effects...' },
    { id: 4, role: 'assistant', content: 'useContext lets you pass data through the component tree without prop drilling. Create a context with React.createContext(), then use useContext hook to access it.' }
  ]);

  const [input, setInput] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [hoveredMessageId, setHoveredMessageId] = useState(null);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleReplyClick = (messageId, content) => {
    const quoted = content.length > 60 ? content.slice(0, 60) + '...' : content;
    setReplyTarget({ messageId, quoted, fullContent: content });
    inputRef.current?.focus();
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = {
      id: messages.length + 1,
      role: 'user',
      content: input,
      ...(replyTarget && { replyTo: replyTarget.messageId, replyText: replyTarget.quoted })
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setReplyTarget(null);
    setLoading(true);

    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) {
        throw new Error('VITE_GROQ_API_KEY not set');
      }

      const conversationHistory = [...messages, userMessage].map(msg => {
        let content = msg.content;
        if (msg.replyTo && msg.replyText) {
          content = `[Replying to: "${msg.replyText}"]\n\n${msg.content}`;
        }
        return {
          role: msg.role,
          content
        };
      });

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: conversationHistory
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'API call failed');
      }

      const data = await response.json();
      const assistantContent = data.choices[0].message.content;

      setMessages(prev => [...prev, {
        id: prev.length + 1,
        role: 'assistant',
        content: assistantContent
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: prev.length + 1,
        role: 'assistant',
        content: `Error: ${error.message}`
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="chat-container">
      <div className="chat-header">Chat with Reply</div>

      <div className="messages-list">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`message ${msg.role}`}
            onMouseEnter={() => setHoveredMessageId(msg.id)}
            onMouseLeave={() => setHoveredMessageId(null)}
          >
            {msg.replyTo && (
              <div className="quoted-block">
                <div className="quoted-text">
                  {msg.replyText}
                </div>
              </div>
            )}
            <div className="message-content">
              {msg.content}
            </div>
            {hoveredMessageId === msg.id && (
              <button
                className="reply-btn"
                onClick={() => handleReplyClick(msg.id, msg.content)}
                title="Reply"
              >
                ↩
              </button>
            )}
          </div>
        ))}
        {loading && <div className="loading">Typing...</div>}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-area">
        {replyTarget && (
          <div className="reply-preview">
            <span className="reply-label">Replying to:</span>
            <span className="reply-text">{replyTarget.quoted}</span>
            <button className="cancel-reply" onClick={() => setReplyTarget(null)}>×</button>
          </div>
        )}
        <div className="input-wrapper">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows="3"
          />
          <button onClick={handleSend} disabled={!input.trim() || loading}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
