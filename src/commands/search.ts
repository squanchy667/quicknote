import type { Command } from 'commander';

export function registerSearchCommand(program: Command): void {
  program
    .command('search <query>')
    .description('Search notes by keyword')
    .action((query: string) => {
      console.log('not implemented yet');
    });
}
