import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// The shop on Cloudflare Workers (decision 0025). Every page is rendered per request for
// its Content Security Policy nonce (decision 0014), so no page is cached between requests:
// no incremental cache, tag cache or queue. The catalogue itself is shared for a minute
// inside each Worker instance (src/lib/data/shared-snapshot.ts).
export default defineCloudflareConfig();
