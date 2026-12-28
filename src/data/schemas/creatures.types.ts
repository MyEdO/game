import type { EntreeDe } from './datasets';
import type * as creaturesDef from './defs/creatures/creatures';

/** Créature du bestiaire (LDB 76), son id fermé sur l'union générée (`Id<'creature'>`). */
export type CreatureData = EntreeDe<typeof creaturesDef>;
