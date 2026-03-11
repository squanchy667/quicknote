import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setStoragePath, resetStoragePath } from '../src/storage/index.js';
import {
  createNote,
  listNotes,
  searchNotes,
  deleteNoteById,
  getNoteById,
  extractTags,
  shortId,
  relativeTime,
} from '../src/services/note-service.js';

describe('Note Service', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'quicknote-svc-'));
    setStoragePath(tempDir);
  });

  afterEach(async () => {
    resetStoragePath();
    await rm(tempDir, { recursive: true, force: true });
  });

  describe('extractTags', () => {
    it('should extract hashtags from content', () => {
      expect(extractTags('Hello #world #test')).toEqual(['world', 'test']);
    });

    it('should return empty array for no tags', () => {
      expect(extractTags('No tags here')).toEqual([]);
    });

    it('should deduplicate tags', () => {
      expect(extractTags('#work #WORK #Work')).toEqual(['work']);
    });

    it('should handle tags with hyphens', () => {
      expect(extractTags('#my-tag #another-one')).toEqual(['my-tag', 'another-one']);
    });
  });

  describe('shortId', () => {
    it('should return first 8 characters', () => {
      expect(shortId('abcdefgh-1234-5678')).toBe('abcdefgh');
    });
  });

  describe('relativeTime', () => {
    it('should return "just now" for recent times', () => {
      const now = new Date().toISOString();
      expect(relativeTime(now)).toBe('just now');
    });

    it('should return minutes ago', () => {
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      expect(relativeTime(fiveMinAgo)).toBe('5 minutes ago');
    });

    it('should return "1 minute ago" (singular)', () => {
      const oneMinAgo = new Date(Date.now() - 60 * 1000).toISOString();
      expect(relativeTime(oneMinAgo)).toBe('1 minute ago');
    });

    it('should return hours ago', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      expect(relativeTime(twoHoursAgo)).toBe('2 hours ago');
    });

    it('should return "yesterday"', () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      expect(relativeTime(yesterday)).toBe('yesterday');
    });

    it('should return "N days ago"', () => {
      const fiveDays = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
      expect(relativeTime(fiveDays)).toBe('5 days ago');
    });
  });

  describe('createNote', () => {
    it('should create a note with extracted tags', async () => {
      const note = await createNote('Meeting notes #work #important');
      expect(note.content).toBe('Meeting notes #work #important');
      expect(note.tags).toEqual(['work', 'important']);
      expect(note.id).toBeTruthy();
      expect(note.createdAt).toBeTruthy();
    });

    it('should throw on empty content', async () => {
      await expect(createNote('')).rejects.toThrow('Note content cannot be empty');
    });

    it('should throw on whitespace-only content', async () => {
      await expect(createNote('   ')).rejects.toThrow('Note content cannot be empty');
    });

    it('should trim content', async () => {
      const note = await createNote('  trimmed content  ');
      expect(note.content).toBe('trimmed content');
    });
  });

  describe('listNotes', () => {
    it('should return empty array when no notes exist', async () => {
      const notes = await listNotes();
      expect(notes).toEqual([]);
    });

    it('should list all notes sorted by date descending', async () => {
      // Create notes with explicit time gaps to ensure sort order
      await createNote('First note');
      // Small delay to ensure different timestamps
      await new Promise((r) => setTimeout(r, 10));
      await createNote('Second note');
      await new Promise((r) => setTimeout(r, 10));
      await createNote('Third note');

      const notes = await listNotes();
      expect(notes).toHaveLength(3);
      // Most recent first
      expect(notes[0].content).toBe('Third note');
    });

    it('should filter by tag', async () => {
      await createNote('Work stuff #work');
      await createNote('Personal stuff #personal');
      await createNote('More work #work');

      const notes = await listNotes({ tag: 'work' });
      expect(notes).toHaveLength(2);
      notes.forEach((n) => expect(n.tags).toContain('work'));
    });

    it('should limit results', async () => {
      await createNote('Note 1');
      await createNote('Note 2');
      await createNote('Note 3');

      const notes = await listNotes({ limit: 2 });
      expect(notes).toHaveLength(2);
    });

    it('should sort alphabetically', async () => {
      await createNote('Banana');
      await createNote('Apple');
      await createNote('Cherry');

      const notes = await listNotes({ sort: 'alpha' });
      expect(notes[0].content).toBe('Apple');
      expect(notes[1].content).toBe('Banana');
      expect(notes[2].content).toBe('Cherry');
    });
  });

  describe('searchNotes', () => {
    it('should search case-insensitively', async () => {
      await createNote('Meeting with BOSS');
      await createNote('meeting notes');
      await createNote('Unrelated stuff');

      const results = await searchNotes('meeting');
      expect(results).toHaveLength(2);
    });

    it('should search in tags', async () => {
      await createNote('Something #important');
      await createNote('Other thing');

      const results = await searchNotes('important');
      expect(results).toHaveLength(1);
    });

    it('should search tags only when tagOnly is set', async () => {
      await createNote('Important stuff');
      await createNote('Not important #important');

      const results = await searchNotes('important', { tagOnly: true });
      expect(results).toHaveLength(1);
      expect(results[0].tags).toContain('important');
    });

    it('should return empty array for no matches', async () => {
      await createNote('Hello world');
      const results = await searchNotes('nonexistent');
      expect(results).toEqual([]);
    });
  });

  describe('deleteNoteById', () => {
    it('should delete by full ID', async () => {
      const note = await createNote('To be deleted');
      const deleted = await deleteNoteById(note.id);

      expect(deleted).toBeTruthy();
      expect(deleted!.id).toBe(note.id);

      const remaining = await listNotes();
      expect(remaining).toHaveLength(0);
    });

    it('should delete by partial ID', async () => {
      const note = await createNote('Partial delete');
      const partial = note.id.slice(0, 8);
      const deleted = await deleteNoteById(partial);

      expect(deleted).toBeTruthy();
    });

    it('should return undefined for non-existent ID', async () => {
      const result = await deleteNoteById('nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('getNoteById', () => {
    it('should find by partial ID', async () => {
      const note = await createNote('Find me');
      const found = await getNoteById(note.id.slice(0, 8));
      expect(found).toBeTruthy();
      expect(found!.content).toBe('Find me');
    });
  });
});
