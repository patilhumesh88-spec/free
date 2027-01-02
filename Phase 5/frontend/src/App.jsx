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
const LANG_STORAGE_KEY = "humesh_language";
const AUTO_SPEAK_KEY = "humesh_auto_speak";
const SEASON_FX_KEY = "humesh_season_fx";
const SEASON_OVERRIDE_KEY = "humesh_season_override";

// Pick the default seasonal effect based on the current calendar month (1–12)
function getSeasonFromMonth(month = new Date().getMonth() + 1) {
  if (month === 12 || month <= 2) return "snow"; // Dec–Feb: Winter snowfall
  if (month <= 5) return "blossom"; // Mar–May: Spring cherry blossoms
  if (month <= 8) return "rain"; // Jun–Aug: Monsoon rain
  return "autumn"; // Sep–Nov: Autumn leaves
}

// Precompute deterministic particle layouts once so streaming never resets animations
const SEASON_PARTICLES = Array.from({ length: 36 }, (_, idx) => {
  const seed = (idx + 1) * 97.31;
  const frac = (n) => n - Math.floor(n);
  return {
    id: idx,
    left: `${(frac(Math.sin(seed) * 43758.5453) * 100).toFixed(2)}%`,
    delay: `${(-(frac(Math.sin(seed + 1.7) * 12345.6789) * 14)).toFixed(2)}s`,
    duration: `${(frac(Math.sin(seed + 3.1) * 9876.5432)).toFixed(2)}`,
    drift: `${((frac(Math.sin(seed + 5.3) * 54321.1234) - 0.5) * 90).toFixed(0)}px`,
    scale: (0.65 + frac(Math.sin(seed + 7.9) * 24681.3579) * 0.75).toFixed(2),
    variant: idx % 3, // Used for autumn leaf color variation
  };
});

const SEASON_OPTIONS = [
  { id: "auto", label: "Auto", labelHi: "ऑटो" },
  { id: "snow", label: "❄ Snow", labelHi: "❄ बर्फ" },
  { id: "blossom", label: "🌸 Blossom", labelHi: "🌸 फूल" },
  { id: "rain", label: "🌧 Rain", labelHi: "🌧 बारिश" },
  { id: "autumn", label: "🍂 Autumn", labelHi: "🍂 पतझड़" },
];

// Deterministic ash/dust specks burst from each chat bubble during the Thanos Snap clear
const SNAP_DUST_SPECKS = Array.from({ length: 20 }, (_, idx) => {
  const seed = (idx + 3) * 43.17;
  const frac = (n) => n - Math.floor(n);
  return {
    id: idx,
    left: `${(frac(Math.sin(seed) * 9137.31) * 96 + 2).toFixed(1)}%`,
    top: `${(frac(Math.sin(seed + 1.3) * 5321.17) * 86 + 7).toFixed(1)}%`,
    size: `${(2.5 + frac(Math.sin(seed + 2.9) * 3197.43) * 4.5).toFixed(1)}px`,
    tx: `${(55 + frac(Math.sin(seed + 4.1) * 7621.89) * 145).toFixed(0)}px`,
    ty: `${(-(20 + frac(Math.sin(seed + 5.7) * 4519.61) * 95)).toFixed(0)}px`,
    rot: `${((frac(Math.sin(seed + 6.9) * 2843.27) - 0.5) * 320).toFixed(0)}deg`,
    delay: `${(frac(Math.sin(seed + 8.3) * 6133.51) * 0.28).toFixed(2)}s`,
    variant: idx % 3,
  };
});

