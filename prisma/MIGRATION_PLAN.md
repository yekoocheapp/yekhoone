# YeKhoone Production Database Migration & Operational Guide

## 1. Executive Summary & Architecture Context

YeKhoone is built on Next.js 16 with Prisma ORM. 

- **Development Database**: SQLite (`prisma/dev.db`). Provides fast, zero-configuration local iteration.
- **Production Target Database**: PostgreSQL 15+ (or MySQL 8.0+). Recommended hosting options: Managed PostgreSQL (Supabase, Neon, AWS RDS, GCP Cloud SQL) or Containerized PostgreSQL on dedicated Linux VMs.

SQLite is not recommended for high-concurrency production deployments with multi-replica web nodes due to filesystem lock contention and lack of native connection pooling.

---

## 2. Schema Migration Baseline

A declarative baseline migration has been established at:
`prisma/migrations/0_init/migration.sql`

This migration defines all core tables, constraints, foreign keys, and indexes established across Phases 1 through 5:
- `User`, `BuyerProfile`, `SellerProfile`, `AgentProfile`, `Agency`
- `Property`, `BarterTerms`, `PartnershipTerms`
- `Favorite`, `SavedSearch`
- `NeshasstSession`
- `AgencyInvitation` (with hashed single-use tokens)
- `Report` (abuse and listing reporting)
- `AuditLog` (governance trail)

### Baseline Resolution Commands

#### On Existing Database (Local / Preserved Dev DB)
To register the baseline without re-running DDL:
```bash
npx prisma migrate resolve --applied 0_init
```

#### On Fresh Staging / Production Database
To run all unapplied migrations:
```bash
npx prisma migrate deploy
```

---

## 3. Transition Strategy: Migrating to PostgreSQL

When moving from SQLite to PostgreSQL:

### Step 1: Update Prisma Datasource
In `prisma/schema.prisma`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

### Step 2: Generate PostgreSQL Migration Baseline
Generate the dialect-specific PostgreSQL migration DDL:
```bash
npx prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migrations/0_init_postgres/migration.sql
```

### Step 3: Data Migration / ETL
Use an automated ETL tool such as `pgloader` or export/import through Prisma client seed scripts:
```bash
# Example using pgloader
pgloader sqlite://prisma/dev.db postgresql://user:password@host:5432/yekhoone_prod
```

### Step 4: Verification
Verify row counts across all models:
```bash
SELECT count(*) FROM "User";
SELECT count(*) FROM "Agency";
SELECT count(*) FROM "Property";
SELECT count(*) FROM "NeshasstSession";
```

---

## 4. Production Backup & Recovery Procedures

### SQLite Environments (Single-Instance / Stage)
1. **Live Snapshot**:
   ```bash
   sqlite3 prisma/dev.db ".backup 'backups/dev_$(date +%Y%m%d_%H%M%S).db'"
   # Or using atomic VACUUM INTO:
   sqlite3 prisma/dev.db "VACUUM INTO 'backups/backup_clean.db';"
   ```
2. **Automated Verification**: Run the verification drill:
   ```bash
   npx tsx scripts/backup-restore-drill.ts
   ```

### PostgreSQL Environments (Production)
1. **Logical Backups (`pg_dump`)**:
   Schedule daily or hourly full dumps using custom compressed format:
   ```bash
   pg_dump -Fc -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -f "/var/backups/yekhoone_$(date +%Y%m%d_%H%M%S).dump"
   ```
2. **Point-In-Time Recovery (PITR)**:
   Enable Write-Ahead Logging (WAL) archiving with a cloud storage target (e.g. AWS S3, Cloudflare R2, MinIO).
3. **Restoration Drill**:
   ```bash
   # Restore into a staging test database:
   pg_restore -h "$DB_HOST" -U "$DB_USER" -d yekhoone_staging -c "/var/backups/latest.dump"
   ```

---

## 5. Migration Rollback Strategy

1. **Pre-Deployment Checkpoint**:
   Always execute a full database backup immediately prior to applying schema migrations.
2. **Backward-Compatible Schema Evolution**:
   Follow expand-contract patterns:
   - Phase 1: Add new columns as optional or with safe defaults.
   - Phase 2: Deploy code that writes to both old and new columns.
   - Phase 3: Migrate existing data.
   - Phase 4: Deploy code reading exclusively from new columns.
   - Phase 5: Remove deprecated columns in a subsequent release.
3. **Emergency Rollback**:
   If a migration causes failure during deployment:
   - Revert application container to previous release tag.
   - Restore database from pre-deployment snapshot if schema alterations are non-reversible.
   - For additive migrations (new tables or nullable columns), code rollback can occur immediately without database rollback.
