import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { environment } from '../../environments/environment';
import { catchError, throwError, timeout } from 'rxjs';

/**
 * Intercepteur HTTP global.
 * - Injecte automatiquement le token Bearer UNIQUEMENT sur les requêtes vers l'API.
 * - Ne l'envoie pas vers les fichiers statiques (i18n, assets) ni les domaines tiers.
 * - Gère les erreurs 401 (token expiré/invalide) en redirigeant vers /login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiService = inject(ApiService);
  const router = inject(Router);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const token = apiService.getToken();

  // N'injecter le token que sur les requêtes destinées à notre API
  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const authReq = token && isApiRequest
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  const shouldTimeout = isApiRequest && (req.method === 'GET' || req.url.includes('/analytics'));
  const timeoutMs = isBrowser ? 25000 : 4000;
  const stream$ = shouldTimeout
    ? next(authReq).pipe(timeout(timeoutMs))
    : next(authReq);

  return stream$.pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        // Token expiré ou invalide : nettoyage et redirection
        apiService.clearToken();
        router.navigateByUrl('/login');
      }
      return throwError(() => error);
    })
  );
};
