export function acceptsSameOrigin(request, response, next) {
  const origin = request.get('origin');
  const expectedOrigin = process.env.APP_ORIGIN || `${request.protocol}://${request.get('host')}`;

  if (request.get('sec-fetch-site') === 'cross-site' || (origin && origin !== expectedOrigin)) {
    return response.status(403).json({ message: 'This request must come from the app.' });
  }

  next();
}
