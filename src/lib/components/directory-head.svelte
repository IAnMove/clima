<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Landscape } from '$lib/geo/landscape';
	import type { Crumb } from '$lib/seo';
	import type { SkyMoment } from '$lib/weather/sky';
	import Atmosphere from './atmosphere.svelte';
	import Breadcrumbs from './breadcrumbs.svelte';

	interface Props {
		crumbs: Crumb[];
		title: string;
		/** Paisaje de la cabecera y código con el que se dibuja. */
		scene: { landscape: Landscape; code: string };
		children: Snippet;
	}

	let { crumbs, title, scene, children }: Props = $props();

	/** Es una ilustración y no un parte: siempre de día y sin animación. */
	const DAYTIME: SkyMoment = { phase: 'day', progress: 0.68 };
</script>

<header>
	<Atmosphere
		condition="clear"
		moment={DAYTIME}
		landscape={scene.landscape}
		code={scene.code}
		effects={false}
	>
		<Breadcrumbs {crumbs} />
		<div class="layout">
			<h1>{title}</h1>
			<div class="prose">{@render children()}</div>
		</div>
	</Atmosphere>
</header>

<style>
	.layout {
		display: grid;
		gap: 0.9rem;
		margin-top: 0.35rem;
	}

	h1 {
		max-width: 20ch;
		font-size: var(--step-3);
		font-weight: 750;
		letter-spacing: -0.03em;
	}

	.prose :global(a) {
		color: inherit;
	}

	@media (min-width: 1024px) {
		.layout {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: start;
			gap: 3.5rem;
			margin-top: 1rem;
		}

		h1 {
			font-size: clamp(2.6rem, 1.6rem + 2vw, 3.9rem);
			line-height: 1.05;
		}

		.prose {
			padding-top: 0.4rem;
			font-size: 1.1rem;
		}
	}
</style>
