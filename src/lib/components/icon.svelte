<script module lang="ts">
	const PATHS = {
		search: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.200-4.200',
		close: 'M6 6l12 12M18 6L6 18',
		star: 'M12 3.600l2.600 5.300 5.800.800-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.600 9.700l5.800-.800z',
		share: 'M12 15V4M8 7.500L12 3.500l4 4M6 11.500H5v9h14v-9h-1',
		link: 'M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1',
		pin: 'M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
		clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
		chevron: 'M6 9l6 6 6-6',
		left: 'M15 6l-6 6 6 6',
		right: 'M9 6l6 6-6 6',
		arrow: 'M12 19V5M7 10l5-5 5 5',
		drop: 'M12 3.200s6 6.400 6 10.800a6 6 0 0 1-12 0c0-4.400 6-10.800 6-10.800z',
		wind: 'M3 8h10.500a2.500 2.500 0 1 0-2.500-2.500M3 12h15.500a2.500 2.500 0 1 1-2.500 2.500M3 16h7',
		humidity: 'M12 3.200s6 6.400 6 10.800a6 6 0 0 1-12 0c0-4.400 6-10.800 6-10.800zM9 14.500c1 .800 2 .800 3 0s2-.800 3 0',
		uv: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100',
		snow: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500',
		thermometer: 'M10 14.500V5a2 2 0 0 1 4 0v9.500a4 4 0 1 1-4 0z',
		alert: 'M12 4L2.800 20h18.400zM12 10v4.500M12 17.300v.01'
	} as const;

	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	interface Props {
		name: IconName;
		size?: number;
		filled?: boolean;
	}

	let { name, size = 20, filled = false }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill={filled ? 'currentColor' : 'none'}
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={PATHS[name]} />
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
</style>
