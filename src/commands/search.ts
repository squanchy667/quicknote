import type { Command } from 'commander';
import { searchNotes, shortId, relativeTime } from '../services/note-service.js';

export function registerSearchCommand(program: Command): void {
  program
    .command('search <query>')
    .description('Search notes by keyword (case-insensitive)')
    .option('-t, --tag', 'Search only in tags')
    .addHelpText(
      'after',
      `
Examples:
  $ quicknote search meeting
  $ quicknote search "project ideas"
  $ quicknote search --tag work`
    )
    .action(async (query: string, options: { tag?: boolean }) => {
      try {
        const notes = await searchNotes(query, { tagOnly: options.tag });

        if (notes.length === 0) {
          console.log(`No notes found matching '${query}'`);
          return;
        }

        console.log(`Found ${notes.length} note${notes.length === 1 ? '' : 's'} matching '${query}':\n`);

        for (const note of notes) {
          const id = shortId(note.id);
          const date = relativeTime(note.createdAt);
          const tags = note.tags.length > 0 ? note.tags.map((t) => `#${t}`).join(' ') : '';

          console.log(`  [${id}] ${date}${tags ? ' ' + tags : ''}`);
          // Highlight matching text in content
          const highlighted = highlightMatch(note.content, query);
          console.log(`  ${highlighted}`);
          console.log();
        }
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exit(1);
      }
    });
}

function highlightMatch(text: string, query: string): string {
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, 'gi');
  // ANSI bold for terminal
  return text.replace(regex, '\x1b[1m$1\x1b[0m');
}
