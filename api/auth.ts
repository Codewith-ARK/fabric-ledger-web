import { proxyAuth } from '../server/authProxy.js';

export default {
  fetch(request: Request): Promise<Response> {
    return proxyAuth(
      request,
      process.env.VITE_NEON_AUTH_URL
    );
  },
};