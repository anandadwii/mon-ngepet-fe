import { describe, expect, it } from 'vitest';
import { buildFixtures } from './fixtures';

const db = buildFixtures(42);
const v4 = (mode: string, shadow = false) =>
	db.signals.filter((s) => s.source === 'bot-v4' && s.mode === mode && s.shadow === shadow);

describe('buildFixtures', () => {
	it('is deterministic', () => {
		expect(buildFixtures(42)).toEqual(buildFixtures(42));
	});

	it('has the documented counts', () => {
		expect(v4('moderate').length).toBeGreaterThanOrEqual(40);
		expect(v4('moderate', true).length).toBeGreaterThanOrEqual(10);
		expect(v4('aggressive').length).toBeGreaterThanOrEqual(60);
		expect(v4('safe').length).toBeLessThanOrEqual(8);
		expect(v4('moderate').filter((s) => s.status === 'pending')).toHaveLength(1);
		expect(v4('moderate').filter((s) => s.status === 'triggered')).toHaveLength(1);
		expect(v4('safe').filter((s) => s.status === 'triggered')).toHaveLength(1);
		const v3 = db.signals.filter((s) => s.source === 'bot-v3');
		expect(v3.length).toBeGreaterThanOrEqual(30);
		expect(new Set(v3.map((s) => s.mode)).size).toBe(3);
		for (const s of v3) {
			expect(s.tp3).toBeNull();
			expect(s.tp4).toBeNull();
			expect(s.engine).toBeNull();
			expect(s.confluence).toBeNull();
			expect(s.tp_hits.length).toBeLessThanOrEqual(1);
		}
		expect(db.users.map((u) => [u.telegram_id, u.role])).toEqual([
			[1001, 'owner'],
			[1002, 'operator'],
			[1003, 'viewer']
		]);
	});

	it('every sl is on the losing side of entry', () => {
		for (const s of db.signals) {
			if (s.direction === 'long') expect(s.sl).toBeLessThan(s.entry);
			else expect(s.sl).toBeGreaterThan(s.entry);
		}
	});

	it('at most one proposed v4 config per mode, heartbeat matches active ids', () => {
		for (const mode of ['safe', 'moderate', 'aggressive'] as const) {
			const rows = db.configs.v4.filter((c) => c.mode === mode);
			expect(rows.filter((c) => c.status === 'proposed').length).toBeLessThanOrEqual(1);
			const active = rows.filter((c) => c.status === 'active');
			expect(active).toHaveLength(1);
			expect(db.heartbeat.modes[mode].config_id).toBe(active[0].id);
		}
		expect(db.configs.v4.filter((c) => c.status === 'proposed')).toHaveLength(1);
	});

	it('ids are unique', () => {
		expect(new Set(db.signals.map((s) => s.id)).size).toBe(db.signals.length);
	});
});
