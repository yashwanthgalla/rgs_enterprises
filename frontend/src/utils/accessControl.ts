import type { User } from '../types';

export function isExecutiveMember(user: User | null | undefined): boolean {
  return user?.isExecutive === true;
}
