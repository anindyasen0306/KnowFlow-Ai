import { Children, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Source } from "../../lib/api";

export function Markdown({
  content,
  sources = [],
  onSource,
}: {
  content: string;
  sources?: Source[];
  onSource: (s: Source) => void;
}) {
  function cite(children: ReactNode): ReactNode {
    return Children.map(children, (c) =>
      typeof c !== "string"
        ? c
        : c.split(/(\[\d+\])/).map((v, i) => {
            const s =
              /^\[\d+\]$/.test(v) &&
              sources.find((x) => x.source === Number(v.slice(1, -1)));
            return s ? (
              <button
                key={i}
                className="citation"
                type="button"
                title={s.name + ", page " + s.page}
                onClick={() => onSource(s)}
              >
                {v}
              </button>
            ) : (
              v
            );
          }),
    );
  }

  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ children, href }) => (
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
              href={href}
            >
              {children}
            </a>
          ),
          p: ({ children }) => <p>{cite(children)}</p>,
          li: ({ children }) => <li>{cite(children)}</li>,
          strong: ({ children }) => <strong>{cite(children)}</strong>,
          em: ({ children }) => <em>{cite(children)}</em>,
          h1: ({ children }) => (
            <h2 className="font-bold text-xl">{cite(children)}</h2>
          ),
          h2: ({ children }) => <h3>{cite(children)}</h3>,
          h3: ({ children }) => <h3>{cite(children)}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-6">{children}</ul>,
          ol: ({ children, start }) => (
            <ol start={start} className="list-decimal pl-6">
              {children}
            </ol>
          ),
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          ),
          td: ({ children }) => <td>{cite(children)}</td>,
          th: ({ children }) => <th>{cite(children)}</th>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
