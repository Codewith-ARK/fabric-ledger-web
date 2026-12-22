import { proxyAuth } from '../server/authProxy';

// Vercel handles only first-party authentication traffic. Ledger writes stay on Neon.
export default {
  fetch(request: Request): Promise<Response> {
    return proxyAuth(request, process.env.VITE_NEON_AUTH_URL);
  },
};
