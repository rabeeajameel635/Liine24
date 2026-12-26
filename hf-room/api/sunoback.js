import { comeBack } from '../lib/door.js';
import { SUNO } from '../lib/higgsfield.js';
export const GET = request => comeBack(request, SUNO);
