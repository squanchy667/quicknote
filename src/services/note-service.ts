import { v4 as uuidv4 } from 'uuid';
import type { Note } from '../types.js';
import * as storage from '../storage/index.js';

export interface ListOptions {
  limit?: number;
  tag?: string;
  sort?: 'date' | 'alpha';
  json?: boolean;
}

/** Extract #hashtags from content */
export function extractTags(content: string): string[] {
  const matches = content.match(/#[\w-]+/g);
  if (!matches) return [];
  // Remove the # prefix and deduplicate
  return [...new Set(matches.map((t) => t.slice(1).toLowerCase()))];
}

/** Generate a short ID (first 8 chars of UUID) */
export function shortId(id: string): string {
  return id.slice(0, 8);
}

/** Format relative time */
export function relativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  if (diffHour < 24) return `${diffHour} hour${diffHour === 1 ? '' : 's'} ago`;
  if (diffDay === 1) return 'yesterday';
  if (diffDay < 30) return `${diffDay} days ago`;
  return date.toLocaleDateString();
}

export async function createNote(content: string): Promise<Note> {
  if (!content || !content.trim()) {
    throw new Error('Note content cannot be empty');
  }

  const trimmed = content.trim();
  const tags = extractTags(trimmed);
  const now = new Date().toISOString();

  const note: Note = {
    id: uuidv4(),
    content: trimmed,
    tags,
    createdAt: now,
    updatedAt: now,
  };

  await storage.addNote(note);
  return note;
}

export async function listNotes(options: ListOptions = {}): Promise<Note[]> {
  let notes = await storage.getAllNotes();

  // Filter by tag
  if (options.tag) {
    const tag = options.tag.toLowerCase().replace(/^#/, '');
    notes = notes.filter((n) => n.tags.includes(tag));
  }

  // Sort
  const sortBy = options.sort || 'date';
  if (sortBy === 'date') {
    notes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sortBy === 'alpha') {
    notes.sort((a, b) => a.content.localeCompare(b.content));
  }

  // Limit
  if (options.limit && options.limit > 0) {
    notes = notes.slice(0, options.limit);
  }

  return notes;
}

export async function searchNotes(
  query: string,
  options: { tagOnly?: boolean } = {}
): Promise<Note[]> {
  const notes = await storage.getAllNotes();
  const lowerQuery = query.toLowerCase();

  return notes.filter((note) => {
    if (options.tagOnly) {
      return note.tags.some((tag) => tag.toLowerCase().includes(lowerQuery));
    }
    return (
      note.content.toLowerCase().includes(lowerQuery) ||
      note.tags.some((tag) => tag.toLowerCase().includes(lowerQuery))
    );
  });
}

export async function deleteNoteById(id: string): Promise<Note | undefined> {
  // Support partial ID matching
  const notes = await storage.getAllNotes();
  const match = notes.find((n) => n.id === id || n.id.startsWith(id));

  if (!match) return undefined;

  await storage.deleteNote(match.id);
  return match;
}

export async function getNoteById(id: string): Promise<Note | undefined> {
  const notes = await storage.getAllNotes();
  return notes.find((n) => n.id === id || n.id.startsWith(id));
}
