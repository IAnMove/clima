import { error, redirect } from '@sveltejs/kit';
import { buildCityView, type AmbiguousView, type CityView } from '$lib/application/city-view';
import { getWeatherByCity } from '$lib/application/get-weather-by-city';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { ambiguousSeo, type PageSeo } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import { labelFromSlug, toSlug } from '$lib/utils/text';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
	params,
	url,
	setHeaders
}): Promise<{ view: CityView | AmbiguousView; seo: PageSeo }> => {
	// `/favicon.ico`, `/wp-login.php`… no son municipios.
	if (params.city.includes('.')) {
		error(404, 'Aquí no hay ninguna página.');
	}

	const result = await getWeatherByCity(getWeatherProvider(), {
		citySlug: params.city,
		code: url.searchParams.get('code'),
		province: url.searchParams.get('province')
	});
	const name = labelFromSlug(params.city);

	switch (result.status) {
		case 'ok': {
			if (result.match !== 'exact') {
				// Otro nombre del mismo municipio: se lleva a su URL de siempre.
				redirect(result.match === 'alias' ? 301 : 302, result.directory.pathOf(result.municipality));
			}
			const page = buildCityView(result);
			setHeaders({ 'cache-control': result.report ? CACHE.weather : CACHE.degraded });
			return page;
		}

		case 'ambiguous':
			setHeaders({ 'cache-control': CACHE.weather });
			return {
				view: {
					kind: 'ambiguous',
					name,
					candidates: result.candidates.map((item) => result.directory.linkOf(item))
				},
				seo: ambiguousSeo(name, toSlug(params.city))
			};

		case 'not_found':
			error(404, {
				message: `No hay ningún municipio llamado «${name}» en el listado de AEMET.`,
				suggestions: result.suggestions.map((item) => result.directory.linkOf(item))
			});

		case 'unavailable':
			setHeaders({ 'retry-after': '120' });
			error(
				503,
				'Ahora mismo no podemos consultar el listado de municipios de AEMET. Vuelve a probar en un par de minutos.'
			);
	}
};
