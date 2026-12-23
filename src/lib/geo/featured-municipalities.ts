/**
 * Municipios principales: capitales de provincia, ciudades más pobladas y destinos habituales.
 *
 * Son los que entran en el sitemap y los que responden aunque el maestro de AEMET no esté
 * disponible. Para ampliar la lista basta con añadir `['código INE', 'Nombre']` en su bloque;
 * la provincia sale del código. El nombre de aquí manda sobre el del maestro y fija la URL
 * limpia (`/alicante`), así que no debe haber dos con el mismo slug.
 */
export interface FeaturedMunicipality {
	code: string;
	name: string;
}

const ENTRIES: ReadonlyArray<readonly [code: string, name: string]> = [
	// Andalucía
	['04013', 'Almería'], ['04079', 'Roquetas de Mar'], ['04902', 'El Ejido'], ['04066', 'Níjar'],
	['11012', 'Cádiz'], ['11020', 'Jerez de la Frontera'], ['11004', 'Algeciras'],
	['11031', 'San Fernando'], ['11027', 'El Puerto de Santa María'],
	['11015', 'Chiclana de la Frontera'], ['11022', 'La Línea de la Concepción'],
	['11032', 'Sanlúcar de Barrameda'], ['11035', 'Tarifa'], ['11014', 'Conil de la Frontera'],
	['14021', 'Córdoba'], ['14038', 'Lucena'],
	['18087', 'Granada'], ['18140', 'Motril'], ['18017', 'Almuñécar'],
	['21041', 'Huelva'], ['21005', 'Almonte'],
	['23050', 'Jaén'], ['23055', 'Linares'], ['23092', 'Úbeda'],
	['29067', 'Málaga'], ['29069', 'Marbella'], ['29070', 'Mijas'], ['29054', 'Fuengirola'],
	['29094', 'Vélez-Málaga'], ['29901', 'Torremolinos'], ['29025', 'Benalmádena'],
	['29051', 'Estepona'], ['29084', 'Ronda'], ['29015', 'Antequera'], ['29075', 'Nerja'],
	['41091', 'Sevilla'], ['41038', 'Dos Hermanas'], ['41004', 'Alcalá de Guadaíra'],
	['41095', 'Utrera'],

	// Aragón
	['22125', 'Huesca'], ['22130', 'Jaca'], ['44216', 'Teruel'], ['44013', 'Alcañiz'],
	['50297', 'Zaragoza'], ['50067', 'Calatayud'],

	// Asturias
	['33044', 'Oviedo'], ['33024', 'Gijón'], ['33004', 'Avilés'], ['33066', 'Siero'],
	['33031', 'Langreo'], ['33037', 'Mieres'], ['33036', 'Llanes'], ['33012', 'Cangas de Onís'],

	// Islas Baleares
	['07040', 'Palma'], ['07011', 'Calvià'], ['07026', 'Ibiza'], ['07033', 'Manacor'],
	['07032', 'Maó'], ['07015', 'Ciutadella de Menorca'], ['07024', 'Formentera'],

	// Canarias
	['35016', 'Las Palmas de Gran Canaria'], ['35026', 'Telde'], ['35004', 'Arrecife'],
	['35017', 'Puerto del Rosario'], ['35019', 'San Bartolomé de Tirajana'],
	['35022', 'Santa Lucía de Tirajana'],
	['38038', 'Santa Cruz de Tenerife'], ['38023', 'San Cristóbal de La Laguna'],
	['38006', 'Arona'], ['38001', 'Adeje'], ['38028', 'Puerto de la Cruz'],
	['38037', 'Santa Cruz de la Palma'], ['38036', 'San Sebastián de la Gomera'],

	// Cantabria
	['39075', 'Santander'], ['39087', 'Torrelavega'], ['39020', 'Castro-Urdiales'],
	['39035', 'Laredo'],

	// Castilla y León
	['05019', 'Ávila'], ['09059', 'Burgos'], ['09219', 'Miranda de Ebro'],
	['09018', 'Aranda de Duero'], ['24089', 'León'], ['24115', 'Ponferrada'],
	['24008', 'Astorga'], ['34120', 'Palencia'], ['37274', 'Salamanca'], ['37046', 'Béjar'],
	['40194', 'Segovia'], ['42173', 'Soria'], ['47186', 'Valladolid'],
	['47085', 'Medina del Campo'], ['49275', 'Zamora'], ['49021', 'Benavente'],

	// Castilla-La Mancha
	['02003', 'Albacete'],['13034', 'Ciudad Real'], ['13071', 'Puertollano'],
	['13082', 'Tomelloso'], ['13087', 'Valdepeñas'], ['16078', 'Cuenca'], ['19130', 'Guadalajara'],
	['19257', 'Sigüenza'], ['45168', 'Toledo'], ['45165', 'Talavera de la Reina'],

	// Cataluña
	['08019', 'Barcelona'], ['08101', "L'Hospitalet de Llobregat"], ['08015', 'Badalona'],
	['08279', 'Terrassa'], ['08187', 'Sabadell'], ['08121', 'Mataró'],
	['08245', 'Santa Coloma de Gramenet'], ['08205', 'Sant Cugat del Vallès'],
	['08113', 'Manresa'], ['08307', 'Vilanova i la Geltrú'], ['08056', 'Castelldefels'],
	['08096', 'Granollers'], ['08270', 'Sitges'], ['08298', 'Vic'],
	['17079', 'Girona'], ['17066', 'Figueres'], ['17023', 'Blanes'], ['17095', 'Lloret de Mar'],
	['17141', 'Puigcerdà'],
	['25120', 'Lleida'], ['25243', 'Vielha e Mijaran'],
	['43148', 'Tarragona'], ['43123', 'Reus'], ['43905', 'Salou'], ['43155', 'Tortosa'],

	// Comunitat Valenciana
	['03014', 'Alicante'], ['03065', 'Elche'], ['03133', 'Torrevieja'], ['03099', 'Orihuela'],
	['03031', 'Benidorm'], ['03009', 'Alcoy'], ['03066', 'Elda'], ['03063', 'Dénia'],
	['03082', 'Jávea'],
	['12040', 'Castellón de la Plana'], ['12135', 'Vila-real'], ['12028', 'Benicàssim'],
	['12089', 'Peñíscola'],
	['46250', 'Valencia'], ['46131', 'Gandia'], ['46244', 'Torrent'], ['46220', 'Sagunto'],
	['46017', 'Alzira'],['46105', 'Cullera'],

	// Extremadura
	['06015', 'Badajoz'], ['06083', 'Mérida'],['06011', 'Almendralejo'],
	['10037', 'Cáceres'], ['10148', 'Plasencia'],

	// Galicia
	['15030', 'A Coruña'], ['15078', 'Santiago de Compostela'], ['15036', 'Ferrol'],
	['27028', 'Lugo'], ['27066', 'Viveiro'], ['32054', 'Ourense'], ['36038', 'Pontevedra'],
	['36057', 'Vigo'], ['36060', 'Vilagarcía de Arousa'], ['36051', 'Sanxenxo'],

	// Comunidad de Madrid
	['28079', 'Madrid'], ['28092', 'Móstoles'], ['28005', 'Alcalá de Henares'],
	['28058', 'Fuenlabrada'], ['28074', 'Leganés'], ['28065', 'Getafe'], ['28007', 'Alcorcón'],
	['28148', 'Torrejón de Ardoz'], ['28106', 'Parla'], ['28006', 'Alcobendas'],
	['28127', 'Las Rozas de Madrid'], ['28134', 'San Sebastián de los Reyes'],
	['28115', 'Pozuelo de Alarcón'], ['28123', 'Rivas-Vaciamadrid'], ['28013', 'Aranjuez'],
	['28047', 'Collado Villalba'],

	// Región de Murcia
	['30030', 'Murcia'], ['30016', 'Cartagena'], ['30024', 'Lorca'], ['30027', 'Molina de Segura'],
	['30003', 'Águilas'],

	// Navarra
	['31201', 'Pamplona'], ['31232', 'Tudela'],

	// País Vasco
	['01059', 'Vitoria-Gasteiz'], ['20069', 'San Sebastián'], ['20045', 'Irun'],
	['20079', 'Zarautz'], ['48020', 'Bilbao'], ['48013', 'Barakaldo'], ['48044', 'Getxo'],

	// La Rioja
	['26089', 'Logroño'], ['26036', 'Calahorra'],

	// Ciudades autónomas
	['51001', 'Ceuta'], ['52001', 'Melilla']
];

