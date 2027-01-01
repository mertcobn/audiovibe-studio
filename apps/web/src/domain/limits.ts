import type { Category } from './catalog'

/**
 * Bir projede/çalışmada kategori başına en fazla cihaz (Mert, 8 Aralık 2026).
 * Türe özel sınırlar katalogda (`maxPerWorkspace`): her Rio modelinden 3, splitter 4, band 1.
 * Hoparlör/wedge için sınır henüz yok; sonra bakılacak.
 */
export const CATEGORY_LIMITS: Partial<Record<Category, number>> = {
  // FOH, MON, REC (Mert, 26 Aralık 2026)
  mixer: 3,
  // CL5 en fazla 8 I/O cihazının head amp'ini yönetir (REMOTE HA ASSIGN #1-#8, CL RM p.234).
  stagebox: 8,
  // IEM ve Tonmeister IEM birlikte (Mert, 13 Aralık 2026: wedge ve IEM yarıya)
  iem: 8,
}

export const MAX_LABEL_LENGTH = 40

/** Proje notu: hesaptaki sınırla aynı (supabase 0001, `notes` 20 000 karakter); uzunu hesaba yazılamazdı. */
export const NOTES_MAX = 20000
