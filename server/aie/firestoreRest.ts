import fs from 'node:fs';
import path from 'node:path';

interface AppletFirebaseConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const appletConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as AppletFirebaseConfig;

export const FIREBASE_PROJECT_ID = appletConfig.projectId;
export const FIRESTORE_DATABASE_ID =
  appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId.trim()
    ? appletConfig.firestoreDatabaseId.trim()
    : '(default)';

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9_\-]+$/;

function assertSafeSegment(segment: string, label: string): string {
  if (!segment || segment.length > 128 || !SAFE_SEGMENT_RE.test(segment)) {
    throw new Error(`Invalid ${label} segment.`);
  }
  return segment;
}

const DOC_ROOT_NAME = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
const REST_BASE_URL = `https://firestore.googleapis.com/v1/${DOC_ROOT_NAME}`;

export interface RestFirestoreDoc {
  name: string;
  updateTime?: string;
  createTime?: string;
  data: Record<string, unknown>;
}

type FsValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

export function decodeFsValue(val: FsValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFsValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return undefined;
}

export function encodeFsValue(value: unknown): FsValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { integerValue: '0' };
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((v) => encodeFsValue(v)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFsValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function encodeFsFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = encodeFsValue(v);
    }
  }
  return fields;
}

function decodeDocResponse(raw: {
  name?: string;
  fields?: Record<string, FsValue>;
  updateTime?: string;
  createTime?: string;
}): RestFirestoreDoc {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw.fields ?? {})) {
    data[k] = decodeFsValue(v);
  }
  return {
    name: raw.name ?? '',
    updateTime: raw.updateTime,
    createTime: raw.createTime,
    data,
  };
}

export class FirestoreRestError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function buildDocResourceName(segments: string[]): string {
  const safe = segments.map((s, idx) => assertSafeSegment(s, `path[${idx}]`));
  return `${DOC_ROOT_NAME}/${safe.join('/')}`;
}

export function serverTimeTransform(fieldPaths: string[]) {
  return fieldPaths.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME',
  }));
}

/**
 * Reads a single Firestore document strictly under the caller's verified Firebase ID token
 * so Firestore security rules remain 100% enforced with zero Admin IAM dependency.
 */
export async function fsGetDoc(
  idToken: string,
  segments: string[],
): Promise<RestFirestoreDoc | null> {
  const safe = segments.map((s, idx) => assertSafeSegment(s, `path[${idx}]`));
  const url = `${REST_BASE_URL}/${safe.join('/')}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new FirestoreRestError(res.status, text || `Firestore GET failed (${res.status})`);
  }
  const raw = (await res.json()) as {
    name?: string;
    fields?: Record<string, FsValue>;
    updateTime?: string;
    createTime?: string;
  };
  return decodeDocResponse(raw);
}

/**
 * Lists documents inside an owner-isolated subcollection with a strict pageSize bound.
 */
export async function fsListSubcollection(
  idToken: string,
  segments: string[],
  pageSize = 10,
): Promise<RestFirestoreDoc[]> {
  const safe = segments.map((s, idx) => assertSafeSegment(s, `path[${idx}]`));
  const bounded = Math.max(1, Math.min(30, Math.floor(pageSize)));
  const url = `${REST_BASE_URL}/${safe.join('/')}?pageSize=${bounded}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new FirestoreRestError(res.status, text || `Firestore LIST failed (${res.status})`);
  }
  const body = (await res.json()) as {
    documents?: {
      name?: string;
      fields?: Record<string, FsValue>;
      updateTime?: string;
      createTime?: string;
    }[];
  };
  return (body.documents ?? []).map((doc) => decodeDocResponse(doc));
}

export interface AtomicWriteOp {
  segments: string[];
  data: Record<string, unknown>;
  serverTimestampFields?: string[];
  updateMaskFields?: string[];
  precondition?:
    | { exists: boolean }
    | { updateTime: string };
}

/**
 * Executes an atomic Firestore REST commit (all-or-nothing batch with optimistic preconditions).
 * Used to guarantee duplicate daily challenges and double reward claims cannot occur.
 */
export async function fsAtomicCommit(
  idToken: string,
  writes: AtomicWriteOp[],
): Promise<void> {
  const commitUrl = `${REST_BASE_URL}:commit`;

  const payload = {
    writes: writes.map((w) => {
      const resourceName = buildDocResourceName(w.segments);
      const encoded = encodeFsFields(w.data);
      const base: Record<string, unknown> = {
        update: {
          name: resourceName,
          fields: encoded,
        },
      };
      if (w.updateMaskFields && w.updateMaskFields.length > 0) {
        base.updateMask = { fieldPaths: w.updateMaskFields };
      }
      if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
        base.updateTransforms = serverTimeTransform(w.serverTimestampFields);
      }
      if (w.precondition) {
        base.currentDocument = w.precondition;
      }
      return base;
    }),
  };

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new FirestoreRestError(res.status, text || `Firestore COMMIT failed (${res.status})`);
  }
}
