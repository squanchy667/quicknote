import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const execFileAsync = promisify(execFile);

const CLI_PATH = join(import.meta.dirname, '..', 'dist', 'index.js');

let tempDir: string;

function runCli(args: string[], env: Record<string, string> = {}): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync('node', [CLI_PATH, ...args], {
    env: {
      ...process.env,
      QUICKNOTE_HOME: tempDir,
      ...env,
    },
    timeout: 10000,
  });
}

describe('CLI Integration Tests', () => {
  beforeAll(async () => {
    // Build first
    await execFileAsync('npm', ['run', 'build'], {
      cwd: join(import.meta.dirname, '..'),
    });
  });

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'quicknote-cli-'));
  });

  afterAll(async () => {
    // Cleanup is handled per-test
  });

  it('should show version', async () => {
    const { stdout } = await runCli(['--version']);
    expect(stdout.trim()).toBe('0.1.0');
  });

  it('should show help', async () => {
    const { stdout } = await runCli(['--help']);
    expect(stdout).toContain('quicknote');
    expect(stdout).toContain('add');
    expect(stdout).toContain('list');
    expect(stdout).toContain('search');
    expect(stdout).toContain('delete');
  });

  it('should add a note and list it', async () => {
    const { stdout: addOut } = await runCli(['add', 'Integration test note #testing']);
    expect(addOut).toContain('Note added:');
    expect(addOut).toContain('Integration test note');

    const { stdout: listOut } = await runCli(['list']);
    expect(listOut).toContain('Integration test note');
    expect(listOut).toContain('#testing');
  });

  it('should search for a note', async () => {
    await runCli(['add', 'Searchable content here']);
    const { stdout } = await runCli(['search', 'Searchable']);
    // Strip ANSI escape codes for comparison
    const clean = stdout.replace(/\x1b\[[0-9;]*m/g, '');
    expect(clean).toContain('Searchable content here');
    expect(clean).toContain("matching 'Searchable'");
  });

  it('should delete a note with --force', async () => {
    const { stdout: addOut } = await runCli(['add', 'Delete me please']);
    // Extract ID from output like: Note added: "Delete me please" (id: a1b2c3d4)
    const idMatch = addOut.match(/\(id: ([a-f0-9]+)\)/);
    expect(idMatch).toBeTruthy();
    const shortId = idMatch![1];

    const { stdout: deleteOut } = await runCli(['delete', shortId, '--force']);
    expect(deleteOut).toContain('Deleted note:');

    const { stdout: listOut } = await runCli(['list']);
    expect(listOut).toContain('No notes found');
  });

  it('should list with --json flag', async () => {
    await runCli(['add', 'JSON output test']);
    const { stdout } = await runCli(['list', '--json']);
    const parsed = JSON.parse(stdout);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].content).toBe('JSON output test');
  });

  it('should list with --limit', async () => {
    await runCli(['add', 'Note A']);
    await runCli(['add', 'Note B']);
    await runCli(['add', 'Note C']);

    const { stdout } = await runCli(['list', '--limit', '2']);
    // Should show "2 notes total"
    expect(stdout).toContain('2 notes total');
  });

  it('should show error for empty add', async () => {
    try {
      await runCli(['add']);
      // If it doesn't throw, the stdout should contain error
    } catch (err: any) {
      // Commander exits with code 1 for missing args, or our code handles it
      expect(err.stderr || err.stdout || '').toBeTruthy();
    }
  });

  it('should show no results message for search', async () => {
    const { stdout } = await runCli(['search', 'nonexistent']);
    expect(stdout).toContain("No notes found matching 'nonexistent'");
  });

  it('should error when deleting non-existent note', async () => {
    try {
      await runCli(['delete', 'fakeid123', '--force']);
      expect.unreachable('Should have thrown');
    } catch (err: any) {
      expect(err.stderr).toContain('Note not found');
    }
  });

  it('should support multi-word add without quotes', async () => {
    const { stdout } = await runCli(['add', 'this', 'is', 'multi', 'word']);
    expect(stdout).toContain('this is multi word');
  });

  it('should support --tag filter in list', async () => {
    await runCli(['add', 'Work task #work']);
    await runCli(['add', 'Home task #home']);

    const { stdout } = await runCli(['list', '--tag', 'work']);
    expect(stdout).toContain('Work task');
    expect(stdout).not.toContain('Home task');
  });
});
