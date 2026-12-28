#!/usr/bin/env python3
"""
Read-only Firestore backup script for JASHNIKA EVENTS (run in Google Cloud Shell).
Exports all app collections + nested tiers/messages to a timestamped JSON file under backups/
(which is already excluded by .gitignore). Never modifies or deletes any Firestore data.

Usage in Cloud Shell:
  python3 scripts/backup-firestore.py
"""
import datetime
import json
import os
import subprocess
import urllib.error
import urllib.parse
import urllib.request

PROJECT = os.environ.get("FIREBASE_PROJECT_ID", "halogen-return-14flp")
DB = os.environ.get("FIRESTORE_DATABASE_ID", "ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05")
BASE = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/{DB}/documents"

TOP_COLLECTIONS = [
    "events",
    "bookings",
    "consents",
    "queries",
    "users",
    "staff",
    "auditLogs",
    "policies",
    "policyVersions",
    "siteConfig",
    "accountRequests",
    "meta",
]


def get_token() -> str:
    return subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()


def fetch_collection(token: str, path: str) -> list:
    docs = []
    page_token = ""
    while True:
        params = {"pageSize": "300"}
        if page_token:
            params["pageToken"] = page_token
        url = f"{BASE}/{path}?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
        try:
            with urllib.request.urlopen(req) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return docs
            raise RuntimeError(f"HTTP {e.code} reading {path}: {e.read().decode('utf-8', errors='replace')[:300]}")
        docs.extend(data.get("documents", []))
        page_token = data.get("nextPageToken", "")
        if not page_token:
            break
    return docs


def main() -> None:
    token = get_token()
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%SZ")
    out_dir = os.path.join(os.getcwd(), "backups")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"jashnika-firestore-backup-{stamp}.json")

    export = {
        "projectId": PROJECT,
        "databaseId": DB,
        "exportedAtUtc": stamp,
        "collections": {},
        "subcollections": {},
    }

    for col in TOP_COLLECTIONS:
        docs = fetch_collection(token, col)
        export["collections"][col] = docs
        print(f"Exported {col}: {len(docs)} docs")

        if col == "events":
            for d in docs:
                ev_id = d["name"].split("/")[-1]
                tiers = fetch_collection(token, f"events/{ev_id}/tiers")
                if tiers:
                    export["subcollections"][f"events/{ev_id}/tiers"] = tiers
        elif col == "queries":
            for d in docs:
                q_id = d["name"].split("/")[-1]
                msgs = fetch_collection(token, f"queries/{q_id}/messages")
                if msgs:
                    export["subcollections"][f"queries/{q_id}/messages"] = msgs

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(export, fh, indent=2)
    print(f"\nDONE! Saved backup to: {out_path}")
    print("Tip: Keep backups private (never commit to Git — backups/ is in .gitignore).")


if __name__ == "__main__":
    main()
