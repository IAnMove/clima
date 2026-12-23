/**
 * División territorial de España: 19 comunidades y ciudades autónomas y 52 provincias
 * (50 provincias más Ceuta y Melilla). La provincia de un municipio son los dos primeros
 * dígitos de su código INE, así que no dependemos de AEMET para situarlo.
 */

type Article = '' | 'el' | 'la' | 'las';

export interface Community {
	slug: string;
	name: string;
	/** Artículo que pide el nombre dentro de una frase («en el País Vasco»). */
	article: Article;
	aliases: string[];
	provinceCodes: string[];
	/** Una frase sobre su clima, para dar contexto a la página. */
	climate: string;
}

export interface Province {
	code: string;
	slug: string;
	name: string;
	communitySlug: string;
	capitalCode: string;
	aliases: string[];
}

export const COMMUNITIES: readonly Community[] = [
	{
		slug: 'andalucia', name: 'Andalucía', article: '', aliases: [],
		provinceCodes: ['04', '11', '14', '18', '21', '23', '29', '41'],
		climate: 'Los veranos son muy calurosos en el valle del Guadalquivir y suaves en la costa atlántica; en Sierra Nevada la nieve aguanta hasta bien entrada la primavera.'
	},
	{
		slug: 'aragon', name: 'Aragón', article: '', aliases: [],
		provinceCodes: ['22', '44', '50'],
		climate: 'El cierzo marca el valle del Ebro, el Pirineo acumula nieve en invierno y las parameras de Teruel registran algunas de las mínimas más bajas del país.'
	},
	{
		slug: 'asturias', name: 'Asturias', article: '', aliases: ['principado-de-asturias'],
		provinceCodes: ['33'],
		climate: 'Clima oceánico, con lluvia repartida todo el año y temperaturas suaves en la costa; en la cordillera Cantábrica el invierno trae nieve.'
	},
	{
		slug: 'islas-baleares', name: 'Islas Baleares', article: 'las', aliases: ['illes-balears', 'baleares'],
		provinceCodes: ['07'],
		climate: 'Inviernos templados y veranos secos, con brisas que suavizan el calor y tormentas fuertes al final del verano y en otoño.'
	},
	{
		slug: 'canarias', name: 'Canarias', article: '', aliases: ['islas-canarias'],
		provinceCodes: ['35', '38'],
		climate: 'Los alisios mantienen temperaturas suaves todo el año, con mucho contraste entre el norte nuboso y el sur seco, y episodios de calima.'
	},
	{
		slug: 'cantabria', name: 'Cantabria', article: '', aliases: [],
		provinceCodes: ['39'],
		climate: 'Lluvias frecuentes y temperaturas suaves junto al mar; hacia Campoo y Picos de Europa el invierno es bastante más frío.'
	},
	{
		slug: 'castilla-y-leon', name: 'Castilla y León', article: '', aliases: [],
		provinceCodes: ['05', '09', '24', '34', '37', '40', '42', '47', '49'],
		climate: 'Inviernos largos y fríos, con heladas y nieblas en la meseta, y veranos de días calurosos y noches frescas.'
	},
	{
		slug: 'castilla-la-mancha', name: 'Castilla-La Mancha', article: '', aliases: [],
		provinceCodes: ['02', '13', '16', '19', '45'],
		climate: 'Clima continental, con veranos muy calurosos, inviernos fríos y diferencias grandes entre el día y la noche.'
	},
	{
		slug: 'cataluna', name: 'Cataluña', article: '', aliases: ['catalunya'],
		provinceCodes: ['08', '17', '25', '43'],
		climate: 'Mediterráneo en la costa, con nieblas de invierno en el llano de Lleida, nieve en el Pirineo y tramontana en el Empordà.'
	},
	{
		slug: 'comunitat-valenciana', name: 'Comunitat Valenciana', article: 'la', aliases: ['comunidad-valenciana'],
		provinceCodes: ['03', '12', '46'],
		climate: 'Inviernos suaves y veranos húmedos y calurosos; en otoño las lluvias de levante pueden ser torrenciales.'
	},
	{
		slug: 'extremadura', name: 'Extremadura', article: '', aliases: [],
		provinceCodes: ['06', '10'],
		climate: 'Veranos largos y muy calurosos, inviernos suaves con nieblas en las vegas del Guadiana y más lluvia en las sierras del norte.'
	},
	{
		slug: 'galicia', name: 'Galicia', article: '', aliases: [],
		provinceCodes: ['15', '27', '32', '36'],
		climate: 'Las borrascas atlánticas dejan lluvia y viento en la costa de otoño a primavera; en el interior de Ourense el verano es muy caluroso.'
	},
	{
		slug: 'madrid', name: 'Comunidad de Madrid', article: 'la', aliases: ['comunidad-de-madrid'],
		provinceCodes: ['28'],
		climate: 'Veranos secos y calurosos e inviernos fríos, con varios grados de diferencia entre la capital y la sierra de Guadarrama.'
	},
	{
		slug: 'murcia', name: 'Región de Murcia', article: 'la', aliases: ['region-de-murcia'],
		provinceCodes: ['30'],
		climate: 'Una de las zonas más secas de Europa: mucho sol, calor intenso en verano y lluvias escasas que a veces caen de golpe.'
	},
	{
		slug: 'navarra', name: 'Navarra', article: '', aliases: ['comunidad-foral-de-navarra'],
		provinceCodes: ['31'],
		climate: 'Lluviosa y verde en el noroeste, con nieve en el Pirineo y un ambiente seco y ventoso en la Ribera.'
	},
	{
		slug: 'pais-vasco', name: 'País Vasco', article: 'el', aliases: ['euskadi'],
		provinceCodes: ['01', '20', '48'],
		climate: 'Lluvia frecuente y temperaturas suaves en la costa, con subidas bruscas cuando sopla el sur; en Álava los inviernos son más fríos.'
	},
	{
		slug: 'la-rioja', name: 'La Rioja', article: '', aliases: ['rioja'],
		provinceCodes: ['26'],
		climate: 'Seca y templada en el valle del Ebro, fría y con nieve en invierno en la sierra de Cameros y la Demanda.'
	},
	{
		slug: 'ceuta', name: 'Ceuta', article: '', aliases: [],
		provinceCodes: ['51'],
		climate: 'El Estrecho manda: temperaturas suaves todo el año, humedad alta y viento de levante o poniente casi a diario.'
	},
	{
		slug: 'melilla', name: 'Melilla', article: '', aliases: [],
		provinceCodes: ['52'],
		climate: 'Inviernos suaves, veranos calurosos y húmedos y pocas lluvias, concentradas entre el otoño y la primavera.'
	}
];

