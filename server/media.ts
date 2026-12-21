import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureSupabaseMediaBucket,
  getSupabaseAdminClient,
  probeSupabaseStatus,
  SUPABASE_MEDIA_BUCKET,
  withRetry,
} from './supabase.js';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export type MediaKind = 'image' | 'video';

interface DetectedMediaSpec {
  mediaType: MediaKind;
  mimeType: string;
  ext: string;
}

const ALLOWED_MIME_SPECS: Record<string, { mediaType: MediaKind; ext: string }> = {
  'image/jpeg': { mediaType: 'image', ext: 'jpg' },
  'image/jpg': { mediaType: 'image', ext: 'jpg' },
  'image/pjpeg': { mediaType: 'image', ext: 'jpg' },
  'image/png': { mediaType: 'image', ext: 'png' },
  'image/webp': { mediaType: 'image', ext: 'webp' },
  'image/gif': { mediaType: 'image', ext: 'gif' },
  'video/mp4': { mediaType: 'video', ext: 'mp4' },
  'video/webm': { mediaType: 'video', ext: 'webm' },
  'video/quicktime': { mediaType: 'video', ext: 'mov' },
};

export const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

export function ensureLocalUploadDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function detectMediaSignature(buffer: Buffer, declaredMime?: string): DetectedMediaSpec | null {
  if (!buffer || buffer.byteLength < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mediaType: 'image', mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mediaType: 'image', mimeType: 'image/png', ext: 'png' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mediaType: 'image', mimeType: 'image/webp', ext: 'webp' };
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { mediaType: 'image', mimeType: 'image/gif', ext: 'gif' };
  }

  // WebM / Matroska: 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return { mediaType: 'video', mimeType: 'video/webm', ext: 'webm' };
  }

  // ISO Base Media (MP4 / QuickTime MOV): 'ftyp' at offset 4
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'qt  ' || declaredMime === 'video/quicktime') {
      return { mediaType: 'video', mimeType: 'video/quicktime', ext: 'mov' };
    }
    return { mediaType: 'video', mimeType: 'video/mp4', ext: 'mp4' };
  }

  return null;
}

export function validateMediaBuffer(
  buffer: Buffer,
  declaredMime?: string,
  allowedKind?: MediaKind,
): DetectedMediaSpec {
  const rawDeclared = (declaredMime || '').toLowerCase().trim();
  const normalizedDeclared =
    rawDeclared === 'image/jpg' || rawDeclared === 'image/pjpeg'
      ? 'image/jpeg'
      : rawDeclared === 'image/x-png'
        ? 'image/png'
        : rawDeclared;
  if (normalizedDeclared && !ALLOWED_MIME_SPECS[normalizedDeclared]) {
    throw new Error(
      'Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, MP4, WebM, MOV.',
    );
  }

  const detected = detectMediaSignature(buffer, normalizedDeclared);
  if (!detected) {
    throw new Error(
      'File signature could not be verified as a valid image or video. Upload a genuine JPEG, PNG, WebP, GIF, MP4, WebM, or MOV file.',
    );
  }

  if (normalizedDeclared && ALLOWED_MIME_SPECS[normalizedDeclared].mediaType !== detected.mediaType) {
    throw new Error('File content does not match the declared file type.');
  }

  if (allowedKind && detected.mediaType !== allowedKind) {
    throw new Error(
      allowedKind === 'image'
        ? 'Please upload an image file (JPEG, PNG, WebP, or GIF).'
        : 'Please upload a video file (MP4, WebM, or MOV).',
    );
  }

  const limit = detected.mediaType === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (buffer.byteLength > limit) {
    throw new Error(
      detected.mediaType === 'video'
        ? 'Video file exceeds the 50 MB upload limit.'
        : 'Image file exceeds the 10 MB upload limit.',
    );
  }

  return detected;
}

export function parseDataUrlToBuffer(
  dataUrl: string,
  allowedKind?: MediaKind,
): { buffer: Buffer; spec: DetectedMediaSpec } {
  const match = dataUrl.match(/^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid encoded upload payload.');
  }
  const declaredMime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  const spec = validateMediaBuffer(buffer, declaredMime, allowedKind);
  return { buffer, spec };
}

export function buildSafeUniqueFilename(hint: string, ext: string): string {
  const safeHint =
    hint
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'media';
  const uuid = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${safeHint}-${Date.now()}-${uuid}.${ext}`;
}

export interface StoredMediaResult {
  bucket: string;
  storagePath: string;
  publicUrl: string;
  mediaType: MediaKind;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'supabase' | 'local_fallback';
}

export async function storePersistentMediaBuffer(params: {
  buffer: Buffer;
  declaredMime?: string;
  hint: string;
  originalFilename?: string;
  allowedKind?: MediaKind;
}): Promise<StoredMediaResult> {
  const spec = validateMediaBuffer(params.buffer, params.declaredMime, params.allowedKind);
  const filename = buildSafeUniqueFilename(params.hint, spec.ext);
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const storagePath = `${spec.mediaType}s/${yyyy}/${mm}/${filename}`;

  const supabase = getSupabaseAdminClient();
  const supaProbe = supabase ? await probeSupabaseStatus() : null;
  if (supabase && supaProbe?.schemaReady) {
    await ensureSupabaseMediaBucket(supabase);
    await withRetry(async () => {
      const { error } = await supabase.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .upload(storagePath, params.buffer, {
          contentType: spec.mimeType,
          cacheControl: '31536000',
          upsert: false,
        });
      if (error) {
        throw new Error(`Supabase Storage upload failed: ${error.message}`);
      }
    }, 3);

    const { data: pubData } = supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .getPublicUrl(storagePath);

    if (!pubData?.publicUrl) {
      throw new Error('Could not resolve permanent public URL from Supabase Storage.');
    }

    return {
      bucket: SUPABASE_MEDIA_BUCKET,
      storagePath,
      publicUrl: pubData.publicUrl,
      mediaType: spec.mediaType,
      mimeType: spec.mimeType,
      sizeBytes: params.buffer.byteLength,
      storageProvider: 'supabase',
    };
  }

  // Local fallback mode when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not yet configured
  ensureLocalUploadDir();
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  const tmpFile = `${resolved}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, params.buffer);
  fs.renameSync(tmpFile, resolved);

  return {
    bucket: 'local-uploads',
    storagePath: filename,
    publicUrl: `/api/uploads/${filename}`,
    mediaType: spec.mediaType,
    mimeType: spec.mimeType,
    sizeBytes: params.buffer.byteLength,
    storageProvider: 'local_fallback',
  };
}

export async function deletePersistentMediaObject(bucket: string, storagePath: string): Promise<void> {
  if (!storagePath) return;

  if (bucket === SUPABASE_MEDIA_BUCKET) {
    const supabase = getSupabaseAdminClient();
    if (!supabase) return;
    await withRetry(async () => {
      const { error } = await supabase.storage.from(SUPABASE_MEDIA_BUCKET).remove([storagePath]);
      if (error) {
        throw new Error(`Supabase Storage delete failed: ${error.message}`);
      }
    }, 2);
    return;
  }

  // Local fallback file cleanup
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/.test(storagePath)) {
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, storagePath);
  if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}
