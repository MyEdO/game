/**
 * LE TEST OPPOSÉ D'UN ACTEUR À UN ADVERSAIRE EN FICHE (#3005) : chaque camp tenu par un siège humain jette dans sa propre
 * fenêtre ; seul le jet d'un adversaire que nul ne tient est figé à l'ouverture. LDB 12 l.160 ; LDB 17 l.17
 */
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { nomDe } from '../../engine/nom';
import type { SujetContextualise } from '../../engine/skills';
import { estJete } from '../../engine/tests';
import type { Combatant, Difficulty } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import type { Get } from '../flowTypes';
import { designeGaranti } from '../ligneDeJet';
import type { OpposedFreeze } from '../pendings/gels';
import { monoStep, type MonoSpec } from '../rollSeam';
import { tenuParUnHumain } from '../sieges';
import { conditionsTenues } from '../soldeDuJet';
import type { BuiltCascadeStep } from '../stepBrand';
import type { PartDeTable } from '../tablesPosees';
import { etapeDeLAdversaire, rollFrozenOpposedAttacker } from './jetDuTestDeclenche';
import { jetDeLOpposition } from '../jetDeLEtape';
import type { BandLigne } from '../jetMonte';

/** Ce que `adversaire` oppose : son Test, sa Difficulté, sa ligne, et ce que la Taille impose au Test opposé de Force. */
interface Opposition extends Pick<OpposedFreeze, 'selonLaTaille'> {
  adversaire: Combatant;
  sujet: SujetContextualise;
  difficulty: Difficulty;
  ligne?: BandLigne;
  /** L'enjeu que lit l'adversaire quand `spec` n'en dérive pas de sa règle ni de son action. */
  enjeu?: MonoSpec['stake'];
}

/** L'étape qui ouvre le Test opposé `spec` de l'acteur, qu'il doit remporter contre `opposition` : la sienne contre le jet
 *  figé de l'adversaire que nul ne tient, sinon celle de l'adversaire, qui porte la sienne (`meta.opposeEnAttente`) et ne laisse
 *  plus y renoncer. LDB 12 l.160, l.166 */
export function etapeOpposee(get: Get, spec: MonoSpec, { adversaire, sujet, difficulty, ligne = {}, enjeu, ...reste }: Opposition): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const whenHolds = conditionsTenues(get());
  const opposition: Omit<OpposedFreeze, 'aT'> = { attackerId: adversaire.id, attackerName: nomDe(adversaire), test: designeGaranti(sujet, spec.id), difficulty, defenderMustWin: true, ...reste };
  if (!tenuParUnHumain(get(), adversaire.id)) {
    const aT = rollFrozenOpposedAttacker(adversaire, sujet, difficulty, whenHolds, cat, ligne);
    return monoStep({ ...spec, meta: { ...spec.meta, opposed: { aT, ...opposition, issueDuFige: true } } }, cat);
  }
  const etape = monoStep({ ...spec, annulable: undefined, meta: { ...spec.meta, opposed: opposition as OpposedFreeze } }, cat);
  if (!etape) return undefined;
  const { opposed: _sansJet, ...meta } = etape.meta ?? {};
  return etapeDeLAdversaire({ ...etape, meta }, adversaire, { sujet, difficulty, ligne, whenHolds }, opposition,
    enjeu ?? ('from' in spec.stake ? spec.stake : derivedStake(garanti(spec.meta?.source, spec.id, 'source du Test opposé'), cat)), cat);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['adverseDuTestOppose'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // L'issue du jet de l'adversaire se joue à la clôture de l'étape qu'il attend. LDB 12 l.160
    adverseDuTestOppose: (get, _set, step) => {
      if (!estJete(step.result)) return {};
      const { etape, opposition } = garanti(step.meta?.opposeEnAttente, step.id, 'Test opposé en attente');
      const aT = jetDeLOpposition(step, step.result, get().catalogue);
      // La suite que cette étape porte attend le jet qu'elle insère.
      const { apresSuite } = step.meta ?? {};
      return { insert: [{ ...etape, meta: { ...etape.meta, opposed: { aT, ...opposition }, ...(apresSuite ? { apresSuite } : {}) } }], suite: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
