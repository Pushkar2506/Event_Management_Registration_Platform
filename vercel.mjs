const backendUrl = process.env.RENDER_API_URL?.trim();

if (!backendUrl) {
  throw new Error('Set RENDER_API_URL to your Render backend HTTPS origin in Vercel.');
}

const backend = URL.parse(backendUrl);
if (!backend || backend.protocol !== 'https:' || backend.username || backend.password
  || backend.pathname !== '/' || backend.search || backend.hash) {
  throw new Error('RENDER_API_URL must be an HTTPS origin with no credentials, path, query, or fragment.');
}

export const config = {
  framework: 'vite',
  installCommand: 'npm ci --include=dev',
  buildCommand: 'npm run build',
  outputDirectory: 'client/dist',
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
};
