import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { parseCookie } from 'cookie';
import express from 'express';
import { acceptsSameOrigin } from '../request.js';

const ADMIN_COOKIE = 'eventflow_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const EPHEMERAL_SECRET = randomBytes(32).toString('hex');
const DEMO_PASSWORD = 'AdminPlatform2026!';

function getAdminSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.DATABASE_URL || EPHEMERAL_SECRET;
}

function getAdminCredentials() {
  return {
    email: (process.env.ADMIN_EMAIL || 'admin@eventflow.test').trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || DEMO_PASSWORD,
  };
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function signAdminToken(email, expiresAt) {
  const payload = Buffer.from(JSON.stringify({ email, exp: expiresAt })).toString('base64url');
  const sig = createHmac('sha256', getAdminSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = createHmac('sha256', getAdminSecret()).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAdmin(request, response, next) {
  const token = parseCookie(request.get('cookie') ?? '')[ADMIN_COOKIE];
  const session = verifyAdminToken(token);
  if (!session) {
    return response.status(401).json({ message: 'Admin authentication required.' });
  }
  response.locals.admin = { email: session.email };
  next();
}

export function createAdminRouter(database) {
  const router = express.Router();
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_SESSION_SECRET, NODE_ENV } = process.env;
  const adminConfigured = NODE_ENV !== 'production' || (
    ADMIN_EMAIL?.trim()
    && ADMIN_PASSWORD?.trim().length >= 12
    && ADMIN_PASSWORD !== DEMO_PASSWORD
    && ADMIN_SESSION_SECRET?.trim().length >= 32
  );

  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (!adminConfigured) {
      return response.status(503).json({ message: 'Platform admin access is unavailable.' });
    }
    next();
  });

  router.post('/login', acceptsSameOrigin, express.json({ limit: '8kb' }), (request, response) => {
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
    const password = typeof request.body?.password === 'string' ? request.body.password : '';
    const expected = getAdminCredentials();

    if (!safeEqual(email, expected.email) || !safeEqual(password, expected.password)) {
      return response.status(401).json({ message: 'Invalid admin email or password.' });
    }

    const expiresAt = Date.now() + SESSION_TTL_MS;
    const token = signAdminToken(expected.email, expiresAt);
    response.cookie(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(expiresAt),
    });

    return response.json({ admin: { email: expected.email } });
  });

  router.post('/logout', acceptsSameOrigin, (_request, response) => {
    response.clearCookie(ADMIN_COOKIE, { path: '/' });
    return response.status(204).end();
  });

  router.get('/me', requireAdmin, (_request, response) => {
    return response.json({ admin: response.locals.admin });
  });

  router.get('/overview', requireAdmin, async (_request, response) => {
    const { rows: orgRows } = await database.query(
      `SELECT o.id, o.name, o.email, o.phone, o.is_active, o.created_at,
              COUNT(DISTINCT e.id)::int AS event_count,
              COUNT(r.id)::int AS registration_count
       FROM organizations o
       LEFT JOIN events e ON e.organization_id = o.id
       LEFT JOIN registrations r ON r.event_id = e.id
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
    );

    const { rows: eventRows } = await database.query(
      `SELECT e.id, e.title, e.slug, e.category, e.event_date::text, e.status,
              e.is_taken_down, e.taken_down_reason, o.name AS organization_name,
              COUNT(r.id)::int AS registration_count
       FROM events e
       JOIN organizations o ON o.id = e.organization_id
       LEFT JOIN registrations r ON r.event_id = e.id
       GROUP BY e.id, o.name
       ORDER BY e.created_at DESC`,
    );

    const totalRegistrations = eventRows.reduce((sum, row) => sum + row.registration_count, 0);

    return response.json({
      stats: {
        totalOrganizations: orgRows.length,
        activeOrganizations: orgRows.filter((row) => row.is_active).length,
        totalEvents: eventRows.length,
        publishedEvents: eventRows.filter((row) => row.status === 'published' && !row.is_taken_down).length,
        totalRegistrations,
      },
      organizations: orgRows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        isActive: row.is_active,
        eventCount: row.event_count,
        registrationCount: row.registration_count,
        createdAt: row.created_at.toISOString(),
      })),
      events: eventRows.map((row) => ({
        id: row.id,
        title: row.title,
        slug: row.slug,
        category: row.category,
        eventDate: row.event_date,
        status: row.status,
        isTakenDown: row.is_taken_down,
        takenDownReason: row.taken_down_reason ?? '',
        organizationName: row.organization_name,
        registrationCount: row.registration_count,
      })),
    });
  });

  router.patch('/organizations/:id/active', acceptsSameOrigin, requireAdmin, express.json({ limit: '4kb' }), async (request, response) => {
    const isActive = Boolean(request.body?.isActive);
    const { rows: [updated] } = await database.query(
      'UPDATE organizations SET is_active = $2 WHERE id = $1 RETURNING id, is_active',
      [request.params.id, isActive],
    );
    if (!updated) return response.status(404).json({ message: 'Organization not found.' });
    if (!isActive) {
      await database.query('DELETE FROM organization_sessions WHERE organization_id = $1', [updated.id]);
    }
    return response.json({ id: updated.id, isActive: updated.is_active });
  });

  router.patch('/events/:id/takedown', acceptsSameOrigin, requireAdmin, express.json({ limit: '4kb' }), async (request, response) => {
    const takenDown = Boolean(request.body?.takenDown);
    const reason = typeof request.body?.reason === 'string' ? request.body.reason.trim().slice(0, 240) : null;
    const { rows: [updated] } = await database.query(
      `UPDATE events
       SET is_taken_down = $2,
           taken_down_reason = $3,
           status = CASE WHEN $2 THEN 'cancelled' ELSE status END,
           updated_at = now()
       WHERE id = $1
       RETURNING id, is_taken_down, status`,
      [request.params.id, takenDown, takenDown ? (reason || 'Taken down by platform admin') : null],
    );
    if (!updated) return response.status(404).json({ message: 'Event not found.' });
    return response.json({ id: updated.id, isTakenDown: updated.is_taken_down, status: updated.status });
  });

  return router;
}
