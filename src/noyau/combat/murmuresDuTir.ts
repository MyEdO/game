/** LE TIR « PAR ACCIDENT » : un héros corrompu qui manque son tir peut le laisser frapper un des siens. LDB 19 l.99-105 */
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeConsequencePerdue } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import type { Combatant } from '../../engine/types';
import { t } from '../../i18n';
import { confierLaSuite } from '../effets/suites';
import type { Get, Set as SetFn } from '../flowTypes';
import { porteurParId } from '../monde/combatants';
import { cederAuxMurmures, entendLesMurmures, entendre, SOMBRES_MURMURES } from '../murmures';
import type { QueueDuCoup } from '../pendings/suiteDuCoup';
import { pushChoice } from '../rollSeam';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { attackerFumbled } from './focalisation';
import { alliesAPorteeDeTir, toucherParAccident } from './oups';
import { isOutOfAction } from '../../engine/poseDesEtats';

/** Qui retient son bras. */
const TENIR_BON = 'tenirBon';

/** Après un tir manqué de `tireur`, la voix lui montre ceux des siens que son arme atteint. `true` quand l'étape attend. LDB 19 l.99-102 */
export function soufflerLeTir(get: Get, set: SetFn, tireur: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  const s = get();
  if (!s.battle || q.weapon.type !== 'distance' || q.res.hit || !q.res.attackerRoll || attackerFumbled(q.res, q.weapon, tireur, s.catalogue)
    || isOutOfAction(tireur, s.catalogue) || !entendLesMurmures(s, tireur)) return false;
  const siens = alliesAPorteeDeTir(s, tireur, q.weapon, s.catalogue).filter((c) => c.id !== q.targetId);
  if (!siens.length) return false;
  entendre(tireur);
  pushChoice(set, (index) => ({
    id: `murmuresDuTir-${tireur.id}-${index}`, kind: 'murmuresDuTir', actorId: tireur.id, icon: 'navigation/mutation',
    label: t('step.murmuresDuTir', { nom: nomDe(tireur) }),
    options: [
      { key: TENIR_BON, label: t('opt.murmures.tenirBon'), detail: t('opt.murmures.tenirBonDetail') },
      ...siens.map((c) => ({ key: c.id, label: t('opt.murmures.tirer', { nom: nomDe(c) }), detail: t('opt.murmures.cederDetail') })),
    ],
    defaultChoice: TENIR_BON, stakeRule: { category: 'regles', id: SOMBRES_MURMURES },
    meta: { differeLaSuite: true, tirManque: { arme: q.weapon, jet: q.res.attackerRoll } },
  }));
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['murmuresDuTir'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 19 l.99-102 */
    murmuresDuTir: (get, set, step, tireur) => {
      const tir = step.meta?.tirManque;
      if (!tir || step.chosen === undefined || step.chosen === TENIR_BON) return;
      const cible = porteurParId(get(), step.chosen);
      if (!tireur || !cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const cede = cederAuxMurmures(get, tireur);
      toucherParAccident(get, set, tireur, tir.arme, cible, tir.jet, cede);
      return { applique: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
