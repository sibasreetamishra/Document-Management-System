export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

export function getStoredRole(): UserRole | null {
  const role = localStorage.getItem('role');
  return role === 'ADMIN' || role === 'EDITOR' || role === 'VIEWER' ? role : null;
}

export function hasAnyRole(roles: UserRole[]): boolean {
  const currentRole = getStoredRole();
  return !!currentRole && roles.includes(currentRole);
}

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  localStorage.removeItem('role');
}
