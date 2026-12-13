/* Fixture: a core file that reaches into the shell. check-core.mjs must refuse line 4. */
import { pad } from './text.js';

import { render } from '../../shell/screen.js';

export const broken = () => render(pad(1));
