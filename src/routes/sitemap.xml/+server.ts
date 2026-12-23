import { FEATURED_MUNICIPALITIES } from '$lib/geo/featured-municipalities';
import { COMMUNITIES, PROVINCES, communityPath, provincePath } from '$lib/geo/territory';
import { buildSitemapXml } from '$lib/seo';
import { CACHE } from '$lib/server/cache-control';
import { toSlug } from '$lib/utils/text';
import type { RequestHandler } from './$types';

/**
 * Solo las páginas que queremos indexar primero. El resto de municipios se descubre por los
 * enlaces de cada provincia. No depende de AEMET, así que no puede fallar.
 */
const xml = buildSitemapXml([
	'/',
	...COMMUNITIES.map(communityPath),
	...PROVINCES.map(provincePath),
	...FEATURED_MUNICIPALITIES.map((item) => `/${toSlug(item.name)}`)
]);

export const GET: RequestHandler = () =>
	new Response(xml, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': CACHE.sitemap
		}
	});
