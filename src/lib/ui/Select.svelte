<script lang="ts">
	import * as S from '#lib/components/ui/select/index.ts';

	let {
		options,
		value,
		onchange,
		id,
		label,
		describedby,
		disabled = false,
		class: cls = ''
	}: {
		options: { value: string; label: string; disabled?: boolean }[];
		value: string;
		onchange: (v: string) => void;
		id?: string;
		/** Accessible name when no visible <label> points at `id`. */
		label?: string;
		describedby?: string;
		disabled?: boolean;
		class?: string;
	} = $props();

	// bits-ui treats '' as "nothing selected", so the "Any …" option travels under a sentinel.
	const ANY = '__any';
	const enc = (v: string) => (v === '' ? ANY : v);
	const current = $derived(options.find((o) => o.value === value));
</script>

<S.Root type="single" value={enc(value)} onValueChange={(v) => onchange(v === ANY ? '' : v)} {disabled}>
	<S.Trigger {id} aria-label={label} aria-describedby={describedby} class="w-full min-w-0 {cls}">
		<span class="truncate">{current?.label ?? ''}</span>
	</S.Trigger>
	<S.Content>
		{#each options as o (o.value)}
			<S.Item value={enc(o.value)} label={o.label} disabled={o.disabled}>{o.label}</S.Item>
		{/each}
	</S.Content>
</S.Root>
