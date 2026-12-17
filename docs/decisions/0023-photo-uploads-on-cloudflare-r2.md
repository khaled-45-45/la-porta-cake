# 0023. Photo uploads on Cloudflare R2

- **Status:** Approved by the owner, 2026-12-17 (free photo store; he set up R2 on his Cloudflare account).
- **Builds on:** 0017 (dashboard, photos uploaded as public files), 0020 (free hosting on Netlify). Replaces Vercel Blob as the photo store.

## Decision

- Photos uploaded from the dashboard go to the **Cloudflare R2** bucket `laporta-photos`, on the owner's Cloudflare account (where the domain already is), under `products/` or `designs/` as before.
- They are public at **`https://images.laportacake.com`**, the bucket's custom domain. The `r2.dev` address stays off: Cloudflare limits it and keeps it for development.
- The dashboard writes through R2's S3-compatible API with an access key that can only read and write objects in that bucket (`R2_*` settings), signed with `aws4fetch` (a small, dependency-free AWS Signature V4 client). Each upload carries its SHA-256, so R2 refuses a file changed on the way. `@vercel/blob` is removed.
- `PHOTOS_PUBLIC_HOST` (replacing `BLOB_PUBLIC_HOST`) names that domain in both apps: the dashboard saves photo addresses from it only, and the storefront's image optimizer (Netlify's Image CDN in production) fetches from it only.
- Before uploading, the dashboard's page redraws the photo in the browser: at most 2,400 pixels on its long side, as a JPEG. Phone photos then fit the 4 MB limit, and their hidden details (place, time, phone) are not uploaded. The server still checks every file's bytes as before (0017).

## Why

- **Free at this size:** R2 includes 10 GB of storage, 1 million writes and 10 million reads a month, and never charges for traffic (checked 2026-12-17). A shop's photos stay far below that.
- **Works outside Vercel:** Vercel Blob is tied to Vercel's platform, which the site left (0020).
- **Netlify Blobs** was ruled out: its files are not public, so every photo would pass through a Netlify function and spend credits on each view.
- **One account:** the domain is already on Cloudflare, so the custom domain is connected in a few clicks, with its certificate and DNS record managed by Cloudflare.

## Consequences

- R2 is a pay-as-you-go subscription: usage above the free amounts is billed to the payment method on the Cloudflare account. The usage page (R2 > Overview) shows how close it is.
- The access key pair is a secret kept in the dashboard site's Netlify settings; a leaked key can change photos in that bucket only. Rotate it in R2 > Manage API tokens.
- `PHOTOS_PUBLIC_HOST` is read when the storefront is built; changing it needs a new deploy.
- A photo replaced or removed in the dashboard stays in the bucket. Removing unused files is a possible follow-up, not needed at this size.
