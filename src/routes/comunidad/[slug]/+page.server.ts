import { error, redirect } from '@sveltejs/kit';
import { getDirectory } from '$lib/application/get-directory';
import { landscapeOfProvince } from '$lib/geo/landscape';
import {
	COMMUNITIES,
	communityInSentence,
	communityPath,
	findCommunity,
	ofCommunity,
	provincePath,
	provincesOfCommunity
} from '$lib/geo/territory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { communityCrumbs, communitySeo } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import type { PageServerLoad } from './$types';

const FEATURED_LIMIT = 24;
const PROVINCE_HIGHLIGHTS = 3;

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const community = findCommunity(params.slug);
	if (!community) {
		error(404, 'Esa comunidad autónoma no existe.');
	}
	if (community.slug !== params.slug) {
		redirect(301, communityPath(community));
	}

	const directory = await getDirectory(getWeatherProvider());
	const provinces = provincesOfCommunity(community).map((province) => ({
		name: province.name,
		path: provincePath(province),
		municipalityCount: directory.complete ? directory.listProvince(province.code).length : null,
		highlights: directory
			.highlights([province.code], PROVINCE_HIGHLIGHTS)
			.map((item) => directory.linkOf(item))
	}));

	setHeaders({ 'cache-control': directory.complete ? CACHE.directory : CACHE.degraded });
	return {
		seo: communitySeo(community),
		crumbs: communityCrumbs(community),
		scene: {
			landscape: landscapeOfProvince(community.provinceCodes[0]),
			code: `${community.provinceCodes[0]}000`
		},
		name: community.name,
		inSentence: communityInSentence(community),
		ofName: ofCommunity(community),
		climate: community.climate,
		provinces,
		municipalities: directory
			.highlights(community.provinceCodes, FEATURED_LIMIT)
			.map((item) => directory.linkOf(item)),
		others: COMMUNITIES.filter((item) => item !== community).map((item) => ({
			name: item.name,
			path: communityPath(item)
		}))
	};
};
