import { normalizeSearchValue } from '$lib/utils/text';

/**
 * Criterio para elegir la foto de un municipio. Todo son funciones puras: primero se descarta
 * por nombre (antes de pedir metadatos), luego por formato, tamaño y descripción, y lo que
 * queda se puntúa. Sin un candidato claramente bueno no hay foto.
 */

/** De dónde sale el archivo: vista panorámica (P4291), imagen principal (P18) o el artículo. */
export type PhotoSource = 'panorama' | 'main' | 'article';

export interface PhotoCandidate {
	/** Nombre del archivo, sin el espacio de nombres. */
	file: string;
	source: PhotoSource;
	width: number;
	height: number;
	mime: string;
	description: string;
}

export const MIN_SCORE = 24;

const MIN_WIDTH = 1000;
const MIN_HEIGHT = 550;
const MIN_RATIO = 1.22;
const MAX_RATIO = 3.2;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/webp']);
const ALLOWED_EXTENSION = /\.(jpe?g|webp)$/i;

/** Descartan la imagen aparezcan en el nombre o en la descripción. Se comparan palabras enteras. */
const REJECTED = words(`
	escudo, escut, bandera, bandeira, senyera, flag, coat of arms, blason, arms, armas, heraldica,
	mapa, map, plano, localizacion, location, locator, ubicacion, situacion,
	seal, sello, emblem, emblema, logo, logotipo, icon, icono,
	diagram, diagrama, chart, graph, grafico, climograma, piramide de poblacion,
	retablo, interior, altar, sepulcro, tumba, cementerio, lapida,
	estatua, busto, retrato, portrait, firma, signature,
	placa, cartel, senal, sign, moneda, coin, billete,
	collage, montage, montaje, mosaico, wikivoyage, banner, commons logo, articulo bueno,
	star, question, edit clear, ambox, padlock, stub, nuvola, crystal, gnome, tango, pictogram,
	metro, autobus, autobuses, bus, tren, trenes, train, tranvia, estacion de,
	camiseta, equipo, futbol, equipo de, escuela, instituto, colegio, hospital,
	ayuntamiento pleno, alcalde, alcaldesa, politico, diputado, diputada,
	satelite, satellite, landsat, sentinel, ortofoto, orthophoto, pnoa, nasa
`);

/** Solo en el nombre: en una descripción pueden salir de pasada («durante las fiestas…»). */
const REJECTED_IN_NAME = words(`
	grabado, litografia, engraving, dibujo, acuarela, oleo, postal, maqueta, sketch,
	fiesta, procesion, desfile, cabalgata, carnaval, concierto, manifestacion, protesta,
	carrera, ciclismo, vuelta a espana, partido, estadio, incendio, inundacion, accidente,
	receta, plato, gastronomia, selfie, gente, escalera, coche, avion, aeropuerto, fabrica
`);

/** Prometen una vista abierta del lugar. Se comparan por comienzo de palabra. */
const STRONG_TERMS = words(`
	panor, vista, view, skyline, paisaje, landscape, aerea, aerial, mirador, casco, desde, from
`);

const POSITIVE_TERMS = words(`
	puerto, playa, bahia, puente, catedral, plaza, ciudad, pueblo, atardecer,
	amanecer, monte, costa, valle, sierra, muralla, alcazar, castillo, acueducto, giralda,
	alhambra, guggenheim, sagrada, concha, retiro, naranco
`);

/** Tan cortas que solo cuentan como palabra entera: «mar» está también en «María» y «Marbella». */
const POSITIVE_WORDS = words('ria, rias, mar');

/** Detalle cerrado: resta, pero no descarta por sí solo. */
const DETAIL_TERMS = words(`
	puerta, portada, ventana, detalle, claustro, nave, capilla, sacristia, museo, cuadro,
	pintura, escultura, fuente, monumento, fachada
`);

/** Filtro previo, solo con el nombre, para no pedir metadatos de escudos y mapas. */
export function isPlausibleFile(file: string, placeNames: readonly string[]): boolean {
	if (!ALLOWED_EXTENSION.test(file)) {
		return false;
	}
	const name = textWithoutPlace(stripExtension(file), placeNames);
	return !hasWord(name, REJECTED) && !hasWord(name, REJECTED_IN_NAME) && !isHistorical(name);
}

