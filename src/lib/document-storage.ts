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

const FINANCE_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "finance-files",
);

const COMPANY_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "company-documents",
);

const HELPDESK_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "helpdesk-files",
);

const GENERATED_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "generated-documents",
);

const PROJECT_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "private",
  "project-files",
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

export function financeStorageRoot() {
  return FINANCE_STORAGE_ROOT;
}

export async function saveFinanceFile(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    financeStorageRoot(),
    input.ownerId,
    input.fileName,
    input.bytes,
  );
}

export async function readFinanceFile(storageKey: string) {
  return readPrivateFile(financeStorageRoot(), storageKey);
}

export function companyStorageRoot() {
  return COMPANY_STORAGE_ROOT;
}

export async function saveCompanyDocument(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    companyStorageRoot(),
    input.ownerId,
    input.fileName,
    input.bytes,
  );
}

export async function readCompanyDocument(storageKey: string) {
  return readPrivateFile(companyStorageRoot(), storageKey);
}

export function helpdeskStorageRoot() {
  return HELPDESK_STORAGE_ROOT;
}

export async function saveHelpdeskFile(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    helpdeskStorageRoot(),
    input.ownerId,
    input.fileName,
    input.bytes,
  );
}

export async function readHelpdeskFile(storageKey: string) {
  return readPrivateFile(helpdeskStorageRoot(), storageKey);
}

export function generatedStorageRoot() {
  return GENERATED_STORAGE_ROOT;
}

export async function saveGeneratedDocument(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(
    generatedStorageRoot(),
    input.ownerId,
    input.fileName,
    input.bytes,
  );
}

export async function readGeneratedDocument(storageKey: string) {
  return readPrivateFile(generatedStorageRoot(), storageKey);
}

export function projectStorageRoot() {
  return PROJECT_STORAGE_ROOT;
}

export async function saveProjectFile(input: {
  ownerId: string;
  fileName: string;
  bytes: Buffer;
}) {
  return savePrivateFile(projectStorageRoot(), input.ownerId, input.fileName, input.bytes);
}

export async function readProjectFile(storageKey: string) {
  return readPrivateFile(projectStorageRoot(), storageKey);
}
