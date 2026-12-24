import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { AuthService } from '../services/auth.service';
import { isApiRequest } from './is-api-request';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.urlWithParams)) return next(req);

  const auth = inject(AuthService);
  const token = auth.token;

  if (token) {
    const cloned = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
    return next(cloned);
  }
  return next(req);
};
