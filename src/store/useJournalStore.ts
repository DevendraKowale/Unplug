import { create } from 'zustand';
import { storage } from '@/services/storage';

export interface JournalEntry {
  id:        string;
  content:   string;
  mood:      1 | 2 | 3 | 4 | 5;
  createdAt: string; // ISO string
}

interface JournalState {
  entries: JournalEntry[];
  addEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  deleteEntry: (id: string) => void;
  _loadFromStorage: () => void;
}

const STORAGE_KEY = 'journal_entries';

export const useJournalStore = create<JournalState>((set, get) => ({
  entries: [],

  _loadFromStorage: () => {
    const raw = storage.getString(STORAGE_KEY);
    if (raw) {
      try { set({ entries: JSON.parse(raw) }); } catch { /* ignore */ }
    }
  },

  addEntry: ({ content, mood }) => {
    const entry: JournalEntry = {
      id:        Date.now().toString(),
      content,
      mood,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...get().entries];
    storage.set(STORAGE_KEY, JSON.stringify(next));
    set({ entries: next });
  },

  deleteEntry: (id) => {
    const next = get().entries.filter((e) => e.id !== id);
    storage.set(STORAGE_KEY, JSON.stringify(next));
    set({ entries: next });
  },
}));
