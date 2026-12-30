import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ShopError } from './errors.js';
import { transaction } from './transaction.js';

export const sessionDays = 30;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const registration = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email,
  password: z.string().min(8).max(128),
});
export const credentials = z.strictObject({ email, password: z.string().min(1).max(128) });

// One of OWASP's recommended scrypt settings.
const cost = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 2 ** 20 };

function derive(password, salt, options) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, options, (error, key) => { if (error) reject(error); else resolve(key); });
  });
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, cost);
  return [cost.N, cost.r, cost.p, salt.toString('base64'), key.toString('base64')].join('$');
}

async function verifyPassword(password, stored) {
  const [N, r, p, salt = '', key = ''] = stored.split('$');
  const expected = Buffer.from(key, 'base64');
  const options = { N: Number(N), r: Number(r), p: Number(p), maxmem: cost.maxmem };
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), options), expected);
}

// Checked when no account matches, so response time does not reveal who is registered.
const decoy = hashPassword(randomBytes(16).toString('hex'));

const hashToken = token => createHash('sha256').update(token).digest();

async function startSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  await db.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))',
    [hashToken(token), userId, sessionDays],
  );
  return token;
}

export async function register(pool, input) {
  const hash = await hashPassword(input.password);
  return transaction(pool, async db => {
    const { rows: [user] } = await db.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
      [input.name, input.email, hash],
    );
    if (!user) throw new ShopError('EMAIL_TAKEN', 'An account with this email already exists. Sign in instead.');
    const token = await startSession(db, user.id);
    return { token, user: { name: user.name, email: user.email } };
  });
}

export async function signIn(pool, input) {
  const { rows: [found] } = await pool.query(
    'SELECT id, name, email, password_hash FROM users WHERE email = $1', [input.email],
  );
  const matches = await verifyPassword(input.password, found?.password_hash ?? await decoy);
  if (!found || !matches) throw new ShopError('INVALID_CREDENTIALS', 'The email or password is incorrect.');
  const token = await transaction(pool, db => startSession(db, found.id));
  return { token, user: { name: found.name, email: found.email } };
}

export async function findSession(pool, token) {
  const { rows: [user] } = await pool.query(
    `SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return user;
}

export async function signOut(pool, token) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}
