import { revalidatePath, revalidateTag } from 'next/cache';
import { clearCache } from '@/lib/cache';

/**
 * Bust cached storefront pages, layouts, tagged data caches, and in-memory API caches
 * immediately after any admin CMS mutation.
 */
export function revalidateStorefront() {
  clearCache();
  try {
    revalidateTag('storefront', 'max');
  } catch {
    // Fallback for environments with single-argument revalidateTag
    try {
      revalidateTag('storefront');
    } catch {
      // Ignore outside request context
    }
  }
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/whats-new');
  revalidatePath('/trending');
  revalidatePath('/recommended');
}
