import type { Command } from 'commander';
import { listNotes, shortId, relativeTime } from '../services/note-service.js';

export function registerListCommand(program: Command): void {
  program
    .command('list')
    .alias('ls')
    .description('List all notes')
    .option('-l, --limit <n>', 'Show last N notes', parseInt)
    .option('-t, --tag <tag>', 'Filter by tag')
    .option('-s, --sort <method>', 'Sort by: date (default) or alpha', 'date')
    .option('--json', 'Output as JSON')
    .addHelpText(
      'after',
      `
Examples:
  $ quicknote list
  $ quicknote list --limit 5
  $ quicknote list --tag work
  $ quicknote list --sort alpha
  $ quicknote list --json`
    )
    .action(
      async (options: {
        limit?: number;
        tag?: string;
        sort?: 'date' | 'alpha';
        json?: boolean;
      }) => {
        try {
          const notes = await listNotes({
            limit: options.limit,
            tag: options.tag,
            sort: options.sort,
            json: options.json,
          });

          if (notes.length === 0) {
            if (options.json) {
              console.log('[]');
            } else {
              console.log('No notes found.');
            }
            return;
          }

          if (options.json) {
            console.log(JSON.stringify(notes, null, 2));
            return;
          }

          // Table output
          const header = padRight('ID', 10) + padRight('Date', 18) + padRight('Tags', 20) + 'Content';
          console.log(header);
          console.log('-'.repeat(78));

          for (const note of notes) {
            const id = shortId(note.id);
            const date = relativeTime(note.createdAt);
            const tags = note.tags.length > 0 ? note.tags.map((t) => `#${t}`).join(' ') : '-';
            const content =
              note.content.length > 60
                ? note.content.slice(0, 60).replace(/\n/g, ' ') + '...'
                : note.content.replace(/\n/g, ' ');

            console.log(
              padRight(id, 10) + padRight(date, 18) + padRight(truncate(tags, 18), 20) + content
            );
          }

          console.log(`\n${notes.length} note${notes.length === 1 ? '' : 's'} total.`);
        } catch (err) {
          console.error(`Error: ${(err as Error).message}`);
          process.exit(1);
        }
      }
    );
}

function padRight(str: string, len: number): string {
  if (str.length >= len) return str.slice(0, len - 1) + ' ';
  return str + ' '.repeat(len - str.length);
}

function truncate(str: string, len: number): string {
  if (str.length <= len) return str;
  return str.slice(0, len - 3) + '...';
}
