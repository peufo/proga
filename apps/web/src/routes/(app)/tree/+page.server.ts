import { catalog } from '#lib/server/catalog/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { progress } from '#lib/server/web/services.js';
import { treeView } from '#lib/server/web/tree.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => ({
	tree: treeView(catalog, await progress.overview(ownerOf(event)))
});
