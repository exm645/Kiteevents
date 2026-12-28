# Phase 1 — Free (₹0) Hardening Setup Guide

Repository ke andar jo bhi code aur automation ban sakta tha, woh ready hai. Neeche sirf woh **4 one-time console clicks** hain jo aapke own accounts (Firebase / Cloudflare / Brevo) mein karne hote hain:

---

## 1. PR #29 / Latest `firestore.rules` Publish (Cloud Shell)
```bash
curl -fsSL https://raw.githubusercontent.com/exm645/Kiteevents/main/firestore.rules -o /tmp/firestore.rules && \
python3 - <<'PY'
import json, subprocess, urllib.request, urllib.error, sys

PROJECT = "halogen-return-14flp"
DB = "ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05"
RELEASE_NAME = f"projects/{PROJECT}/releases/cloud.firestore/{DB}"
BASE = "https://firebaserules.googleapis.com/v1"

token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
def api(method, url, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode('utf-8', errors='replace')}")

rules = open("/tmp/firestore.rules", "r", encoding="utf-8").read()
created = api("POST", f"{BASE}/projects/{PROJECT}/rulesets", {"source": {"files": [{"name": "firestore.rules", "content": rules}]}})
updated = api("PATCH", f"{BASE}/{RELEASE_NAME}", {"release": {"name": RELEASE_NAME, "rulesetName": created["name"]}})
print("SUCCESS!", created["name"].split("/")[-1], updated.get("updateTime"))
PY
```

## 2. Firebase App Check (Free 10,000 checks/month)
1. **Firebase Console** → project `halogen-return-14flp` → **Build → App Check → Apps**.
2. Web app ke liye **reCAPTCHA Enterprise** select karke key create karein (allowed domains: `jashnikaevents.com`, `www.jashnikaevents.com`, `exm645.github.io`).
3. **Site Key** copy karke Cloudflare Worker `jashnikaevent` → **Settings → Variables / Build Variables** mein set karein:
   - `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=<aapki_site_key>`
4. Ek baar redeploy hone ke baad Firebase App Check dashboard mein **Metrics** dekhein (jab valid requests dikhne lagein, tab **Firestore → Enforce** ON karein).

## 3. Authorized Domains Cleanup (Firebase Auth)
**Firebase Console → Authentication → Settings → Authorized domains** mein sirf yeh rakhein:
- `jashnikaevents.com`
- `www.jashnikaevents.com`
- `halogen-return-14flp.firebaseapp.com`
- `exm645.github.io`
- `localhost` *(optional, sirf local testing ke liye)*

## 4. Brevo Free Email Worker (300 emails/day free)
1. https://www.brevo.com par free account banayein → **Senders & IP** mein apna email verify karein → **SMTP & API → API Keys** se key banayein.
2. Deploy command (apne computer ya Cloud Shell se):
   ```bash
   cd workers/email-notifier
   npx wrangler deploy
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put FIREBASE_WEB_API_KEY
   ```
   *(Worker variables mein `SENDER_EMAIL` apna verified Brevo email set karein.)*
3. Jo Worker URL mile (`https://jashnika-email-notifier.<subdomain>.workers.dev/api/send-booking-email`), usse Cloudflare `jashnikaevent` build variables mein set karein:
   - `VITE_EMAIL_API_URL=https://jashnika-email-notifier.<subdomain>.workers.dev/api/send-booking-email`
*(Note: `BREVO_API_KEY` kabhi bhi frontend/GitHub code mein mat daalna — sirf Worker secret mein.)*

## 5. Cloudflare Free WAF / Rate Limit Rule
**Cloudflare Dashboard → `jashnikaevents.com` → Security → WAF → Rate limiting rules → Create rule**:
- Name: `Basic burst protection`
- Match: `URI Path contains "/"` (ya `/api/` jab email worker same domain par ho)
- Limit: `100 requests per 10 seconds` → Action: `Block` for `10 seconds`
- Saath hi **Security → Bots → Bot Fight Mode** ON kar dein (free plan mein included hai).

## 6. Weekly Firestore Backup (Cloud Shell)
Hafte mein ek baar Cloud Shell mein chalayein (read-only export, koi data delete nahi hota):
```bash
curl -fsSL https://raw.githubusercontent.com/exm645/Kiteevents/main/scripts/backup-firestore.py -o /tmp/backup-firestore.py && python3 /tmp/backup-firestore.py
```
`backups/jashnika-firestore-backup-YYYYMMDD-HHMMSSZ.json` file download karke Google Drive / safe jagah save kar lein.
