import { MongoClient, Db, Collection } from 'mongodb';

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectMongo(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    console.log('[MongoDB] MONGODB_URI not set — running with in-memory storage');
    return null;
  }
  if (db) return db;
  try {
    client = new MongoClient(uri.trim());
    await client.connect();
    db = client.db(process.env.MONGODB_DB || 'octtion');
    console.log(`[MongoDB] Connected to database "${db.databaseName}"`);
    await Promise.all([
      db.collection('profiles').createIndex({ id: 1 }, { unique: true }).catch(() => {}),
      db.collection('profiles').createIndex({ publicPlayerId: 1 }).catch(() => {}),
      db.collection('matches').createIndex({ matchId: 1 }).catch(() => {}),
      db.collection('achievements').createIndex({ playerId: 1 }).catch(() => {}),
    ]);
    return db;
  } catch (err) {
    console.error('[MongoDB] Connection failed, falling back to in-memory:', err);
    return null;
  }
}

export function getMongoDb(): Db | null {
  return db;
}

export function getCollection<T extends Document = any>(name: string): Collection<T> | null {
  if (!db) return null;
  return db.collection<T>(name);
}
