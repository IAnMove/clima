export type WeatherCondition =
	| 'clear'
	| 'partly'
	| 'cloudy'
	| 'rain'
	| 'snow'
	| 'storm'
	| 'fog'
	| 'unknown';

/** Rosa de ocho rumbos en español. `C` es calma. */
export type WindDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO' | 'C';

export interface HourlyWeather {
	/** Hora oficial del municipio, sin desfase: `YYYY-MM-DDTHH:00:00`. */
	isoTime: string;
	temperatureC: number | null;
	feelsLikeC: number | null;
	humidityPercent: number | null;
	precipitationProbabilityPercent: number | null;
	precipitationMm: number | null;
	snowMm: number | null;
	stormProbabilityPercent: number | null;
	windKmh: number | null;
	gustKmh: number | null;
	windDirection: WindDirection | null;
	description: string | null;
	condition: WeatherCondition;
	isNight: boolean;
}

/** Tramo del día (normalmente de 6 h) tal como lo publica la predicción diaria. */
export interface DayPeriod {
	startHour: number;
	endHour: number;
	description: string | null;
	condition: WeatherCondition;
	precipitationProbabilityPercent: number | null;
	windKmh: number | null;
	windDirection: WindDirection | null;
	gustKmh: number | null;
	/** Temperatura prevista al final del tramo. */
	temperatureC: number | null;
}

export interface DailyWeather {
	/** `YYYY-MM-DD` */
	isoDate: string;
	minTemperatureC: number | null;
	maxTemperatureC: number | null;
	minFeelsLikeC: number | null;
	maxFeelsLikeC: number | null;
	minHumidityPercent: number | null;
	maxHumidityPercent: number | null;
	precipitationProbabilityPercent: number | null;
	windKmh: number | null;
	windDirection: WindDirection | null;
	gustKmh: number | null;
	uvMax: number | null;
	snowLevelM: number | null;
	/** `HH:MM`, solo en los días que cubre la predicción horaria. */
	sunrise: string | null;
	sunset: string | null;
	description: string | null;
	condition: WeatherCondition;
	periods: DayPeriod[];
}

export interface WeatherLocation {
	code: string;
	name: string;
	province: string | null;
}

export interface WeatherReport {
	source: string;
	/** Momento en el que este servidor descargó los datos. */
	generatedAtIso: string;
	/** Hora de elaboración que declara AEMET (hora peninsular, sin desfase). */
	issuedAt: string | null;
	location: WeatherLocation;
	current: HourlyWeather | null;
	hourly: HourlyWeather[];
	daily: DailyWeather[];
}
