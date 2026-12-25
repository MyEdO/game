/** Ce que la fiche d'un porteur ajoute à son jet neuf, sans l'état de la partie. CRB 024 l.50-63 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drDeForceOpposee } from './combatFeatures/talents';
import { activeDRDuBras, drDesEtats, drDesTestsBruts, drPassifs, sourcesDAvantage } from './conditions';
import { plafondDeDR } from './magic';
import { charDRBonusOf, drDesEffetsDansLaCible, offTerrainTestDRLines, skillDRBonusLines } from './ops';
import {
  inversionsPassives,
  soldeDuTest,
  apportsAuProchainTest,
} from './reverseToken';
import { sequellesDuTest } from './sequellesDuTest';
import { getTestPolicy } from './testPolicy';
import { effectiveSkillCharKey, type TestDesigne } from './skills';
import { effetsAgissants } from './suspension';
import { niveauxAuDR, type JugeDesConditions } from './talentsPossedes';
import { avecPlafond, avecSource, sommeDesDRComptes, type Cible, type JetDeTest, type ModulationDuJet } from './tests';
import { effectRef, type ActiveEffect, type Combatant, type LigneDeDR, type LigneDeSource, type ReverseQuery } from './types';

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
export type JetDUneFiche = Omit<JetDeTest, 'teste' | 'porteur'> & { readonly teste: TestDesigne };

/** Ce que la partie seule dit du porteur : les sources que sa monture lui donne, celles que ses
 *  ennemis posent sur son incantation, les Conditions de ses Talents, les
 *  milieux où il fait le Test, les DR qu'elle n'ajoute qu'à sa réussite, ce que ses jetons d'inversion lisent d'elle, et si
 *  le dé de ce Test a déjà pris ses effets d'un seul Test (`entame`, `apportsAuProchainTest`). */
export interface PartieDuPorteur {
  readonly monture?: readonly LigneDeSource[];
  readonly incantationAdverse?: readonly LigneDeSource[];
  readonly whenHolds?: JugeDesConditions;
  readonly milieux?: () => readonly string[];
  readonly aLaReussite?: readonly LigneDeDR[];
  readonly requete?: Pick<ReverseQuery, 'horsAventure' | 'activite' | 'allies' | 'suiteDeRencontre' | 'concerne'>;
  readonly entame?: boolean;
}

/** Le Test que lisent les jetons du porteur du jet `jet`. */
const testDesJetons = ({ teste, contexte, psych, domaine, menace, vsGroups, elanEngage }: Pick<JetDUneFiche, 'teste' | 'contexte' | 'psych' | 'domaine' | 'menace' | 'vsGroups' | 'elanEngage'>, requete: PartieDuPorteur['requete']): ReverseQuery =>
  ({ ...teste, ...(contexte ? { contexte } : {}), ...(psych ? { psych } : {}), ...(domaine ? { domaine } : {}), ...(menace ? { menace } : {}), ...(vsGroups ? { vsGroups } : {}), ...requete, ...(elanEngage ? { elanEngage } : {}) });

/** Le jet de `c` tel que sa fiche le lit : la Caractéristique testée, et ce que ses séquelles y font (`sequellesDuTest`). */
function lectureDuJet(c: Combatant, { teste }: Pick<JetDUneFiche, 'teste'>, combat: boolean, cat: Catalogue) {
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  return { carac, sequelles: atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, combat, cat) : undefined };
}

/** Les DR qu'un porteur ajoute à son jet, chacun nommé : à toute issue, et à la seule réussite. LDB 10 l.19 */
export interface PartsDeDR { readonly toute: LigneDeDR[]; readonly reussite: LigneDeDR[] }

/** Les DR du porteur `c` que la composition de son jet ne range pas (`PartsDeDR`) : Test de Caractéristique brut, séquelles,
 *  bras, effets d'un seul Test (`apportsAuProchainTest`), et, hors attaque et parade (`combat`), États et passifs ; puis, hors d'un jet qui les compose (`composeSonDR`), ses
 *  bonus par Compétence et par Caractéristique, ses Traits hors de leur terrain, ses Talents, et ceux que la partie lui
 *  donne (`aLaReussite`). Au cœur où tout DR juge la réussite (`drDesEffetsDansLaCible`), ils comptent tous à toute issue, et
 *  aucun jet ne les compose. Seule lecture du dé (`apportsDeLaFiche`) et de son annonce. LDB 10 l.19 ; MDG 16 l.17 ;
 *  MDG 09 l.236 ; CRB 024 l.58-63 ; CRB 042 l.13 ; CRB 087 l.85 ; VDM 05 l.435, l.486 */
