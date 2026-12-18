import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// The dashboard on Cloudflare Workers (decision 0024). Every page is per request and per
// account, so nothing is cached between requests: no incremental cache, tag cache or queue.
export default defineCloudflareConfig();
