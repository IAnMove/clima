import { error, redirect } from '@sveltejs/kit';
import { getDirectory } from '$lib/application/get-directory';
import type { MunicipalityLink } from '$lib/domain/municipality';
import { landscapeOfProvince } from '$lib/geo/landscape';
import {
	communityInSentence,
	communityOfProvince,
	communityPath,
	findProvince,
	isAutonomousCity,
	ofCommunity,
	provinceInSentence,
	provincePath,
	provincesOfCommunity
} from '$lib/geo/territory';
import { getWeatherProvider } from '$lib/infrastructure/weather/provider-factory';
import { provinceCrumbs, provinceSeo } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import { toSlug } from '$lib/utils/text';
import type { PageServerLoad } from './$types';

const FEATURED_LIMIT = 12;

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const province = findProvince(params.slug);
	if (!province) {
		error(404, 'Esa provincia no existe.');
	}
	if (province.slug !== params.slug) {
		redirect(301, provincePath(province));
	}

	const directory = await getDirectory(getWeatherProvider());
	const community = communityOfProvince(province);
	const municipalities = directory.listProvince(province.code);

	const groups = new Map<string, MunicipalityLink[]>();
	for (const municipality of municipalities) {
		const letter = toSlug(municipality.name).charAt(0).toUpperCase();
		const group = groups.get(letter) ?? [];
		group.push(directory.linkOf(municipality));
		groups.set(letter, group);
	}

	const capital = directory.find(province.capitalCode);

	setHeaders({ 'cache-control': directory.complete ? CACHE.directory : CACHE.degraded });
	return {
		seo: provinceSeo(province, directory.complete ? municipalities.length : null),
		crumbs: provinceCrumbs(province),
		scene: { landscape: landscapeOfProvince(province.code), code: province.capitalCode },
		name: province.name,
		inSentence: provinceInSentence(province),
		isAutonomousCity: isAutonomousCity(province),
		community: {
			name: community.name,
			inSentence: communityInSentence(community),
			ofName: ofCommunity(community),
			path: communityPath(community),
			climate: community.climate
		},
		capital: capital ? directory.linkOf(capital) : null,
		featured: directory
			.highlights([province.code], FEATURED_LIMIT)
			.map((item) => directory.linkOf(item)),
		total: municipalities.length,
		complete: directory.complete,
		groups: [...groups]
			.sort(([a], [b]) => a.localeCompare(b, 'es'))
			.map(([letter, items]) => ({ letter, items })),
		siblings: provincesOfCommunity(community)
			.filter((item) => item !== province)
			.map((item) => ({ name: item.name, path: provincePath(item) }))
	};
};
