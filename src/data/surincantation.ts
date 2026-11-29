import surincantationJson from './surincantation.json';
import { rangeesDe } from './schemas/rangees';
import type * as surincantation from './schemas/defs/surincantation';

export const VDM_OVERCAST = rangeesDe<typeof surincantation>(surincantationJson);
