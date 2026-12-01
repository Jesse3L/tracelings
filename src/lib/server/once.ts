// "Do this only once" markers in the private Vercel Blob store (env BLOB_READ_WRITE_TOKEN, same store as the program).
// Used to spend sign-in link nonces and to send each billing alert once. A marker never holds an email address.
import { put, head } from '@vercel/blob';

const env = (k: string): string | undefined => ((import.meta.env ?? {}) as Record<string, string | undefined>)[k] ?? process.env[k];
const memory = new Set<string>();

/** 'first' the first time a key is claimed, 'seen' after that, 'unavailable' when the store can't be reached. */
export async function claimOnce(key: string): Promise<'first' | 'seen' | 'unavailable'> {
  const path = `once/${key.replace(/[^a-zA-Z0-9/_-]/g, '_')}.json`;
  if (!env('BLOB_READ_WRITE_TOKEN')) {
    if (env('VERCEL_ENV') === 'production') return 'unavailable';
    if (memory.has(path)) return 'seen';
    memory.add(path);
    return 'first';
  }
  try {
    await put(path, JSON.stringify({ at: new Date().toISOString() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false });
    return 'first';
  } catch {
    try { await head(path); return 'seen'; } catch { return 'unavailable'; }
  }
}
