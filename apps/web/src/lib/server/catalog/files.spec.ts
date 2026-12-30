import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogProblems } from '../testing/catalog';
import { readCatalog } from './files';

const exercise = {
	name: 'L-sit',
	domain: 'core',
	secondaryDomains: [],
	zone: 'abs',
	measure: 'seconds',
	muscles: ['abdominaux'],
	cues: ['Bras tendus'],
	sources: [{ title: 'Une page', url: 'https://example.com/l-sit' }]
};
const tree = {
	steps: [
		{
			id: 'l-sit-1',
			exercise: 'l-sit',
			criterion: 10,
			requires: [],
			sets: 3,
			rest: 90,
			increment: 1,
			sources: [{ title: 'Une page', url: 'https://example.com/l-sit' }]
		}
	]
};
const movement = {
	name: 'lsit',
	fps: 12,
	bones: ['pelvis'],
	pelvis: [[0, 0, 0]],
	rotations: [[[1, 0, 0, 0]]]
};
const thumbnail = {
	line: 7,
	parts: [{ tone: 'near', path: 'M10 20L30.5 40' }],
	head: [50, 20, 8.5]
};

let root: string;

/** Écrit un fichier dans la banque d'essai ; un objet y devient du JSON. */
function write(file: string, content: unknown) {
	const path = join(root, file);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));
}

const problems = () => catalogProblems(() => readCatalog(root));

describe('readCatalog', () => {
	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), 'proga-catalog-'));
		write('tree.json', tree);
		write('warm-up.json', { normal: [{ exercise: 'l-sit', seconds: 60 }], short: [] });
		write('exercises/l-sit/exercise.json', exercise);
	});
	afterEach(() => rmSync(root, { recursive: true, force: true }));

	it('reads a valid bank, with a movement, its thumbnail and its Blender source', () => {
		write('exercises/l-sit/movement.json', movement);
		write('exercises/l-sit/thumbnail.json', thumbnail);
		write('exercises/l-sit/movement.py', '');

		const catalog = readCatalog(root);

		expect([...catalog.exercises.keys()]).toEqual(['l-sit']);
		expect(catalog.exercises.get('l-sit')?.thumbnail).toEqual(thumbnail);
		expect([...catalog.steps.keys()]).toEqual(['l-sit-1']);
		expect(catalog.warmUp.normal).toEqual([{ exercise: 'l-sit', seconds: 60 }]);
	});

	it('ignores hidden files', () => {
		write('exercises/.DS_Store', '');
		write('exercises/l-sit/.DS_Store', '');

		expect(readCatalog(root).exercises.size).toBe(1);
	});

	it('refuses unexpected files, in the bank and in an exercise', () => {
		write('exercises/notes.md', '');
		write('exercises/l-sit/photo.png', '');

		expect(problems().toSorted()).toEqual([
			'exercises/l-sit/photo.png : fichier imprévu',
			'exercises/notes.md : fichier imprévu, un exercice est un dossier'
		]);
	});

	it('refuses a folder without exercise.json', () => {
		write('exercises/planche/movement.json', movement);

		expect(problems()).toContainEqual(
			expect.stringMatching(/^exercises\/planche\/exercise\.json : ENOENT/)
		);
	});

	it.each([
		'tree.json',
		'warm-up.json',
		'exercises/l-sit/exercise.json',
		'exercises/l-sit/movement.json'
	])('refuses broken JSON in %s', (file) => {
		write(file, '{');

		expect(problems()[0]).toMatch(`${file} : `);
	});

	it('refuses a malformed movement', () => {
		write('exercises/l-sit/movement.json', { ...movement, rotations: [] });
		write('exercises/l-sit/thumbnail.json', thumbnail);

		expect(problems()).toEqual([
			expect.stringContaining('exercises/l-sit/movement.json : rotations : ')
		]);
	});

	it('refuses a malformed thumbnail', () => {
		write('exercises/l-sit/movement.json', movement);
		write('exercises/l-sit/thumbnail.json', { ...thumbnail, parts: [] });

		expect(problems()).toEqual([
			expect.stringContaining('exercises/l-sit/thumbnail.json : parts : ')
		]);
	});

	it.each([
		['movement.json', movement],
		['thumbnail.json', thumbnail]
	])('refuses %s alone', (file, content) => {
		write(`exercises/l-sit/${file}`, content);

		expect(problems()).toEqual([
			'exercises/l-sit : `movement.json` et `thumbnail.json` vont ensemble'
		]);
	});

	it('lists the problems of the files and of the tree together', () => {
		write('exercises/notes.md', '');
		write('tree.json', { steps: [{ ...tree.steps[0], requires: ['ghost'] }] });

		expect(problems()).toEqual([
			'exercises/notes.md : fichier imprévu, un exercice est un dossier',
			'tree.json : l-sit-1 demande une étape inconnue, ghost'
		]);
	});
});
