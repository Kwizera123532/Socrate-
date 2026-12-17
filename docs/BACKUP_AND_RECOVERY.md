# VYBZ NETWORK — Backup, Recovery & Persistence Runbook

This runbook covers backup, restoration, and media integrity verification for **VYBZNETWORK.COM** using **Supabase PostgreSQL** and **Supabase Storage** (`vybz-media`), as well as the local development/fallback store (`data/`).

---

## 1. Architecture Overview

| Layer | Production Backend | Local / Fallback Backend | Persistence Guarantee |
| :--- | :--- | :--- | :--- |
| Structured Data (posts, media metadata, categories, banners, creators, payouts, audit logs) | Supabase PostgreSQL (`supabase/migrations/001_vybz_schema.sql`) | Atomic JSON store (`data/vybz-network-db.json`) | Survives container redeploys, restarts, and scaling |
| Media Assets (images & videos) | Supabase Storage bucket `vybz-media` (public read, admin-only write) | `data/uploads/` served at `/api/uploads/:filename` | Permanent public URLs; expiring signed URLs rejected |
| Session Signing Secret | `SESSION_SECRET` env var (or derived from `SUPABASE_SERVICE_ROLE_KEY`) | Persisted in `data/.session-secret` (`0600`) | Admin sessions remain valid across server restarts until logout or password change |

---

## 2. Database Backups (Supabase PostgreSQL)

### 2.1 Automated Backups & Point-in-Time Recovery (PITR)
1. In the Supabase Dashboard, navigate to **Project Settings → Database → Backups**.
2. Confirm **Daily Automated Backups** are enabled (retained 7+ days on Pro plans).
3. For production traffic where losing even minutes of creator payouts, artist submissions, or admin posts is unacceptable, enable **Point-in-Time Recovery (PITR)** to restore to any second within the retention window.

### 2.2 Manual On-Demand Logical Backup (`pg_dump`)
Before running migrations, schema edits, or bulk content imports, take a compressed logical dump using the direct PostgreSQL connection string (`SUPABASE_DB_URL`):

```bash
pg_dump "$SUPABASE_DB_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --schema=public \
  --file="vybz_public_$(date -u +%Y%m%d_%H%M%SZ).dump"
```

Verify the dump archive integrity immediately:

```bash
pg_restore --list vybz_public_*.dump | head -n 40
```

### 2.3 Restoring a Logical Backup (Staging Verification First)
Always test restoration against a **staging** database or branch before touching production:

```bash
pg_restore "$STAGING_DB_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  vybz_public_YYYYMMDD_HHMMSSZ.dump
```

If restoring from Supabase PITR:
1. Open **Database → Backups → Point in Time**.
2. Select the exact UTC timestamp prior to accidental deletion or bad migration.
3. Prefer cloning/restoring to a new Supabase project first to verify rows in `section_posts`, `media_assets`, `homepage_banners`, `creator_accounts`, `payouts`, and `security_audit_logs` before swapping connection strings.

---

## 3. Media Object Backups (Supabase Storage `vybz-media`)

Database backups (`pg_dump`) protect `media_assets` metadata rows, **not** the binary image/video objects inside Supabase Storage.

### 3.1 Exporting / Mirroring `vybz-media`
Use the Supabase CLI or S3-compatible sync (via Supabase Storage S3 credentials) on a scheduled cron or CI job:

```bash
# Mirror vybz-media bucket to an encrypted archive directory or secondary S3 bucket
rclone sync supabase-s3:vybz-media s3-backup:vybz-media-backup/$(date -u +%Y-%m-%d) \
  --checksum \
  --fast-list
```

Or list/download objects via Supabase CLI / Admin API script during release snapshots so binary assets and PostgreSQL snapshots match the same timestamp.

### 3.2 Restoring Missing Objects
1. Restore missing files to `vybz-media` preserving exact `storage_path` keys (e.g., `images/2026/12/<uuid>.png` or `videos/2026/12/<uuid>.mp4`).
2. Re-verify public URLs match `media_assets.public_url` (`https://<project>.supabase.co/storage/v1/object/public/vybz-media/<storage_path>`).
3. Never delete `media_assets` or `vybz-media` objects when posts are archived or edited unless explicitly unreferenced and confirmed via `DELETE /api/admin/media/:id`.

---

## 4. Orphan & Integrity Reconciliation Checks

Run these read-only SQL diagnostics periodically or after any incident to confirm zero broken references:

```sql
-- 1. Check for published posts referencing non-public or empty image URLs
SELECT id, title, slug, section, image_url
FROM public.section_posts
WHERE status = 'published'
  AND (image_url LIKE '%/object/sign/%' OR image_url LIKE '%token=%');

-- 2. Check for active banners missing media or using expiring URLs
SELECT id, title, image_url, video_url
FROM public.homepage_banners
WHERE is_active = true
  AND (image_url LIKE '%token=%' OR COALESCE(video_url, '') LIKE '%token=%');

-- 3. List media assets not currently referenced by posts, banners, or featured creators
SELECT m.id, m.original_name, m.storage_path, m.public_url, m.created_at
FROM public.media_assets m
LEFT JOIN public.section_posts sp
  ON sp.media_asset_id = m.id OR sp.image_url = m.public_url OR sp.video_url = m.public_url
LEFT JOIN public.homepage_banners hb
  ON hb.media_asset_id = m.id OR hb.image_url = m.public_url OR hb.video_url = m.public_url
LEFT JOIN public.featured_creators fc
  ON fc.avatar_url = m.public_url
WHERE sp.id IS NULL AND hb.id IS NULL AND fc.id IS NULL
ORDER BY m.created_at DESC;
```

---

## 5. Local / Fallback Persistence Backup (Development or Single-Node)

When `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are not configured, the app persists structured state and media under `data/`:
- `data/vybz-network-db.json` — Full structured database (written atomically via `.tmp` rename under mutex lock)
- `data/uploads/` — Uploaded images & videos
- `data/.session-secret` — Persistent HMAC signing secret

Snapshot `data/` cleanly (only when writes are idle or via atomic copy):

```bash
tar -czf "vybz-local-backup-$(date -u +%Y%m%d_%H%M%SZ).tar.gz" data/
```

---

## 6. Post-Incident & Migration Verification Checklist

1. Confirm `GET /api/health` returns `{ "ok": true, "persistenceMode": "supabase" }` in production.
2. Confirm `POST /api/admin/upload-media` stores a file in `vybz-media` and inserts a row into `public.media_assets`.
3. Create and publish a post, restart the application server, and verify:
   - `GET /api/site-content` still returns the published post.
   - `GET /api/posts/:slug` returns HTTP `200` with full body and metadata.
   - Direct `GET` to the stored `image_url` returns HTTP `200` with valid image bytes.
4. Review `public.security_audit_logs` for unauthorized access attempts or unexpected media deletions.
