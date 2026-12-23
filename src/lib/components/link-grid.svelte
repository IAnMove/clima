<script lang="ts">
	interface Item {
		name: string;
		path: string;
		province?: string | null;
	}

	interface Props {
		items: Item[];
		/** Añade la provincia bajo el nombre, para distinguir homónimos. */
		showProvince?: boolean;
	}

	let { items, showProvince = true }: Props = $props();
</script>

<ul class="link-grid">
	{#each items as item (item.path)}
		<li>
			<a href={item.path}>
				{item.name}
				{#if showProvince && item.province && item.province !== item.name}
					<small>{item.province}</small>
				{/if}
			</a>
		</li>
	{/each}
</ul>
