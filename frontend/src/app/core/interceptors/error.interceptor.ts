import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { isApiRequest } from './is-api-request';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const errorInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (!isApiRequest(req.urlWithParams)) return throwError(() => err);
      const isLoginOrRegister = req.url.includes('/login') || req.url.includes('/register') || req.url.includes('/refresh');

      if (err.status === 401 && !isLoginOrRegister && !req.url.includes('/landing/public')) {
        if (!auth.isAuthenticated) {
          auth.logout();
          router.navigate(['/login']);
          return throwError(() => err);
        }

        if (isRefreshing) {
          return refreshTokenSubject.pipe(
            filter((token): token is string => token !== null),
            take(1),
            switchMap((token) =>
              next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })),
            ),
          );
        }

        isRefreshing = true;
        refreshTokenSubject.next(null);

        return auth.doRefreshToken().pipe(
          switchMap((res) => {
            isRefreshing = false;
            refreshTokenSubject.next(res.accessToken);
            return next(req.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }));
          }),
          catchError((refreshErr) => {
            isRefreshing = false;
            refreshTokenSubject.next(null);
            auth.logout();
            router.navigate(['/login']);
            return throwError(() => refreshErr);
          }),
        );
      }

      return throwError(() => err);
    }),
  );
};
