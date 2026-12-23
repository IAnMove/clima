import type { WeatherProvider } from '$lib/domain/ports/weather-provider';
import { AemetWeatherProvider } from '$lib/infrastructure/weather/aemet/aemet-provider';

let singleton: WeatherProvider | null = null;

/** Punto único de creación: para cambiar de proveedor basta con tocar esta función. */
export function getWeatherProvider(): WeatherProvider {
	singleton ??= new AemetWeatherProvider();
	return singleton;
}
