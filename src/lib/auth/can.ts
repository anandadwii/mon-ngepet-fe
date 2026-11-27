import type { Role } from '#lib/api/types.ts';

export type Action =
	| 'pause'
	| 'resume'
	| 'cancel'
	| 'propose'
	| 'set_forward_mode'
	| 'activate'
	| 'reject'
	| 'team'
	| 'audit';

const RANK: Record<Role, number> = { viewer: 0, operator: 1, owner: 2 };

/** Role matrix, spec §6.4. */
export function minRole(a: Action): Role {
	return a === 'pause' || a === 'resume' || a === 'cancel' || a === 'propose' ? 'operator' : 'owner';
}

export function can(role: Role | undefined, a: Action): boolean {
	return role != null && RANK[role] >= RANK[minRole(a)];
}

export function roleReason(role: Role | undefined, a: Action): string | null {
	return can(role, a) ? null : minRole(a) === 'operator' ? 'Requires operator' : 'Requires owner';
}
