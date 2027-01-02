/**
 * LE CHANT : l'assistant d'un lanceur d'un Domaine chante, à voix claire, et annule ce que le Vent de celui-ci retire à ses Tests
 * (`windModifiers[].cancelledBy`), par une circonstance du lieu (op `phenomene`) qui tient tant qu'il chante : une heure au plus (valeur maison),
 * jusqu'à ce qu'il perde la voix, soit mis hors de combat, ou fasse lui-même de la magie. VDM 23 l.29
 */
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { GesteOffertPorte } from '../engine/gesteOffert';
import { hasSkillAdvance } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { sansVoix, sonParvient } from '../engine/voix';
import type { Get, Set } from './flowTypes';
import { acteursEnJeu, actorIn, ecrireActeur } from './monde/combatants';
import { isOutOfAction } from '../engine/poseDesEtats';

/** Le chant de `c` porte-t-il jusqu'à `lanceur`, un autre que lui ? VDM 23 l.29 */
export const chantePour = (c: Combatant, lanceur: Combatant, cat: Catalogue): boolean =>
  c.id !== lanceur.id && !isOutOfAction(c, cat) && !sansVoix(c, cat) && sonParvient(c, lanceur);

/** Les gestes de chanter qu'ouvre à `c` chaque Domaine dont il a la Focalisation, quand un autre que lui la pratique auprès de lui. VDM 23 l.29 */
export function gestesDuChant(s: Parameters<typeof acteursEnJeu>[0], c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  return collectionDuCatalogue('domains', cat).flatMap(({ id, label, windModifiers = [] }): GesteOffertPorte[] => {
    const annule = windModifiers.find((m) => m.cancelledBy?.test)?.cancelledBy;
    const { circumstance: circonstance, requiresSkill: competence, test } = annule ?? {};
    if (!circonstance || !competence || !test || !hasSkillAdvance(c, competence, cat) || !acteursEnJeu(s).some((x) => hasSkillAdvance(x, competence, cat) && chantePour(c, x, cat))) return [];
    return [{ id: `domains/${id}`, ref: { category: 'domains', id }, effet: {
      label: dataLabel(label), bonus: 0, duration: { scale: 'permanent' },
      gesteOffert: { flow: { kind: 'test', test, echec: EMPTY_FLOW, reussite: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'phenomene', circonstance, auLieu: true, durationHours: 1 }] } } } },
    } }];
  });
}

/** `c` fait de la magie : son chant cesse. VDM 23 l.29 */
export function cesserDeChanter(get: Get, set: Set, c: Pick<Combatant, 'id'>): void {
  const s = get();
  if (actorIn(s, c.id)?.activeEffects?.some((e) => e.phenomene?.circonstance)) set(ecrireActeur(s, c.id, (x) => ({ ...x, activeEffects: x.activeEffects?.filter((e) => !e.phenomene?.circonstance) })));
}
