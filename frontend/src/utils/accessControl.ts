export const EXECUTIVE_ALLOWED_EMAILS = [
  'rgsenterprise2026@gmail.com',
  'nagayashwanthgalla@gmail.com',
] as const;

export interface AccessUserLike {
  email?: string | null;
  username?: string | null;
  fullName?: string | null;
  role?: string | null;
}

/**
 * Returns true only for Sai Babu P and Yashwanth (exclusive access to Invoice & Mailing).
 */
export function isExecutiveMember(user: AccessUserLike | null | undefined): boolean {
  if (!user) return false;

  const email = (user.email || '').toLowerCase().trim();
  const username = (user.username || '').toLowerCase().trim();
  const fullName = (user.fullName || '').toLowerCase().trim();

  if (EXECUTIVE_ALLOWED_EMAILS.includes(email as (typeof EXECUTIVE_ALLOWED_EMAILS)[number])) {
    return true;
  }
  if (username === 'saibabu' || username === 'sai babu p' || username === 'yashwanth') {
    return true;
  }
  if (fullName.includes('sai babu') || fullName.includes('yashwanth')) {
    return true;
  }
  return false;
}
