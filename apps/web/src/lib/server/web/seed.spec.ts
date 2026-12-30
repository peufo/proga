import { assert, expect, it } from 'vitest';
import { catalog } from '#lib/server/catalog/index.js';
import { createProgressService, createResultsService } from '#lib/server/domain/index.js';
import { useTestDatabase } from '#lib/server/testing/db.js';
import { seedSandbox } from '#lib/server/testing/seed.js';

// La seed face au vrai catalogue, que `testing/` ne peut pas importer.
const db = useTestDatabase();

it('seeds something to show on every screen, on the versioned bank and tree', async () => {
	const { userId } = await seedSandbox(db);

	const results = await createResultsService(db, catalog).list(userId);
	for (const { exerciseId } of results) expect(catalog.exercises.has(exerciseId)).toBe(true);
	const overview = await createProgressService(db, catalog).overview(userId);
	expect(overview.goals).toHaveLength(1);
	const [target] = overview.goals;
	assert.exists(target);
	expect(target.goal.exercise).toBe('l-sit');
	expect(target.path.some(({ id }) => overview.states.get(id)?.status === 'passed')).toBe(true);
	const trained = results.filter(({ session }) => session).map(({ exerciseId }) => exerciseId);
	expect(target.current.some(({ exercise }) => trained.includes(exercise))).toBe(true);
	expect(overview.streak).toBe(19);
});
