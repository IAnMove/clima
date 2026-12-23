import type { WeatherProvider } from '$lib/domain/ports/weather-provider';

const MAX_FAILURES = 2;

let running = false;

/**
 * Renueva en segundo plano la predicción de unas pocas ciudades, de una en una para no
 * restar hueco a las visitas. La caché decide si cada una necesita una petición real.
 */
export async function warmWeather(
	provider: WeatherProvider,
	codes: readonly string[]
): Promise<void> {
	if (running) {
		return;
	}
	running = true;
	let failures = 0;
	for (const code of codes) {
		try {
			await provider.getWeather(code);
		} catch {
			failures += 1;
		}
		if (failures >= MAX_FAILURES) {
			// AEMET no responde: no se insiste hasta la próxima visita.
			break;
		}
	}
	running = false;
}
