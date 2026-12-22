import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const DEFAULT_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "employee-documents",
);

const WORKFORCE_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "workforce-attachments",
);

const HIRING_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "hiring-files",
);

export function documentStorageRoot() {
  return DEFAULT_STORAGE_ROOT;
}

export function workforceStorageRoot() {
  return WORKFORCE_STORAGE_ROOT;
}

export function hiringStorageRoot() {
  return HIRING_STORAGE_ROOT;
}

export function isAllowedDocumentMime(mimeType: string) {
  return ALLOWED_MIME_TYPES.has(mimeType);
}

async function savePrivateFile(
  root: string,
  ownerId: string,
  fileName: string,
  bytes: Buffer,
) {
  await mkdir(root, { recursive: true });
  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_");
  const storageKey = `${ownerId}/${randomUUID()}-${safeName}`;
  const fullPath = path.join(/*turbopackIgnore: true*/ root, storageKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
  return storageKey;
}

async function readPrivateFile(root: string, storageKey: string) {
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new Error("Invalid document key.");
  }
  const fullPath = path.join(/*turbopackIgnore: true*/ root, storageKey);
  return readFile(/*turbopackIgnore: true*/ fullPath);
}

export async function savePrivateDocument(input: {
  employeeId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    documentStorageRoot(),
    input.employeeId,
    input.fileName,
    input.bytes,
  );
}

export async function readPrivateDocument(storageKey: string) {
  return readPrivateFile(documentStorageRoot(), storageKey);
}

export async function saveWorkforceAttachment(input: {
  employeeId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    workforceStorageRoot(),
    input.employeeId,
    input.fileName,
    input.bytes,
  );
}

export async function readWorkforceAttachment(storageKey: string) {
  return readPrivateFile(workforceStorageRoot(), storageKey);
}

export async function saveHiringFile(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    hiringStorageRoot(),
    input.ownerId,
    input.fileName,
    input.bytes,
  );
}

export async function readHiringFile(storageKey: string) {
  return readPrivateFile(hiringStorageRoot(), storageKey);
}
