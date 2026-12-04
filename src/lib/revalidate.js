import { revalidatePath } from 'next/cache';
import { clearCache } from '@/lib/cache';

/**
 * Bust cached storefront pages, layouts, and in-memory API caches immediately after CMS mutations.
 */
export function revalidateStorefront() {
  clearCache();
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/whats-new');
  revalidatePath('/trending');
  revalidatePath('/recommended');
}
