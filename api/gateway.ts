import { forwardPublicRequest } from '../server/public-bridge.js';

export default {
  fetch(request: Request) {
    return forwardPublicRequest(request, { origin: process.env.SITE_BACKEND_ORIGIN, token: process.env.SITE_BACKEND_TOKEN });
  },
};
