import { createHash, randomBytes } from 'node:crypto';
import { parseCookie } from 'cookie';

const sessionDuration = 7 * 24 * 60 * 60 * 1000;
const secure = process.env.NODE_ENV === 'production';
const cookieName = secure ? '__Host-event_session' : 'event_session';
const cookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/' };

function hashToken(token) {
  return createHash('sha256').update(token).digest();
}

export function createSession() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token), expiresAt: new Date(Date.now() + sessionDuration) };
}

export function readSessionHash(request) {
  const token = parseCookie(request.get('cookie') ?? '')[cookieName];
  return /^[A-Za-z0-9_-]{43}$/.test(token ?? '') ? hashToken(token) : null;
}

export function setSessionCookie(response, session) {
  response.cookie(cookieName, session.token, { ...cookieOptions, expires: session.expiresAt });
}

export function clearSessionCookie(response) {
  response.clearCookie(cookieName, cookieOptions);
}

export const organizationColumns = 'id, name, email, phone, description, logo_url, is_active, logo_image IS NOT NULL AS has_logo';

export function publicOrganization(organization) {
  return {
    id: organization.id,
    name: organization.name,
    email: organization.email,
    phone: organization.phone,
    description: organization.description,
    isActive: organization.is_active !== false,
    logoUrl: organization.has_logo ? '/api/auth/logo' : organization.logo_url,
  };
}

export function requireOrganization(database) {
  return async (request, response, next) => {
    const hash = readSessionHash(request);
    if (!hash) {
      return response.status(401).json({ message: 'Sign in to continue.' });
    }

    if (!database) {
      return response.status(503).json({ message: 'Account services are temporarily unavailable.' });
    }

    const { rows: [organization] } = await database.query(
      `SELECT ${organizationColumns}
       FROM organizations
       JOIN organization_sessions ON organization_sessions.organization_id = organizations.id
       WHERE organization_sessions.token_hash = $1 AND organization_sessions.expires_at > now()`,
      [hash],
    );

    if (!organization) {
      clearSessionCookie(response);
      return response.status(401).json({ message: 'Sign in to continue.' });
    }

    if (organization.is_active === false) {
      clearSessionCookie(response);
      return response.status(403).json({ message: 'This organization account has been deactivated.' });
    }

    response.locals.organization = publicOrganization(organization);
    next();
  };
}
