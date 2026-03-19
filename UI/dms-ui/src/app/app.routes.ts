import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './auth.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [guestGuard],
    loadComponent: () => import('./login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./dashboard.component').then((m) => m.DashboardComponent)
  },
  {
    path: 'upload',
    canActivate: [roleGuard(['ADMIN', 'EDITOR'])],
    loadComponent: () => import('./upload.component').then((m) => m.UploadComponent)
  },
  {
    path: 'documents',
    canActivate: [authGuard],
    loadComponent: () => import('./documents.component').then((m) => m.DocumentsComponent)
  },
  {
    path: 'audit',
    canActivate: [roleGuard(['ADMIN'])],
    loadComponent: () => import('./audit.component').then((m) => m.AuditComponent)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
