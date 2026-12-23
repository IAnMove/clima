import { json } from '@sveltejs/kit';
import { getWeatherByCity } from '$lib/application/get-weather-by-city';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { CACHE } from '$lib/server/cache-control';
import { labelFromSlug } from '$lib/utils/text';
import type { RequestHandler } from './$types';

const RETRY_AFTER_SECONDS = '60';

export const GET: RequestHandler = async ({ params, url }) => {
	const provider = getWeatherProvider();
	const result = await getWeatherByCity(provider, {
		citySlug: params.city,
		code: url.searchParams.get('code'),
		province: url.searchParams.get('province')
	});
	const cityName = labelFromSlug(params.city);

	switch (result.status) {
		case 'ok': {
			const base = {
				provider: provider.id,
				municipality: result.municipality,
				canonicalPath: result.directory.pathOf(result.municipality)
			};
			return result.report
				? json(
						{ status: 'ok', ...base, report: result.report },
						{ headers: { 'cache-control': CACHE.weather } }
					)
				: json(
						{
							status: 'degraded',
							message: 'AEMET no está disponible ahora mismo.',
							...base,
							report: null
						},
						{
							status: 503,
							headers: { 'cache-control': CACHE.none, 'retry-after': RETRY_AFTER_SECONDS }
						}
					);
		}

		case 'ambiguous':
			return json(
				{
					status: 'ambiguous',
					message: `Hay varios municipios llamados "${cityName}"`,
					candidates: result.candidates.map((item) => ({
						...item,
						path: result.directory.pathOf(item)
					}))
				},
				{ status: 409, headers: { 'cache-control': CACHE.weather } }
			);

		case 'not_found':
			return json(
				{
					status: 'not_found',
					message: `No se encontró el municipio "${cityName}"`,
					suggestions: result.suggestions.map((item) => ({
						...item,
						path: result.directory.pathOf(item)
					})),
					provinceSuggestions: result.provinceSuggestions
				},
				{ status: 404, headers: { 'cache-control': CACHE.weather } }
			);

		case 'unavailable':
			return json(
				{ status: 'error', message: 'No se pudo consultar el listado de municipios de AEMET.' },
				{
					status: 503,
					headers: { 'cache-control': CACHE.none, 'retry-after': RETRY_AFTER_SECONDS }
				}
			);
	}
};
