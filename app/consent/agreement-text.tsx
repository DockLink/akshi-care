"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import styles from "./consent.module.css";

type Language = "en" | "si" | "ta";
type AgreementTextProps = {
  formCode: string;
  language: Language;
  unavailableText: string;
  onAvailabilityChange: (available: boolean) => void;
};
const headingTags = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

type LoadedText = {
  language: Language;
  text: string;
};

function isTextResponse(
  value: unknown,
): value is { text: string; canSubmit: boolean } {
  return (
    typeof value === "object" &&
    value !== null &&
    "text" in value &&
    typeof value.text === "string" &&
    "canSubmit" in value &&
    typeof value.canSubmit === "boolean"
  );
}

type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] };

function getListItem(line: string): { ordered: boolean; text: string } | null {
  const match = line.match(/^\s*(?:(?:[-*+]|•)\s+|(\d+)[.)]\s+)(.+)$/);
  if (!match) return null;
  return { ordered: Boolean(match[1]), text: match[2] };
}

function parseMarkdown(text: string): MarkdownBlock[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    if (!lines[index].trim()) {
      index += 1;
      continue;
    }

    const heading = lines[index].match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text: heading[2],
      });
      index += 1;
      continue;
    }

    const firstItem = getListItem(lines[index]);
    if (firstItem) {
      const items = [firstItem.text];
      index += 1;

      while (index < lines.length) {
        const nextItem = getListItem(lines[index]);
        if (nextItem?.ordered === firstItem.ordered) {
          items.push(nextItem.text);
          index += 1;
          continue;
        }

        if (lines[index].trim()) break;
        let nextContent = index;
        while (nextContent < lines.length && !lines[nextContent].trim()) {
          nextContent += 1;
        }
        const followingItem = lines[nextContent]
          ? getListItem(lines[nextContent])
          : null;
        if (followingItem?.ordered !== firstItem.ordered) break;
        index = nextContent;
      }

      blocks.push({ type: "list", ordered: firstItem.ordered, items });
      continue;
    }

    const paragraphLines = [lines[index]];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^ {0,3}#{1,6}\s+/.test(lines[index]) &&
      !getListItem(lines[index])
    ) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    blocks.push({ type: "paragraph", lines: paragraphLines });
  }

  return blocks;
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export default function AgreementText({
  formCode,
  language,
  unavailableText,
  onAvailabilityChange,
}: AgreementTextProps) {
  const [loadedText, setLoadedText] = useState<LoadedText | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadText() {
      try {
        const response = await fetch(
          `/api/consent-text/${encodeURIComponent(formCode)}/${language}`,
          {
          signal: controller.signal,
          },
        );

        if (response.status === 404) {
          if (active) setLoadedText({ language, text: unavailableText });
          if (active) onAvailabilityChange(false);
          return;
        }
        if (!response.ok) {
          throw new Error(`Consent text request failed with status ${response.status}.`);
        }

        const result: unknown = await response.json();
        if (!isTextResponse(result)) {
          throw new Error("Consent text response did not contain text.");
        }
        if (result.text.trim().length === 0) {
          if (active) setLoadedText({ language, text: unavailableText });
          if (active) onAvailabilityChange(false);
          return;
        }

        if (active) {
          setLoadedText({ language, text: result.text });
          onAvailabilityChange(result.canSubmit);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error("Unable to load consent text.", error);
        if (active) {
          setLoadedText({ language, text: unavailableText });
          onAvailabilityChange(false);
        }
      }
    }

    void loadText();
    return () => {
      active = false;
      controller.abort();
    };
  }, [formCode, language, onAvailabilityChange, unavailableText]);

  const text = loadedText?.language === language ? loadedText.text : null;
  const blocks = text === null ? [] : parseMarkdown(text);

  return (
    <div
      className={styles.approvedText}
      lang={language}
      aria-live="polite"
      aria-busy={text === null}
    >
      {text === null
        ? null
        : blocks.map((block, index) => {
            if (block.type === "heading") {
              const Heading = headingTags[block.level - 1] ?? "h6";
              return (
                <Heading className={styles.markdownHeading} key={index}>
                  {renderInlineMarkdown(block.text, `heading-${index}`)}
                </Heading>
              );
            }

            if (block.type === "list") {
              const List = block.ordered ? "ol" : "ul";
              return (
                <List className={styles.markdownList} key={index}>
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      {renderInlineMarkdown(item, `list-${index}-${itemIndex}`)}
                    </li>
                  ))}
                </List>
              );
            }

            return (
              <p className={styles.markdownParagraph} key={index}>
                {block.lines.map((line, lineIndex) => (
                  <span key={lineIndex}>
                    {lineIndex > 0 && <br />}
                    {renderInlineMarkdown(line, `paragraph-${index}-${lineIndex}`)}
                  </span>
                ))}
              </p>
            );
          })}
    </div>
  );
}
