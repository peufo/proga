import { createRoute } from '@hono/zod-openapi';
import * as z from 'zod';
import { createApp } from '../factory';
import { requireAuth } from '../middleware/session';
import { errorResponses, jsonContent } from '../schemas';

const MeSchema = z.object({ id: z.uuid(), name: z.string(), email: z.email() }).openapi('Me');

const getMe = createRoute({
	method: 'get',
	path: '/',
	operationId: 'getMe',
	tags: ['Compte'],
	security: [{ Bearer: [] }, { Cookie: [] }],
	middleware: [requireAuth] as const,
	responses: {
		200: jsonContent(MeSchema, 'Compte connecté'),
		401: errorResponses[401]
	}
});

export const me = createApp().openapi(getMe, (c) => {
	const { id, name, email } = c.get('user');
	return c.json({ id, name, email }, 200);
});
