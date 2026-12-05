<script lang="ts">
	import { parseDate, type DateValue } from '@internationalized/date';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import { Calendar } from '#lib/components/ui/calendar/index.ts';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { todayWib } from '#lib/format.ts';
	import { cn } from '#lib/utils.ts';

	let {
		value,
		onchange,
		id,
		label,
		placeholder = 'Any date'
	}: {
		/** YYYY-MM-DD (a WIB calendar day) or '' for none. */
		value: string;
		onchange: (v: string) => void;
		id?: string;
		label?: string;
		placeholder?: string;
	} = $props();

	let open = $state(false);
	const date = $derived<DateValue | undefined>(value ? parseDate(value) : undefined);
	const shown = $derived(
		value
			? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', {
					day: 'numeric',
					month: 'short',
					year: 'numeric',
					timeZone: 'UTC'
				})
			: placeholder
	);

	function pick(v: string) {
		onchange(v);
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger
		{id}
		aria-label={label ? `${label}: ${value ? shown : 'none'}` : undefined}
		class={cn(
			buttonVariants({ variant: 'outline' }),
			'w-full justify-between px-3 font-normal',
			!value && 'text-muted-foreground'
		)}
	>
		<span class="truncate">{shown}</span>
		<CalendarIcon class="size-4 text-muted-foreground" aria-hidden="true" />
	</Popover.Trigger>
	<Popover.Content class="w-auto p-2" align="start">
		<Calendar
			type="single"
			value={date}
			onValueChange={(d: DateValue | undefined) => pick(d ? d.toString() : '')}
			weekStartsOn={1}
			maxValue={parseDate(todayWib(Date.now()))}
			initialFocus
		/>
		{#if value}
			<button
				type="button"
				class={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'mt-1 w-full')}
				onclick={() => pick('')}>Clear</button
			>
		{/if}
	</Popover.Content>
</Popover.Root>
