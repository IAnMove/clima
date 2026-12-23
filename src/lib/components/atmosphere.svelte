<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { WeatherCondition } from '$lib/domain/weather';
	import { horizonPath, isOpenSky, skyGradient, type SkyMoment } from '$lib/weather/sky';
	import WeatherFxLayer from './weather-fx-layer.svelte';

	interface Props {
		condition: WeatherCondition;
		moment: SkyMoment;
		windKmh?: number | null;
		precipitationProbabilityPercent?: number | null;
		/** Fija el perfil del horizonte; se usa el código INE. */
		seed?: number;
		altitudeM?: number | null;
		children: Snippet;
	}

	let {
		condition,
		moment,
		windKmh = 0,
		precipitationProbabilityPercent = 0,
		seed = 28,
		altitudeM = null,
		children
	}: Props = $props();

	const isNight = $derived(moment.phase === 'night');
	const isWet = $derived(condition === 'rain' || condition === 'snow' || condition === 'storm');
	// Si AEMET describe lluvia, se ve llover aunque la probabilidad del tramo sea baja.
	const fxPrecipitation = $derived(
		isWet ? Math.max(35, precipitationProbabilityPercent ?? 0) : 0
	);

	const style = $derived.by(() => {
		const [top, middle, bottom] = skyGradient(condition, moment.phase);
		const x = 10 + moment.progress * 80;
		const y = 88 - Math.sin(Math.PI * moment.progress) * 42;
		return [
			`--sky-top:${top}`,
			`--sky-middle:${middle}`,
			`--sky-bottom:${bottom}`,
			`--orb-x:${x.toFixed(1)}%`,
			`--orb-y:${y.toFixed(1)}px`
		].join(';');
	});
</script>

<div class="scene" {style}>
	<div class="backdrop" aria-hidden="true">
		{#if isOpenSky(condition)}
			<span class="orb" class:moon={isNight}></span>
		{/if}
		<svg class="ridges" viewBox="0 0 1200 200" preserveAspectRatio="none">
			<path d={horizonPath(seed, altitudeM, 0)} opacity="0.28" />
			<path d={horizonPath(seed + 3, altitudeM, 1)} opacity="0.42" />
		</svg>
		<WeatherFxLayer
			{condition}
			{isNight}
			windKmh={windKmh ?? 0}
			precipitationProbabilityPercent={fxPrecipitation}
		/>
		<div class="veil"></div>
		<svg class="ridges ground" viewBox="0 0 1200 200" preserveAspectRatio="none">
			<path d={horizonPath(seed + 7, altitudeM, 2)} />
		</svg>
	</div>
	<div class="content wrap">
		{@render children()}
	</div>
</div>

<style>
	.scene {
		position: relative;
		isolation: isolate;
		color: #fff;
		background-color: var(--sky-middle);
		background-image: linear-gradient(
			180deg,
			var(--sky-top) 0%,
			var(--sky-middle) 55%,
			var(--sky-bottom) 100%
		);
	}

	.backdrop {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
	}

	/* El astro solo se mueve por la franja superior, donde nunca hay texto. */
	.orb {
		position: absolute;
		left: var(--orb-x);
		top: var(--orb-y);
		width: 52px;
		height: 52px;
		margin: -26px 0 0 -26px;
		border-radius: 50%;
		background: #ffe3a1;
		box-shadow:
			0 0 28px 8px rgb(255 214 130 / 0.55),
			0 0 130px 60px rgb(255 206 120 / 0.2);
	}

	.orb.moon {
		width: 34px;
		height: 34px;
		margin: -17px 0 0 -17px;
		background: radial-gradient(circle at 36% 34%, #fdfdff 0 45%, #d5dbec 100%);
		box-shadow: 0 0 44px 10px rgb(200 212 255 / 0.22);
	}

	.ridges {
		position: absolute;
		inset: auto 0 -1px;
		width: 100%;
		height: clamp(110px, 17vw, 190px);
		fill: #06101f;
	}

	.ridges.ground {
		fill: var(--page);
	}

	/* Garantiza el contraste del texto sea cual sea el tiempo que haga detrás. */
	.veil {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			rgb(3 10 22 / 0) 60px,
			rgb(3 10 22 / 0.4) 140px,
			rgb(3 10 22 / 0.44) 100%
		);
	}

	.content {
		padding-top: 128px;
		padding-bottom: clamp(5rem, 10vw, 7rem);
		text-shadow: 0 1px 10px rgb(3 10 22 / 0.35);
	}

	@media (forced-colors: active) {
		.backdrop {
			display: none;
		}
	}
</style>
