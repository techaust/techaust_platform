// Base URL helpers shared by the jobs and admin Workers (portal-10 CodeQL; final-sweep-10 S-L4). Pure.

/**
 * A base URL without its trailing slashes ("https://admin.example/" is "https://admin.example"), by an index walk: linear on any
 * input (portal-10 CodeQL: the earlier `/\/+$/` backtracks on a long run of slashes followed by something else).
 */
export function withoutTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 47) end -= 1;
  return end === url.length ? url : url.slice(0, end);
}
