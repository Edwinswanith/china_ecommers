/**
 * Wipe and re-seed the separate test database used by browser tests.
 *   npm run db:test:reset
 * It refuses to touch any database whose name does not end in "_test", so it
 * can never delete real data, whatever .env.local says.
 */
const TEST_DB = process.env.MONGODB_TEST_DB || "curio_store_test";

async function main(): Promise<void> {
  if (!TEST_DB.endsWith("_test")) {
    throw new Error(`Refusing to reset "${TEST_DB}": test database names must end in "_test".`);
  }
  // Set before the client module reads it.
  process.env.MONGODB_DB = TEST_DB;
  const { getDb } = await import("@/lib/db/client");
  const { seedIfEmpty } = await import("@/lib/db/seed");

  const first = await getDb();
  const name = TEST_DB;
  await first.client.db(name).dropDatabase();
  process.stdout.write(`Dropped ${name}.\n`);
  await first.client.close();

  // Reconnect so indexes are recreated on the empty database.
  (globalThis as unknown as { __storeDb?: unknown }).__storeDb = undefined;
  const db = await getDb();
  await seedIfEmpty(db);
  process.stdout.write(`Loaded demo data into ${name}.\n`);
  await db.client.close();
}

main().catch((error: unknown) => {
  process.stderr.write(`Test database reset failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
