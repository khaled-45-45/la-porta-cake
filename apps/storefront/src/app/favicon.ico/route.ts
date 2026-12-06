import { plainNotFound } from '@/lib/plain-not-found';

/**
 * Browsers ask for /favicon.ico on every visit, and the site has no icon yet (making one
 * from the doorway mark is a design decision). Answering here, outside the proxy, gives a
 * cheap plain 404 instead of a locale redirect and a rendered "page not found" per visit.
 * When an icon is added, replace this folder with app/icon.png or app/favicon.ico.
 */
export const GET = plainNotFound;
export const HEAD = plainNotFound;
