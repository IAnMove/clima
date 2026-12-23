<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Crumb } from '$lib/seo';
	import Breadcrumbs from './breadcrumbs.svelte';

	interface Props {
		crumbs: Crumb[];
		title: string;
		children: Snippet;
	}

	let { crumbs, title, children }: Props = $props();
</script>

<header>
	<Breadcrumbs {crumbs} />
	<h1>{title}</h1>
	<div class="prose">{@render children()}</div>
</header>

<style>
	header {
		display: grid;
		gap: 0.9rem;
	}

	h1 {
		max-width: 22ch;
		font-size: var(--step-3);
		font-weight: 750;
		letter-spacing: -0.03em;
	}

	.prose {
		font-size: var(--step-1);
	}
</style>
