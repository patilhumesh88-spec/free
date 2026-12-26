import { useEffect, useRef, useState } from "react";

// Backend URL: reads VITE_API_URL on Vercel, falls back to local FastAPI during dev
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");
const API_URL = `${API_BASE_URL}/ask`;
const MATCH_URL = `${API_BASE_URL}/match`;
const STORAGE_KEY = "humesh_chat_history";
const JD_STORAGE_KEY = "humesh_job_description";
const THEME_STORAGE_KEY = "humesh_theme";

// Match markdown links [Label](url), bare http(s) URLs, or bare email addresses
const LINK_REGEX =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|tel:[^\s)]+)\)|(https?:\/\/[^\s<>]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

// Turn URLs, markdown links, and email addresses in chat messages into clickable <a> tags
function renderMessageWithLinks(text) {
  // Convert HTML <br> tags to newlines and unwrap angle-bracket links like <https://...> or <email@...>
  const normalizedText = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<((?:https?:\/\/|mailto:|tel:)[^>\s]+)>/gi, "$1")
    .replace(/<([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/g, "$1");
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
      // Strip trailing punctuation (like ".", ")", ">", or "*") so the URL stays valid
      const cleanUrl = rawUrl.replace(/[.,;:!?)\]>*]+$/, "");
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

  // True if a request takes >5s (helps explain Render free-tier wake-up)
  const [isSlowWait, setIsSlowWait] = useState(false);

  // Job Description Matching state (Step 8)
  const [showJdPanel, setShowJdPanel] = useState(false);
  const [jobDescription, setJobDescription] = useState(() => {
    try {
      return localStorage.getItem(JD_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [matchResult, setMatchResult] = useState(null);
  const [matchError, setMatchError] = useState("");
  const [isMatching, setIsMatching] = useState(false);
  const [isJdCompact, setIsJdCompact] = useState(false);

  // Theme: "dark" (midnight blue night style) or "light" (warm cream)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });

  // Track which assistant message was just copied ("Copied!" feedback)
  const [copiedIndex, setCopiedIndex] = useState(null);
  const copyTimerRef = useRef(null);

  // Invisible div at the bottom of the chat used for auto-scrolling
  const bottomRef = useRef(null);

  // Apply the selected theme to <html> and persist it across refreshes
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }, [theme]);

  // Clear copy-feedback timer if the component unmounts
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Auto-scroll to the bottom and save history whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  // Save pasted Job Description so it survives page refreshes
  useEffect(() => {
    try {
      if (jobDescription) {
        localStorage.setItem(JD_STORAGE_KEY, jobDescription);
      } else {
        localStorage.removeItem(JD_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }, [jobDescription]);

  // Show a friendly "waking up server" hint if loading takes longer than 5 seconds
  useEffect(() => {
    if (!isLoading && !isMatching) {
      setIsSlowWait(false);
      return;
    }
    const timer = setTimeout(() => setIsSlowWait(true), 5000);
    return () => clearTimeout(timer);
  }, [isLoading, isMatching]);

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
      // Send the question + conversation history (+ optional JD) to FastAPI
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history,
          job_description: jobDescription,
        }),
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

  // Send the pasted Job Description to POST /match and display the structured result
  async function handleMatchJob() {
    const trimmedJd = jobDescription.trim();
    if (!trimmedJd || isMatching) return;

    setIsMatching(true);
    setMatchError("");
    setMatchResult(null);

    try {
      const response = await fetch(MATCH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_description: trimmedJd }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Server error: ${response.status}`);
      }

      const result = await response.json();
      setMatchResult(result);
      // Shrink JD to a compact editable bar so the match report is visible right away
      setIsJdCompact(true);
    } catch (error) {
      setMatchError(`Could not match job description. (${error.message})`);
    } finally {
      setIsMatching(false);
    }
  }

  // Copy an assistant response to the clipboard and show "Copied!" briefly
  async function handleCopyResponse(text, index) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Ignore clipboard errors (e.g. unsupported/blocked browser permission)
    }
  }

  // Clear the pasted Job Description and match report
  function handleClearJd() {
    setJobDescription("");
    setMatchResult(null);
    setMatchError("");
    setIsJdCompact(false);
    localStorage.removeItem(JD_STORAGE_KEY);
  }

  // Keep match percentage safely between 0 and 100 for the progress bar
  function getSafePercent(value) {
    const num = Number(value);
    if (Number.isNaN(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  }

  // Map suitability verdict to a simple CSS badge class
  function getVerdictClass(verdict) {
    if (verdict === "Strong Fit") return "verdict-strong";
    if (verdict === "Partial Fit") return "verdict-partial";
    return "verdict-weak";
  }

  return (
    <div className="app">
      {/* Top header */}
      <header className="header">
        <h1>_humesh7</h1>
        <div className="header-actions">
          <button
            type="button"
            className="header-btn theme-btn"
            onClick={() =>
              setTheme((prev) => (prev === "dark" ? "light" : "dark"))
            }
            aria-label={
              theme === "dark"
                ? "Switch to cream light mode"
                : "Switch to night dark mode"
            }
          >
            {theme === "dark" ? "☀ Cream" : "☾ Night"}
          </button>
          <button
            className="header-btn"
            onClick={() => setShowJdPanel((prev) => !prev)}
          >
            {showJdPanel
              ? "Hide JD"
              : jobDescription.trim()
                ? "Match JD (Attached)"
                : "Match JD"}
          </button>
          <button
            className="header-btn"
            onClick={handleNewChat}
            disabled={isLoading || messages.length === 0}
          >
            Clear Chat
          </button>
        </div>
      </header>

      {/* Collapsible Job Description Matching Panel (Step 8) */}
      {showJdPanel && (
        <section className="jd-panel">
          <div className="jd-top">
            <div className="jd-header-row">
              <label className="jd-label" htmlFor="jd-input">
                Paste a Job Description for structured matching (also shared with chat):
              </label>
              {matchResult && (
                <button
                  type="button"
                  className="jd-toggle-btn"
                  onClick={() => setIsJdCompact((prev) => !prev)}
                >
                  {isJdCompact ? "Expand JD" : "Shrink JD"}
                </button>
              )}
            </div>
            <textarea
              id="jd-input"
              className={`jd-textarea ${isJdCompact ? "compact" : ""}`}
              rows={isJdCompact ? 2 : 5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              onFocus={() => setIsJdCompact(false)}
              placeholder="Paste the role requirements, skills, and responsibilities here..."
              disabled={isMatching}
            />
            <div className="jd-actions">
              <button
                className="jd-match-btn"
                onClick={handleMatchJob}
                disabled={isMatching || !jobDescription.trim()}
              >
                {isMatching ? (
                  <span className="btn-loading">
                    <span className="spinner" aria-hidden="true" />
                    Matching...
                  </span>
                ) : (
                  "Match Candidate"
                )}
              </button>
              <button
                className="header-btn"
                onClick={handleClearJd}
                disabled={isMatching}
              >
                Clear JD
              </button>
            </div>
          </div>

          {(isMatching || matchError || matchResult) && (
            <div
              className="jd-results-scroll"
              onScroll={(e) => {
                const top = e.currentTarget.scrollTop;
                if (top > 24) setIsJdCompact(true);
                else if (top <= 4) setIsJdCompact(false);
              }}
            >
              {isMatching && (
                <p className="jd-loading">
                  <span className="spinner" aria-hidden="true" />
                  {isSlowWait
                    ? "Waking up server (free tier may take ~30–60s)..."
                    : "Analyzing job description against candidate profile..."}
                </p>
              )}

              {matchError && <p className="jd-error">{matchError}</p>}

              {matchResult && (
                <div className="jd-result">
                  <div className="jd-result-top">
                    <span className={`verdict-badge ${getVerdictClass(matchResult.suitability_verdict)}`}>
                      {matchResult.suitability_verdict}
                    </span>
                    <span className="interview-flag">
                      Interview: {matchResult.should_interview ? "Yes" : "No"}
                    </span>
                  </div>

                  {/* Visual Match Progress Bar */}
                  {(() => {
                    const percent = getSafePercent(matchResult.match_percentage);
                    const verdictClass = getVerdictClass(matchResult.suitability_verdict);
                    return (
                      <div
                        className="match-progress"
                        role="progressbar"
                        aria-label="Candidate match percentage"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className="match-progress-track">
                          <div
                            className={`match-progress-fill ${verdictClass}`}
                            style={{ width: `${percent}%` }}
                          >
                            {percent >= 18 && (
                              <span className="match-progress-text">{percent}%</span>
                            )}
                          </div>
                          {percent < 18 && (
                            <span className="match-progress-text-out">{percent}%</span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <p className="jd-summary">{matchResult.summary}</p>
                  <p className="jd-reason">
                    <strong>Interview note:</strong> {matchResult.interview_reason}
                  </p>

                  <div className="jd-lists">
                    <div>
                      <h3>Strengths</h3>
                      {matchResult.strengths.length > 0 ? (
                        <ul>
                          {matchResult.strengths.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="jd-empty">None listed.</p>
                      )}
                    </div>

                    <div>
                      <h3>Missing Skills</h3>
                      {matchResult.missing_skills.length > 0 ? (
                        <ul>
                          {matchResult.missing_skills.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="jd-empty">No major gaps noted.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Scrollable chat window */}
      <main className="chat-window">
        {messages.length === 0 && (
          <p className="empty-state">
            Ask anything about Humesh&apos;s skills, education, or projects.
          </p>
        )}

        {messages.map((msg, index) => {
          const isStreamingThis =
            isLoading &&
            msg.role === "assistant" &&
            index === messages.length - 1;

          return (
            <div key={index} className={`message ${msg.role}`}>
              <div className="message-content">
                <div className="bubble">
                  {msg.content ? (
                    <>
                      {renderMessageWithLinks(msg.content)}
                      {isStreamingThis && (
                        <span className="typing-cursor" aria-hidden="true" />
                      )}
                    </>
                  ) : isStreamingThis ? (
                    <span className="typing-indicator" aria-label="Assistant is typing">
                      <span className="typing-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="typing-label">
                        {isSlowWait
                          ? "Waking up server (free tier may take ~30–60s)..."
                          : "Thinking..."}
                      </span>
                    </span>
                  ) : null}
                </div>

                {/* Copy button shown below each completed assistant reply */}
                {msg.role === "assistant" && msg.content && !isStreamingThis && (
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={() => handleCopyResponse(msg.content, index)}
                  >
                    {copiedIndex === index ? "Copied!" : "Copy"}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Target element for auto-scroll */}
        <div ref={bottomRef} />
      </main>

      {/* Input box + Send button */}
      <form className="input-bar" onSubmit={handleSend}>
        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              handleSend(e);
            }
          }}
          placeholder="Type your question... (Enter to send, Shift+Enter for newline)"
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || !input.trim()}>
          {isLoading ? (
            <span className="btn-loading">
              <span className="spinner" aria-hidden="true" />
              Sending...
            </span>
          ) : (
            "Send"
          )}
        </button>
      </form>
    </div>
  );
}

export default App;
