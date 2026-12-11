import express from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { normalizeLogo, uploadLogo } from './logos.js';
import { hashPassword, verifyPassword } from './passwords.js';
import {
  clearSessionCookie,
  createSession,
  organizationColumns,
  publicOrganization,
  readSessionHash,
  requireOrganization,
  setSessionCookie,
} from './sessions.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9().\s-]+$/;
const text = (value) => typeof value === 'string' ? value.trim() : '';

function acceptsSameOrigin(request, response, next) {
  const origin = request.get('origin');
  const expectedOrigin = process.env.APP_ORIGIN || `${request.protocol}://${request.get('host')}`;

  if (request.get('sec-fetch-site') === 'cross-site' || (origin && origin !== expectedOrigin)) {
    return response.status(403).json({ message: 'This request must come from the app.' });
  }

  next();
}

function submissionLimit(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please try again later.' },
  });
}

export function createAuthRouter(database) {
  const router = express.Router();
  const authenticated = requireOrganization(database);

  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  function requireDatabase(_request, response, next) {
    if (!database) {
      return response.status(503).json({ message: 'Account services are temporarily unavailable.' });
    }
    next();
  }

  router.post('/signup', acceptsSameOrigin, submissionLimit(10), requireDatabase, uploadLogo, async (request, response) => {
    const { name: rawName, email: rawEmail, phone: rawPhone, description: rawDescription, password } = request.body ?? {};
    const name = text(rawName);
    const email = text(rawEmail).toLowerCase();
    const phone = text(rawPhone);
    const description = text(rawDescription);
    const phoneDigits = phone.replace(/\D/g, '').length;
    const fields = {};

    if (name.length < 2 || name.length > 120) fields.name = 'Enter a name between 2 and 120 characters.';
    if (email.length > 254 || !emailPattern.test(email)) fields.email = 'Enter a valid email address.';
    if (phone.length > 32 || !phonePattern.test(phone) || phoneDigits < 7 || phoneDigits > 15) {
      fields.phone = 'Enter a phone number with 7 to 15 digits.';
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 128 || !password.trim()) {
      fields.password = 'Enter a password between 12 and 128 characters.';
    }
    if (!description || description.length > 1_000) fields.description = 'Enter a description of 1 to 1,000 characters.';
    if (Object.keys(fields).length) {
      return response.status(400).json({ message: 'Check the highlighted fields.', fields });
    }

    let logo;
    try {
      logo = await normalizeLogo(request.file);
    } catch {
      return response.status(400).json({
        message: 'Check the highlighted fields.',
        fields: { logo: 'Choose a valid JPG, PNG, or WebP image up to 2 MB and 16 megapixels.' },
      });
    }

    const passwordHash = await hashPassword(password);
    const session = createSession();
    const { rows: [organization] } = await database.query(
      `WITH new_organization AS (
         INSERT INTO organizations (name, email, phone, password_hash, description, logo_image)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (lower(email)) DO NOTHING
         RETURNING ${organizationColumns}
       ), new_session AS (
         INSERT INTO organization_sessions (token_hash, organization_id, expires_at)
         SELECT $7, id, $8 FROM new_organization
       )
       SELECT * FROM new_organization`,
      [name, email, phone, passwordHash, description, logo, session.hash, session.expiresAt],
    );

    if (!organization) {
      return response.status(409).json({
        message: 'An organization already uses this email.',
        fields: { email: 'An organization already uses this email.' },
      });
    }

    setSessionCookie(response, session);
    return response.status(201).json({ organization: publicOrganization(organization) });
  });

  router.post('/login', acceptsSameOrigin, submissionLimit(20), requireDatabase, express.json({ limit: '8kb' }), async (request, response) => {
    const email = text(request.body?.email).toLowerCase();
    const password = request.body?.password;

    if (!emailPattern.test(email) || email.length > 254 || typeof password !== 'string' || !password || password.length > 128) {
      return response.status(400).json({ message: 'Enter a valid email address and password.' });
    }

    const { rows: [organization] } = await database.query(
      `SELECT ${organizationColumns}, password_hash FROM organizations WHERE lower(email) = $1`,
      [email],
    );
    const valid = await verifyPassword(password, organization?.password_hash);

    if (!valid || !organization) {
      return response.status(401).json({ message: 'Email or password is incorrect.' });
    }

    const session = createSession();
    await database.query(
      `WITH old_sessions AS (
         DELETE FROM organization_sessions
         WHERE organization_id = $1 AND (expires_at <= now() OR token_hash = $4)
       )
       INSERT INTO organization_sessions (organization_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [organization.id, session.hash, session.expiresAt, readSessionHash(request)],
    );
    setSessionCookie(response, session);
    return response.json({ organization: publicOrganization(organization) });
  });

  router.get('/me', authenticated, (_request, response) => {
    response.json({ organization: response.locals.organization });
  });

  router.get('/logo', authenticated, async (_request, response) => {
    const { rows: [organization] } = await database.query(
      'SELECT logo_image FROM organizations WHERE id = $1',
      [response.locals.organization.id],
    );
    if (!organization?.logo_image) {
      return response.status(404).json({ message: 'No organization logo has been uploaded.' });
    }

    return response.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(organization.logo_image);
  });

  router.post('/logout', acceptsSameOrigin, async (request, response) => {
    const hash = readSessionHash(request);
    if (hash) {
      if (!database) {
        return response.status(503).json({ message: 'Account services are temporarily unavailable.' });
      }
      await database.query('DELETE FROM organization_sessions WHERE token_hash = $1', [hash]);
    }

    clearSessionCookie(response);
    return response.status(204).end();
  });

  router.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);

    if (error instanceof multer.MulterError) {
      const logoError = error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_UNEXPECTED_FILE';
      return response.status(400).json(logoError
        ? { message: 'Check the highlighted fields.', fields: { logo: 'Choose one image up to 2 MB.' } }
        : { message: 'The signup form contains too many fields or exceeds the size limit.' });
    }

    if (error.status === 400 || error.status === 413) {
      return response.status(error.status).json({ message: 'The request is invalid or exceeds the size limit.' });
    }

    console.error('Organization account request failed.', error.code ?? error.name);
    return response.status(500).json({ message: 'We could not complete the request. Please try again.' });
  });

  return router;
}
