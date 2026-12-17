import type { MetadataRoute } from 'next';

/**
 * /manifest.webmanifest: the icon a phone puts on its home screen (decision 0022).
 *
 * The shop's own logo, round: `any` for installs that show it as is, `maskable` (logo
 * inside the safe circle, black around it) for Android, which cuts icons to its own
 * shape. `display: browser` keeps the site an ordinary web page: a home-screen shortcut
 * opens it in the browser. `/` lets the proxy pick the visitor's language.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'La Porta Cake',
    short_name: 'La Porta',
    start_url: '/',
    display: 'browser',
    background_color: '#000000',
    icons: [
      { src: '/images/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/images/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/images/brand/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
