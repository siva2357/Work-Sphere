import { HttpInterceptorFn } from '@angular/common/http';
import { AI_INTELLIGENCE_BASE_URL } from '../constants/api.constants';

export const AUTH_TOKEN_KEY = 'worksphere_jwt_token';

/**
 * Functional HTTP Interceptor that attaches the JWT Bearer token to Work-Sphere Backend API requests.
 * Skips attaching Work-Sphere JWT tokens when calling the local AI-Intelligence FastAPI service.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith(AI_INTELLIGENCE_BASE_URL)) {
    return next(req);
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    const token =
      localStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem('auth_token');
    if (token) {
      const cloned = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
      return next(cloned);
    }
  }
  return next(req);
};
