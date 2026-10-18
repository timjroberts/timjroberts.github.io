import React from "react";
import SyntaxHighlighter from "react-syntax-highlighter";
import { atelierForestLight as style } from "react-syntax-highlighter/dist/esm/styles/hljs";

export type CodeProps = {
  lang: string;
  code: string;
};

export const Code: React.FC<CodeProps> = ({ lang, code }: CodeProps) => {
  return (
    <SyntaxHighlighter customStyle={{fontSize: "0.85em", lineHeight: 1.65, margin: 0, padding: "1.25rem", background: "#f6f7f8"}} language={lang} style={style}>
      {code}
    </SyntaxHighlighter>
  );
}
