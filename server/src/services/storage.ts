import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { Metadata } from 'sharp';
import { cloudinary } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/http.js';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export type ProcessedImage = {
  url: string;
  buffer: Buffer;
  mimeType: string;
  width: number;
  height: number;
};

function uploadToCloudinary(buffer: Buffer, folder: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `dermasense/${folder}`, resource_type: 'image', format: 'jpg' },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error ?? new Error('Cloudinary did not return a URL'));
          return;
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

/**
 * Validates an uploaded image with sharp, normalises it to JPEG (auto-rotated, max 1600px),
 * then stores it on Cloudinary when configured, otherwise in /server/uploads (served statically).
 */
export async function storeImage(buffer: Buffer, folder: 'scans' | 'moles'): Promise<ProcessedImage> {
  if (!buffer || buffer.length < 200) throw new ApiError(400, 'Image is empty or unreadable');

  let meta: Metadata;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw new ApiError(400, 'Could not read that image. Please upload a clear JPG, PNG or WebP photo.');
  }
  if (!meta.width || !meta.height || !meta.format) {
    throw new ApiError(400, 'Unsupported or corrupted image file');
  }

  let normalized: Buffer;
  try {
    normalized = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new ApiError(400, 'Could not process that image. Try a different JPG, PNG or WebP photo.');
  }

  const outMeta = await sharp(normalized).metadata();

  if (env.cloudinaryEnabled) {
    const url = await uploadToCloudinary(normalized, folder);
    return { url, buffer: normalized, mimeType: 'image/jpeg', width: outMeta.width ?? 0, height: outMeta.height ?? 0 };
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const filename = `${folder}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.jpg`;
  await fs.writeFile(path.join(UPLOAD_DIR, filename), normalized);
  return {
    url: `${env.serverUrl}/uploads/${filename}`,
    buffer: normalized,
    mimeType: 'image/jpeg',
    width: outMeta.width ?? 0,
    height: outMeta.height ?? 0,
  };
}
