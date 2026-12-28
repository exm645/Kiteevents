#!/usr/bin/env node
/**
 * Sets Firebase Auth Admin/Owner custom claims ({ admin: true, role: 'owner' })
 * via the official Identity Toolkit v1 REST API without downloading service-account JSON keys.
 *
 * Run inside the DESTINATION project's Google Cloud Shell (signed in as project Owner):
 *   ACCESS_TOKEN="$(gcloud auth print-access-token)" node scripts/set-admin-claim.mjs \
 *     --project NEW_PROJECT_ID \
 *     --email you@example.com
 *
 * Security invariants:
 * - Never prints, stores, or logs ACCESS_TOKEN.
 * - Requires the target email to already have signed into the website once via Google Sign-In.
 * - Does not remove existing custom claims; merges admin: true and role: 'owner'.
 */

function parseArgs(argv) {
  const opts = {};
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--') && i + 1 < argv.length) {
      opts[arg.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return opts;
}

async function main() {
  const { project, email } = parseArgs(process.argv);
  const token = process.env.ACCESS_TOKEN;
  if (!token) {
    throw new Error('Missing ACCESS_TOKEN env var. Run in Google Cloud Shell with ACCESS_TOKEN="$(gcloud auth print-access-token)".');
  }
  if (!project || !email) {
    throw new Error('Required flags: --project <NEW_PROJECT_ID> --email <admin-google-email>');
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-Goog-User-Project': project,
  };

  // 1. Lookup existing Firebase Auth user by email
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(project)}/accounts:lookup`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: [email.trim()] }),
    }
  );
  if (!lookupRes.ok) {
    const txt = await lookupRes.text();
    throw new Error(`accounts:lookup failed (${lookupRes.status}): ${txt.slice(0, 300)}`);
  }
  const lookupJson = await lookupRes.json();
  const user = Array.isArray(lookupJson.users) ? lookupJson.users[0] : null;
  if (!user || !user.localId) {
    throw new Error(
      `No Firebase Auth user found for ${email} in project ${project}. Open the website, sign in once with Google using ${email}, then re-run this script.`
    );
  }

  // 2. Merge custom claims safely
  let existingClaims = {};
  if (user.customAttributes) {
    try {
      existingClaims = JSON.parse(user.customAttributes);
    } catch {
      existingClaims = {};
    }
  }
  const nextClaims = { ...existingClaims, admin: true, role: 'owner' };

  const updateRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(project)}/accounts:update`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        localId: user.localId,
        customAttributes: JSON.stringify(nextClaims),
      }),
    }
  );
  if (!updateRes.ok) {
    const txt = await updateRes.text();
    throw new Error(`accounts:update failed (${updateRes.status}): ${txt.slice(0, 300)}`);
  }

  console.log(`Success! Set custom claims { admin: true, role: 'owner' } for ${user.email} (UID: ${user.localId}) in ${project}.`);
  console.log('Now sign out and sign back in on the website to refresh the ID token.');
}

main().catch((err) => {
  console.error('Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
