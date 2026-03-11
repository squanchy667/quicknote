import type { Command } from 'commander';

export function registerListCommand(program: Command): void {
  program
    .command('list')
    .description('List all notes')
    .action(() => {
      console.log('not implemented yet');
    });
}
