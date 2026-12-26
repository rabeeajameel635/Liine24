import { comeBack } from '../lib/door.js';
import { HF } from '../lib/higgsfield.js';
export const GET = request => comeBack(request, HF);
