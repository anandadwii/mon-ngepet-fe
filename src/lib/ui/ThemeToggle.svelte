<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { getThemePref, setThemePref, type ThemePref } from './theme';

	let pref = $state<ThemePref>(getThemePref());
</script>

<Segmented
	nowrap
	stretch
	label="Theme"
	value={pref}
	options={[
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' },
		{ value: 'system', label: 'Auto' }
	]}
	onchange={(v) => {
		pref = v as ThemePref;
		setThemePref(pref);
	}}
/>
