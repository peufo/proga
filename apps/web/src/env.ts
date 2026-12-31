import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'PostgreSQL connection string used by Prisma.' },
	ORIGIN: {
		description: 'The app origin (base URL), e.g. `http://localhost:5473`.'
	},
	BETTER_AUTH_SECRET: {
		description:
			'Secret used to sign tokens. For production use 32 characters generated with high entropy. See [Better Auth installation](https://www.better-auth.com/docs/installation).'
	},
	BUILD_COMMIT: {
		description: 'Commit the production image was built from (Dockerfile), unset elsewhere.',
		// Un `ARG` non fourni donne une chaîne vide.
		schema: (value) => value || null
	}
});
