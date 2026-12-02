import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { decrypt, encrypt } from './crypto.js';
import { badRequest, notFound } from './http.js';

const TYPES = {
  pdf: { mime: 'application/pdf', matches: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  jpg: { mime: 'image/jpeg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
};
const detect = (buffer) => Object.keys(TYPES).find((ext) => TYPES[ext].matches(buffer));

export const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 40, fieldSize: 20_000, parts: 45 },
}).single('file');

/** Type comes from the bytes and the name is ours: client filenames and content types are never used. */
export async function storeUpload(file, kind, allowed = ['pdf', 'jpg']) {
  if (!file?.buffer?.length) throw badRequest('File is required.');
  const ext = detect(file.buffer);
  if (!allowed.includes(ext)) throw badRequest(`Invalid file. Allowed types: ${allowed.join(', ').toUpperCase()}.`);
  const dir = path.join(config.uploadDir, kind);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, name), encrypt(file.buffer, name), { mode: 0o600, flag: 'wx' });
  return `${kind}/${name}`;
}

export const discardUpload = (stored) => fs.rm(path.join(config.uploadDir, stored), { force: true });

/** basename() means a stored path, old or new, can only ever resolve inside the configured folders. */
export async function sendStored(res, stored, kind) {
  const name = path.basename((stored ?? '').replaceAll('\\', '/'));
  if (!name) throw notFound('This record has no document.');
  for (const dir of [path.join(config.uploadDir, kind), ...config.legacyUploadDirs]) {
    const raw = await fs.readFile(path.join(dir, name)).catch(() => null);
    if (!raw) continue;
    const buffer = decrypt(raw, name);
    const ext = detect(buffer);
    if (!ext) throw notFound('Document is not viewable.');
    res.set({
      'Content-Type': TYPES[ext].mime,
      'Content-Disposition': `inline; filename="medvault-document.${ext}"`,
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; object-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    });
    return res.send(buffer);
  }
  throw notFound('Document not found.');
}

/** Clients get an authorised URL, never a disk path. */
export const fileUrl = (kind, id, stored) => {
  if (!stored) return null;
  const ext = path.extname(stored).toLowerCase() === '.pdf' ? 'pdf' : 'jpg';
  return `/api/files/${kind}/${id}/document.${ext}`;
};
