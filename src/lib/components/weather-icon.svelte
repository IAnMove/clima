<script lang="ts">
	import type { WeatherCondition } from '$lib/domain/weather';

	interface Props {
		condition: WeatherCondition;
		night?: boolean;
		size?: number;
		/** Texto para lectores de pantalla; sin él, el icono es decorativo. */
		label?: string;
	}

	let { condition, night = false, size = 32, label }: Props = $props();

	const CLOUD = 'M15 36h19a8 8 0 0 0 1.2-15.9A11 11 0 0 0 14 22.2 7 7 0 0 0 15 36z';
	const showsOrb = $derived(condition === 'clear' || condition === 'partly' || condition === 'unknown');
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 48 48"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#if condition === 'clear'}
		{#if night}
			<path class="moon" d="M36 29.5A13 13 0 1 1 18.5 12a10.5 10.5 0 0 0 17.5 17.5z" />
		{:else}
			<circle class="sun" cx="24" cy="24" r="8" />
			<path
				class="rays"
				d="M24 6v4M24 38v4M6 24h4M38 24h4M11.3 11.3l2.8 2.8M33.9 33.9l2.8 2.8M11.3 36.7l2.8-2.8M33.9 14.1l2.8-2.8"
			/>
		{/if}
	{:else if showsOrb}
		{#if night}
			<path class="moon" d="M21 17.5A8 8 0 1 1 11 7.2a6.500 6.500 0 0 0 10 10.300z" />
		{:else}
			<circle class="sun" cx="17" cy="16" r="6" />
			<path class="rays" d="M17 4v2.500M5 16h2.500M8.500 7.500l1.800 1.800M25.500 7.500l-1.800 1.800" />
		{/if}
		<path class="cloud" transform="translate(4 4)" d={CLOUD} />
	{:else if condition === 'cloudy'}
		<path class="cloud back" transform="translate(7 -6) scale(0.92)" d={CLOUD} />
		<path class="cloud" transform="translate(-2 3)" d={CLOUD} />
	{:else}
		<path class="cloud" transform="translate(0 -7)" d={CLOUD} />
		{#if condition === 'rain'}
			<path class="rain" d="M17 34.500l-2.500 7M25.500 34.500l-2.500 7M34 34.500l-2.500 7" />
		{:else if condition === 'snow'}
			<path class="snow" d="M16 36v.01M24 36v.01M32 36v.01M20 42v.01M28 42v.01" />
		{:else if condition === 'storm'}
			<path class="bolt" d="M26 25l-6 9h6l-3 9 9-12h-6l3-6z" />
		{:else}
			<path d="M10 35h28M14 41h20" />
		{/if}
	{/if}
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}

	.sun {
		fill: var(--icon-sun);
		stroke: var(--icon-sun);
	}

	.rays {
		stroke: var(--icon-sun);
	}

	.moon {
		fill: var(--icon-moon);
		stroke: var(--icon-moon);
	}

	/* El relleno tapa lo que queda detrás y separa las dos nubes. */
	.cloud {
		fill: var(--icon-cloud);
	}

	.back {
		opacity: 0.55;
	}

	.rain {
		stroke: var(--rain);
		stroke-width: 2.600;
	}

	.snow {
		stroke: var(--rain);
		stroke-width: 4;
	}

	.bolt {
		fill: var(--icon-sun);
		stroke: var(--icon-sun);
		stroke-width: 1;
	}
</style>
