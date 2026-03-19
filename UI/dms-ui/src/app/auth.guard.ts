import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { hasAnyRole, UserRole } from './auth-session';

export const authGuard: CanActivateFn = () => {
  const token = localStorage.getItem('token');

  return token ? true : inject(Router).createUrlTree(['/']);
};

export const guestGuard: CanActivateFn = () => {
  const token = localStorage.getItem('token');

  return token ? inject(Router).createUrlTree(['/dashboard']) : true;
};

export const roleGuard =
  (roles: UserRole[]): CanActivateFn =>
  () => {
    const token = localStorage.getItem('token');
    if (!token) {
      return inject(Router).createUrlTree(['/']);
    }

    return hasAnyRole(roles) ? true : inject(Router).createUrlTree(['/dashboard']);
  };
