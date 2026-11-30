import React from 'react';
import FormattedText from './FormattedText';

/**
 * Checks if a line represents a section heading:
 * e.g. **Arti per Kata & Definisi**, ### Header, **Contoh Penggunaan:**
 */
function isSectionHeading(line) {
  const trimmed = line.trim();
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  // Line fully wrapped in **...** (optionally with trailing colon)
  if (/^\*\*[^*]+?\*\*[:\s]*$/.test(trimmed)) return true;
  return false;
}

/**
 * Extracts clean heading text without markdown syntax
 */
function extractHeadingText(line) {
  return line
    .replace(/^#{1,4}\s+/, '')
    .replace(/^\*\*/, '')
    .replace(/\*\*[:\s]*$/, '')
    .trim();
}

/**
 * Checks if a line is a bullet item (•, -, *, or numbered like 1.)
 */
function isBulletItem(line) {
  const trimmed = line.trim();
  return /^[•\-\*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed);
}

/**
 * Checks if a line is an indented / sub-bullet item
 */
function isSubBulletItem(line) {
  return /^\s{2,}[•\-\*]\s+/.test(line);
}

/**
 * Checks if a line is a parenthetical translation or note:
 * e.g. (Ada peningkatan yang berangsur-angsur pada kesehatannya.)
 */
function isParentheticalTranslation(line) {
  const trimmed = line.trim();
  return /^\([^)]+\)$/.test(trimmed);
}

/**
 * Clean, structured message content renderer.
 * Formats AI explanations ala Google AI Overview:
 * - Clear section headings with visual hierarchy
 * - Well-spaced, easy-to-read bullet lists (anti-pusing)
 * - Distinct styling for English example sentences and parenthetical translations
 * - Safe markdown bold/italic rendering via FormattedText
 */
export default function ChatMessageContent({ text, isUser = false, className = '' }) {
  if (!text || typeof text !== 'string') return null;

  // Split lines while preserving individual line structures
  const rawLines = text.split('\n');

  // Filter trailing empty lines
  while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === '') {
    rawLines.pop();
  }

  let lastWasEmpty = false;

  return (
    <div className={`text-[13.5px] leading-relaxed select-text ${className}`}>
      {rawLines.map((line, index) => {
        const trimmed = line.trim();

        // Empty line spacer
        if (!trimmed) {
          if (lastWasEmpty) return null; // Collapse multiple empty lines
          lastWasEmpty = true;
          return <div key={index} className="h-2.5" />;
        }
        lastWasEmpty = false;

        // 1. Section Heading (e.g. **Arti per Kata & Definisi**)
        if (isSectionHeading(line)) {
          const headingTitle = extractHeadingText(line);
          return (
            <div
              key={index}
              className={`mt-3.5 mb-1.5 first:mt-0 font-bold text-[13.5px] sm:text-[14px] flex items-center gap-1.5 ${
                isUser
                  ? 'text-white'
                  : 'text-indigo-600 dark:text-indigo-300'
              }`}
            >
              <span
                className={`w-1.5 h-3.5 rounded-full inline-block shrink-0 ${
                  isUser
                    ? 'bg-white/90'
                    : 'bg-indigo-500 dark:bg-indigo-400'
                }`}
              />
              <span>{headingTitle}</span>
            </div>
          );
        }

        // 2. Sub-bullet item (indented sub-point)
        if (isSubBulletItem(line)) {
          const bulletContent = line.replace(/^\s+[•\-\*]\s+/, '');
          return (
            <div key={index} className="flex items-start gap-2 pl-4 my-1 text-[13px] leading-relaxed">
              <span
                className={`w-1 h-1 rounded-full mt-2 shrink-0 ${
                  isUser ? 'bg-white/70' : 'bg-slate-400 dark:bg-slate-500'
                }`}
              />
              <div className="flex-1 min-w-0">
                <FormattedText text={bulletContent} />
              </div>
            </div>
          );
        }

        // 3. Main Bullet List Item (•, -, *, 1.)
        if (isBulletItem(line)) {
          const bulletContent = trimmed.replace(/^[•\-\*]\s+/, '').replace(/^\d+\.\s+/, '');
          return (
            <div key={index} className="flex items-start gap-2.5 my-1.5 leading-relaxed">
              <span
                className={`w-1.5 h-1.5 rounded-full mt-2 shrink-0 ${
                  isUser
                    ? 'bg-white/90'
                    : 'bg-indigo-500 dark:bg-indigo-400'
                }`}
              />
              <div className="flex-1 min-w-0">
                <FormattedText text={bulletContent} />
              </div>
            </div>
          );
        }

        // 4. Parenthetical Translation (e.g. "(Ada peningkatan...)")
        if (isParentheticalTranslation(line)) {
          return (
            <div
              key={index}
              className={`pl-4 -mt-0.5 mb-1 text-[12.5px] italic leading-snug ${
                isUser ? 'text-white/80' : 'theme-text-muted opacity-80'
              }`}
            >
              <FormattedText text={trimmed} />
            </div>
          );
        }

        // 5. Regular paragraph
        return (
          <p key={index} className="my-1 first:mt-0 last:mb-0 leading-relaxed">
            <FormattedText text={trimmed} />
          </p>
        );
      })}
    </div>
  );
}
