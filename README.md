# mongo-backup-local-to-atlas

Automated MongoDB backup utility — copies all collections from a source database (self-hosted / local) to a target MongoDB Atlas cluster daily, with automatic retention management.

## What it does

- Connects to both source and target MongoDB at startup
- Copies every collection from the source DB into a dated backup DB on the target (`backup_YYYYMMDD`)
- Runs daily at **midnight UTC** via cron
- Also runs **once immediately on startup** so you get a backup right away
- Keeps only the last **N backups** (default 7) — older ones are automatically dropped

## Tech stack

- Node.js (ES modules)
- `mongoose` — MongoDB connections
- `node-cron` — scheduled execution

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGO_SOURCE_URI` | ✅ | MongoDB connection string for the source database (your self-hosted instance) |
| `MONGO_TARGET_URI` | ✅ | MongoDB connection string for the target Atlas cluster |
| `BACKUP_COUNT` | Optional | Number of daily backups to retain (default: `7`) |

## Example `.env`

```env
MONGO_SOURCE_URI=mongodb://localhost:27017/kruzty
MONGO_TARGET_URI=mongodb+srv://user:pass@cluster.mongodb.net/
BACKUP_COUNT=7
```

## Backup naming

Each backup is stored as a separate database on the target cluster named `backup_YYYYMMDD` (e.g. `backup_20241115`). This lets you restore any specific day by simply connecting to that database.

## Running

```bash
npm install
npm start
```

The backup runs immediately on startup, then daily at midnight UTC.

## Running with Docker

```dockerfile
docker build -t mongo-backup .
docker run -d \
  -e MONGO_SOURCE_URI=... \
  -e MONGO_TARGET_URI=... \
  -e BACKUP_COUNT=7 \
  mongo-backup
```

## Restoring from a backup

To restore from a specific day's backup, connect to the Atlas cluster and copy from `backup_YYYYMMDD` back to your production database using `mongodump`/`mongorestore` or the Atlas UI.

## Notes

- This is a full copy (not incremental) — suitable for databases up to a few GB
- Collections are replaced wholesale on each run (`deleteMany` then `insertMany`) so each backup is a clean snapshot
- Atlas free tier has a 512 MB storage limit — upgrade your Atlas cluster for larger databases
