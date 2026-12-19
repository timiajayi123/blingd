import optimizedMedia from './blingd-optimized-media-map.json';
import copiedMedia from './blingd-media-map.json';

export const getImageUrl = (fileId: string) => {
  if (!fileId) return '/placeholder.svg';

  const value = String(fileId).replace(/[`'"]/g, '').trim();
  if (!value) return '/placeholder.svg';

  // Serve immutable, pre-optimized catalogue copies without a proxy execution.
  try {
    const url = new URL(value);
    const endpoint = new URL(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1');
    const match = url.pathname.match(/^\/v1\/storage\/buckets\/blingd_media\/files\/([^/]+)\/view$/);
    if (url.origin === endpoint.origin && match) {
      const optimized = (optimizedMedia as Record<string, string>)[match[1]];
      if (optimized) return optimized;
    }
  } catch { /* Relative paths and legacy IDs are handled below. */ }

  if (process.env.NEXT_PUBLIC_MEDIA_PROVIDER === 'appwrite') {
    try {
      const url = new URL(value);
      const copied = (copiedMedia as Record<string, string>)[url.href];
      if (copied) {
        const id = new URL(copied).pathname.match(/\/files\/([^/]+)\/view$/)?.[1];
        return (id && (optimizedMedia as Record<string, string>)[id]) || copied;
      }
      const endpoint = new URL(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1');
      // Our public catalogue bucket needs no proxy or paid image transform.
      if (url.origin === endpoint.origin && url.pathname.startsWith('/v1/storage/buckets/blingd_media/files/') && url.pathname.endsWith('/view')) return value;
    } catch { /* A legacy file ID or relative path follows the proxy below. */ }
  }

  // Appwrite view URLs can fail in the browser when the bucket is private. Route
  // them through our server proxy, exactly like products that store only a file ID.
  const appwriteFileMatch = value.match(/\/storage\/buckets\/[^/]+\/files\/([^/?]+)\/(?:view|preview|download)/i);
  if (appwriteFileMatch?.[1]) return `/api/image/${encodeURIComponent(appwriteFileMatch[1])}`;

  if (value.startsWith('http') || value.startsWith('/') || value.startsWith('data:')) return value;

  return `/api/image/${encodeURIComponent(value)}`;
};
