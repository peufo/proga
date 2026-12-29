import { catalog } from '#lib/server/catalog/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { progress } from '#lib/server/web/services.js';
import { placeSteps, treeView } from '#lib/server/web/tree.js';
import type { PageServerLoad } from './$types';

// L'arbre ne change pas tant que le serveur tourne.
const placement = placeSteps(catalog);

export const load: PageServerLoad = async (event) => ({
	tree: treeView(catalog, placement, await progress.overview(ownerOf(event)))
});