export const FEATURED_MUNICIPALITIES: readonly FeaturedMunicipality[] = ENTRIES.map(
	([code, name]) => ({ code, name })
);

/**
 * Nombres con los que la gente busca un municipio y que no coinciden con el oficial.
 * Solo se usan si ningún municipio se llama exactamente así.
 */
export const COMMON_ALIASES: Readonly<Record<string, string>> = {
	'castello-de-la-plana': '12040', castellon: '12040', castello: '12040',
	donostia: '20069', eivissa: '07026', elx: '03065', gasteiz: '01059', gerona: '17079',
	hospitalet: '08101', iruna: '31201', jerez: '11020', 'la-coruna': '15030',
	'la-laguna': '38023', 'las-palmas': '35016', lerida: '25120', mahon: '07032',
	orense: '32054', 'palma-de-mallorca': '07040', santiago: '15078', vitoria: '01059',
	xabia: '03082'
};

/** Ciudades de la portada, en orden de aparición. */
export const HOME_CITY_CODES: readonly string[] = [
	'28079', '08019', '46250', '41091', '50297', '29067', '30030', '07040',
	'35016', '48020', '03014', '14021', '47186', '36057', '33024', '18087',
	'15030', '01059', '33044', '31201', '39075', '38038', '20069', '45168'
];
