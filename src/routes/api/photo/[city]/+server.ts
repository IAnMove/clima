import { json } from '@sveltejs/kit';
import { getDirectory } from '$lib/application/get-directory';
import { getMunicipalityPhoto } from '$lib/infrastructure/photos/municipality-photo';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { CACHE } from '$lib/server/cache-control';
import type { RequestHandler } from './$types';

/**
 * Foto del municipio, para cuando la ficha se ha servido antes de tenerla. `photo: null` es una
 * respuesta válida: ese municipio no tiene ninguna foto que merezca la pena.
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const directory = await getDirectory(getWeatherProvider());
	const resolution = directory.resolve({
		slug: params.city,
		code: url.searchParams.get('code'),
		province: url.searchParams.get('province')
	});
	if (resolution.kind !== 'resolved') {
		return json(
			{ status: resolution.kind, photo: null },
			{
				status: resolution.kind === 'ambiguous' ? 409 : 404,
				headers: { 'cache-control': CACHE.degraded }
			}
		);
	}

	try {
		const photo = await getMunicipalityPhoto(resolution.municipality);
		return json({ status: 'ok', photo }, { headers: { 'cache-control': CACHE.photo } });
	} catch (error) {
		console.warn(
			`Sin foto para ${resolution.municipality.code}:`,
			error instanceof Error ? error.message : error
		);
		return json(
			{ status: 'error', photo: null },
			{ status: 503, headers: { 'cache-control': CACHE.none, 'retry-after': '300' } }
		);
	}
};
