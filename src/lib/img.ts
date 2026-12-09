/** Verkleinert Bilder aus dem Medienspeicher (Vercel Blob) über den Bildoptimierer von Next. Andere Adressen bleiben unverändert. */
export const optImg = (url: string, w: 256 | 384 | 640 | 828 | 1080): string =>
  /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i.test(url) ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url;
