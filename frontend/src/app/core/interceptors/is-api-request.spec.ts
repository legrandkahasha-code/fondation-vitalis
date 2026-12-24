import { environment } from '../../../environments/environment';
import { isApiRequest } from './is-api-request';

describe('isApiRequest', () => {
  it('accepts the configured API origin and path', () => {
    const apiUrl = new URL(
      environment.apiUrl,
      typeof location === 'undefined' ? 'http://localhost' : location.origin,
    );

    expect(isApiRequest(`${apiUrl.origin}${apiUrl.pathname}/devoirs`)).toBe(true);
  });

  it('rejects external hosts and paths that only share the API prefix', () => {
    const apiUrl = new URL(
      environment.apiUrl,
      typeof location === 'undefined' ? 'http://localhost' : location.origin,
    );

    expect(isApiRequest('https://example.com/api/devoirs')).toBe(false);
    expect(isApiRequest(`${apiUrl.origin}${apiUrl.pathname}-external/data`)).toBe(false);
  });
});
