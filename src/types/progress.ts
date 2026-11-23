export interface QuranBookmark {
  surah: number;
  ayah: number;
  createdAt: string;
}

export interface Progress {
  schemaVersion: 2;
  tasbih: {
    current: Record<string, number>;
    daily: Record<string, number>;
  };
  adhkar: Record<string, Record<string, Record<string, number>>>;
  newtab: {
    verseDate: string | null;
    verseOffset: number;
  };
  quran: {
    lastRead: { surah: number; ayah: number } | null;
    bookmarks: QuranBookmark[];
  };
  streaks: {
    current: number;
    best: number;
    lastDate: string | null;
  };
  migration?: {
    from: 1;
    at: string;
    backup?: unknown;
  };
}
