import type { NextConfig } from 'next';

/**
 * The browser only talks to this app. Requests to /api are passed on to NestJS,
 * so there is no CORS to set up and the API's address stays on the server.
 */
const config: NextConfig = {
  agentRules: false,
  rewrites: async () => [
    { source: '/api/:path*', destination: `${process.env.API_URL ?? 'http://localhost:4000'}/api/:path*` },
  ],
};

export default config;
