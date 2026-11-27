<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		open,
		title,
		confirmLabel,
		onconfirm,
		oncancel,
		children
	}: {
		open: boolean;
		title: string;
		confirmLabel: string;
		onconfirm: () => void;
		oncancel: () => void;
		children?: Snippet;
	} = $props();

	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) {
			if (typeof dialog.showModal === 'function') dialog.showModal();
			else dialog.setAttribute('open', '');
		} else if (!open && dialog.open) {
			if (typeof dialog.close === 'function') dialog.close();
			else dialog.removeAttribute('open');
		}
	});
</script>

<dialog
	bind:this={dialog}
	oncancel={(e) => {
		e.preventDefault();
		oncancel();
	}}
	class="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-container bg-clay p-6 text-ink shadow-extruded backdrop:bg-black/30"
>
	<h2 class="mb-3 text-lg">{title}</h2>
	{#if children}<div class="mb-6 text-sm">{@render children()}</div>{/if}
	<div class="flex justify-end gap-4">
		<button
			type="button"
			class="min-h-11 rounded-base px-5 shadow-extruded-sm active:shadow-inset-sm"
			onclick={oncancel}>Cancel</button
		>
		<button
			type="button"
			class="min-h-11 rounded-base bg-primary px-5 text-white shadow-extruded-sm active:shadow-inset-sm"
			onclick={onconfirm}>{confirmLabel}</button
		>
	</div>
</dialog>
