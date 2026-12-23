import { toSlug } from '$lib/utils/text';

const TRAILING_ARTICLE =
	/^(.+?),\s*(el|la|los|las|els|les|l['’]|a|o|as|os|es|sa|ses|n['’])$/i;

/**
 * AEMET publica los artículos al final («Coruña, A», «Alcúdia, l'») y los nombres bilingües
 * con barra. Devuelve el nombre tal como se escribe en un texto.
 */
export function formatMunicipalityName(raw: string): string {
	return raw
		.split('/')
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => {
			const match = part.match(TRAILING_ARTICLE);
			if (!match) {
				return part;
			}
			const article = match[2].charAt(0).toLocaleUpperCase('es-ES') + match[2].slice(1);
			return /['’]$/.test(article) ? `${article}${match[1]}` : `${article} ${match[1]}`;
		})
		.join('/');
}

/**
 * Otras formas de escribir el mismo municipio en una URL: el nombre original de AEMET,
 * cada mitad de un nombre bilingüe y la versión sin artículo.
 */
export function municipalitySlugAliases(raw: string, displayName: string): string[] {
	const primary = toSlug(displayName);
	const aliases = new Set<string>([toSlug(raw), toSlug(formatMunicipalityName(raw))]);

	for (const part of raw.split('/')) {
		aliases.add(toSlug(formatMunicipalityName(part)));
		const withoutArticle = part.trim().match(TRAILING_ARTICLE)?.[1];
		if (withoutArticle) {
			aliases.add(toSlug(withoutArticle));
		}
	}

	aliases.delete(primary);
	aliases.delete('');
	return [...aliases];
}
