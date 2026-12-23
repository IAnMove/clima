import type { Municipality } from '$lib/domain/municipality';
import type { WeatherReport } from '$lib/domain/weather';

export interface WeatherProvider {
	readonly id: string;
	/** Listado completo de municipios. Rechaza si el origen no responde y no hay copia en caché. */
	listMunicipalities(): Promise<Municipality[]>;
	/** Predicción de un municipio. Rechaza si no hay datos ni frescos ni caducados. */
	getWeather(code: string): Promise<WeatherReport>;
	/** Predicción en caché, sin esperar ni disparar ninguna petición. */
	peekWeather(code: string): WeatherReport | null;
}
