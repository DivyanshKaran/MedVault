import { Router } from 'express';
import { config } from '../config.js';
import { db } from '../db.js';
import { DEMO_DOMAIN } from '../lib/demo.js';
import { mailEnabled } from '../lib/mail.js';

/** What the interface needs to know before anyone signs in. */
export default function metaRoutes() {
  const r = Router();
  r.get('/', async (req, res) => {
    const demo = await db.one('SELECT 1 FROM users WHERE email LIKE ? LIMIT 1', [`%@${DEMO_DOMAIN}`]);
    res.json({ utcOffset: config.APP_UTC_OFFSET, passwordResetByEmail: mailEnabled, demoData: Boolean(demo) });
  });
  return r;
}