function province(
	code: string,
	slug: string,
	name: string,
	communitySlug: string,
	capitalCode: string,
	aliases: string[] = []
): Province {
	return { code, slug, name, communitySlug, capitalCode, aliases };
}

export const PROVINCES: readonly Province[] = [
	province('15', 'a-coruna', 'A Coruña', 'galicia', '15030', ['la-coruna', 'coruna']),
	province('01', 'alava', 'Álava', 'pais-vasco', '01059', ['araba', 'araba-alava']),
	province('02', 'albacete', 'Albacete', 'castilla-la-mancha', '02003'),
	province('03', 'alicante', 'Alicante', 'comunitat-valenciana', '03014', ['alacant', 'alicante-alacant']),
	province('04', 'almeria', 'Almería', 'andalucia', '04013'),
	province('33', 'asturias', 'Asturias', 'asturias', '33044'),
	province('05', 'avila', 'Ávila', 'castilla-y-leon', '05019'),
	province('06', 'badajoz', 'Badajoz', 'extremadura', '06015'),
	province('08', 'barcelona', 'Barcelona', 'cataluna', '08019'),
	province('48', 'bizkaia', 'Bizkaia', 'pais-vasco', '48020', ['vizcaya']),
	province('09', 'burgos', 'Burgos', 'castilla-y-leon', '09059'),
	province('10', 'caceres', 'Cáceres', 'extremadura', '10037'),
	province('11', 'cadiz', 'Cádiz', 'andalucia', '11012'),
	province('39', 'cantabria', 'Cantabria', 'cantabria', '39075'),
	province('12', 'castellon', 'Castellón', 'comunitat-valenciana', '12040', ['castello', 'castellon-castello']),
	province('51', 'ceuta', 'Ceuta', 'ceuta', '51001'),
	province('13', 'ciudad-real', 'Ciudad Real', 'castilla-la-mancha', '13034'),
	province('14', 'cordoba', 'Córdoba', 'andalucia', '14021'),
	province('16', 'cuenca', 'Cuenca', 'castilla-la-mancha', '16078'),
	province('20', 'gipuzkoa', 'Gipuzkoa', 'pais-vasco', '20069', ['guipuzcoa']),
	province('17', 'girona', 'Girona', 'cataluna', '17079', ['gerona']),
	province('18', 'granada', 'Granada', 'andalucia', '18087'),
	province('19', 'guadalajara', 'Guadalajara', 'castilla-la-mancha', '19130'),
	province('21', 'huelva', 'Huelva', 'andalucia', '21041'),
	province('22', 'huesca', 'Huesca', 'aragon', '22125'),
	province('07', 'islas-baleares', 'Islas Baleares', 'islas-baleares', '07040', ['illes-balears', 'baleares']),
	province('23', 'jaen', 'Jaén', 'andalucia', '23050'),
	province('26', 'la-rioja', 'La Rioja', 'la-rioja', '26089', ['rioja']),
	province('35', 'las-palmas', 'Las Palmas', 'canarias', '35016', ['palmas']),
	province('24', 'leon', 'León', 'castilla-y-leon', '24089'),
	province('25', 'lleida', 'Lleida', 'cataluna', '25120', ['lerida']),
	province('27', 'lugo', 'Lugo', 'galicia', '27028'),
	province('28', 'madrid', 'Madrid', 'madrid', '28079'),
	province('29', 'malaga', 'Málaga', 'andalucia', '29067'),
	province('52', 'melilla', 'Melilla', 'melilla', '52001'),
	province('30', 'murcia', 'Murcia', 'murcia', '30030'),
	province('31', 'navarra', 'Navarra', 'navarra', '31201'),
	province('32', 'ourense', 'Ourense', 'galicia', '32054', ['orense']),
	province('34', 'palencia', 'Palencia', 'castilla-y-leon', '34120'),
	province('36', 'pontevedra', 'Pontevedra', 'galicia', '36038'),
	province('37', 'salamanca', 'Salamanca', 'castilla-y-leon', '37274'),
	province('38', 'santa-cruz-de-tenerife', 'Santa Cruz de Tenerife', 'canarias', '38038', ['tenerife']),
	province('40', 'segovia', 'Segovia', 'castilla-y-leon', '40194'),
	province('41', 'sevilla', 'Sevilla', 'andalucia', '41091'),
	province('42', 'soria', 'Soria', 'castilla-y-leon', '42173'),
	province('43', 'tarragona', 'Tarragona', 'cataluna', '43148'),
	province('44', 'teruel', 'Teruel', 'aragon', '44216'),
	province('45', 'toledo', 'Toledo', 'castilla-la-mancha', '45168'),
	province('46', 'valencia', 'Valencia', 'comunitat-valenciana', '46250'),
	province('47', 'valladolid', 'Valladolid', 'castilla-y-leon', '47186'),
	province('49', 'zamora', 'Zamora', 'castilla-y-leon', '49275'),
	province('50', 'zaragoza', 'Zaragoza', 'aragon', '50297')
];