/** Orden provisional para decidir de qué candidatos se piden metadatos. */
export function nameScore(
	file: string,
	source: PhotoSource,
	placeNames: readonly string[]
): number {
	const raw = normalizeSearchValue(stripExtension(file));
	const name = textWithoutPlace(stripExtension(file), placeNames);
	let score = source === 'panorama' ? 40 : source === 'main' ? 18 : 0;

	score += Math.min(28, countPrefix(name, STRONG_TERMS) * 14);
	score += Math.min(16, countPrefix(name, POSITIVE_TERMS) * 8 + countWord(name, POSITIVE_WORDS) * 8);
	score -= Math.min(24, countPrefix(name, DETAIL_TERMS) * 12);
	score += mentionsPlace(raw, placeNames) ? 6 : 0;
	return score;
}

/** Puntuación definitiva; `null` si la imagen no vale de ninguna manera. */
export function scorePhoto(
	candidate: PhotoCandidate,
	placeNames: readonly string[]
): number | null {
	const { file, source, width, height, mime } = candidate;
	const ratio = width / height;
	if (
		!ALLOWED_MIME.has(mime) ||
		width < MIN_WIDTH ||
		height < MIN_HEIGHT ||
		!(ratio >= MIN_RATIO && ratio <= MAX_RATIO) ||
		!isPlausibleFile(file, placeNames)
	) {
		return null;
	}

	const description = textWithoutPlace(candidate.description, placeNames);
	if (hasWord(description, REJECTED)) {
		return null;
	}

	let score = nameScore(file, source, placeNames);
	score += Math.min(
		12,
		countPrefix(description, STRONG_TERMS) * 6 +
			(countPrefix(description, POSITIVE_TERMS) + countWord(description, POSITIVE_WORDS)) * 3
	);
	score -= countPrefix(description, DETAIL_TERMS) > 0 ? 4 : 0;

	const inName = mentionsPlace(normalizeSearchValue(file), placeNames);
	if (!inName) {
		// Una foto que no nombra el municipio por ningún lado puede ser de cualquier otro sitio.
		score += mentionsPlace(normalizeSearchValue(candidate.description), placeNames) ? 3 : -6;
	}

	score += width >= 2400 ? 9 : width >= 1600 ? 6 : 0;
	score +=
		ratio >= 1.5 && ratio <= 1.9 ? 8 : ratio >= 1.3 && ratio <= 2.3 ? 5 : ratio > 2.7 ? -4 : 0;
	return score;
}

/**
 * Formas de llamar al municipio. Sirven para reconocerlo y para que su propio nombre no
 * cuente como palabra buena ni mala: «Puerto de la Cruz», «Hospital de Órbigo»…
 */
export function placeNameVariants(name: string): string[] {
	const parts = name.split('/').map((part) => part.trim());
	const compound = parts.flatMap((part) => (part.includes('-') ? part.split('-') : []));
	const variants = [name, ...parts, ...compound]
		.map(normalizeSearchValue)
		.filter((value) => value.length >= 3);
	return [...new Set(variants)].sort((a, b) => b.length - a.length);
}

function words(list: string): string[] {
	return list
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);
}

function stripExtension(file: string): string {
	return file.replace(/\.[a-z0-9]+$/i, '');
}

function mentionsPlace(normalized: string, placeNames: readonly string[]): boolean {
	return placeNames.some((name) => ` ${normalized} `.includes(` ${name} `));
}

function textWithoutPlace(value: string, placeNames: readonly string[]): string {
	// Separa «VistaDeGijon» antes de normalizar, o las palabras pegadas pasarían inadvertidas.
	let text = ` ${normalizeSearchValue(value.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))} `;
	for (const name of placeNames) {
		text = text.replaceAll(` ${name} `, ' ');
	}
	return text;
}

/** `text` llega rodeado de espacios: así se comparan palabras completas, también en plural. */
function countWord(text: string, terms: readonly string[]): number {
	return terms.filter((term) => text.includes(` ${term} `) || text.includes(` ${term}s `)).length;
}

function hasWord(text: string, terms: readonly string[]): boolean {
	return countWord(text, terms) > 0;
}

function countPrefix(text: string, terms: readonly string[]): number {
	return terms.filter((term) => text.includes(` ${term}`)).length;
}

/** Un año anterior a 1980 en el nombre delata una foto antigua, casi siempre en blanco y negro. */
function isHistorical(name: string): boolean {
	return / (1[5-8]\d\d|19[0-7]\d) /.test(name);
}
