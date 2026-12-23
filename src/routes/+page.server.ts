import { warmWeather } from '$lib/application/warm-weather';
import type { WeatherCondition } from '$lib/domain/weather';
import { FEATURED_MUNICIPALITIES, HOME_CITY_CODES } from '$lib/geo/featured-municipalities';
import {
	COMMUNITIES,
	communityPath,
	provinceOfCode,
	provincePath,
	provincesOfCommunity
} from '$lib/geo/territory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { homeSeo } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import { toSlug } from '$lib/utils/text';
import { localClock } from '$lib/utils/time';
import { skyMoment } from '$lib/weather/sky';
import type { PageServerLoad } from './$types';

/** La portada solo mantiene al día unas pocas ciudades; el resto se muestra si ya está en caché. */
const WARM_CITIES = 12;
const SKY_CITY_CODE = '28079';

export const load: PageServerLoad = ({ setHeaders }) => {
	const provider = getWeatherProvider();
	void warmWeather(provider, HOME_CITY_CODES.slice(0, WARM_CITIES));

	const names = new Map(FEATURED_MUNICIPALITIES.map((item) => [item.code, item.name]));
	const cities = HOME_CITY_CODES.flatMap((code) => {
		const name = names.get(code);
		if (!name) {
			return [];
		}
		// Nunca espera a AEMET: la portada responde al instante con lo que haya.
		const current = provider.peekWeather(code)?.current ?? null;
		return [
			{
				code,
				name,
				path: `/${toSlug(name)}`,
				province: provinceOfCode(code)?.name ?? '',
				temperatureC: current?.temperatureC ?? null,
				condition: current?.condition ?? null,
				isNight: current?.isNight ?? false
			}
		];
	});

	const skyReport = provider.peekWeather(SKY_CITY_CODE);
	const clock = localClock(new Date(), 'Europe/Madrid');
	const condition: WeatherCondition = skyReport?.current?.condition ?? 'partly';

	setHeaders({ 'cache-control': CACHE.weather });
	return {
		seo: homeSeo(),
		cities,
		sky: {
			condition,
			moment: skyMoment(
				clock.hour * 60 + clock.minute,
				skyReport?.daily[0]?.sunrise,
				skyReport?.daily[0]?.sunset
			),
			windKmh: skyReport?.current?.windKmh ?? 0,
			precipitationProbabilityPercent: skyReport?.current?.precipitationProbabilityPercent ?? 0,
			isLive: Boolean(skyReport?.current)
		},
		communities: COMMUNITIES.map((community) => ({
			name: community.name,
			path: communityPath(community),
			provinces: provincesOfCommunity(community).map((province) => ({
				name: province.name,
				path: provincePath(province)
			}))
		}))
	};
};
