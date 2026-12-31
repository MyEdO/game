/** Ce que la fiche d'un porteur ajoute à son jet neuf, sans l'état de la partie. CRB 024 l.50-63 */
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drDeForceOpposee } from './combatFeatures/talents';
import { activeDRDuBras, drDesEtats, drDesTestsBruts, drPassifs, issuesDuTest, sourcesDAvantage } from './porteeDUnTest';
import { plafondDeDR } from './canauxDeMagie';
import { charDRBonusOf, drDesEffetsDansLaCible, offTerrainTestDRLines, skillDRBonusLines } from './ops/passifs';
import {
  soldeDuTest,
  inversionsPassives,
} from './reverseToken';
import { sequellesDuTest } from './sequellesDuTest';
import type { ConditionCtx } from './conditionsDuFlux';
import { surFichesFigees } from './fichesFigees';
import { getTestPolicy } from './testPolicy';
import { caracteristiqueAbsente } from './characteristics';
import { effectiveSkillCharKey, reussiteDOfficeDe, skillBaseValue, type TestDesigne } from './skills';
import { effetsAgissants } from './suspension';
import { niveauxAuDR, sujetDuJet, type JugeDesConditions } from './talentsPossedes';
import { avecPlafond, avecSource, sommeDesDRComptes, type Cible, type JetDeTest } from './tests';
import { type ModulationDuJet } from './probabilitesDeTest';
import type { CharKey, Combatant, LigneDeDR, LigneDeSource, ReverseQuery } from './types';

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
export type JetDUneFiche = Omit<JetDeTest, 'teste' | 'porteur'> & { readonly teste: TestDesigne };

/** Ce que la partie seule dit du porteur : les sources que sa monture lui donne, celles que ses
 *  ennemis posent sur son incantation, les Conditions de ses Talents, les
 *  milieux où il fait le Test, le monde où il se jette, les DR qu'elle n'ajoute qu'à sa réussite, et ce que ses jetons d'inversion lisent d'elle. */
