<script lang="ts">
	import type { Crumb } from '$lib/seo';

	let { crumbs }: { crumbs: Crumb[] } = $props();
</script>

<nav aria-label="Ruta de navegación">
	<ol>
		{#each crumbs as crumb, index (crumb.path)}
			<li>
				{#if index === crumbs.length - 1}
					<span aria-current="page">{crumb.name}</span>
				{:else}
					<a href={crumb.path}>{crumb.name}</a>
					<span class="separator" aria-hidden="true">›</span>
				{/if}
			</li>
		{/each}
	</ol>
</nav>

<style>
	ol {
		display: flex;
		flex-wrap: wrap;
		font-size: var(--step-small);
	}

	li {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
	}

	a {
		padding-block: 0.3rem;
		color: inherit;
		text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
	}

	a:hover {
		text-decoration-color: currentColor;
	}

	.separator {
		margin-inline: 0.5rem;
	}
</style>
