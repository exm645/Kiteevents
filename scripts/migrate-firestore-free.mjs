#!/usr/bin/env node
/**
 * Free-tier (no Cloud Billing / no GCS bucket) lossless Firestore backup & restore utility.
 *
 * Uses the official Firestore v1 REST API with an ephemeral OAuth access token supplied
 * via the ACCESS_TOKEN environment variable (for example, inside Google Cloud Shell:
 *   ACCESS_TOKEN="$(gcloud auth print-access-token)" node scripts/migrate-firestore-free.mjs export ...
 * ).
 *
 * Security invariants:
 * - Never prints, stores, or logs ACCESS_TOKEN.
 * - Preserves exact Firestore typed fields (timestampValue, integerValue, doubleValue, etc.).
 * - Refuses to write backup files outside gitignored paths without explicit --out path.
 * - Refuses to import/overwrite unless --confirm is explicitly passed.
 *
 * Usage:
 *   Export:
 *     ACCESS_TOKEN="..." node scripts/migrate-firestore-free.mjs export \
 *       --project halogen-return-14flp \
 *       --database ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05 \
 *       --out backups/jashnika-export.json
 *
 *   Import (dry-run by default; add --confirm to actually write):
 *     ACCESS_TOKEN="..." node scripts/migrate-firestore-free.mjs import \
 *       --project NEW_PROJECT_ID \
 *       --database "(default)" \
 *       --in backups/jashnika-export.json \
 *       [--confirm]
 */

import fs from 'node:fs';
import path from 'node:path';

const TOP_LEVEL_COLLECTIONS = [
  'users',
  'staff',
  'events',
  'bookings',
  'consents',
  'auditLogs',
  'queries',
  'policies',
  'policyVersions',
  'siteConfig',
  'accountRequests',
  'meta',
];

const SUBCOLLECTIONS_BY_PARENT = {
  events: ['tiers'],
  queries: ['messages'],
};

function parseArgs(argv) {
  const mode = argv[2];
  const opts = { confirm: false };
  for (let i = 3; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--confirm') {
      opts.confirm = true;
    } else if (arg.startsWith('--') && i + 1 < argv.length) {
      opts[arg.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return { mode, opts };
}

function getHeaders(projectId) {
  const token = process.env.ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      'Missing ACCESS_TOKEN env var. Run in Google Cloud Shell or supply a short-lived token via ACCESS_TOKEN.'
    );
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-Goog-User-Project': projectId,
  };
}

function encodeDbSegment(databaseId) {
  return databaseId === '(default)' ? '(default)' : encodeURIComponent(databaseId);
}

function baseDocsUrl(projectId, databaseId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeDbSegment(databaseId)}/documents`;
}

function relativeDocPath(fullName) {
  const marker = '/documents/';
  const idx = fullName.indexOf(marker);
  if (idx === -1) throw new Error(`Unexpected Firestore doc name: ${fullName}`);
  return fullName.slice(idx + marker.length);
}

async function listCollectionDocs(projectId, databaseId, collectionPath) {
  const headers = getHeaders(projectId);
  const docs = [];
  let pageToken = '';
  do {
    const url = new URL(`${baseDocsUrl(projectId, databaseId)}/${collectionPath}`);
    url.searchParams.set('pageSize', '300');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const res = await fetch(url, { headers });
    if (res.status === 404) return [];
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`LIST ${collectionPath} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    const json = await res.json();
    if (Array.isArray(json.documents)) {
      docs.push(...json.documents);
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function exportAll({ project, database, out }) {
  if (!project || !database || !out) {
    throw new Error('Required flags: --project <id> --database <dbId> --out <file.json>');
  }
  const records = [];
  const counts = {};

  for (const col of TOP_LEVEL_COLLECTIONS) {
    const docs = await listCollectionDocs(project, database, col);
    counts[col] = docs.length;
    for (const d of docs) {
      const rel = relativeDocPath(d.name);
      records.push({ path: rel, fields: d.fields || {} });

      const subcols = SUBCOLLECTIONS_BY_PARENT[col];
      if (subcols) {
        for (const sub of subcols) {
          const subPath = `${rel}/${sub}`;
          const subDocs = await listCollectionDocs(project, database, subPath);
          const key = `${col}/${sub}`;
          counts[key] = (counts[key] || 0) + subDocs.length;
          for (const sd of subDocs) {
            records.push({ path: relativeDocPath(sd.name), fields: sd.fields || {} });
          }
        }
      }
    }
  }

  const outPath = path.resolve(out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    sourceProject: project,
    sourceDatabase: database,
    totalDocuments: records.length,
    counts,
    documents: records,
  };
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), { mode: 0o600 });
  console.log(`Exported ${records.length} documents to ${outPath}`);
  console.log('Counts:', counts);
}

async function importAll({ project, database, in: inputFile, confirm }) {
  if (!project || !database || !inputFile) {
    throw new Error('Required flags: --project <id> --database <dbId> --in <file.json> [--confirm]');
  }
  const raw = fs.readFileSync(path.resolve(inputFile), 'utf8');
  const backup = JSON.parse(raw);
  if (!Array.isArray(backup.documents)) {
    throw new Error('Invalid backup file: missing documents array.');
  }

  console.log(
    `Loaded ${backup.documents.length} documents from ${inputFile} (source: ${backup.sourceProject}/${backup.sourceDatabase})`
  );
  console.log(`Target: ${project}/${database}`);
  console.log('Counts:', backup.counts || {});

  if (!confirm) {
    console.log('DRY RUN — no writes performed. Re-run with --confirm to import all documents.');
    return;
  }

  const headers = getHeaders(project);
  const rootPrefix = `projects/${project}/databases/${database}/documents`;
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/${encodeDbSegment(database)}/documents:commit`;

  // Commit in batches of 400 (Firestore hard limit is 500 writes/commit)
  const chunkSize = 400;
  let written = 0;
  for (let i = 0; i < backup.documents.length; i += chunkSize) {
    const slice = backup.documents.slice(i, i + chunkSize);
    const writes = slice.map((rec) => ({
      update: {
        name: `${rootPrefix}/${rec.path}`,
        fields: rec.fields || {},
      },
    }));
    const res = await fetch(commitUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ writes }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Batch commit failed (${res.status}) at offset ${i}: ${text.slice(0, 400)}`);
    }
    written += slice.length;
    console.log(`Imported ${written}/${backup.documents.length} documents...`);
  }
  console.log(`Done! Successfully imported ${written} documents into ${project}/${database}.`);
}

async function main() {
  const { mode, opts } = parseArgs(process.argv);
  if (mode === 'export') {
    await exportAll(opts);
  } else if (mode === 'import') {
    await importAll(opts);
  } else {
    throw new Error('Usage: node scripts/migrate-firestore-free.mjs <export|import> ...');
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