export function drDuPorteur(
  c: Combatant, jet: Pick<JetDUneFiche, 'teste' | 'contexte' | 'psych' | 'domaine' | 'menace' | 'vsGroups' | 'composeSonDR' | 'elanEngage'>, combat: boolean,
  { whenHolds = () => false, milieux = () => [], aLaReussite = [], requete, entame = false }: Omit<PartieDuPorteur, 'monture'>, cat: Catalogue,
  { carac, sequelles } = lectureDuJet(c, jet, combat, cat),
): PartsDeDR {
  const { teste, contexte, psych, domaine, menace } = jet;
  const ctx = { skill: teste.skill?.id, characteristic: carac, contexte, psych, domaine, menace };
  const nus = [
    ...drDesTestsBruts(c, teste), ...drDeForceOpposee(c, { ...teste, contexte }, cat), ...(sequelles?.drs ?? []), ...(sequelles ? activeDRDuBras(c, sequelles.prise) : []),
    ...apportsAuProchainTest(c, testDesJetons(jet, requete), entame, cat).flatMap((e) => (e.reverseToken?.dr ? [{ label: e.label, dr: e.reverseToken.dr, famille: 'jet' as const, ref: effectRef(e) }] : [])),
    ...(combat ? [] : [...drDesEtats(c, ctx, cat), ...drPassifs(c, ctx, cat, milieux)]),
  ];
  const dansLaCible = drDesEffetsDansLaCible(cat);
  if (jet.composeSonDR && !dansLaCible) return { toute: nus, reussite: [] };
  const bonus = (surReussite: boolean): LigneDeDR[] => [
    ...(teste.skill ? skillDRBonusLines(c, teste.skill, { domaine, milieux, surReussite }, cat) : []), ...charDRBonusOf(c, carac, cat, surReussite),
  ];
  const toute = [...nus, ...bonus(false), ...offTerrainTestDRLines(c, cat)];
  const reussite = [...niveauxAuDR(c, { ...teste, contexte, menace }, whenHolds, cat), ...bonus(true), ...aLaReussite];
  return dansLaCible ? { toute: [...toute, ...reussite], reussite: [] } : { toute, reussite };
}

/** Ce que la fiche d'un porteur ajoute à une cible : la cible qu'elle change, le Test que lisent ses jetons (`q`), ses DR à
 *  toute issue (`dr`, dont `malus` la part négative) et à la seule réussite, l'échec qu'elle impose, et ses effets d'un seul Test (`prochains`),
 *  dont `de` fait les points de d100. */
export interface ApportsDuPorteur { readonly cible: Cible; readonly q: ReverseQuery; readonly dr: number; readonly malus: number; readonly reussite: number; readonly echec: boolean; readonly prochains: readonly ActiveEffect[]; readonly de: number }

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture ; son incantation que l'ennemi gêne ; ses séquelles ; ses Traits et ses Talents, `sourcesDAvantage`), le Test que
 *  lisent ses jetons (`q`), dont l'inversion passive compte en Avantage au cœur 5e (`PolitiqueDuCoeur.inversion`), et les DR que sa composition ne range pas (`drDuPorteur`) ; `malus` : la part négative de ces DR, que la levée ôte
 *  (`drCompte`) ; la cible prend aussi son plafond de DR (`plafondDeDR`).
 *  CRB 024 l.50-63, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 ; CRB 021 l.5, l.652 ; LDB 40 l.57 ; VDM 07 */
export function apportsDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie: PartieDuPorteur = {}): ApportsDuPorteur {
  const { teste, contexte, psych, menace } = jet;
  const { monture = [], incantationAdverse = [], whenHolds = () => false, requete, entame = false } = partie;
  const lecture = lectureDuJet(c, jet, cible.combat, cat);
  const { sequelles } = lecture;
  const q = testDesJetons(jet, requete);
  const sources = [...monture, ...incantationAdverse, ...(sequelles?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, whenHolds, cat),
    ...(getTestPolicy(cat).inversion === 'avantage' ? inversionsPassives(c, q, cat) : [])];
  const prochains = apportsAuProchainTest(c, q, entame, cat);
  const { toute, reussite } = drDuPorteur(c, jet, cible.combat, partie, cat, lecture);
  const plafond = plafondDeDR(c, teste.skill, cat);
  const sourcee = sources.reduce(avecSource, cible);
  return {
    cible: plafond === undefined ? sourcee : avecPlafond(sourcee, plafond), q, echec: !!sequelles?.echec,
    dr: sommeDesDRComptes(cible, toute), malus: toute.reduce((n, { dr }) => n + Math.min(0, dr), 0), reussite: sommeDesDRComptes(cible, reussite),
    prochains, de: prochains.reduce((n, e) => n + (e.reverseToken?.de ?? 0), 0),
  };
}

/** Ce que le jet neuf `jet` reçoit de la fiche de `c` contre `cible` (`apportsDeLaFiche`), tel que son dé le prend ;
 *  `null` quand elle l'impose raté. CRB 024 l.50-63 */
export function modulationDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie?: PartieDuPorteur): ModulationDuJet | null {
  const a = apportsDeLaFiche(c, jet, cible, cat, partie);
  return a.echec ? null : { solde: soldeDuTest(c, a.q, a.cible, cat).net, dr: a.dr, reussite: a.reussite, ...(a.de ? { de: a.de } : {}) };
}
