import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// The storefront on Cloudflare Workers (decision 0025). Every page renders per request
// (the CSP nonce, decision 0014), so nothing is cached between requests: no incremental
// cache, tag cache or queue. The dashboard's refresh call (/api/revalidate) then has
// nothing to clear, and the next visit reads the database again.
export default defineCloudflareConfig();
