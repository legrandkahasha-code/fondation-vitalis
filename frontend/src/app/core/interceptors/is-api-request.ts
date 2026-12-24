import { environment } from '../../../environments/environment';

export function isApiRequest(url: string): boolean {
  const apiUrl = new URL(
    environment.apiUrl,
    typeof location === 'undefined' ? 'http://localhost' : location.origin,
  );
  const requestUrl = new URL(url, apiUrl.origin);
  const apiPath = apiUrl.pathname.replace(/\/+$/, '');

  return requestUrl.origin === apiUrl.origin &&
    (requestUrl.pathname === apiPath || requestUrl.pathname.startsWith(`${apiPath}/`));
}
