/**
 * Les ACTES RECONNUS d'un porteur (`acteReconnuSchema`) : ce qu'un fait accompli vérifie, et la période où il a déjà payé.
 * PUR ; lu par la Motivation et par les commandements (`noyau/triggeredEffects.ts`, `infractionsDuGeste`).
 * LDB 17 l.81-83 ; LDB 40 l.25-31
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { buildActorView } from './actorView';
import { augmentationsAchetees, contexteDeCarriere, seuilsDAchevement } from './advancement';
import { echeancesFranchies } from './clock';
import { evalCondition, type ActeReconnu, type EffectTrigger } from './flowCore';
import { viseLeTest } from './talentsPossedes';
import type { JetDeTest } from './tests';
import type { CharKey, Combatant, ItemInstance } from './types';

/** Ce que le porteur vient de faire, ou ferait : le déclencheur, et ce que l'acte vise. */
export interface FaitAccompli {
  trigger: EffectTrigger;
  /** Celui à qui il s'en prend (`onAgression`). */
  victime?: Combatant;
  /** Les objets qu'il met en usage (`onPort`). */
  objets?: readonly Pick<ItemInstance, 'trappingId' | 'subType'>[];
  /** L'Activité qu'il accomplit (`onActivite`). */
  activite?: string;
  /** La Caractéristique qu'il augmente (`onAugmentation`). */
  caracteristique?: CharKey;
  /** Le Test joué (`DECLENCHEURS_DE_L_ISSUE_D_UN_TEST`). */
  test?: JetDeTest;
}

/** `c` n'a-t-il pas encore, de la Caractéristique de carrière `char`, les Augmentations que demande le Niveau suivant ?
 *  MDG 11 l.72-74 ; LDB 07 l.126-131 */
function manqueAuNiveauSuivant(c: Combatant, char: CharKey, cat: Catalogue): boolean {
  if (!c.career) return false;
  const { niveau, careerChars } = contexteDeCarriere(c, c.career, c.careerLevel ?? 1, cat);
  return !!niveau && careerChars.includes(char)
    && augmentationsAchetees(c, { kind: 'caracteristique', char }) < seuilsDAchevement(niveau).caracteristiques;
}

/** Le fait `fait` de `c` est-il celui que vise l'acte `acte` ? */
export function acteVise(acte: Omit<ActeReconnu, 'cle' | 'uneFoisPar'>, c: Combatant, fait: FaitAccompli, cat: Catalogue): boolean {
  const { cible, test, objets, activites, avantLaCaracteristique: avant } = acte;
  return acte.trigger === fait.trigger
    && (!test || (!!fait.test && viseLeTest(test, { ...fait.test, ...fait.test.teste })))
    && (!cible || (!!fait.victime && evalCondition(cible, { flags: {}, gameTime: 0, party: [], target: buildActorView(fait.victime, cat), caster: buildActorView(c, cat) }, cat)))
    && (!objets || !!fait.objets?.some(({ trappingId, subType }) => !(trappingId && objets.sauf?.some((id) => id === trappingId))
      && (objets.groupes.some((g) => g === subType) || objets.objets?.some((id) => id === trappingId))))
    && (!activites || activites.some((a) => a === fait.activite))
    && (!avant || (fait.caracteristique !== avant && manqueAuNiveauSuivant(c, avant, cat)));
}

/** Ce qu'un porteur consent en persistant : le commandement de clé `cle`, contre `victime` s'il s'en prend à quelqu'un. */
export const cleDuConsentement = (cle: string, victime: Pick<Combatant, 'id'> | undefined): string => (victime ? `${cle}@${victime.id}` : cle);

/** La période `uneFoisPar` a-t-elle tourné depuis la minute `depuis` ? LDB 17 l.83 */
export const periodeEcoulee = (depuis: number, now: number, uneFoisPar: ActeReconnu['uneFoisPar'], cat: Catalogue): boolean =>
  echeancesFranchies(depuis, now, uneFoisPar, depuis, cat).length > 0;
