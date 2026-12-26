import Markdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import highlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import { FileText } from "lucide-react";
export type Source = { path: string; section: string; body: string };
export const basename = (s: string) => s.split(/[\\/]/).pop();
export default function Answer({
  content,
  sources = [],
  preview,
}: {
  content: string;
  sources?: Source[];
  preview: (s: Source) => void;
}) {
  return (
    <>
      <div className="prose">
        <Markdown
          remarkPlugins={[
            gfm,
            math,
            () => (tree) => {
              function visit(node: any) {
                if (node.children && node.type !== "link") {
                  node.children = node.children.flatMap((child: any) => {
                    if (child.type !== "text") {
                      visit(child);
                      return [child];
                    }
                    return child.value.split(/(\[\d+\])/g).map((v: string) => {
                      const id = Number(v.slice(1, -1));
                      const text = { type: "text", value: v };
                      return /^\[\d+\]$/.test(v) && sources[id - 1]
                        ? {
                            type: "link",
                            url: "#source-" + id,
                            children: [text],
                          }
                        : text;
                    });
                  });
                }
              }
              visit(tree);
            },
          ]}
          rehypePlugins={[katex, highlight]}
          skipHtml
          components={{
            img: () => null,
            a: ({ href, children }) => {
              const s =
                href?.startsWith("#source-") &&
                sources[Number(href.slice(8)) - 1];
              return s ? (
                <button className="cite" onClick={() => preview(s)}>
                  {children}
                </button>
              ) : (
                <span title={href}>{children}</span>
              );
            },
          }}
        >
          {content}
        </Markdown>
      </div>
      {sources.length > 0 ? (
        <p className="sourceLabel">
          Retrieved passages · Check claims against the original text
        </p>
      ) : (
        <p className="sourceLabel">
          No matching passages were sent with this question.
        </p>
      )}
      {sources.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {sources.map((s, i) => (
            <button
              key={i}
              title={s.path}
              className="chip"
              onClick={() => preview(s)}
            >
              <FileText size={14} />
              {i + 1} · <span className="truncate">{basename(s.path)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
