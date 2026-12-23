import { building } from '$app/environment';
import { getDirectory } from '$lib/application/get-directory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit';

/** Adelanta la descarga del maestro de municipios sin retrasar el arranque. */
export const init: ServerInit = () => {
	if (building) {
		return;
	}
	const provider = getWeatherProvider();
	provider
		.listMunicipalities()
		.then(() => getDirectory(provider))
		.catch((error: unknown) => {
			console.warn(
				'Arranque sin maestro de municipios de AEMET:',
				error instanceof Error ? error.message : error
			);
		});
};

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	return response;
};

export const handleError: HandleServerError = ({ error, event, status }) => {
	if (status === 404) {
		return { message: 'Aquí no hay ninguna página.' };
	}
	console.error(`Error ${status} en ${event.url.pathname}`, error);
	return { message: 'Algo ha fallado al preparar esta página. Vuelve a intentarlo en un momento.' };
};
