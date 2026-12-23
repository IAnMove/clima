<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { WeatherCondition } from '$lib/domain/weather';
	import { WeatherFxEngine } from './weather-fx/canvas2d-engine';
	import type { WeatherFxInput } from './weather-fx/types';

	interface Props {
		condition: WeatherCondition;
		windKmh?: number;
		precipitationProbabilityPercent?: number;
		isNight?: boolean;
	}

	let {
		condition,
		windKmh = 0,
		precipitationProbabilityPercent = 0,
		isNight = false
	}: Props = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let engine = $state.raw<WeatherFxEngine | null>(null);
	let qualityScale = $state(0.5);

	const input = $derived<WeatherFxInput>({
		condition,
		windKmh: Math.max(0, windKmh),
		precipitationProbabilityPercent: Math.max(0, precipitationProbabilityPercent),
		isNight,
		qualityScale,
		still: prefersReducedMotion.current
	});

	onMount(() => {
		if (!canvas) {
			return;
		}

		const target = canvas;
		qualityScale = detectQualityScale();

		let created: WeatherFxEngine;
		try {
			created = new WeatherFxEngine(target, input);
		} catch {
			// Sin canvas queda el cielo en CSS, que ya es una escena completa.
			return;
		}
		engine = created;

		const resizeObserver = new ResizeObserver(() => {
			qualityScale = detectQualityScale();
			created.resize(target.clientWidth, target.clientHeight);
		});
		resizeObserver.observe(target);

		const intersectionObserver = new IntersectionObserver(([entry]) => {
			created.setVisible(entry.isIntersecting);
		});
		intersectionObserver.observe(target);

		return () => {
			resizeObserver.disconnect();
			intersectionObserver.disconnect();
			created.destroy();
			engine = null;
		};
	});

	$effect(() => {
		engine?.setInput(input);
	});

	/** Menos partículas y resolución en pantallas pequeñas y equipos modestos. */
	function detectQualityScale(): number {
		const matches = (query: string): boolean => window.matchMedia(query).matches;
		const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
		const threads = navigator.hardwareConcurrency || 8;

		let scale = matches('(max-width: 520px)')
			? 0.34
			: matches('(pointer: coarse), (max-width: 900px)')
				? 0.5
				: 1;
		if (deviceMemory <= 4) scale *= 0.75;
		if (threads <= 4) scale *= 0.8;
		return Math.max(0.12, scale);
	}
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
	canvas {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
