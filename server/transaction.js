/** Run work in one transaction. `settings` holds trusted SET LOCAL statements. */
export async function transaction(pool, run, settings = '') {
  const db = await pool.connect();
  let broken;
  // The pool only listens for errors on idle clients. Without this listener, a
  // connection lost during a transaction is an unhandled event that ends the process.
  const onError = error => { broken = error; };
  db.on('error', onError);
  try {
    await db.query('BEGIN;' + settings);
    const result = await run(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await db.query('ROLLBACK');
    } catch (rollbackError) {
      // Report the original failure and discard the unusable connection.
      broken ??= rollbackError;
    }
    throw error;
  } finally {
    db.release(broken);
    db.off('error', onError);
  }
}
