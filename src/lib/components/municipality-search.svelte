<script lang="ts">
	import { goto } from '$app/navigation';
	import type { MunicipalityLink } from '$lib/domain/municipality';
	import { FEATURED_MUNICIPALITIES } from '$lib/geo/featured-municipalities';
	import { provinceOfCode } from '$lib/geo/territory';
	import { savedPlaces } from '$lib/state/saved-places.svelte';
	import { normalizeSearchValue, toSlug } from '$lib/utils/text';
	import Icon from './icon.svelte';

	interface Props {
		size?: 'large' | 'compact';
		label?: string;
		initialQuery?: string;
		onNavigate?: () => void;
	}

	let {
		size = 'compact',
		label = 'Buscar un municipio',
		initialQuery = '',
		onNavigate
	}: Props = $props();

	interface Section {
		title: string | null;
		items: MunicipalityLink[];
	}

	const DEBOUNCE_MS = 110;
	const MAX_RESULTS = 8;

	const uid = $props.id();
	const listId = `${uid}-lista`;

	const featured = FEATURED_MUNICIPALITIES.map(({ code, name }) => ({
		code,
		name,
		province: provinceOfCode(code)?.name ?? null,
		path: `/${toSlug(name)}`,
		key: normalizeSearchValue(name)
	}));

	// svelte-ignore state_referenced_locally
	let query = $state(initialQuery);
	let open = $state(false);
	let activeIndex = $state(-1);
	let remote = $state.raw<{ key: string; items: MunicipalityLink[] } | null>(null);
	let failed = $state(false);
	let form = $state<HTMLFormElement | null>(null);

	const key = $derived(normalizeSearchValue(query));

	/** Resultado inmediato con las ciudades principales mientras responde el servidor. */
	const local = $derived.by<MunicipalityLink[]>(() => {
		if (!key) {
			return [];
		}
		const starts = featured.filter((item) => item.key.startsWith(key));
		const words = featured.filter(
			(item) => !item.key.startsWith(key) && item.key.includes(` ${key}`)
		);
		return [...starts, ...words].slice(0, MAX_RESULTS);
	});

	const isSettled = $derived(remote?.key === key);

	const sections = $derived.by<Section[]>(() => {
		if (!key) {
			return [
				{ title: 'Favoritos', items: savedPlaces.favorites.slice(0, 5) },
				{ title: 'Últimas visitas', items: savedPlaces.recent }
			].filter((section) => section.items.length > 0);
		}
		const items = remote && isSettled ? remote.items : local;
		return items.length ? [{ title: null, items: items.slice(0, MAX_RESULTS) }] : [];
	});

	const options = $derived(sections.flatMap((section) => section.items));
	const showEmpty = $derived(Boolean(key) && options.length === 0 && (isSettled || failed));
	const expanded = $derived(open && (options.length > 0 || showEmpty));
	const status = $derived(
		!expanded
			? ''
			: showEmpty
				? 'Sin resultados'
				: `${options.length} ${options.length === 1 ? 'sugerencia' : 'sugerencias'}`
	);

	$effect(() => {
		const current = key;
		if (!open || current.length < 2 || remote?.key === current) {
			return;
		}

		const controller = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const response = await fetch(`/api/municipalities?q=${encodeURIComponent(current)}`, {
					signal: controller.signal
				});
				if (!response.ok) {
					throw new Error(String(response.status));
				}
				const body = (await response.json()) as { municipalities: MunicipalityLink[] };
				remote = { key: current, items: body.municipalities };
				failed = false;
			} catch {
				failed = !controller.signal.aborted;
			}
		}, DEBOUNCE_MS);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	function optionId(index: number): string {
		return `${uid}-opcion-${index}`;
	}

	function sectionOffset(sectionIndex: number): number {
		return sections
			.slice(0, sectionIndex)
			.reduce((total, section) => total + section.items.length, 0);
	}

	function close(): void {
		open = false;
		activeIndex = -1;
	}

	function move(step: 1 | -1): void {
		if (!options.length) {
			return;
		}
		open = true;
		const from = activeIndex < 0 && step < 0 ? 0 : activeIndex;
		activeIndex = (from + step + options.length) % options.length;
		requestAnimationFrame(() =>
			document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' })
		);
	}

	function onkeydown(event: KeyboardEvent): void {
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault();
				move(1);
				break;
			case 'ArrowUp':
				event.preventDefault();
				move(-1);
				break;
			case 'Escape':
				if (expanded) {
					event.preventDefault();
					event.stopPropagation();
					close();
				}
				break;
		}
	}

	function visited(): void {
		close();
		query = '';
		onNavigate?.();
	}

	/** Intro abre la opción activa o la única evidente; si no, la página de resultados. */
	function onsubmit(event: SubmitEvent): void {
		if (!key && activeIndex < 0) {
			event.preventDefault();
			return;
		}
		const exact = options.filter((item) => normalizeSearchValue(item.name) === key);
		const choice =
			options[activeIndex] ??
			(options.length === 1 ? options[0] : exact.length === 1 ? exact[0] : undefined);

		event.preventDefault();
		const target = choice?.path ?? `/buscar?q=${encodeURIComponent(query.trim())}`;
		visited();
		void goto(target);
	}

	function onfocusout(event: FocusEvent): void {
		const next = event.relatedTarget;
		if (next instanceof Node && !form?.contains(next)) {
			close();
		}
	}

	function onpointerdown(event: PointerEvent): void {
		if (open && event.target instanceof Node && !form?.contains(event.target)) {
			close();
		}
	}
