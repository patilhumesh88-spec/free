import { useEffect, useRef, useState } from "react";

// Address of your FastAPI backend from Step 4
const API_URL = "http://127.0.0.1:8000/ask";
const STORAGE_KEY = "humesh_chat_history";

// Match markdown links [Label](url), bare http(s) URLs, or bare email addresses
const LINK_REGEX =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|tel:[^\s)]+)\)|(https?:\/\/[^\s<]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

// Turn URLs, markdown links, and email addresses in chat messages into clickable <a> tags
function renderMessageWithLinks(text) {
  // Convert HTML <br> tags from the LLM into real newlines (works with white-space: pre-wrap)
  const normalizedText = text.replace(/<br\s*\/?>/gi, "\n");
  const parts = [];
  let lastIndex = 0;
  let match;

  LINK_REGEX.lastIndex = 0;
  while ((match = LINK_REGEX.exec(normalizedText)) !== null) {
    // Add any plain text that came before this link
    if (match.index > lastIndex) {
      parts.push(normalizedText.slice(lastIndex, match.index));
    }

    const [fullMatch, mdLabel, mdUrl, rawUrl, email] = match;

    if (mdLabel && mdUrl) {
      const isWeb = mdUrl.startsWith("http://") || mdUrl.startsWith("https://");
      parts.push(
        <a
          key={match.index}
          href={mdUrl}
          target={isWeb ? "_blank" : undefined}
          rel={isWeb ? "noopener noreferrer" : undefined}
        >
          {mdLabel}
        </a>
      );
    } else if (rawUrl) {
      // Strip trailing sentence punctuation (like "." or ",") so the URL stays valid
      const cleanUrl = rawUrl.replace(/[.,;:!?)\]]+$/, "");
      const trailing = rawUrl.slice(cleanUrl.length);
      parts.push(
        <a
          key={match.index}
          href={cleanUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {cleanUrl}
        </a>
      );
      if (trailing) parts.push(trailing);
    } else if (email) {
      parts.push(
        <a key={match.index} href={`mailto:${email}`}>
          {email}
        </a>
      );
    } else {
      parts.push(fullMatch);
    }

    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < normalizedText.length) {
    parts.push(normalizedText.slice(lastIndex));
  }

  return parts;
}

function App() {
  // Load saved conversation history from localStorage (survives page refresh)
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Stores whatever is currently typed in the input box
  const [input, setInput] = useState("");

  // True while the backend is streaming a reply
  const [isLoading, setIsLoading] = useState(false);

  // Invisible div at the bottom of the chat used for auto-scrolling
  const bottomRef = useRef(null);

  // Auto-scroll to the bottom and save history whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  // Runs when the user clicks Send or presses Enter
  async function handleSend(event) {
    event.preventDefault(); // Stop the page from refreshing

    const question = input.trim();
    if (!question || isLoading) return;

    // Save the previous messages BEFORE adding the new ones
    const history = messages;

    // Show the user's message and an empty assistant bubble immediately
    setMessages((prev) => [
      ...prev,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);
    setInput("");
    setIsLoading(true);

    try {
      // Send the question + conversation history to FastAPI
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Server error: ${response.status}`);
      }

      // Read the streamed text chunk by chunk
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunkText = decoder.decode(value, { stream: true });

        // Append the new chunk to the last message (the assistant bubble)
        setMessages((prev) => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content + chunkText,
          };
          return updated;
        });
      }
    } catch (error) {
      // Show a simple error inside the assistant bubble if something fails
      setMessages((prev) => {
        const updated = [...prev];
        const lastIndex = updated.length - 1;
        updated[lastIndex] = {
          role: "assistant",
          content: `Could not reach the backend. Make sure FastAPI is running. (${error.message})`,
        };
        return updated;
      });
    } finally {
      setIsLoading(false);
    }
  }

  // Clear the chat window and saved history to start fresh
  function handleNewChat() {
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <div className="app">
      {/* Top header */}
      <header className="header">
        <h1>Humesh AI Assistant</h1>
        <button className="new-chat-btn" onClick={handleNewChat} disabled={isLoading}>
          New Chat
        </button>
      </header>

      {/* Scrollable chat window */}
      <main className="chat-window">
        {messages.length === 0 && (
          <p className="empty-state">
            Ask anything about Humesh&apos;s skills, education, or projects.
          </p>
        )}

        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>
            <div className="bubble">
              {msg.content
                ? renderMessageWithLinks(msg.content)
                : isLoading && msg.role === "assistant"
                  ? "..."
                  : ""}
            </div>
          </div>
        ))}

        {/* Target element for auto-scroll */}
        <div ref={bottomRef} />
      </main>

      {/* Input box + Send button */}
      <form className="input-bar" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question..."
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || !input.trim()}>
          {isLoading ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}

export default App;
