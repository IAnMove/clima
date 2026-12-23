import type { Municipality } from '$lib/domain/municipality';
import type { WeatherProvider } from '$lib/domain/ports/weather-provider';
import { withTimeout } from '$lib/utils/async';
import { MunicipalityDirectory } from './municipality-directory';

/** Lo que una página espera por el maestro antes de seguir con la lista propia. */
const DIRECTORY_BUDGET_MS = 2_500;

let current: { source: Municipality[]; directory: MunicipalityDirectory } | null = null;
let fallback: MunicipalityDirectory | null = null;

/**
 * Directorio de municipios. Nunca rechaza: sin maestro de AEMET devuelve el índice de
 * municipios principales y la descarga sigue en segundo plano.
 */
export async function getDirectory(provider: WeatherProvider): Promise<MunicipalityDirectory> {
	const municipalities = await withTimeout(
		provider.listMunicipalities(),
		DIRECTORY_BUDGET_MS,
		null
	);

	if (!municipalities) {
		fallback ??= MunicipalityDirectory.fromFeatured();
		return current?.directory ?? fallback;
	}

	// La caché devuelve el mismo array hasta que se renueva: el índice se rehace solo entonces.
	if (current?.source !== municipalities) {
		current = {
			source: municipalities,
			directory: MunicipalityDirectory.fromMaster(municipalities)
		};
	}
	return current.directory;
}
