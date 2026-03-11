import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import {
  loadNotes,
  saveNotes,
  addNote,
  getAllNotes,
  getNoteById,
  updateNote,
  deleteNote,
  setStoragePath,
  resetStoragePath,
  getStoragePaths,
} from '../src/storage/index.js';
import type { Note } from '../src/types.js';

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: overrides.id ?? 'test-id-1234-5678-abcd',
    content: overrides.content ?? 'Test note content',
    tags: overrides.tags ?? ['test'],
    createdAt: overrides.createdAt ?? '2025-01-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2025-01-01T00:00:00.000Z',
  };
}

describe('JSON Store', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'quicknote-test-'));
    setStoragePath(tempDir);
  });

  afterEach(async () => {
    resetStoragePath();
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('loadNotes', () => {
    it('should return empty array when no file exists', async () => {
      const notes = await loadNotes();
      expect(notes).toEqual([]);
    });

    it('should load notes from file', async () => {
      const testNotes = [makeNote()];
      const { notesFile } = getStoragePaths();
      await writeFile(notesFile, JSON.stringify(testNotes), 'utf-8');

      const notes = await loadNotes();
      expect(notes).toEqual(testNotes);
    });

    it('should recover from corrupted JSON using backup', async () => {
      const backupNotes = [makeNote({ content: 'backup note' })];
      const { notesFile, backupFile } = getStoragePaths();

      await writeFile(notesFile, '{invalid json!!!', 'utf-8');
      await writeFile(backupFile, JSON.stringify(backupNotes), 'utf-8');

      const notes = await loadNotes();
      expect(notes).toEqual(backupNotes);
    });

    it('should return empty array when both files are corrupted', async () => {
      const { notesFile, backupFile } = getStoragePaths();

      await writeFile(notesFile, '{invalid', 'utf-8');
      await writeFile(backupFile, '{also invalid', 'utf-8');

      const notes = await loadNotes();
      expect(notes).toEqual([]);
    });
  });

  describe('saveNotes', () => {
    it('should save notes to file', async () => {
      const testNotes = [makeNote()];
      await saveNotes(testNotes);

      const { notesFile } = getStoragePaths();
      const data = await readFile(notesFile, 'utf-8');
      expect(JSON.parse(data)).toEqual(testNotes);
    });

    it('should create backup when overwriting', async () => {
      const original = [makeNote({ content: 'original' })];
      await saveNotes(original);

      const updated = [makeNote({ content: 'updated' })];
      await saveNotes(updated);

      const { backupFile } = getStoragePaths();
      const backupData = await readFile(backupFile, 'utf-8');
      expect(JSON.parse(backupData)).toEqual(original);
    });
  });

  describe('auto-directory creation', () => {
    it('should create storage directory if it does not exist', async () => {
      const nestedDir = join(tempDir, 'nested', 'deep');
      setStoragePath(nestedDir);

      await saveNotes([makeNote()]);
      expect(existsSync(nestedDir)).toBe(true);
    });
  });

  describe('CRUD operations', () => {
    it('should add a note', async () => {
      const note = makeNote();
      const result = await addNote(note);

      expect(result).toEqual(note);
      const all = await getAllNotes();
      expect(all).toHaveLength(1);
      expect(all[0].id).toBe(note.id);
    });

    it('should get note by ID', async () => {
      const note = makeNote();
      await addNote(note);

      const found = await getNoteById(note.id);
      expect(found).toEqual(note);
    });

    it('should return undefined for non-existent ID', async () => {
      const found = await getNoteById('nonexistent');
      expect(found).toBeUndefined();
    });

    it('should update a note', async () => {
      const note = makeNote();
      await addNote(note);

      const updated = await updateNote(note.id, { content: 'Updated content' });
      expect(updated?.content).toBe('Updated content');
      expect(updated?.updatedAt).not.toBe(note.updatedAt);
    });

    it('should return undefined when updating non-existent note', async () => {
      const result = await updateNote('nonexistent', { content: 'x' });
      expect(result).toBeUndefined();
    });

    it('should delete a note', async () => {
      const note = makeNote();
      await addNote(note);

      const deleted = await deleteNote(note.id);
      expect(deleted).toBe(true);

      const all = await getAllNotes();
      expect(all).toHaveLength(0);
    });

    it('should return false when deleting non-existent note', async () => {
      const result = await deleteNote('nonexistent');
      expect(result).toBe(false);
    });

    it('should handle multiple notes', async () => {
      await addNote(makeNote({ id: 'id-1', content: 'Note 1' }));
      await addNote(makeNote({ id: 'id-2', content: 'Note 2' }));
      await addNote(makeNote({ id: 'id-3', content: 'Note 3' }));

      const all = await getAllNotes();
      expect(all).toHaveLength(3);

      await deleteNote('id-2');
      const afterDelete = await getAllNotes();
      expect(afterDelete).toHaveLength(2);
      expect(afterDelete.find((n) => n.id === 'id-2')).toBeUndefined();
    });
  });
});
