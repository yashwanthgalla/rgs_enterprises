import type { User } from '../types';

const SAI_BABU_EMAIL = 'rgsenterprise2026@gmail.com';
const SAI_BABU_USERNAMES = new Set(['saibabu', 'sai babu p', 'sai babu']);
const YASHWANTH_EMAIL = 'nagayashwanthgalla@gmail.com';
const YASHWANTH_USERNAMES = new Set(['yashwanth', 'naga yashwanth galla']);

function isSaiBabuIdentity(user: User | null | undefined): boolean {
  if (!user || (user.role || '').toUpperCase() !== 'ADMIN') return false;
  const email = (user.email || '').trim().toLowerCase();
  const username = (user.username || '').trim().toLowerCase();
  return email === SAI_BABU_EMAIL || SAI_BABU_USERNAMES.has(username);
}

function isYashwanthIdentity(user: User | null | undefined): boolean {
  if (!user || (user.role || '').toUpperCase() !== 'ADMIN') return false;
  const email = (user.email || '').trim().toLowerCase();
  const username = (user.username || '').trim().toLowerCase();
  return email === YASHWANTH_EMAIL || YASHWANTH_USERNAMES.has(username);
}

export function isExecutiveMember(user: User | null | undefined): boolean {
  if (!user) return false;
  if (typeof user.isExecutive === 'boolean') {
    return user.isExecutive && (user.role || '').toUpperCase() === 'ADMIN';
  }
  return isSaiBabuIdentity(user) || isYashwanthIdentity(user);
}

export function canManageUserCredentials(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.canManageUsers === true) return true;
  return isSaiBabuIdentity(user);
}
