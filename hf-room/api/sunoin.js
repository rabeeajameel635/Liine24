import { goIn } from '../lib/door.js';
import { SUNO } from '../lib/higgsfield.js';
export const GET = request => goIn(request, SUNO);
