export async function authRequest(path, options) {
  const response = await fetch(`/api/auth${path}`, options);
  if (response.status === 204) return;

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(body?.message ?? 'The request could not be completed. Please try again.');
    error.status = response.status;
    error.fields = body?.fields;
    throw error;
  }

  if (!body?.organization) throw new Error('The server response could not be read.');

  return body;
}
