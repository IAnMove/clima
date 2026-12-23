<script lang="ts">
	import type { WindDirection } from '$lib/domain/weather';
	import { windDegrees } from '$lib/weather/format';
	import Icon from './icon.svelte';

	let { direction, size = 18 }: { direction: WindDirection | null; size?: number } = $props();

	const degrees = $derived(windDegrees(direction));
</script>

{#if degrees !== null}
	<!-- AEMET indica de dónde viene el viento; la flecha apunta hacia dónde va. -->
	<span style:transform="rotate({degrees + 180}deg)"><Icon name="arrow" {size} /></span>
{/if}

<style>
	span {
		display: inline-grid;
		vertical-align: -0.2em;
	}
</style>
