// The only way to create an administrator: run on the server by someone with shell access.
// Interactive, or set ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_FIRST_NAME / ADMIN_LAST_NAME.
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { db } from '../src/db.js';
import { email, parse, text } from '../src/lib/http.js';
import { hashPassword, newPassword } from '../src/lib/passwords.js';
import { z } from 'zod';

let muted = false;
const output = new Writable({ write(chunk, _enc, done) { if (!muted) process.stdout.write(chunk); done(); } });
let rl;
async function ask(label, envName, hidden = false) {
  if (process.env[envName]) return process.env[envName];
  rl ??= readline.createInterface({ input: process.stdin, output, terminal: true });
  const answer = rl.question(`${label}: `);
  muted = hidden;
  const value = await answer;
  muted = false;
  if (hidden) process.stdout.write('\n');
  return value;
}

try {
  const input = parse(z.object({ email, firstName: text(100), lastName: text(100), password: newPassword }), {
    email: await ask('Email', 'ADMIN_EMAIL'),
    firstName: await ask('First name', 'ADMIN_FIRST_NAME'),
    lastName: await ask('Last name', 'ADMIN_LAST_NAME'),
    password: await ask('Password (min 12 characters)', 'ADMIN_PASSWORD', true),
  });
  const userId = crypto.randomUUID();
  const hash = await hashPassword(input.password);
  await db.tx(async (t) => {
    await t.query(`INSERT INTO users (user_id, email, password_hash, role, is_active, is_verified, created_at, updated_at)
                   VALUES (?,?,?,'admin',1,1,NOW(),NOW())`, [userId, input.email, hash]);
    await t.query('INSERT INTO admins (admin_id, user_id, first_name, last_name, created_at, updated_at) VALUES (?,?,?,?,NOW(),NOW())',
      [crypto.randomUUID(), userId, input.firstName, input.lastName]);
  });
  console.log(`Administrator ${input.email} created.`);
} catch (err) {
  console.error(err.code === 'ER_DUP_ENTRY' ? 'That email is already in use.' : err.message);
  process.exitCode = 1;
} finally {
  rl?.close();
  await db.close();
}
