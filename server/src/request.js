export function acceptsSameOrigin(request, response, next) {
  const origin = request.get('origin');
  const configuredOrigin = process.env.APP_ORIGIN?.trim().replace(/\/+$/, '');
  const expectedOrigin = configuredOrigin || `${request.protocol}://${request.get('host')}`;

  if (request.get('sec-fetch-site') === 'cross-site' || (origin && origin !== expectedOrigin)) {
    return response.status(403).json({ message: 'This request must come from the app.' });
  }

  next();
}
