// Mock Releases data, relative to today 00:00 WIB so the dev board always has something.
import type { Brief, CalendarEvent } from '#lib/api/types.ts';

const H = 3_600_000;

export function newsWindow(nowMs = Date.now()) {
	const from = Math.floor((nowMs + 7 * H) / (24 * H)) * 24 * H - 7 * H; // today 00:00 WIB
	const at = (dayOffset: number, wibHour: number, min = 0) =>
		new Date(from + dayOffset * 24 * H + wibHour * H + min * 60_000).toISOString().replace('.000Z', 'Z');
	const ev = (
		id: string,
		time: string,
		name: string,
		unit: string,
		consensus: number | null,
		previous: number | null,
		actual: number | null = null
	): CalendarEvent => ({ id, time, name, unit, actual, consensus, previous });
	const events = [
		ev('m:1', at(0, 20, 30), 'Initial Jobless Claims', 'none', 221, 218, 225),
		ev('m:2', at(1, 20, 30), 'CPI m/m', 'percent', 0.1, 0.4),
		ev('m:3', at(1, 20, 30), 'Core CPI m/m', 'percent', 0.2, 0.3),
		ev('m:4', at(1, 20, 30), 'CPI y/y', 'percent', null, null),
		ev('m:5', at(3, 2), 'Fed Interest Rate Decision', 'percent', null, 4),
		ev('m:6', at(3, 2, 30), 'FOMC Press Conference', 'none', null, null)
	];
	const briefs: Brief[] = [
		{
			id: 1,
			kind: 'cpi',
			release_at: at(1, 20, 30),
			verdict: 'NO-TRADE',
			path: 'C',
			confidence: 4,
			tradeability: 6,
			leans: {
				'cpi.core': { label: 'leaning+', sum: 0.52, anchors: 'SPLIT', confidence: 4 },
				'cpi.headline': { label: 'neutral', sum: -0.12, anchors: 'INSUFFICIENT', confidence: 3 }
			},
			reaction: null,
			grade: null,
			briefed_at: at(1, 17, 40),
			postmortem_md: null,
			graded_at: null,
			brief_md: SAMPLE
		},
		{
			id: 2,
			kind: 'nfp',
			release_at: at(0, 20, 30),
			verdict: 'BUY',
			path: 'B',
			confidence: 5,
			tradeability: 8,
			leans: {
				'nfp.payrolls': { label: 'leaning−', sum: -0.43, anchors: 'AGREE−', confidence: 4, surprise: -174, hit: true },
				'nfp.ur': { label: 'leaning+', sum: 0.68, anchors: 'SPLIT', confidence: 3, surprise: -0.1, hit: false },
				'nfp.ahe': { label: 'neutral', sum: -0.2, anchors: 'INSUFFICIENT', confidence: 2, surprise: 0, hit: null }
			},
			reaction: {
				ref: 3638.54,
				m1: 52.3,
				m5: 66.7,
				m10: 65.2,
				m30: 69.4,
				m60: 77.8,
				reversed: false,
				path_a: '+14.9/+22.3 before slippage',
				path_b: 'no retrace, skipped'
			},
			grade: 'miss',
			briefed_at: at(0, 18),
			graded_at: at(0, 21, 35),
			brief_md: SAMPLE,
			postmortem_md:
				'## Post-mortem\n\n| Call | Result |\n|---|---|\n| Payrolls lean weak | ✗ printed +40k vs 25k |\n| Path B gate | held, no entry |\n\nGrade: **miss**.'
		}
	];
	return {
		from: new Date(from).toISOString(),
		to: new Date(from + 7 * 24 * H).toISOString(),
		events,
		briefs
	};
}

const SAMPLE = `# Pre-News Brief — XAU/USD
Release confirmed happening: **yes** (bls.gov, 10:26 UTC)

## 1. The numbers
| Series | Previous | Consensus (src A / src B) | Leading reads |
|---|---|---|---|
| Core m/m | 0.3 | 0.2 / 0.2 | Cleveland nowcast 0.25 |
| Headline m/m | 0.4 | 0.1 / 0.1 | gasoline −4% m/m |

## 3. Skew
\`ANCHORS SPLIT\` — label stays **neutral (+0.12)**, confidence 4/10.

## 6. Verdict
**NO-TRADE**, Path C — wait for the post-news structure. Source: [BLS schedule](https://www.bls.gov/schedule/news_release/cpi.htm)`;
