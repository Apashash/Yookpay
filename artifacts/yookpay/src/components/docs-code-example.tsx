import { useState } from "react";
import { Check, Copy, WrapText } from "lucide-react";
import { getDocsCodeLanguageLabel } from "@/lib/docs-code-samples";

const CODE_TOKEN_PATTERN =
  /("""[\s\S]*?"""|'''[\s\S]*?'''|\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*)/g;

const CODE_KEYWORDS = new Set([
  "await", "async", "as", "break", "case", "catch", "class", "const", "continue",
  "def", "defer", "else", "enum", "export", "extends", "false", "for", "func",
  "function", "if", "import", "in", "let", "match", "new", "nil", "null", "of",
  "package", "private", "public", "raise", "return", "self", "static", "struct",
  "switch", "this", "throw", "true", "try", "using", "var", "void", "while",
]);

function tokenClass(token: string, language: string, nextText: string): string {
  if (/^\/\*|^\/\//.test(token) || (token.startsWith("#") && !/^#(?:include|define|import)\b/.test(token))) {
    return "docs-code-comment";
  }
  if (/^#(?:include|define|import)\b/.test(token)) return "docs-code-keyword";
  if (/^(?:"|'|`)/.test(token)) {
    if (language === "json" && /^\s*:/.test(nextText)) return "docs-code-property";
    return "docs-code-string";
  }
  if (/^\d/.test(token)) return "docs-code-number";
  if (CODE_KEYWORDS.has(token)) return "docs-code-keyword";
  if (/^[A-Z_][A-Z0-9_]*$/.test(token)) return "docs-code-constant";
  if (/^[A-Za-z_$][\w$]*$/.test(token) && /^\s*\(/.test(nextText)) return "docs-code-function";
  return "";
}

function HighlightedCode({ code, language }: { code: string; language: string }) {
  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;
  CODE_TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CODE_TOKEN_PATTERN.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(code.slice(lastIndex, match.index));
    }
    const token = match[0];
    const className = tokenClass(token, language, code.slice(match.index + token.length));
    tokens.push(className ? <span className={className} key={tokenIndex}>{token}</span> : token);
    tokenIndex += 1;
    lastIndex = match.index + token.length;
  }

  if (lastIndex < code.length) tokens.push(code.slice(lastIndex));
  return <code>{tokens}</code>;
}

export function CodeBlock({
  code,
  lang = "bash",
  title,
}: {
  code: string;
  lang?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  const language = getDocsCodeLanguageLabel(lang);

  async function copyCode() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="api-docs-code"
      aria-label={title || `${language} code example`}
    >
      <div className="docs-code-toolbar">
        <span className="docs-code-language">{language}</span>
        <div className="docs-code-controls">
          <button
            type="button"
            className="docs-code-control"
            onClick={() => setWrapped((value) => !value)}
            aria-label={wrapped ? "Disable line wrapping" : "Enable line wrapping"}
            aria-pressed={wrapped}
            title={wrapped ? "Disable line wrapping" : "Enable line wrapping"}
          >
            <WrapText className="docs-code-control-icon" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`docs-code-control ${copied ? "is-copied" : ""}`}
            onClick={() => void copyCode()}
            aria-label={copied ? "Code copied" : "Copy code"}
            title={copied ? "Code copied" : "Copy code"}
          >
            {copied
              ? <Check className="docs-code-control-icon" aria-hidden="true" />
              : <Copy className="docs-code-control-icon" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <pre className={`docs-code-pre ${wrapped ? "is-wrapped" : ""}`}>
        <HighlightedCode code={code} language={language} />
      </pre>
    </div>
  );
}
