/** Runs `fn` now and every `ms`, skipping a beat while the previous call is still running. */
export function poll(fn: () => Promise<void>, ms: number): () => void {
	let busy = false;
	const tick = async () => {
		if (busy) return;
		busy = true;
		try {
			await fn();
		} catch {
			/* the caller shows its own error; keep polling */
		} finally {
			busy = false;
		}
	};
	tick();
	const id = setInterval(tick, ms);
	return () => clearInterval(id);
}