</script>

<svelte:window {onpointerdown} />

<form
	bind:this={form}
	class={size}
	role="search"
	action="/buscar"
	method="get"
	{onsubmit}
	{onfocusout}
>
	<label class="sr-only" for="{uid}-campo">{label}</label>
	<div class="field">
		<span class="lens"><Icon name="search" /></span>
		<input
			id="{uid}-campo"
			name="q"
			type="text"
			role="combobox"
			aria-expanded={expanded}
			aria-controls={listId}
			aria-autocomplete="list"
			aria-activedescendant={expanded && activeIndex >= 0 ? optionId(activeIndex) : undefined}
			autocomplete="off"
			autocapitalize="words"
			spellcheck="false"
			enterkeyhint="search"
			placeholder="Busca un municipio"
			bind:value={query}
			oninput={() => {
				open = true;
				activeIndex = -1;
			}}
			onfocus={() => (open = true)}
			onclick={() => (open = true)}
			{onkeydown}
		/>
		{#if query}
			<button
				type="button"
				class="clear"
				aria-label="Borrar la búsqueda"
				onclick={() => {
					query = '';
					activeIndex = -1;
					form?.querySelector('input')?.focus();
				}}
			>
				<Icon name="close" size={18} />
			</button>
		{/if}
		{#if size === 'large'}
			<button type="submit" class="submit">Ver el tiempo</button>
		{/if}
	</div>

	<div class="popup" hidden={!expanded}>
		<div id={listId} role="listbox" aria-label="Municipios">
			{#each sections as section, sectionIndex (section.title ?? 'resultados')}
				<div role="group" aria-label={section.title ?? 'Resultados'}>
					{#if section.title}
						<p class="group-title" aria-hidden="true">{section.title}</p>
					{/if}
					{#each section.items as item, itemIndex (item.code)}
						{@const index = sectionOffset(sectionIndex) + itemIndex}
						<a
							id={optionId(index)}
							role="option"
							tabindex="-1"
							aria-selected={index === activeIndex}
							href={item.path}
							onclick={() => setTimeout(visited)}
						>
							<span>{item.name}</span>
							{#if item.province && item.province !== item.name}
								<small>{item.province}</small>
							{/if}
						</a>
					{/each}
				</div>
			{/each}
		</div>
		{#if showEmpty}
			<p class="empty">
				{failed
					? 'No hemos podido completar la búsqueda. Comprueba tu conexión.'
					: 'Ningún municipio se llama así. Revisa el nombre o prueba con uno cercano.'}
			</p>
		{/if}
	</div>
	<p class="sr-only" role="status">{status}</p>
</form>

<style>
	form {
		position: relative;
		width: 100%;
		color: var(--ink);
		text-shadow: none;
	}

	.field {
		display: flex;
		align-items: center;
		height: 44px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
	}

	.field:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 30%, transparent);
	}

	.lens {
		padding-left: 0.9rem;
		color: var(--ink-2);
	}

	input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0 0.7rem;
		border: 0;
		outline: none;
		background: none;
		/* Menos de 16px hace que iOS amplíe la página al enfocar. */
		font-size: 1rem;
	}

	input::placeholder {
		color: var(--ink-2);
		opacity: 1;
	}

	.clear {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--ink-2);
	}

	.large .field {
		height: 60px;
		padding-right: 6px;
		border-color: transparent;
	}

	.large .lens {
		padding-left: 1.2rem;
	}

	.large input {
		font-size: 1.15rem;
	}

	.submit {
		height: 48px;
		padding: 0 1.4rem;
		border: 0;
		border-radius: 999px;
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 650;
		white-space: nowrap;
	}

	.submit:hover {
		background: color-mix(in srgb, var(--accent) 86%, var(--ink));
	}

	@media (max-width: 480px) {
		.submit {
			display: none;
		}
	}

	.popup {
		position: absolute;
		z-index: 20;
		inset: calc(100% + 6px) 0 auto;
		max-height: min(60vh, 420px);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 16px 40px -12px rgb(5 15 30 / 0.4);
	}

	.popup[hidden] {
		display: none;
	}

	.group-title {
		padding: 0.6rem 0.75rem 0.2rem;
		color: var(--ink-2);
		font-size: var(--step-small);
		font-weight: 600;
	}

	a {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.65rem 0.75rem;
		border-radius: var(--radius-small);
		color: var(--ink);
		text-decoration: none;
	}

	a:hover,
	a[aria-selected='true'] {
		background: var(--accent-soft);
	}

	a[aria-selected='true'] {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	small {
		color: var(--ink-2);
		font-size: var(--step-small);
		text-align: right;
	}

	.empty {
		padding: 0.75rem;
		color: var(--ink-2);
	}
</style>
