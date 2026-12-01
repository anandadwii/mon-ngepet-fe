// Team-shared drawings: diff the chart against what the server last acknowledged and send only
// the difference. Diffing (not per-drawing events) because undo/redo raise one `drawing:history`
// with no ids. Signal overlays are drawings too; `isExcluded` names them and they are never sent.
// Vela mints ids from a per-page counter (`dw-N`), so two open charts can mint the same one: each
// new drawing gets its own server key, and a reload restores drawings under that key as their id.

/** One item of Vela's `chart.drawings.all()`. */
export type DrawingRecord = { id: string };

export function diffDrawings(
	synced: Map<string, string>,
	current: DrawingRecord[]
): { put: DrawingRecord[]; del: string[] } {
	const ids = new Set(current.map((r) => r.id));
	return {
		put: current.filter((r) => synced.get(r.id) !== JSON.stringify(r)),
		del: [...synced.keys()].filter((id) => !ids.has(id))
	};
}

export function createDrawingSync(deps: {
	all: () => DrawingRecord[];
	isExcluded: (id: string) => boolean;
	canWrite: boolean;
	put: (key: string, r: DrawingRecord) => Promise<unknown>;
	del: (key: string) => Promise<unknown>;
	onError: (failing: boolean) => void;
	newKey?: () => string;
	retryMs?: number;
}): { seed(records: DrawingRecord[]): void; flush(): Promise<void> } {
	const synced = new Map<string, string>();
	const keys = new Map<string, string>(); // chart id → server key
	const newKey = deps.newKey ?? (() => crypto.randomUUID());
	const keyOf = (id: string) => keys.get(id) ?? keys.set(id, newKey()).get(id)!;
	let queue = Promise.resolve();
	let retry: ReturnType<typeof setTimeout> | undefined;

	async function run() {
		const { put, del } = diffDrawings(
			synced,
			deps.all().filter((r) => !deps.isExcluded(r.id))
		);
		let failed = false;
		await Promise.all([
			...put.map((r) => {
				const json = JSON.stringify(r);
				return deps.put(keyOf(r.id), r).then(
					() => void synced.set(r.id, json),
					() => void (failed = true)
				);
			}),
			...del.map((id) =>
				deps.del(keyOf(id)).then(
					() => void (synced.delete(id), keys.delete(id)),
					() => void (failed = true)
				)
			)
		]);
		deps.onError(failed);
		clearTimeout(retry);
		// a failure retries on its own (a deploy, a dropped connection), not only on the next edit
		if (failed) retry = setTimeout(flush, deps.retryMs ?? 5000);
	}

	function flush(): Promise<void> {
		if (!deps.canWrite) return Promise.resolve();
		return (queue = queue.then(run));
	}

	return {
		seed(records) {
			for (const r of records) {
				synced.set(r.id, JSON.stringify(r));
				keys.set(r.id, r.id);
			}
		},
		// serialized: a slow request never races the next flush
		flush
	};
}
