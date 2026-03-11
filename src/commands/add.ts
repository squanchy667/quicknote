import type { Command } from 'commander';

export function registerAddCommand(program: Command): void {
  program
    .command('add <content>')
    .description('Add a new note')
    .action((content: string) => {
      console.log('not implemented yet');
    });
}
