import mysql from 'mysql2/promise';
import { config } from './config.js';

export const connectionOptions = {
  host: config.DB_HOST,
  port: config.DB_PORT,
  user: config.DB_USER,
  password: config.DB_PASSWORD,
  database: config.DB_NAME,
  charset: 'utf8mb4',
  dateStrings: true, // appointment times are wall-clock values; never let the driver shift them
  // MySQL 8's default login needs the server's public key. Fetching it without TLS is only safe on this machine
  // or inside the host's private network: Railway's names end in .railway.internal, Render's have no dot (mysql-ab12).
  // Any other database has to use DB_SSL.
  allowPublicKeyRetrieval: ['127.0.0.1', 'localhost', '::1'].includes(config.DB_HOST) || config.DB_HOST.endsWith('.railway.internal')
    || (process.env.RENDER === 'true' && !config.DB_HOST.includes('.')),
  ssl: config.DB_SSL ? { minVersion: 'TLSv1.2' } : undefined,
};

const pool = mysql.createPool({ ...connectionOptions, connectionLimit: 10 });
// Makes NOW()/CURDATE() agree with the wall-clock appointment times.
pool.pool.on('connection', (conn) => conn.query(`SET time_zone = '${config.APP_UTC_OFFSET}'`));

const wrap = (executor) => ({
  /** Always a server-side prepared statement: values never become SQL text. */
  async query(sql, params = []) {
    const [rows] = await executor.execute(sql, params);
    return rows;
  },
  async one(sql, params = []) {
    return (await this.query(sql, params))[0] ?? null;
  },
});

export const db = {
  ...wrap(pool),
  async tx(fn) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(wrap(conn));
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
  close: () => pool.end(),
};

export const placeholders = (list) => list.map(() => '?').join(',');

/** Booleans arrive as 0/1 (TINYINT) or a Buffer (BIT(1), as created by Hibernate). */
export const bool = (v) => (Buffer.isBuffer(v) ? v[0] === 1 : Boolean(v));

/** "2026-01-05 10:00:00.000000" -> "2026-01-05T10:00:00" */
export const iso = (v) => (v ? v.slice(0, 19).replace(' ', 'T') : null);