const communitiesBySlug = new Map(COMMUNITIES.map((item) => [item.slug, item]));
const provincesByCode = new Map(PROVINCES.map((item) => [item.code, item]));

export function provinceOfCode(municipalityCode: string): Province | null {
	return provincesByCode.get(municipalityCode.slice(0, 2)) ?? null;
}

export function communityOfProvince(item: Province): Community {
	const community = communitiesBySlug.get(item.communitySlug);
	if (!community) {
		throw new Error(`Provincia sin comunidad: ${item.slug}`);
	}
	return community;
}

export function provincesOfCommunity(community: Community): Province[] {
	return PROVINCES.filter((item) => item.communitySlug === community.slug);
}

/** Busca por slug o por alias; quien llama decide si redirige cuando `slug` no coincide. */
export function findCommunity(slug: string): Community | null {
	const key = slug.toLowerCase();
	return (
		communitiesBySlug.get(key) ?? COMMUNITIES.find((item) => item.aliases.includes(key)) ?? null
	);
}

export function findProvince(slug: string): Province | null {
	const key = slug.toLowerCase();
	return PROVINCES.find((item) => item.slug === key || item.aliases.includes(key)) ?? null;
}

export function communityPath(community: Community): string {
	return `/comunidad/${community.slug}`;
}

export function provincePath(item: Province): string {
	return `/provincia/${item.slug}`;
}

/** «Andalucía», «la Comunidad de Madrid», «el País Vasco». */
export function communityInSentence(community: Community): string {
	return community.article ? `${community.article} ${community.name}` : community.name;
}

/** «de Andalucía», «de la Región de Murcia», «del País Vasco». */
export function ofCommunity(community: Community): string {
	return community.article === 'el'
		? `del ${community.name}`
		: `de ${communityInSentence(community)}`;
}

export function isAutonomousCity(item: Province): boolean {
	return item.code === '51' || item.code === '52';
}

/** «la provincia de Lugo», «la ciudad autónoma de Ceuta», «Asturias», «las Islas Baleares». */
export function provinceInSentence(item: Province): string {
	if (isAutonomousCity(item)) {
		return `la ciudad autónoma de ${item.name}`;
	}
	const community = communityOfProvince(item);
	return community.provinceCodes.length === 1 && community.name === item.name
		? communityInSentence(community)
		: `la provincia de ${item.name}`;
}

/** Canarias va una hora por detrás de la península. */
export function timeZoneOfCode(municipalityCode: string): string {
	const prefix = municipalityCode.slice(0, 2);
	return prefix === '35' || prefix === '38' ? 'Atlantic/Canary' : 'Europe/Madrid';
}
