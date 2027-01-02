import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { applyOps } from '../../engine/ops';
import { cleDeDe } from '../../engine/faitsDOp';
import type { Applique } from '../../engine/faits';
import { chuteToujoursDeliberee } from '../../engine/combatFeatures/dispatch';
import { bonusDe } from '../../engine/characteristics';
import { crochetsDeBlessure } from '../combat/perteHorsCoup';
import { traumaAvecConvalescence } from '../../engine/evolutionDesTraumas';
import { poserLesSequelles } from '../../engine/trauma';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { pushStep } from '../cascade';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { buildBand } from '../bandes';
import { ecrireActeur, estDebout } from '../monde/combatants';
import { dataLabel } from '../../data/schemas/dataLabel';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { EntreeDuJournal } from '../../engine/journal';
import { revealPurpose } from './journal';

/** Joue la chute de `cible` sur `metres`, son Test joué ou sans objet, par l'op `fall`, foyer unique de la règle, `de` : le dé de Dégâts tombé. */
export function jouerLaChute(get: Get, set: SetFn, cible: Combatant, metres: number, de?: number): EntreeDuJournal[] {
  const { forgerUnId, gameTime, catalogue } = get();
  return applyOps(cible, [{ op: 'fall', hauteur: { metres } }], {
    idNeuf: forgerUnId, auteurId: null, now: gameTime, catalogue, ...crochetsDeBlessure(get, set), onChute: undefined,
    ...(de === undefined ? {} : { des: new Map([[cleDeDe(0, 'degats'), de]]) }),
  });
}

/** Le genre d'étape du Test d'une chute subie qui compte comme délibérée. CRB 021 l.109 */
export const CHUTE_RATTRAPEE = 'chuteRattrapee';

/** Ouvre le Test de chute volontaire (fiche `chute`) de `cible`, debout, dont toute chute compte comme délibérée, sans
 *  coût d'Action : son applier joue la chute réduite (`fallFromTest`). `false` : la chute se subit entière.
 *  CRB 021 l.109 ; CRB 032 l.43 */
export function rattraperLaChute(get: Get, set: SetFn, cible: Combatant, metres: number): boolean {
  const { catalogue: cat } = get();
  if (metres <= 0 || !estDebout(cible, cat) || !chuteToujoursDeliberee(cible, cat)) return false;
  const test = testDeRegle('chute', 'tenter', cat);
  ouvrirAuSlotLibre(get, set, () => pushStep(set, (index) => buildBand(get, {
    id: `${CHUTE_RATTRAPEE}-${cible.id}-${index}`, kind: CHUTE_RATTRAPEE, label: dataLabel(test.label), difficulty: test.difficulty,
    porteurs: [{ actor: cible, ligne: { test } }],
    stake: stakeRef('flux', 'chute-test', { values: { metres } }, cat),
    meta: { differeLaSuite: true, chuteMetres: metres },
  }), revealPurpose('sequence', false)));
  return true;
}

/** Pose sur `cible` la séquelle que la scène inflige et compte sa Blessure critique, le dé de son échéance ouvert à la porte ;
 *  rend les faits de la pose. LDB 18 l.200, l.220, l.231-284 */
export function infligerLeTrauma(get: Get, set: SetFn, cible: Combatant, { trauma, localisation: location }: Extract<Effect, { type: 'inflictTrauma' }>): Applique {
  const cat = get().catalogue;
  const sequelle = traumaAvecConvalescence(trauma.id, bonusDe(cible, 'endurance', undefined, cat), location, cat);
  let faits: Applique = [];
  set((s: Jeu) => ecrireActeur(s, cible.id, (h) => {
    const blesse = { ...h, criticalWounds: (h.criticalWounds ?? 0) + 1 };
    faits = poserLesSequelles(blesse, [structuredClone(sequelle)], cat);
    return blesse;
  }));
  return faits;
}
