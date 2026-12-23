import { redirect } from '@sveltejs/kit';
import { getDirectory } from '$lib/application/get-directory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { searchSeo } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import type { PageServerLoad } from './$types';

const RESULT_LIMIT = 50;

/** Buscador sin JavaScript y destino del `SearchAction` de los datos estructurados. */
export const load: PageServerLoad = async ({ url, setHeaders }) => {
	const query = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
	if (!query) {
		return { seo: searchSeo(''), query, results: [], complete: true };
	}

	const directory = await getDirectory(getWeatherProvider());
	const resolution = directory.resolve({ slug: query });
	if (resolution.kind === 'resolved' && resolution.match !== 'partial') {
		redirect(302, directory.pathOf(resolution.municipality));
	}

	setHeaders({ 'cache-control': directory.complete ? CACHE.weather : CACHE.degraded });
	return {
		seo: searchSeo(query),
		query,
		results: directory.search(query, RESULT_LIMIT).map((item) => directory.linkOf(item)),
		complete: directory.complete
	};
};
