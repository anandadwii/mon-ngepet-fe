<script lang="ts">
	import type { Snippet } from 'svelte';
	let { class: cls = '', children }: { class?: string; children: Snippet } = $props();
</script>

<div class="rounded-lg bg-muted p-4 {cls}">
	{@render children()}
</div>
