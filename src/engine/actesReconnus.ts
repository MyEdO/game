/**
 * Les ACTES RECONNUS d'un porteur (`acteReconnuSchema`) : ce qu'un fait accompli vérifie, et la période où il a déjà payé.
 * PUR ; lu par la Motivation, par les commandements et par les pénitences (`noyau/triggeredEffects.ts`, `infractionsDuGeste`).
 * LDB 17 l.81-83 ; LDB 40 l.25-31, l.95
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { buildActorView } from './actorView';
import { augmentationsAchetees, contexteDeCarriere, seuilsDAchevement } from './advancement';
import { echeancesFranchies, MINUTES_PER_DAY } from './clock';
import { evalCondition } from './conditionsDuFlux';
import { type ActeReconnu, type EffectTrigger } from './flowCore';
import { viseLeTest } from './talentsPossedes';
import type { JetDeTest } from './tests';
import type { CharKey, Combatant, ItemInstance } from './types';

/** Ce que le porteur vient de faire, ou ferait : le déclencheur, et ce que l'acte vise. */
export interface FaitAccompli {
  trigger: EffectTrigger;
  /** Celui à qui il s'en prend (`onAgression`), ou qu'il met hors de combat (`onKill`). */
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
 *  MDG 51 l.71-73 ; LDB 07 l.126-131 */
function manqueAuNiveauSuivant(c: Combatant, char: CharKey, cat: Catalogue): boolean {
  if (!c.career) return false;
  const { niveau, careerChars } = contexteDeCarriere(c, c.career, c.careerLevel ?? 1, cat);
  return !!niveau && careerChars.includes(char)
    && augmentationsAchetees(c, { kind: 'caracteristique', char }) < seuilsDAchevement(niveau, cat).caracteristiques;
}

/** Le fait `fait` de `c` est-il celui que vise l'acte `acte` ? */
export function acteVise(acte: Omit<ActeReconnu, 'cle' | 'uneFoisPar'>, c: Combatant, fait: FaitAccompli, cat: Catalogue): boolean {
  const { target: cible, test, objets, activites, avantLaCaracteristique: avant } = acte;
  return acte.trigger === fait.trigger
    && (!test || (!!fait.test && viseLeTest(test, { ...fait.test, ...fait.test.teste }, cat)))
    && (!cible || (!!fait.victime && evalCondition(cible, { flags: {}, gameTime: 0, party: [], target: buildActorView(fait.victime, cat), caster: buildActorView(c, cat) }, cat)))
    && (!objets || !!fait.objets?.some(({ trappingId, subType }) => !(trappingId && objets.sauf?.some((id) => id === trappingId))
      && (objets.groupes.some((g) => g === subType) || objets.objets?.some((id) => id === trappingId))))
    && (!activites || activites.some((a) => a === fait.activite))
    && (!avant || (fait.caracteristique !== avant && manqueAuNiveauSuivant(c, avant, cat)));
}

/** Ce qu'un porteur consent en persistant : le commandement de clé `cle`, contre `victime` s'il s'en prend à quelqu'un. */
export const cleDuConsentement = (cle: string, victime: Pick<Combatant, 'id'> | undefined): string => (victime ? `${cle}@${victime.id}` : cle);

/** Pourquoi un coup, ou une arme prise en main, n'attend pas la porte d'infraction (`sansChoix`) : la frappe passive que la règle
 *  porte sans offrir d'y renoncer (LDB 85 l.71), l'attaque d'un événement subi (MDG 79 l.83-84), ou des mains qui se vident
 *  (LDB 15 l.57). */
export type SansChoix = 'frappePassive' | 'attaqueSubie' | 'mainsVidees';

declare const franchie: unique symbol;

/** Ce qui admet un coup à sa résolution, ou une arme dans une main : la porte d'infraction franchie (`noyau/infraction.ts`, qui
 *  seul en délivre), ou la raison de s'en passer. Sérialisable : il suit le geste jusqu'à son accomplissement. LDB 40 l.25-31 ;
 *  LDB 41 l.76 */
export type LaissezPasser = ('franchie' | SansChoix) & { readonly [franchie]: true };

const CONSCIENCE = 'conscience/';

/** Ce qu'un porteur tient du Test de la garde de `dieu` réussi, tant que son geste contre `victime` n'est pas accompli
 *  (`Combatant.infractionsConsenties`). LDB 41 l.76 */
export const cleDeConscience = (dieu: string, victime: Pick<Combatant, 'id'> | undefined): string => `${CONSCIENCE}${dieu}@${victime?.id ?? ''}`;

/** `c` a-t-il accompli, sous le Test de la garde de `dieu`, le geste qu'une frappe enchaîne ? LDB 41 l.76 */
export const gesteAccompliEnConscience = (c: Pick<Combatant, 'infractionsConsenties'>, dieu: string): boolean => !!c.infractionsConsenties?.includes(CONSCIENCE + dieu);

/** Le geste de `c` contre `victime` est accompli : le Test qui l'ouvrait couvre encore ce qui s'y enchaîne, rien d'autre. */
export function accomplirEnConscience(c: Pick<Combatant, 'infractionsConsenties'>, victime: Pick<Combatant, 'id'> | undefined): void {
  const fin = `@${victime?.id ?? ''}`;
  if (c.infractionsConsenties) c.infractionsConsenties = c.infractionsConsenties.map((cle) => (cle.startsWith(CONSCIENCE) && cle.endsWith(fin) ? cle.slice(0, -fin.length) : cle));
}

/** Un nouveau geste de `c` commence : ceux qu'il a accomplis en conscience n'enchaînent plus rien. */
export function oublierLesGestesEnConscience(c: Pick<Combatant, 'infractionsConsenties'>): void {
  if (c.infractionsConsenties) c.infractionsConsenties = c.infractionsConsenties.filter((cle) => !cle.startsWith(CONSCIENCE) || cle.includes('@'));
}

const REFUS = 'refus/';

/** Le geste que le Test raté d'une garde ferme à un porteur, `cle` ce qu'il trahirait (`cleDuConsentement`). LDB 41 l.76 */
export const cleDuGesteFerme = (cle: string): string => REFUS + cle;

/** `cle` est-elle celle d'un geste fermé (`cleDuGesteFerme`) ? */
export const estUnGesteFerme = (cle: string): boolean => cle.startsWith(REFUS);

/** La période `uneFoisPar` a-t-elle tourné depuis la minute `depuis` ? LDB 17 l.83 */
export const periodeEcoulee = (depuis: number, now: number, uneFoisPar: ActeReconnu['uneFoisPar'], cat: Catalogue): boolean =>
  echeancesFranchies(depuis, now, uneFoisPar, depuis, cat).length > 0;

/** La première minute après `now` où la période de l'acte de clé `cle` tourne pour `c`, `null` si l'acte n'a pas payé de la
 *  période en cours (`acteDejaPaye`). LDB 17 l.83 ; LDB 40 l.95 */
export function acteRouvertLe(c: Pick<Combatant, 'actesReconnus'>, acte: Pick<ActeReconnu, 'cle' | 'uneFoisPar'>, now: number, cat: Catalogue): number | null {
  if (!acteDejaPaye(c, acte, now, cat)) return null;
  for (let horizon = MINUTES_PER_DAY; ; horizon *= 2) {
    const [echeance] = echeancesFranchies(now, now + horizon, acte.uneFoisPar, c.actesReconnus![acte.cle], cat);
    if (echeance !== undefined) return echeance;
  }
}

/** L'acte de clé `cle` a-t-il déjà payé `c` de la période en cours à la minute `now` ? LDB 17 l.83 ; LDB 40 l.95 */
export function acteDejaPaye(c: Pick<Combatant, 'actesReconnus'>, { cle, uneFoisPar }: Pick<ActeReconnu, 'cle' | 'uneFoisPar'>, now: number, cat: Catalogue): boolean {
  const paye = c.actesReconnus?.[cle];
  return paye !== undefined && !periodeEcoulee(paye, now, uneFoisPar, cat);
}

/** Prendre `objets` en main ou les mettre en usage. */
export const portDe = (objets: FaitAccompli['objets']): FaitAccompli => ({ trigger: 'onPort', objets });
