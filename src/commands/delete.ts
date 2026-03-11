import type { Command } from 'commander';
import { deleteNoteById, getNoteById, shortId } from '../services/note-service.js';
import { createInterface } from 'node:readline';

export function registerDeleteCommand(program: Command): void {
  program
    .command('delete <id>')
    .alias('rm')
    .description('Delete a note by ID (supports partial ID match)')
    .option('-f, --force', 'Skip confirmation prompt')
    .addHelpText(
      'after',
      `
Examples:
  $ quicknote delete a1b2c3d4
  $ quicknote delete a1b2 --force`
    )
    .action(async (id: string, options: { force?: boolean }) => {
      try {
        const note = await getNoteById(id);

        if (!note) {
          console.error(`Error: Note not found: ${id}`);
          process.exit(1);
        }

        const preview =
          note.content.length > 50
            ? note.content.slice(0, 50) + '...'
            : note.content;

        if (!options.force) {
          const confirmed = await confirm(
            `Delete note "${preview}" (${shortId(note.id)})? (y/n) `
          );
          if (!confirmed) {
            console.log('Cancelled.');
            return;
          }
        }

        const deleted = await deleteNoteById(note.id);
        if (deleted) {
          console.log(`Deleted note: ${shortId(note.id)}`);
        } else {
          console.error(`Error: Failed to delete note: ${id}`);
          process.exit(1);
        }
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exit(1);
      }
    });
}

function confirm(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}
