/**
 * L'ÉCRASEMENT d'un aéronef, en bataille comme en voyage : la coque perdue, qui elle couvre, et chacun de ses passagers, qui
 * saute, tombe, ou finit dans les branches au prix d'un Point de Destin. EER 014 l.109-111
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { navigationAerienne } from '../engine/airNavigation';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import type { Applique } from '../engine/faits';
import { entreeDeDonnee } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { Flow } from '../engine/flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { pushStep } from './cascade';
import { ancreDuDeclencheur } from './combat/jetDuTestDeclenche';
import type { Get, Set } from './flowTypes';
import { jouerSurChacun, offrirLeDestin, payerLeDestin, peutPayerDuDestin, presents } from './integrite';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { footprintN, footprintsOverlap } from './monde/footprint';
import { lacherLesTraitsDuNavire, perdreLeNavireDeCampagne } from './possessionsFlow';
import { buildBand } from './bandes';
import { dieStep } from './etapesSansTest';
import { coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { conditionsTenues } from './soldeDuJet';
import { evacuerLesVehicules } from './stationABord';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const SAUT = 'ecrasementSaut';
const DESTIN = 'ecrasementDestin';
const BRANCHES = 'ecrasementBranches';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [SAUT, DESTIN, BRANCHES] as const;

const ECRASE = { kind: 'etat', id: 'ecrase' } as const;
const regleDe = (get: Get) => navigationAerienne(get().catalogue).ecrasement;
const effet = (op: GameOp): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });

/** La `coque` tombée au sol s'écrase : perdue, elle frappe qui se tient dessous et jette ses passagers. EER 014 l.109-111 */
export function ecraser(get: Get, set: Set, coque: Combatant): Applique {
  const { battle, scene, vessel, travelPlan, catalogue, forgerUnId } = get();
  const { difficulty, chute, sousLEpave } = regleDe(get);
  const aBord = presents(get()).filter((c) => !battle || coque.crewIds?.includes(c.id));
  const dessous = battle ? presents(get()).filter((c) =>
    c !== coque && !aBord.includes(c) && !c.altitude && c.pos && coque.pos && footprintsOverlap(c.pos, footprintN(c, catalogue), coque.pos, footprintN(coque, catalogue))) : [];
  const source = { entite: ECRASE, libelle: refLabel('etats', ECRASE, undefined, catalogue) };
  const applique = poserLEtat(coque, ECRASE.id, 1, catalogue, { auteur: null, source });
  const duTrajet = coqueDuNavireDeCampagne(travelPlan, vessel);
  if (vessel && estLeNavireDeCampagne(coque, vessel)) {
    if (duTrajet && duTrajet !== coque) poserLEtat(duTrajet, ECRASE.id, 1, catalogue, { auteur: null, source });
    applique.push(...perdreLeNavireDeCampagne(get, set, vessel, source));
    lacherLesTraitsDuNavire(get, set);
  }
  if (battle && scene) applique.push(...evacuerLesVehicules(battle, scene, { idNeuf: forgerUnId, catalogue }));
  jouerSurChacun(get, set, dessous, effet({ op: 'wounds', amount: sousLEpave, ignoreTB: true, ignoreAP: true }), ECRASE);
  const porteurs = aBord.filter((c) => !isOutOfAction(c, catalogue)).map((actor) => (
    { actor, difficulty, ligne: { test: { characteristic: 'dexterite' as const }, whenHolds: conditionsTenues(get()) } }));
  const inertes = aBord.filter((c) => !porteurs.some((p) => p.actor === c)).map((c) => c.id);
  if (porteurs.length) pushStep(set, (index) => buildBand(get, {
    id: `${SAUT}-${index}`, kind: SAUT, icon: 'journal/chute', label: t('ecrasement.sauter'), difficulty, porteurs,
    stake: combatStakeRef('combat-ecrasement', { values: { chute } }, catalogue), meta: { restants: inertes },
  }), ancreDuDeclencheur);
  else tomber(get, set, inertes);
  return applique;
}

const chuter = (get: Get, set: Set, ids: readonly string[]): void =>
  jouerSurChacun(get, set, presents(get()).filter((c) => ids.includes(c.id)), effet({ op: 'fall', hauteur: { metres: regleDe(get).chute } }), ECRASE);

/** Chacun de `restants` tombe, l'un après l'autre, le premier qui peut payer un Point de Destin ayant d'abord ce choix.
 *  EER 014 l.109 */
function tomber(get: Get, set: Set, restants: readonly string[]): void {
  const rang = restants.findIndex((id) => peutPayerDuDestin(get, id));
  chuter(get, set, rang < 0 ? restants : restants.slice(0, rang));
  if (rang >= 0) offrirLeDestin(get, set, {
    kind: DESTIN, actorId: restants[rang], label: t('ecrasement.destin'), stakeRule: { category: 'etats', id: ECRASE.id }, meta: { restants: restants.slice(rang + 1) },
  });
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EER 014 l.109 */
    [SAUT]: (get, set, step) => {
      const rates = (step.participants ?? []).filter((r) => !r.result?.success).map((r) => r.id);
      tomber(get, set, [...rates, ...(step.meta?.restants ?? [])]);
      return {};
    },
    /** EER 014 l.109 */
    [DESTIN]: (get, set, step, hero) => {
      const applique: Applique = [];
      const restants = step.meta?.restants ?? [];
      if (payerLeDestin(get, step, hero, 'perche', applique) && hero) {
        const { dice: { n, sides } } = regleDe(get).branches;
        pushStep(set, (index) => dieStep({
          id: `${BRANCHES}-${index}`, kind: BRANCHES, icon: 'journal/chute', actorId: hero.id, label: t('ecrasement.hauteur'), spec: { n, sides }, unite: 'm', meta: { restants },
        }), ancreDuDeclencheur);
      } else {
        if (hero) chuter(get, set, [hero.id]);
        tomber(get, set, restants);
      }
      return { applique };
    },
    /** EER 014 l.109 */
    [BRANCHES]: (get, set, step, hero) => {
      const hauteur = garanti(step.de?.result, step.id, 'hauteur dans les branches').total;
      tomber(get, set, step.meta?.restants ?? []);
      return { applique: hero ? [entreeDeDonnee({ category: 'etats', id: ECRASE.id }, { nature: 'perche', nom: nomDe(hero), hauteur, redescend: !get().battle })] : [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
