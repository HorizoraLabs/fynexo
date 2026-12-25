import { formatHost } from './ipc';

export type NoteBlock =
   | { kind: 'heading'; level: number; text: string }
   | { kind: 'quote'; lines: string[] }
   | { kind: 'code'; code: string }
   | { kind: 'check'; lineIdx: number; checked: boolean; text: string }
   | { kind: 'bullet'; text: string }
   | { kind: 'text'; text: string };

export function parseNoteBlocks(raw: string): NoteBlock[] {
   const lines = raw.split(/\r?\n/);
   const out: NoteBlock[] = [];
   let i = 0;
   while (i < lines.length) {
      const line = lines[i];
      if (line.trim().startsWith('```')) {
         const codeLines: string[] = [];
         i += 1;
         while (i < lines.length && !lines[i].trim().startsWith('```')) {
            codeLines.push(lines[i]);
            i += 1;
         }
         if (i < lines.length) i += 1;
         out.push({ kind: 'code', code: codeLines.join('\n') });
         continue;
      }
      if (line.trimStart().startsWith('>')) {
         const quoteLines: string[] = [];
         while (i < lines.length && lines[i].trimStart().startsWith('>')) {
            quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
            i += 1;
         }
         out.push({ kind: 'quote', lines: quoteLines });
         continue;
      }
      const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (hMatch) {
         out.push({
            kind: 'heading',
            level: hMatch[1].length,
            text: hMatch[2].trim(),
         });
         i += 1;
         continue;
      }
      const cMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
      if (cMatch) {
         out.push({
            kind: 'check',
            lineIdx: i,
            checked: cMatch[1].toLowerCase() === 'x',
            text: cMatch[2],
         });
         i += 1;
         continue;
      }
      const bMatch = line.match(/^\s*[-*]\s+(.+)$/);
      if (bMatch) {
         out.push({ kind: 'bullet', text: bMatch[1].trim() });
         i += 1;
         continue;
      }
      if (line.trim().length > 0) {
         out.push({ kind: 'text', text: line });
      }
      i += 1;
   }
   return out;
}

export function toggleChecklistLineInText(
   raw: string,
   lineIdx: number,
): string {
   const lines = raw.split(/\r?\n/);
   if (lineIdx < 0 || lineIdx >= lines.length) return raw;
   lines[lineIdx] = lines[lineIdx].replace(
      /^(\s*[-*]\s+\[)([ xX])(\])/,
      (_, p1, ch, p3) => `${p1}${ch.toLowerCase() === 'x' ? ' ' : 'x'}${p3}`,
   );
   return lines.join('\n');
}

export function deriveNoteTitle(
   title: string | undefined,
   content: string | undefined,
   fallback: string,
): string {
   const explicit = String(title || '').trim();
   if (explicit) return explicit;
   const lines = String(content || '').split(/\r?\n/);
   for (const line of lines) {
      const cleaned = line
         .replace(/^#{1,6}\s+/, '')
         .replace(/^>\s*/, '')
         .replace(/^[-*]\s+\[[ xX]\]\s*/, '')
         .replace(/^[-*]\s+/, '')
         .trim();
      if (cleaned) return cleaned.slice(0, 72);
   }
   return fallback;
}

export function noteExcerpt(content: string | undefined, maxLen = 110): string {
   const lines = String(content || '')
      .split(/\r?\n/)
      .map((l) =>
         l
            .replace(/^```.*$/, '')
            .replace(/^#{1,6}\s+/, '')
            .replace(/^>\s*/, '')
            .replace(/^[-*]\s+\[[ xX]\]\s*/, '')
            .trim(),
      )
      .filter(Boolean);
   const joined = lines.join(' · ');
   if (joined.length <= maxLen) return joined;
   return `${joined.slice(0, maxLen - 1)}…`;
}

export function formatCompactLinkPath(rawUrl: string): string {
   try {
      const u = new URL(rawUrl);
      const host = u.hostname.replace(/^www\./, '');
      const path = u.pathname && u.pathname !== '/' ? u.pathname : '';
      if (!path) return host;
      const cleanPath = path.length > 24 ? `/…${path.slice(-20)}` : path;
      return `${host}${cleanPath}`;
   } catch {
      return formatHost(rawUrl) || rawUrl;
   }
}

export function makeNoteId(): string {
   return `note-${Math.floor(Date.now() / 1000)}-${Math.random().toString(36).slice(2, 8)}`;
}
