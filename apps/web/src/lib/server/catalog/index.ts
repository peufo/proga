// Le catalogue de l'app : la banque (`exercises/`) et l'arbre (`tree.json`), à la racine du
// dépôt, embarqués par Vite dans le serveur. Rien n'est lu sur le disque en production.
//
// Réservé à la couche web (règle ESLint) : `import.meta.glob` n'existe pas hors de Vite. Le
// domaine reçoit un `Catalog` en paramètre.
import tree from '../../../../../../tree.json';
import { buildCatalog } from './catalog';

const exercises = import.meta.glob<unknown>('../../../../../../exercises/*/exercise.json', {
	eager: true,
	import: 'default'
});
// `?url` : chaque mouvement devient un fichier statique, chargé seulement par le lecteur.
const movementUrls = import.meta.glob<string>('../../../../../../exercises/*/movement.json', {
	eager: true,
	query: '?url',
	import: 'default'
});
const thumbnails = import.meta.glob<unknown>('../../../../../../exercises/*/thumbnail.json', {
	eager: true,
	import: 'default'
});

/** Remplace le chemin de chaque fichier par le nom de son dossier. */
function byFolder<T>(files: Record<string, T>): Record<string, T> {
	return Object.fromEntries(
		Object.entries(files).map(([path, file]) => [path.split('/').at(-2) ?? path, file])
	);
}

export const catalog = buildCatalog(
	byFolder(exercises),
	tree,
	byFolder(movementUrls),
	byFolder(thumbnails)
);
