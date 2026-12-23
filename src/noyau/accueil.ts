/** L'accueil du groupe dans l'établissement de sa scène, et ce que refusent ses gens à qui ils haïssent. GMB 33 l.19-43 ;
 *  LDB 21 l.39 ; #7489 */
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/journal';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/flowCore';
import { nomDe } from '../engine/nom';
import { sourceCombattant } from '../engine/psychology';
import { TALENT_D_ETIQUETTE } from '../engine/ruleRefs';
import { psychologieQuiInterdit } from '../engine/skills';
import { effectiveTalents } from '../engine/talentsPossedes';
import { ccDuTesteur, conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { entiteInterlocutrice } from './dialogue';
import type { EtatDeJeu, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { tableDAccueil, type AccueilDuGroupe } from './monde/accueil';
import { ficheDuPnjDeScene, type EtatDesFichesDePnj } from './monde/sceneNpc';
import { etablissementDeLaScene } from './worldMap';

/** L'accueil du groupe dans l'établissement de la scène lue : chaque héros vivant qu'on n'y connaît pas
 *  (`PlaceService.habitue`, jugée sur lui seul). `null` quand la scène n'est pas celle du groupe, ou d'un établissement à
 *  Échelon. PUR. GMB 33 l.23-25, l.35 */
export function accueilDuGroupe(s: EtatDesConditions): AccueilDuGroupe | null {
  const lieu = etablissementDeLaScene(s.worldMap, s.scene?.id);
  if (!lieu?.echelon) return null;
  const cc = conditionCtxDe(s);
  if (cc.monde?.echelonDuLieu === undefined) return null;
  const cat = catalogueDu(s);
  const { echelon, habitue, savoirVivre } = lieu;
  return {
    echelon,
    table: tableDAccueil(lieu),
    visiteurs: s.party.filter((h) => !h.dead && !(habitue && evalCondition(habitue, ccDuTesteur(cc, h, cat), cat))).map((heros) => ({
      heros,
      sansEtiquette: savoirVivre !== undefined && !effectiveTalents(heros, cat).some((x) => x.talentId === TALENT_D_ETIQUETTE && x.spec === savoirVivre),
    })),
  };
}

/** Ce que lit le verdict d'un personnage de la scène sur les héros présents. */
export type EtatDesRapports = EtatDesConditions & Omit<EtatDesFichesDePnj, 'scene'>;

/** Les héros vivants du groupe avec qui le personnage `pnj` de la scène refuse d'interagir, chacun sous la Psychologie qui
 *  l'interdit (`psychologieQuiInterdit`). PUR. LDB 21 l.39 */
export const haisDuPnj = (s: Pick<Jeu, 'party'> & Partial<CatalogueDeLaPartie>, pnj: Combatant): { heros: Combatant; psychologie: string }[] =>
  s.party.filter((h) => !h.dead).flatMap((heros) => {
    const psychologie = psychologieQuiInterdit(pnj, sourceCombattant(heros), catalogueDu(s));
    return psychologie === undefined ? [] : [{ heros, psychologie }];
  });

/** Pourquoi le personnage `entityId` ne parle ni ne commerce : il refuse d'interagir avec chaque héros présent
 *  (`haisDuPnj`) ; `null` : un héros au moins peut l'aborder. PUR. LDB 21 l.39 */
export function refusDInteragir(s: EtatDesRapports & { scene: Jeu['scene'] }, entityId: string): RaisonDuRefus | null {
  const pnj = ficheDuPnjDeScene(s, entityId, accueilDuGroupe(s));
  const hais = pnj ? haisDuPnj(s, pnj) : [];
  return pnj && hais.length && hais.length === s.party.filter((h) => !h.dead).length
    ? { motif: 'refuseDInteragir', qui: nomDe(pnj), psychologie: { id: hais[0].psychologie } } : null;
}

/** Les ids des héros que l'interlocuteur du dialogue refuse (`haisDuPnj`) : ils n'y jettent ni n'y soutiennent aucun Test ;
 *  aucun hors d'un dialogue. PUR. LDB 21 l.39 */
export function haisDeLInterlocuteur(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): ReadonlySet<string> {
  const entite = entiteInterlocutrice(s);
  const pnj = entite && ficheDuPnjDeScene(s, entite.id, accueilDuGroupe(s));
  return new Set(pnj ? haisDuPnj(s, pnj).map(({ heros }) => heros.id) : []);
}
