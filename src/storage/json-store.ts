import { readFile, writeFile, mkdir, rename, copyFile, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import type { Note } from '../types.js';

/**
 * Resolve the default storage directory.
 * Supports QUICKNOTE_HOME env var for testing / custom locations.
 */
function getDefaultDir(): string {
  return process.env.QUICKNOTE_HOME || join(homedir(), '.quicknote');
}

/** Explicitly overridden path (null = use default) */
let overrideDir: string | null = null;

function resolveDir(): string {
  return overrideDir ?? getDefaultDir();
}
function resolveNotesFile(): string {
  return join(resolveDir(), 'notes.json');
}
function resolveBackupFile(): string {
  return join(resolveDir(), 'notes.json.backup');
}

/** Override storage path (for unit tests) */
export function setStoragePath(dir: string): void {
  overrideDir = dir;
}

/** Reset to default (respects QUICKNOTE_HOME env var) */
export function resetStoragePath(): void {
  overrideDir = null;
}

/** Get current resolved paths (for test assertions) */
export function getStoragePaths() {
  return {
    storageDir: resolveDir(),
    notesFile: resolveNotesFile(),
    backupFile: resolveBackupFile(),
  };
}

async function ensureDirectory(): Promise<void> {
  const dir = resolveDir();
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
}

export async function loadNotes(): Promise<Note[]> {
  await ensureDirectory();
  const notesFile = resolveNotesFile();
  const backupFile = resolveBackupFile();

  if (!existsSync(notesFile)) {
    return [];
  }

  try {
    const data = await readFile(notesFile, 'utf-8');
    return JSON.parse(data) as Note[];
  } catch {
    // JSON parse failed — attempt backup recovery
    if (existsSync(backupFile)) {
      try {
        const backupData = await readFile(backupFile, 'utf-8');
        const notes = JSON.parse(backupData) as Note[];
        // Restore from backup
        await writeFile(notesFile, backupData, 'utf-8');
        console.error('Warning: notes.json was corrupted. Recovered from backup.');
        return notes;
      } catch {
        // Backup also corrupted
        console.error('Warning: both notes.json and backup are corrupted. Starting fresh.');
        return [];
      }
    }
    console.error('Warning: notes.json is corrupted and no backup exists. Starting fresh.');
    return [];
  }
}

export async function saveNotes(notes: Note[]): Promise<void> {
  await ensureDirectory();
  const dir = resolveDir();
  const notesFile = resolveNotesFile();
  const backupFile = resolveBackupFile();

  const data = JSON.stringify(notes, null, 2);

  // Create backup of existing file before writing
  if (existsSync(notesFile)) {
    try {
      await copyFile(notesFile, backupFile);
    } catch {
      // Backup creation failed — continue anyway
    }
  }

  // Atomic write: write to temp file then rename
  const tempFile = join(dir, `notes.${randomUUID()}.tmp`);
  try {
    await writeFile(tempFile, data, 'utf-8');
    await rename(tempFile, notesFile);
  } catch {
    // Rename failed (possibly cross-filesystem) — fall back to direct write
    try {
      await writeFile(notesFile, data, 'utf-8');
    } finally {
      // Clean up temp file if it still exists
      try {
        if (existsSync(tempFile)) {
          await unlink(tempFile);
        }
      } catch {
        // Ignore cleanup failures
      }
    }
  }
}

export async function addNote(note: Note): Promise<Note> {
  const notes = await loadNotes();
  notes.push(note);
  await saveNotes(notes);
  return note;
}

export async function getAllNotes(): Promise<Note[]> {
  return loadNotes();
}

export async function getNoteById(id: string): Promise<Note | undefined> {
  const notes = await loadNotes();
  return notes.find((n) => n.id === id);
}

export async function updateNote(
  id: string,
  updates: Partial<Omit<Note, 'id'>>
): Promise<Note | undefined> {
  const notes = await loadNotes();
  const index = notes.findIndex((n) => n.id === id);
  if (index === -1) return undefined;

  notes[index] = {
    ...notes[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await saveNotes(notes);
  return notes[index];
}

export async function deleteNote(id: string): Promise<boolean> {
  const notes = await loadNotes();
  const index = notes.findIndex((n) => n.id === id);
  if (index === -1) return false;

  notes.splice(index, 1);
  await saveNotes(notes);
  return true;
}
