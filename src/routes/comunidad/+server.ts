import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** El índice de comunidades y provincias vive en la portada. */
export const GET: RequestHandler = () => redirect(308, '/#comunidades');