// Clean markdown/URLs/HTML before reading an answer aloud so TTS sounds natural
function cleanTextForSpeech(text) {
  return text
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:|tel:)[^)]+\)/gi, "$1")
    .replace(/<(?:https?:\/\/|mailto:|tel:)[^>]+>/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[*_`#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Pattern string (instantiated fresh per call so recursion never shares lastIndex)
const INLINE_TOKEN_PATTERN =
  "\\[([^\\]]+)\\]\\(\\s*((?:https?:\\/\\/|mailto:|tel:)[^\\s)]+)\\s*\\)|(https?:\\/\\/[^\\s<>]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,})|`([^`]+)`|\\*\\*\\*([^*\\n]+)\\*\\*\\*|\\*\\*([^*\\n]+)\\*\\*|\\*([^*\\n]+)\\*";

// Clean <br> tags and unwrap angle-bracket links like <https://...> or <email@...>
function normalizeMessageText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<((?:https?:\/\/|mailto:|tel:)[^>\s]+)>/gi, "$1")
    .replace(/<([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/g, "$1");
}

// Render inline markdown + clickable links/emails safely as React elements
function renderInlineMarkdown(text, keyPrefix = "in") {
  const regex = new RegExp(INLINE_TOKEN_PATTERN, "gi");
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const [
      fullMatch,
      mdLabel,
      mdUrl,
      rawUrl,
      email,
      codeText,
      boldItalicText,
      boldText,
      italicText,
    ] = match;
    const key = `${keyPrefix}-${match.index}`;

    if (mdLabel && mdUrl) {
      const lowerUrl = mdUrl.toLowerCase();
      const isWeb =
        lowerUrl.startsWith("http://") || lowerUrl.startsWith("https://");
      const cleanLabel = mdLabel
        .replace(/^\*\*([\s\S]+)\*\*$/, "$1")
        .replace(/^\*([\s\S]+)\*$/, "$1");
      parts.push(
        <a
          key={key}
          href={mdUrl}
          target={isWeb ? "_blank" : undefined}
          rel={isWeb ? "noopener noreferrer" : undefined}
        >
          {cleanLabel}
        </a>
      );
    } else if (rawUrl) {
      const cleanUrl = rawUrl.replace(/[.,;:!?)\]>*]+$/, "");
      const trailing = rawUrl.slice(cleanUrl.length);
      parts.push(
        <a
          key={key}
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
        <a key={key} href={`mailto:${email}`}>
          {email}
        </a>
      );
    } else if (codeText !== undefined) {
      parts.push(
        <code key={key} className="md-inline-code">
          {codeText}
        </code>
      );
    } else if (boldItalicText !== undefined) {
      parts.push(
        <strong key={key}>
          <em>{renderInlineMarkdown(boldItalicText, key)}</em>
        </strong>
      );
    } else if (boldText !== undefined) {
      parts.push(
        <strong key={key}>{renderInlineMarkdown(boldText, key)}</strong>
      );
    } else if (italicText !== undefined) {
      parts.push(<em key={key}>{renderInlineMarkdown(italicText, key)}</em>);
    } else {
      parts.push(fullMatch);
    }

    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

// Parse markdown table row like "| A | B |" into cell strings
function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

// Check whether a line is a markdown table separator row like "| --- | :---: |"
function isTableSeparator(line) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

// Render full structured markdown (headings, lists, rules, tables, code blocks, paragraphs)
function renderMarkdown(text) {
  const lines = normalizeMessageText(text).split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block (``` ... ```)
    if (trimmed.startsWith("```")) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre key={`code-${i}`} className="md-code-block">
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule (---, ***, ___)
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="md-hr" />);
      i += 1;
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInlineMarkdown(headingMatch[2], `h-${i}`);
      const Tag = level <= 2 ? "h2" : level === 3 ? "h3" : "h4";
      blocks.push(
        <Tag key={`h-${i}`} className={`md-heading md-h${level}`}>
          {content}
        </Tag>
      );
      i += 1;
      continue;
    }

    // Markdown table (header row + | --- | separator row)
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                {headers.map((h, colIdx) => (
                  <th key={colIdx}>
                    {renderInlineMarkdown(h, `th-${i}-${colIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {headers.map((_, colIdx) => (
                    <td key={colIdx}>
                      {renderInlineMarkdown(
                        row[colIdx] || "",
                        `td-${i}-${rowIdx}-${colIdx}`
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet list (-, *, •) with optional indented sub-bullets
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const current = lines[i];
        if (!current.trim()) {
          i += 1;
          break;
        }
        const bulletMatch = current.match(/^(\s*)[-*•]\s+(.+)$/);
        if (!bulletMatch) break;

        const indent = bulletMatch[1].length;
        const itemText = bulletMatch[2];
        if (indent >= 2 && items.length > 0) {
          items[items.length - 1].subItems.push(itemText);
        } else {
          items.push({ text: itemText, subItems: [] });
        }
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="md-list">
          {items.map((item, idx) => (
            <li key={idx}>
              {renderInlineMarkdown(item.text, `li-${i}-${idx}`)}
              {item.subItems.length > 0 && (
                <ul className="md-sublist">
                  {item.subItems.map((sub, subIdx) => (
                    <li key={subIdx}>
                      {renderInlineMarkdown(sub, `sub-${i}-${idx}-${subIdx}`)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. Item) with optional indented sub-bullets
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const current = lines[i];
        if (!current.trim()) {
          // Allow blank line between numbered items if the next line continues the list
          if (i + 1 < lines.length && /^\d+\.\s+/.test(lines[i + 1].trim())) {
            i += 1;
            continue;
          }
          i += 1;
          break;
        }
        const numMatch = current.match(/^\s*\d+\.\s+(.+)$/);
        if (numMatch) {
          items.push({ text: numMatch[1], subItems: [] });
          i += 1;
          continue;
        }
        const subMatch = current.match(/^\s+[-*•]\s+(.+)$/);
        if (subMatch && items.length > 0) {
          items[items.length - 1].subItems.push(subMatch[1]);
          i += 1;
          continue;
        }
        break;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="md-list md-olist">
          {items.map((item, idx) => (
            <li key={idx}>
              {renderInlineMarkdown(item.text, `oli-${i}-${idx}`)}
              {item.subItems.length > 0 && (
                <ul className="md-sublist">
                  {item.subItems.map((sub, subIdx) => (
                    <li key={subIdx}>
                      {renderInlineMarkdown(sub, `osub-${i}-${idx}-${subIdx}`)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Plain paragraph (group consecutive plain lines with soft line breaks)
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim.startsWith("```") ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(curTrim) ||
        /^#{1,4}\s+/.test(curTrim) ||
        /^[-*•]\s+/.test(curTrim) ||
        /^\d+\.\s+/.test(curTrim) ||
        (cur.includes("|") &&
          i + 1 < lines.length &&
          lines[i + 1].includes("|") &&
          isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    // Safety guard: always advance at least one line so rendering can never loop forever
    if (paraLines.length === 0) {
      paraLines.push(line);
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="md-p">
        {paraLines.map((pLine, pIdx) => (
          <span key={pIdx}>
            {pIdx > 0 && <br />}
            {renderInlineMarkdown(pLine, `p-${i}-${pIdx}`)}
          </span>
        ))}
      </p>
    );
  }

  return blocks;
}

// Keep plain user messages simple: preserve newlines and make links/emails clickable
function renderUserMessage(text) {
  return renderInlineMarkdown(normalizeMessageText(text), "u");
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

  // Seasonal ambient animation state (auto-matches current month, toggleable on/off)
  const [seasonFxEnabled, setSeasonFxEnabled] = useState(() => {
    try {
      return localStorage.getItem(SEASON_FX_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const [seasonOverride, setSeasonOverride] = useState(() => {
    try {
      const saved = localStorage.getItem(SEASON_OVERRIDE_KEY);
      return ["auto", "snow", "blossom", "rain", "autumn"].includes(saved)
        ? saved
        : "auto";
    } catch {
      return "auto";
    }
  });

  const activeSeason =
    seasonOverride === "auto" ? getSeasonFromMonth() : seasonOverride;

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

  // Tools drawer, language (EN/Hindi), and voice (STT/TTS) state
  const [showToolsPanel, setShowToolsPanel] = useState(false);
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === "hi" ? "hi" : "en";
    } catch {
      return "en";
    }
  });
  const [autoSpeak, setAutoSpeak] = useState(() => {
    try {
      return localStorage.getItem(AUTO_SPEAK_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [speakingIndex, setSpeakingIndex] = useState(null);
  const recognitionRef = useRef(null);

  // Track which assistant message was just copied ("Copied!" feedback)
  const [copiedIndex, setCopiedIndex] = useState(null);
  const copyTimerRef = useRef(null);

  // Thanos Snap dust-wipe animation state for Clear Chat
  const [isSnapping, setIsSnapping] = useState(false);
  const snapTimerRef = useRef(null);

  // Invisible div at the bottom of the chat used for auto-scrolling
  const bottomRef = useRef(null);

  const isHindi = language === "hi";

  // Persist language preference
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  // Persist auto-speak preference
  useEffect(() => {
    try {
      localStorage.setItem(AUTO_SPEAK_KEY, String(autoSpeak));
    } catch {
      // Ignore storage errors
    }
  }, [autoSpeak]);

  // Apply the selected theme + active season tint to <html> and persist them
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-season", activeSeason);
    try {
      localStorage.setItem(SEASON_FX_KEY, String(seasonFxEnabled));
      localStorage.setItem(SEASON_OVERRIDE_KEY, seasonOverride);
    } catch {
      // Ignore storage errors
    }
  }, [activeSeason, seasonFxEnabled, seasonOverride]);

  // Clean up timers, speech recognition, and TTS when the component unmounts
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      if (recognitionRef.current) recognitionRef.current.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  // Auto-scroll to the bottom and save history whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions or quota limits)
    }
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

  // Stop any active Text-to-Speech playback
  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIndex(null);
  }

  // Read an assistant response aloud using the browser's free SpeechSynthesis API
  function handleSpeak(text, index) {
    if (!("speechSynthesis" in window)) {
      setVoiceError(
        isHindi
          ? "आपका ब्राउज़र टेक्स्ट-टू-स्पीच को सपोर्ट नहीं करता।"
          : "Your browser does not support Text-to-Speech."
      );
      return;
    }

    // Clicking Stop on the currently playing message cancels it
    if (speakingIndex === index) {
      stopSpeaking();
      return;
    }

    setVoiceError("");
    window.speechSynthesis.cancel();

    const cleanText = cleanTextForSpeech(text);
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetPrefix = isHindi ? "hi" : "en";
    utterance.lang = isHindi ? "hi-IN" : "en-IN";

    // Pick a matching voice when the browser exposes one
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === utterance.lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (preferredVoice) utterance.voice = preferredVoice;

    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    setSpeakingIndex(index);
    window.speechSynthesis.speak(utterance);
  }

  // Toggle microphone Speech-to-Text using the free browser Web Speech API
  function handleToggleVoice() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        isHindi
          ? "वॉइस इनपुट के लिए Chrome या Edge का उपयोग करें।"
          : "Voice input requires Chrome or Edge."
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setVoiceError("");
    const recognition = new SpeechRecognition();
    recognition.lang = isHindi ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error !== "no-speech" && event.error !== "aborted") {
        setVoiceError(
          isHindi
            ? `माइक त्रुटि: ${event.error}`
            : `Mic error: ${event.error}`
        );
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setVoiceError(
        isHindi
          ? `माइक शुरू नहीं हो सका: ${err.message}`
          : `Could not start microphone: ${err.message}`
      );
    }
  }

  // Reusable helper to stream any question (typed or quick-action) from FastAPI
  async function sendQuestion(rawQuestion) {
    const question = rawQuestion.trim();
    if (!question || isLoading) return;

    stopSpeaking();
    setVoiceError("");

    // Save the previous messages BEFORE adding the new ones
    const history = messages;
    const assistantIndex = history.length + 1;

    // Show the user's message and an empty assistant bubble immediately
    setMessages((prev) => [
      ...prev,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);
    setInput("");
    setIsLoading(true);

    let fullReply = "";

    try {
      // Send the question + history + optional JD + selected language to FastAPI
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history,
          job_description: jobDescription,
          language,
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
        fullReply += chunkText;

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

      // Flush any trailing multi-byte UTF-8 characters (important for Hindi/emoji)
      const tailText = decoder.decode();
      if (tailText) {
        fullReply += tailText;
        setMessages((prev) => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content + tailText,
          };
          return updated;
        });
      }

      if (autoSpeak && fullReply.trim()) {
        handleSpeak(fullReply, assistantIndex);
      }
    } catch (error) {
      // Show a simple error inside the assistant bubble if something fails
        setMessages((prev) => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;
          updated[lastIndex] = {
            role: "assistant",
            content: isHindi
              ? `बैकएंड सर्वर से संपर्क नहीं हो सका। कृपया थोड़ी देर में फिर से कोशिश करें। (${error.message})`
              : `Could not reach the backend server. Please try again in a moment. (${error.message})`,
          };
          return updated;
        });
    } finally {
      setIsLoading(false);
    }
  }

  // Runs when the user clicks Send or presses Enter
  async function handleSend(event) {
    event.preventDefault(); // Stop the page from refreshing
    await sendQuestion(input);
  }

  // Quick action: honest recruiter pitch ("Why should we hire this candidate?")
  function handleWhyHire() {
    setShowToolsPanel(false);
    const hasJd = Boolean(jobDescription.trim());
    const prompt = isHindi
      ? hasJd
        ? "हमें इस उम्मीदवार को दिए गए Job Description के लिए क्यों हायर करना चाहिए? केवल दी गई जानकारी के आधार पर 3 से 5 छोटे वाक्यों में ईमानदार कारण, मजबूती और कमियां बताओ।"
        : "हमें इस उम्मीदवार को क्यों हायर करना चाहिए? केवल दी गई जानकारी के आधार पर 3 से 5 छोटे वाक्यों में ईमानदार कारण, मुख्य प्रोजेक्ट्स और कमियां बताओ।"
      : hasJd
        ? "Why should we hire Humesh for the attached Job Description? Keep it under 80 words using only the provided data, highlighting key strengths and any gaps."
        : "Why should we hire Humesh? Keep it under 80 words using only the provided data, highlighting verified strengths, projects, and any honest gaps.";
    sendQuestion(prompt);
  }

  // Clear the chat with a Thanos Snap dust-wipe animation
  function handleNewChat() {
    if (isSnapping || messages.length === 0) return;
    stopSpeaking();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setMessages([]);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      return;
    }

    setIsSnapping(true);
    // Keep total wait crisp (~1.2s + slight cap for long chats)
    const staggerMs = Math.min(messages.length - 1, 6) * 55;
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = setTimeout(() => {
      setMessages([]);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setIsSnapping(false);
    }, 1050 + staggerMs);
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
        body: JSON.stringify({ job_description: trimmedJd, language }),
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
      setMatchError(
        isHindi
          ? `Job Description मैच नहीं हो सका। (${error.message})`
          : `Could not match job description. (${error.message})`
      );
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
    try {
      localStorage.removeItem(JD_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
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

  // Translate suitability verdict label for Hindi UI while keeping API enum English
  function getVerdictLabel(verdict) {
    if (!isHindi) return verdict;
    if (verdict === "Strong Fit") return "मज़बूत फिट";
    if (verdict === "Partial Fit") return "आंशिक फिट";
    return "कमज़ोर फिट";
  }

  const visibleParticles =
    activeSeason === "rain" ? SEASON_PARTICLES : SEASON_PARTICLES.slice(0, 26);

  return (
    <>
      {/* Background seasonal animation layer (behind chat, ignores clicks) */}
      {seasonFxEnabled && (
        <div
          className={`season-layer season-${activeSeason}`}
          aria-hidden="true"
        >
          {visibleParticles.map((p) => {
            const baseDur =
              activeSeason === "rain"
                ? 0.75 + Number(p.duration) * 0.5
                : activeSeason === "snow"
                  ? 9 + Number(p.duration) * 7
                  : 10 + Number(p.duration) * 8;
            return (
              <span
                key={p.id}
                className={`season-particle variant-${p.variant}`}
                style={{
                  left: p.left,
                  animationDelay: p.delay,
                  animationDuration: `${baseDur.toFixed(2)}s`,
                  "--drift": p.drift,
                  "--scale": p.scale,
                }}
              />
            );
          })}
        </div>
      )}

      <div className="app">
      {/* Top header */}
      <header className="header">
        <h1>_humesh7</h1>
        <div className="header-actions">
          <button
            type="button"
            className="header-btn"
            onClick={() =>
              setTheme((prev) => (prev === "dark" ? "light" : "dark"))
            }
            aria-label={
              theme === "dark"
                ? "Switch to cream light mode"
                : "Switch to night dark mode"
            }
          >
            {theme === "dark"
              ? isHindi
                ? "☀ क्रीम"
                : "☀ Cream"
              : isHindi
                ? "☾ नाइट"
                : "☾ Night"}
          </button>
          <button
            type="button"
            className="header-btn"
            onClick={() => {
              setShowToolsPanel((prev) => !prev);
              setShowJdPanel(false);
            }}
          >
            {showToolsPanel
              ? isHindi
                ? "टूल्स छिपाएँ"
                : "Hide Tools"
              : isHindi
                ? "टूल्स"
                : "Tools"}
          </button>
          <button
            type="button"
            className="header-btn"
            onClick={() => {
              setShowJdPanel((prev) => !prev);
              setShowToolsPanel(false);
            }}
          >
            {showJdPanel
              ? isHindi
                ? "JD छिपाएँ"
                : "Hide JD"
              : jobDescription.trim()
                ? isHindi
                  ? "JD मैच (जुड़ा)"
                  : "Match JD (Attached)"
                : isHindi
                  ? "JD मैच"
                  : "Match JD"}
          </button>
          <button
            type="button"
            className="header-btn"
            onClick={handleNewChat}
            disabled={isLoading || isSnapping || messages.length === 0}
          >
            {isSnapping
              ? isHindi
                ? "मिट रहा..."
                : "Clearing..."
              : isHindi
                ? "चैट साफ करें"
                : "Clear Chat"}
          </button>
        </div>
      </header>

      {/* Collapsible Tools Drawer: Language, Auto-Speak, and Why Hire mode */}
      {showToolsPanel && (
        <section className="tools-panel" aria-label="Chat tools">
          <div className="tools-row">
            <div className="tools-group">
              <span className="tools-label">
                {isHindi ? "भाषा:" : "Language:"}
              </span>
              <button
                type="button"
                className={`tool-pill ${language === "en" ? "active" : ""}`}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
              <button
                type="button"
                className={`tool-pill ${language === "hi" ? "active" : ""}`}
                onClick={() => setLanguage("hi")}
              >
                हिंदी
              </button>
            </div>

            <button
              type="button"
              className={`tool-pill ${autoSpeak ? "active" : ""}`}
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((prev) => !prev);
              }}
            >
              {autoSpeak
                ? isHindi
                  ? "🔊 ऑटो-स्पीक: चालू"
                  : "🔊 Auto-Speak: On"
                : isHindi
                  ? "🔇 ऑटो-स्पीक: बंद"
                  : "🔇 Auto-Speak: Off"}
            </button>
          </div>

          <div className="tools-row">
            <div className="tools-group tools-season-group">
              <span className="tools-label">
                {isHindi ? "मौसम:" : "Season:"}
              </span>
              {SEASON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`tool-pill ${seasonOverride === opt.id ? "active" : ""}`}
                  onClick={() => setSeasonOverride(opt.id)}
                >
                  {isHindi ? opt.labelHi : opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`tool-pill ${seasonFxEnabled ? "active" : ""}`}
              onClick={() => setSeasonFxEnabled((prev) => !prev)}
            >
              {seasonFxEnabled
                ? isHindi
                  ? "✨ एनीमेशन: चालू"
                  : "✨ Animation: On"
                : isHindi
                  ? "✨ एनीमेशन: बंद"
                  : "✨ Animation: Off"}
            </button>
          </div>

          <div className="tools-actions">
            <button
              type="button"
              className="tool-action-btn"
              onClick={handleWhyHire}
              disabled={isLoading}
            >
              {isHindi ? "क्यों हायर करें?" : "Why Hire?"}
            </button>
          </div>
        </section>
      )}

      {/* Collapsible Job Description Matching Panel (Step 8) */}
      {showJdPanel && (
        <section className="jd-panel">
          <div className="jd-top">
            <div className="jd-header-row">
              <label className="jd-label" htmlFor="jd-input">
                {isHindi
                  ? "स्ट्रक्चर्ड मैचिंग के लिए Job Description पेस्ट करें (चैट के साथ भी साझा होगा):"
                  : "Paste a Job Description for structured matching (also shared with chat):"}
              </label>
              {matchResult && (
                <button
                  type="button"
                  className="jd-toggle-btn"
                  onClick={() => setIsJdCompact((prev) => !prev)}
                >
                  {isJdCompact
                    ? isHindi
                      ? "JD बढ़ाएँ"
                      : "Expand JD"
                    : isHindi
                      ? "JD छोटा करें"
                      : "Shrink JD"}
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
              placeholder={
                isHindi
                  ? "रोल की ज़रूरतें, स्किल्स और ज़िम्मेदारियाँ यहाँ पेस्ट करें..."
                  : "Paste the role requirements, skills, and responsibilities here..."
              }
              disabled={isMatching}
            />
            <div className="jd-actions">
              <button
                type="button"
                className="jd-match-btn"
                onClick={handleMatchJob}
                disabled={isMatching || !jobDescription.trim()}
              >
                {isMatching ? (
                  <span className="btn-loading">
                    <span className="spinner" aria-hidden="true" />
                    {isHindi ? "मैच हो रहा..." : "Matching..."}
                  </span>
                ) : isHindi ? (
                  "कैंडिडेट मैच करें"
                ) : (
                  "Match Candidate"
                )}
              </button>
              <button
                type="button"
                className="header-btn"
                onClick={handleClearJd}
                disabled={isMatching}
              >
                {isHindi ? "JD हटाएँ" : "Clear JD"}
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
                    ? isHindi
                      ? "सर्वर जाग रहा है (फ्री टियर में ~30–60 सेकंड लग सकते हैं)..."
                      : "Waking up server (free tier may take ~30–60s)..."
                    : isHindi
                      ? "Job Description की कैंडिडेट प्रोफ़ाइल से तुलना हो रही है..."
                      : "Analyzing job description against candidate profile..."}
                </p>
              )}

              {matchError && <p className="jd-error">{matchError}</p>}

              {matchResult && (
                <div className="jd-result">
                  <div className="jd-result-top">
                    <span className={`verdict-badge ${getVerdictClass(matchResult.suitability_verdict)}`}>
                      {getVerdictLabel(matchResult.suitability_verdict)}
                    </span>
                    <span className="interview-flag">
                      {isHindi
                        ? `इंटरव्यू: ${matchResult.should_interview ? "हाँ" : "नहीं"}`
                        : `Interview: ${matchResult.should_interview ? "Yes" : "No"}`}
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
                    <strong>{isHindi ? "इंटरव्यू नोट:" : "Interview note:"}</strong>{" "}
                    {matchResult.interview_reason}
                  </p>

                  <div className="jd-lists">
                    <div>
                      <h3>{isHindi ? "मज़बूत पक्ष" : "Strengths"}</h3>
                      {matchResult.strengths.length > 0 ? (
                        <ul>
                          {matchResult.strengths.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="jd-empty">
                          {isHindi ? "कोई सूचीबद्ध नहीं।" : "None listed."}
                        </p>
                      )}
                    </div>

                    <div>
                      <h3>{isHindi ? "कमी वाले स्किल्स" : "Missing Skills"}</h3>
                      {matchResult.missing_skills.length > 0 ? (
                        <ul>
                          {matchResult.missing_skills.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="jd-empty">
                          {isHindi ? "कोई बड़ा अंतर नहीं दिखा।" : "No major gaps noted."}
                        </p>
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
      <main className={`chat-window ${isSnapping ? "snapping" : ""}`}>
        {messages.length === 0 && !isSnapping && (
          <p className="empty-state">
            {isHindi
              ? "मैं एक AI असिस्टेंट हूँ जो Humesh के बैकग्राउंड, स्किल्स, प्रोजेक्ट्स और शिक्षा से जुड़े सवालों के जवाब देता है।"
              : "I'm an AI assistant that answers questions about Humesh's background, skills, projects, and education."}
          </p>
        )}

        {messages.map((msg, index) => {
          const isStreamingThis =
            isLoading &&
            msg.role === "assistant" &&
            index === messages.length - 1;
          const snapDelay = `${Math.min(index, 6) * 55}ms`;

          return (
            <div
              key={index}
              className={`message ${msg.role} ${isSnapping ? "snap-away" : ""}`}
              style={isSnapping ? { "--snap-delay": snapDelay } : undefined}
            >
              <div className="message-content">
                <div
                  className={`bubble ${msg.role === "assistant" ? "markdown-body" : ""}`}
                >
                  {msg.content ? (
                    <>
                      {msg.role === "assistant"
                        ? renderMarkdown(msg.content)
                        : renderUserMessage(msg.content)}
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
                          ? isHindi
                            ? "सर्वर जाग रहा है (फ्री टियर में ~30–60 सेकंड लग सकते हैं)..."
                            : "Waking up server (free tier may take ~30–60s)..."
                          : isHindi
                            ? "सोच रहा हूँ..."
                            : "Thinking..."}
                      </span>
                    </span>
                  ) : null}
                </div>

                {/* Floating ash/dust specks burst outside .bubble so clip-path never clips them */}
                {isSnapping && (
                  <span className="dust-burst" aria-hidden="true">
                    {SNAP_DUST_SPECKS.map((s) => (
                      <span
                        key={s.id}
                        className={`dust-speck variant-${s.variant}`}
                        style={{
                          left: s.left,
                          top: s.top,
                          width: s.size,
                          height: s.size,
                          "--tx": s.tx,
                          "--ty": s.ty,
                          "--rot": s.rot,
                          animationDelay: `calc(${snapDelay} + ${s.delay})`,
                        }}
                      />
                    ))}
                  </span>
                )}

                {/* Copy & Speak buttons shown below each completed assistant reply */}
                {msg.role === "assistant" && msg.content && !isStreamingThis && !isSnapping && (
                  <div className="message-actions">
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={() => handleCopyResponse(msg.content, index)}
                    >
                      {copiedIndex === index
                        ? isHindi
                          ? "कॉपी हो गया!"
                          : "Copied!"
                        : isHindi
                          ? "कॉपी"
                          : "Copy"}
                    </button>
                    <button
                      type="button"
                      className={`copy-btn ${speakingIndex === index ? "active-speak" : ""}`}
                      onClick={() => handleSpeak(msg.content, index)}
                    >
                      {speakingIndex === index
                        ? isHindi
                          ? "■ रोकें"
                          : "■ Stop"
                        : isHindi
                          ? "🔊 सुनें"
                          : "🔊 Speak"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Target element for auto-scroll */}
        <div ref={bottomRef} />
      </main>

      {voiceError && <p className="voice-error">{voiceError}</p>}

      {/* Input box + Mic + Send button */}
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
          placeholder={
            isHindi
              ? "अपना सवाल लिखें या माइक दबाएँ... (भेजने के लिए Enter)"
              : "Type or speak your question... (Enter to send)"
          }
          disabled={isLoading || isSnapping}
        />
        <button
          type="button"
          className={`mic-btn ${isListening ? "listening" : ""}`}
          onClick={handleToggleVoice}
          disabled={isLoading || isSnapping}
          aria-label={isListening ? "Stop voice input" : "Start voice input"}
          title={
            isListening
              ? isHindi
                ? "रिकॉर्डिंग रोकें"
                : "Stop listening"
              : isHindi
                ? "बोलकर पूछें"
                : "Speak your question"
          }
        >
          {isListening ? "■" : "🎤"}
        </button>
        <button
          type="submit"
          className="send-btn"
          disabled={isLoading || isSnapping || !input.trim()}
        >
          {isLoading ? (
            <span className="btn-loading">
              <span className="spinner" aria-hidden="true" />
              {isHindi ? "भेज रहे..." : "Sending..."}
            </span>
          ) : isHindi ? (
            "भेजें"
          ) : (
            "Send"
          )}
        </button>
      </form>
    </div>
    </>
  );
}

export default App;
