#!/usr/bin/env node

import { Command } from 'commander';
import { registerAddCommand } from './commands/add.js';
import { registerListCommand } from './commands/list.js';
import { registerSearchCommand } from './commands/search.js';
import { registerDeleteCommand } from './commands/delete.js';

const program = new Command();

program
  .name('quicknote')
  .description('A fast CLI tool for taking, listing, and searching notes from the terminal')
  .version('0.1.0')
  .option('-v, --verbose', 'Enable verbose output');

registerAddCommand(program);
registerListCommand(program);
registerSearchCommand(program);
registerDeleteCommand(program);

program.parse();
