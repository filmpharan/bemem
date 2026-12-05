import { del, list, put } from "@vercel/blob";

export type CoverFolder = "artist-covers" | "event-covers";

export interface UploadedCoverFile {
  url: string;
  folder: CoverFolder;
  filename: string;
  updatedAt: number;
}

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp)$/i;
const ALLOWED_COVER_PREFIXES = ["/artist-covers/", "/event-covers/"];

export class MissingBlobTokenError extends Error {
  constructor() {
    super(
      "ยังไม่ได้ตั้งค่า BLOB_READ_WRITE_TOKEN สำหรับ Vercel Blob กรุณาตั้งค่า Environment Variable ก่อนอัปโหลดรูปภาพ"
    );
    this.name = "MissingBlobTokenError";
  }
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function isVercelBlobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".public.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

export function isAllowedCoverUrl(url: string | null | undefined): boolean {
  if (!url || !isVercelBlobUrl(url)) return false;
  try {
    const parsed = new URL(url);
    return (
      ALLOWED_COVER_PREFIXES.some((prefix) =>
        parsed.pathname.startsWith(prefix)
      ) && !parsed.pathname.includes("..")
    );
  } catch {
    return false;
  }
}

export async function uploadPublicBlob(
  pathname: string,
  body: Buffer | Blob | File,
  contentType: string
): Promise<string> {
  if (!isBlobConfigured()) {
    throw new MissingBlobTokenError();
  }

  const blob = await put(pathname, body, {
    access: "public",
    contentType,
    addRandomSuffix: false,
  });

  return blob.url;
}

async function listFolderBlobs(
  folder: CoverFolder
): Promise<UploadedCoverFile[]> {
  if (!isBlobConfigured()) {
    return [];
  }

  const prefix = `${folder}/`;
  const items: UploadedCoverFile[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({ prefix, cursor, limit: 100 });
    for (const blob of page.blobs) {
      if (!IMAGE_EXT_REGEX.test(blob.pathname)) continue;
      const filename = blob.pathname.startsWith(prefix)
        ? blob.pathname.slice(prefix.length)
        : blob.pathname;
      if (!filename) continue;

      items.push({
        url: blob.url,
        folder,
        filename,
        updatedAt: blob.uploadedAt.getTime(),
      });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return items;
}

export async function listCoverBlobs(): Promise<UploadedCoverFile[]> {
  if (!isBlobConfigured()) {
    return [];
  }

  const [artistCovers, eventCovers] = await Promise.all([
    listFolderBlobs("artist-covers"),
    listFolderBlobs("event-covers"),
  ]);

  return [...artistCovers, ...eventCovers].sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
}

export async function deleteBlobUrl(
  url: string | null | undefined
): Promise<void> {
  if (!url || !isBlobConfigured() || !isVercelBlobUrl(url)) {
    return;
  }

  try {
    await del(url);
  } catch {
    // Ignore if already removed or unavailable
  }
}
