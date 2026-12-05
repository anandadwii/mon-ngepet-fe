<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.ts';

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
</script>

<AlertDialog.Root {open} onOpenChange={(o) => !o && oncancel()}>
	<AlertDialog.Content class="text-left sm:max-w-md">
		<AlertDialog.Header class="place-items-start text-left">
			<AlertDialog.Title class="text-base font-semibold">{title}</AlertDialog.Title>
			{#if children}<AlertDialog.Description>{@render children()}</AlertDialog.Description>{/if}
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel onclick={oncancel}>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action onclick={onconfirm}>{confirmLabel}</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
