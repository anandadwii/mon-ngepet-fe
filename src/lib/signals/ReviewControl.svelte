<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Review, Role, Signal } from '#lib/api/types.ts';
	import { roleReason } from '#lib/auth/can.ts';
	import { fmtWib } from '#lib/format.ts';

	let { signal, role, onchange }: { signal: Signal; role: Role | undefined; onchange?: (r: Review | null) => void } =
		$props();

	let review = $state<Review | null>(null);
	let note = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);
	$effect(() => {
		review = signal.review ?? null;
		note = signal.review?.note ?? '';
	});

	const reason = $derived(roleReason(role, 'review'));
	const off = $derived(reason != null || busy);
	const LABEL = { valid: 'Valid', invalid: 'Invalid' } as const;

	// Pressing the current verdict again clears it, unless the note changed: then it saves the note.
	// A failure keeps what was on screen.
	async function choose(v: 'valid' | 'invalid') {
		busy = true;
		error = null;
		try {
			if (review?.verdict === v && note.trim() === (review.note ?? '')) {
				await unwrap(api.DELETE('/signals/{id}/review', { params: { path: { id: signal.id } } }));
				review = null;
			} else {
				review = await unwrap(
					api.PUT('/signals/{id}/review', {
						params: { path: { id: signal.id } },
						body: { verdict: v, note: note.trim() || null }
					})
				);
			}
			onchange?.(review);
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Failed to save';
		} finally {
			busy = false;
		}
	}
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-wrap gap-3" role="group" aria-label="Verdict">
		{#each ['valid', 'invalid'] as const as v (v)}
			{@const on = review?.verdict === v}
			<button
				type="button"
				aria-pressed={on}
				disabled={off}
				aria-describedby={reason ? 'review-reason' : undefined}
				onclick={() => choose(v)}
				class="min-h-12 rounded-base px-5 font-medium transition duration-300 ease-out
					{on ? (v === 'valid' ? 'text-teal-ink shadow-inset-deep' : 'text-loss-ink shadow-inset-deep') : 'bg-clay text-ink shadow-extruded'}
					{off ? 'cursor-not-allowed opacity-60' : on ? '' : 'hover:-translate-y-px hover:shadow-extruded-hover'}"
				>{LABEL[v]}</button
			>
		{/each}
	</div>
	{#if reason}<span id="review-reason" class="text-xs text-ink-muted">{reason}</span>{/if}
	<label class="flex flex-col gap-1 text-sm font-medium">
		Note <span class="font-normal text-ink-muted">saved with the verdict</span>
		<textarea
			bind:value={note}
			maxlength="500"
			rows="2"
			disabled={reason != null}
			class="rounded-base p-3 font-normal shadow-inset-sm"
			placeholder="What did the chart show?"></textarea>
	</label>
	{#if review}
		<p class="text-sm text-ink-muted">
			{LABEL[review.verdict]} · {review.reviewer_name ?? `#${review.reviewed_by}`} · {fmtWib(review.reviewed_at, 'short')} WIB
		</p>
	{/if}
	{#if error}<p role="alert" class="text-sm text-fault-ink">{error}</p>{/if}
</div>
