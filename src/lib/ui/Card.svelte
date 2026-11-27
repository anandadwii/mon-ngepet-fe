<script lang="ts">
	import type { Snippet } from 'svelte';
	let { class: cls = '', children }: { class?: string; children: Snippet } = $props();
</script>

<section class="rounded-container bg-clay p-6 shadow-extruded md:p-8 {cls}">
	{@render children()}
</section>
