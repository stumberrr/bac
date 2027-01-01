# BAC database backups

Every Sunday, GitHub exports the BAC database (`bac-db` on Cloudflare D1) and saves it here as
`backups/YYYY-MM-DD.sql.gz`. The newest 12 are kept (about 3 months).

Keep this repo **private**: the backups have everyone's accounts, names and stats.

## Restoring

Unzip a backup and run it into a database with wrangler, for example into a new one first to check it:

    npx wrangler d1 create bac-db-restore
    npx wrangler d1 execute bac-db-restore --remote --file backups/2027-01-03.sql
