export async function lockBusinessNamespace(db, businessId, namespace) {
  if (!db.isPostgres) return;
  await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`${namespace}:${businessId}`);
}
