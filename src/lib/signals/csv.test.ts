import { afterEach, describe, expect, it, vi } from 'vitest';
import { mock } from '#lib/mocks/state.ts';
import { downloadCsv } from './csv.ts';

afterEach(() => vi.restoreAllMocks());

describe('downloadCsv', () => {
	it('downloads under the server filename and revokes the URL only after the click', async () => {
		mock.role = 'viewer';
		mock.userId = 1003;
		const order: string[] = [];
		URL.createObjectURL = vi.fn(() => 'blob:x');
		URL.revokeObjectURL = vi.fn(() => order.push('revoke'));
		let name = '';
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			name = this.download;
			order.push('click');
		});
		await downloadCsv({ source: 'bot-v4', shadow: false });
		expect(name).toMatch(/^signals-bot-v4-\d{8}\.csv$/);
		expect(order).toEqual(['click']);
		await vi.waitFor(() => expect(order).toEqual(['click', 'revoke']));
	});
});
