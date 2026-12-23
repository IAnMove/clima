import type { Municipality } from '$lib/domain/municipality';
import { PROVINCES } from './territory';

/** Paisaje que representa a un municipio en la escena minimalista. */
export type Landscape = 'coastal' | 'metropolis' | 'mountain' | 'town';

const COASTAL_PROVINCES = new Set([
	'03', '04', '07', '08', '11', '12', '15', '17', '18', '20', '21', '27', '29', '30', '33', '35',
	'36', '38', '39', '43', '46', '48', '51', '52'
]);

const COASTAL_MAX_ALTITUDE_M = 120;
const MOUNTAIN_MIN_ALTITUDE_M = 750;
const METROPOLIS_MIN_POPULATION = 75_000;

/** Ciudades con mar, para acertar también cuando falta la altitud o el casco queda más alto. */
const SEASIDE = new Set([
	// Galicia y Cantábrico
	'15030', '15036', '27066', '36038', '36057', '36060', '36051', '33024', '33004', '33036',
	'39075', '39020', '39035', '48020', '48013', '48044', '20069', '20045', '20079',
	// Cataluña y Comunitat Valenciana
	'08019', '08015', '08121', '08307', '08056', '08270', '17023', '17095', '43148', '43905',
	'12040', '12028', '12089', '46250', '46131', '46220', '46105', '03014', '03133', '03031',
	'03063', '03082',
	// Murcia, Andalucía, Ceuta y Melilla
	'30016', '30003', '04013', '04079', '04902', '04066', '18140', '18017', '29067', '29069',
	'29070', '29054', '29094', '29901', '29025', '29051', '29075', '11012', '11004', '11031',
	'11027', '11015', '11022', '11032', '11035', '11014', '21041', '51001', '52001',
	// Islas
	'07040', '07011', '07026', '07033', '07032', '07015', '07024', '35016', '35026', '35004',
	'35017', '35019', '35022', '38038', '38006', '38001', '38028', '38037', '38036'
]);

/** Municipios bajos de provincias costeras que, aun así, no ven el mar. */
const INLAND = new Set([
	'03065', '03099', '08101', '08245', '08073', '08200', '08184', '11020', '12135', '15078',
	'17079', '17066', '30030', '30027', '33044', '33066', '33031', '33037', '39087', '43123',
	'43155', '46017', '46244', '29084', '29015'
]);

/** Ciudades grandes del interior que no son capital, por si AEMET no da su población. */
const INLAND_CITIES = new Set([
	'28092', '28005', '28058', '28074', '28065', '28007', '28148', '28106', '28006', '28127',
	'28134', '28115', '28123', '08101', '08279', '08187', '08245', '08205', '03065', '11020',
	'15078', '41038', '43123', '06083', '45165', '24115', '30024'
]);

const HIGHLANDS = new Set([
	'22130', '25243', '17141', '33012', '39055', '37046', '29084', '23028', '18182', '28047'
]);

const CAPITALS = new Set(PROVINCES.map((item) => item.capitalCode));

export function landscapeOf({
	code,
	altitudeM,
	population
}: Pick<Municipality, 'code' | 'altitudeM' | 'population'>): Landscape {
	if (SEASIDE.has(code)) {
		return 'coastal';
	}
	if (
		CAPITALS.has(code) ||
		INLAND_CITIES.has(code) ||
		(population ?? 0) >= METROPOLIS_MIN_POPULATION
	) {
		return 'metropolis';
	}
	if (HIGHLANDS.has(code) || (altitudeM !== null && altitudeM >= MOUNTAIN_MIN_ALTITUDE_M)) {
		return 'mountain';
	}
	return altitudeM !== null &&
		altitudeM <= COASTAL_MAX_ALTITUDE_M &&
		COASTAL_PROVINCES.has(code.slice(0, 2)) &&
		!INLAND.has(code)
		? 'coastal'
		: 'town';
}

const MOUNTAIN_PROVINCES = new Set(['05', '22', '24', '25', '40', '42', '44']);

/** Paisaje para la cabecera de una provincia o de una comunidad (la de su primera provincia). */
export function landscapeOfProvince(provinceCode: string): Landscape {
	if (COASTAL_PROVINCES.has(provinceCode)) {
		return 'coastal';
	}
	if (MOUNTAIN_PROVINCES.has(provinceCode)) {
		return 'mountain';
	}
	return provinceCode === '28' || provinceCode === '41' || provinceCode === '50'
		? 'metropolis'
		: 'town';
}
