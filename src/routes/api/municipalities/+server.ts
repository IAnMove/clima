import { json } from '@sveltejs/kit';
import { getDirectory } from '$lib/application/get-directory';
import { PROVINCES } from '$lib/geo/territory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { CACHE } from '$lib/server/cache-control';
import { normalizeSearchValue } from '$lib/utils/text';
import type { RequestHandler } from './$types';

const SEARCH_LIMIT = 10;

/**
 * - sin parámetros: lista de provincias
 * - `?q=`: los municipios que mejor encajan en toda España (autocompletado)
 * - `?province=` y, si se quiere, `q=`: municipios de una provincia
 */
export const GET: RequestHandler = async ({ url }) => {
	const province = (url.searchParams.get('province') ?? '').trim();
	const query = normalizeSearchValue((url.searchParams.get('q') ?? '').slice(0, 80));

	if (!province && !query) {
		return json(
			{ status: 'ok', provinces: PROVINCES.map((item) => item.name) },
			{ headers: { 'cache-control': CACHE.directory } }
		);
	}

	const directory = await getDirectory(getWeatherProvider());
	const headers = { 'cache-control': directory.complete ? CACHE.directory : CACHE.degraded };

	if (!province) {
		return json(
			{
				status: 'ok',
				complete: directory.complete,
				municipalities: directory
					.search(query, SEARCH_LIMIT)
					.map((item) => directory.linkOf(item))
			},
			{ headers }
		);
	}

	const provinceQuery = normalizeSearchValue(province);
	const municipalities = PROVINCES.filter((item) =>
		[item.name, ...item.aliases].some((name) => normalizeSearchValue(name).includes(provinceQuery))
	)
		.flatMap((item) =>
			query
				? directory.search(query, directory.size, item.code)
				: directory.listProvince(item.code)
		)
		.map((item) => ({ ...item, path: directory.pathOf(item) }));

	return json(
		{
			status: 'ok',
			province,
			complete: directory.complete,
			total: municipalities.length,
			municipalities
		},
		{ headers }
	);
};
