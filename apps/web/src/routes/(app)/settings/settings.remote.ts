import { form, getRequestEvent } from '$app/server';
import { ownerOf } from '#lib/server/web/guards.js';
import { avatarSchema } from '#lib/server/web/schemas/settings.js';
import { settings } from '#lib/server/web/services.js';

export const chooseAvatar = form(avatarSchema, ({ avatar }) =>
	settings.chooseAvatar(ownerOf(getRequestEvent()), avatar)
);
