import mongoose from "mongoose";
import cron from "node-cron";

const { MONGO_SOURCE_URI, MONGO_TARGET_URI, BACKUP_COUNT = 7 } = process.env;

if (!MONGO_SOURCE_URI) { console.error("[ERROR] MONGO_SOURCE_URI is not set."); process.exit(1); }
if (!MONGO_TARGET_URI) { console.error("[ERROR] MONGO_TARGET_URI is not set."); process.exit(1); }

async function backup() {
  const today = new Date().toISOString().split("T")[0].replace(/-/g, "");
  const backupDbName = `backup_${today}`;
  console.log(
    `[INFO] Starting backup into ${backupDbName} at ${new Date().toISOString()}`,
  );

  let sourceConn, targetConn;
  try {
    // Connect
    sourceConn = await mongoose.createConnection(MONGO_SOURCE_URI).asPromise();
    targetConn = await mongoose.createConnection(MONGO_TARGET_URI).asPromise();

    const sourceDb = sourceConn.db;
    const targetDb = targetConn.useDb(backupDbName);

    // Copy collections
    const collections = await sourceDb.listCollections().toArray();
    for (const coll of collections) {
      console.log(`[INFO] Copying collection: ${coll.name}`);
      const docs = await sourceDb.collection(coll.name).find().toArray();

      await targetDb.collection(coll.name).deleteMany({});
      if (docs.length > 0) {
        await targetDb.collection(coll.name).insertMany(docs);
      }
      console.log(
        `[INFO] Wrote ${docs.length} docs to ${backupDbName}.${coll.name}`,
      );
    }

    console.log(`[INFO] Backup into ${backupDbName} completed ✅`);

    // Retention: keep only last n backups
    const adminDb = targetConn.db.admin();
    const dbs = await adminDb.listDatabases();
    const backups = dbs.databases
      .map((d) => d.name)
      .filter((n) => n.startsWith("backup_"))
      .sort();

    if (backups.length > Number(BACKUP_COUNT)) {
      const toDelete = backups.slice(0, backups.length - Number(BACKUP_COUNT));
      for (const dbName of toDelete) {
        console.log(`[INFO] Removing old backup DB: ${dbName}`);
        const dbToDrop = targetConn.client.db(dbName);
        await dbToDrop.dropDatabase();
      }
    }
  } catch (err) {
    console.error("[ERROR] Backup failed:", err);
  } finally {
    if (sourceConn) await sourceConn.close();
    if (targetConn) await targetConn.close();
  }
}

// Run daily at midnight (UTC)
cron.schedule("0 0 * * *", backup);

// Run once immediately on startup
backup();
