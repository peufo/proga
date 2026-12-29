import { createApp } from '../factory';
import { me } from './me';

export const v1 = createApp();

v1.route('/me', me);
