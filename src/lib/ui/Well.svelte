<script lang="ts">
	import type { Snippet } from 'svelte';
	let { class: cls = '', children }: { class?: string; children: Snippet } = $props();
</script>

<div class="rounded-base p-4 shadow-inset-deep {cls}">
	{@render children()}
</div>
