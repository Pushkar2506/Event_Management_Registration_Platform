import { apiRequest } from './api.js';

export async function authRequest(path, options) {
  const body = await apiRequest(`/api/auth${path}`, options);
  if (body && !body.organization) throw new Error('The server response could not be read.');
  return body;
}
