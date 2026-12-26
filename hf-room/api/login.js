import { goIn } from '../lib/door.js';
import { HF } from '../lib/higgsfield.js';
export const GET = request => goIn(request, HF);
