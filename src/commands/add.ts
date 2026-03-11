import type { Command } from 'commander';
import { createNote, shortId } from '../services/note-service.js';

export function registerAddCommand(program: Command): void {
  program
    .command('add [content...]')
    .description('Add a new note. Supports multi-word content without quotes.')
    .addHelpText(
      'after',
      `
Examples:
  $ quicknote add "Meeting at 3pm #work"
  $ quicknote add Buy groceries #shopping
  $ echo "piped note" | quicknote add`
    )
    .action(async (contentParts: string[]) => {
      let content: string;

      if (contentParts && contentParts.length > 0) {
        content = contentParts.join(' ');
      } else {
        // Read from stdin (pipe)
        content = await readStdin();
      }

      if (!content || !content.trim()) {
        console.error('Error: Note content cannot be empty');
        process.exit(1);
      }

      try {
        const note = await createNote(content);
        const preview =
          note.content.length > 50
            ? note.content.slice(0, 50) + '...'
            : note.content;
        console.log(`Note added: "${preview}" (id: ${shortId(note.id)})`);
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exit(1);
      }
    });
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    // If stdin is a TTY (no pipe), resolve empty
    if (process.stdin.isTTY) {
      resolve('');
      return;
    }

    let data = '';
    process.stdin.setEncoding('utf-8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      resolve(data.trim());
    });
    // Timeout after 100ms in case nothing comes
    setTimeout(() => {
      if (!data) resolve('');
    }, 100);
  });
}