export interface PartieDuPorteur {
  readonly monture?: readonly LigneDeSource[];
  readonly incantationAdverse?: readonly LigneDeSource[];
  readonly whenHolds?: JugeDesConditions;
  readonly milieux?: () => readonly string[];
  readonly monde?: () => ConditionCtx['monde'];
  readonly aLaReussite?: readonly LigneDeDR[];
  readonly requete?: Pick<ReverseQuery, 'horsAventure' | 'activite' | 'allies' | 'suiteDeRencontre' | 'concerne'>;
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
 *  bras, et, hors attaque et parade (`combat`), États et passifs ; puis, hors d'un jet qui les compose (`composeSonDR`), ses
 *  bonus par Compétence et par Caractéristique, ses Traits hors de leur terrain, ses Talents, et ceux que la partie lui
 *  donne (`aLaReussite`). Au cœur où tout DR juge la réussite (`drDesEffetsDansLaCible`), ils comptent tous à toute issue, et
 *  aucun jet ne les compose. Seule lecture du dé (`apportsDeLaFiche`) et de son annonce. LDB 10 l.19 ; MDG 82 l.17 ;
 *  MDG 41 l.85 ; CRB 024 l.58-63 ; CRB 042 l.13 ; CRB 087 l.85 */
export function drDuPorteur(
  c: Combatant, jet: Pick<JetDUneFiche, 'teste' | 'contexte' | 'psych' | 'domaine' | 'chaosMagic' | 'menace' | 'vsGroups' | 'vsStatus' | 'autrePartie' | 'cadre' | 'composeSonDR'>, combat: boolean,
  { whenHolds = () => false, milieux = () => [], monde, aLaReussite = [] }: Omit<PartieDuPorteur, 'monture'>, cat: Catalogue,
  { carac, sequelles } = lectureDuJet(c, jet, combat, cat),
): PartsDeDR {
  const { teste, contexte, psych, domaine, chaosMagic, menace, vsGroups, vsStatus, autrePartie } = jet;
  const ctx = { skill: teste.skill, characteristic: carac, contexte, psych, domaine, menace, vsGroups, vsStatus, autrePartie, activite: jet.cadre?.activite, get monde() { return monde?.(); } };
  const nus = [
    ...drDesTestsBruts(c, teste), ...drDeForceOpposee(c, { ...teste, contexte }, cat), ...(sequelles?.drs ?? []), ...(sequelles ? activeDRDuBras(c, sequelles.prise) : []),
    ...(combat ? [] : [...drDesEtats(c, ctx, cat), ...drPassifs(c, ctx, cat, milieux)]),
  ];
  const dansLaCible = drDesEffetsDansLaCible(cat);
  if (jet.composeSonDR && !dansLaCible) return { toute: nus, reussite: [] };
  const bonus = (surReussite: boolean): LigneDeDR[] => [
    ...(teste.skill ? skillDRBonusLines(c, teste.skill, { domaine, chaosMagic, contexte, psych, milieux, surReussite }, cat) : []), ...charDRBonusOf(c, carac, cat, surReussite),
  ];
  const toute = [...nus, ...bonus(false), ...offTerrainTestDRLines(c, cat)];
  const reussite = [...niveauxAuDR(c, sujetDuJet(jet), whenHolds, cat), ...bonus(true), ...drPassifs(c, ctx, cat, milieux, true), ...aLaReussite];
  return dansLaCible ? { toute: [...toute, ...reussite], reussite: [] } : { toute, reussite };
}

/** `c` rate-t-il d'office le Test `teste` : la Caractéristique `carac` qu'il emploie lui manque (`caracteristiqueAbsente`),
 *  aucune Compétence ne la supplée, sous la règle `test-caracteristique-inexistante`. MyEdO/game#5912 */
const echecSansCaracteristique = (c: Combatant, teste: TestDesigne, carac: CharKey, cat: Catalogue): boolean =>
  caracteristiqueAbsente(c, carac, cat) && skillBaseValue(c, teste, cat) <= 0 && regle('test-caracteristique-inexistante', cat);

/** Ce que la fiche d'un porteur ajoute à une cible : la cible qu'elle change, le Test que lisent ses jetons (`q`), ses DR à
 *  toute issue (`dr`, dont `malus` la part négative) et à la seule réussite, le DR de sa réussite d'office (`reussiteDOfficeDe`, `null` sans elle ou sous un échec imposé), ou
 *  l'échec qu'elle impose. */
export interface ApportsDuPorteur { readonly cible: Cible; readonly q: ReverseQuery; readonly dr: number; readonly malus: number; readonly reussite: number; readonly office: number | null; readonly echec: boolean }

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture ; son incantation que l'ennemi gêne ; ses séquelles ; ses Traits et ses Talents, `sourcesDAvantage`), les issues que ses passifs donnent (`issuesDuTest`), le Test que
 *  lisent ses jetons (`q`), dont l'inversion passive compte en Avantage au cœur 5e (`PolitiqueDuCoeur.inversion`), et les DR que sa composition ne range pas (`drDuPorteur`) ; `malus` : la part négative de ces DR, que la levée ôte
 *  (`drCompte`) ; la cible prend aussi son plafond de DR (`plafondDeDR`).
 *  CRB 024 l.50-63, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 ; CRB 021 l.5, l.652 ; LDB 40 l.57 ; VDM 40-45 */
export function apportsDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie: PartieDuPorteur = {}): ApportsDuPorteur {
  const { teste, psych } = jet;
  const { monture = [], incantationAdverse = [], whenHolds = () => false, monde, requete } = partie;
  return surFichesFigees([c], () => {
    const lecture = lectureDuJet(c, jet, cible.combat, cat);
    const { sequelles } = lecture;
    const q = testDesJetons(jet, requete);
    const sources = [...monture, ...incantationAdverse, ...(sequelles?.sources ?? []), ...sourcesDAvantage(c, { ...sujetDuJet(jet), psych }, whenHolds, cat), ...issuesDuTest(c, jet, cat, undefined, monde),
      ...(getTestPolicy(cat).inversion === 'avantage' ? inversionsPassives(c, q, cat) : [])];
    const { toute, reussite } = drDuPorteur(c, jet, cible.combat, partie, cat, lecture);
    const plafond = plafondDeDR(c, teste.skill, cat);
    const sourcee = sources.reduce(avecSource, cible);
    const office = sequelles?.echec ? null : reussiteDOfficeDe(c, teste, cat);
    return {
      cible: plafond === undefined ? sourcee : avecPlafond(sourcee, plafond), q, echec: !!sequelles?.echec || (office === null && echecSansCaracteristique(c, teste, lecture.carac, cat)),
      dr: sommeDesDRComptes(cible, toute), malus: toute.reduce((n, { dr }) => n + Math.min(0, dr), 0), reussite: sommeDesDRComptes(cible, reussite),
      office,
    };
  });
}

/** Ce que le jet neuf `jet` reçoit de la fiche de `c` contre `cible` (`apportsDeLaFiche`), tel que son dé le prend ;
 *  `null` quand elle l'impose raté. CRB 024 l.50-63 */
export function modulationDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie?: PartieDuPorteur): ModulationDuJet | null {
  const a = apportsDeLaFiche(c, jet, cible, cat, partie);
  return a.echec ? null : { solde: soldeDuTest(c, a.q, a.cible, cat).net, dr: a.dr, reussite: a.reussite, ...(a.office === null ? {} : { office: a.office }) };
}
