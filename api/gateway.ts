import { siteGateway } from '../server/site-gateway.js';
export default {
  fetch(request: Request) {
    return siteGateway(request);
  },
};
