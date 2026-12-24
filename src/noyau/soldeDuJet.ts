import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { avantageParInversion } from '../engine/combat';
import { activeDRDuBras, drDesTestsBruts, drDuPorteur, isOutOfAction, sourcesDAvantage } from '../engine/conditions';
import { evalCondition, type ActiviteDuTest, type Condition } from '../engine/flowCore';
import { castInfo, castInfoIsPrayer } from '../engine/magic';
import { effectivelyHostile } from '../engine/relations';
import { inversionsPassives, soldeDuTest, sourceDuPassif } from '../engine/reverseToken';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effetsAgissants } from '../engine/suspension';
import { effectiveSkillCharKey, type TestDesigne } from '../engine/skills';
import {
  avecSource,
  probabiliteDeReussite,
  seuilModule,
  type Cible,
  type JetDeTest,
  type ModulationDuJet,
  drCompte,
} from '../engine/tests';
import { passiveMods } from '../engine/trauma';
import { type Combatant, type LigneDeSource, type ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { smokeOf } from './monde/combatGeometry';
import { porteurParId } from './monde/combatants';
import { cibleDegagee, makeLosMemo } from './monde/lineOfSight';
import { sourcesDeMonture } from './mount';
import { zoneNonPosee } from './targetingHolder';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s` et l'Activité `activiteDuTest` dont le Test est celui. */
export function conditionsTenues(s: Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle'> & Partial<CatalogueDeLaPartie>, activiteDuTest?: ActiviteDuTest): (cond: Condition) => boolean {
  return (cond) => evalCondition(cond, { flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, activiteDuTest }, catalogueDu(s));
}

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
type JetDUneFiche = JetDeTest & { readonly teste: TestDesigne };

/** Le porteur du jet `jet` dans `s`, `null` sans fiche. */
export const porteurDuJet = (s: PartieLue, jet: JetDeTest): Combatant | null =>
  (jet.porteur === null ? null : porteurParId(s, jet.porteur) ?? null);

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: EtatDeJeu, heroId: string): string | undefined =>
  [{ heroId: s.pendingActivity?.heroId, activite: s.pendingActivity?.activityId }, s.pendingTest?.porteur].find((p) => p?.heroId === heroId)?.activite;

/** Les sources de Désavantage que les ennemis de `c` posent sur son incantation en cours : celui qu'elle vise, et ceux qui le
 *  voient (`incantationAdverse`), hors ceux qui y `renoncent`. DPG 34 l.237, l.349 */
export function inversionsDeLIncantation(s: PartieLue, c: Combatant, teste: TestDesigne, cat: Catalogue, renoncent: readonly string[] = []): LigneDeSource[] {
  const { pendingCast: pc, battle, scene } = s;
  const spell = pc?.casterId === c.id ? entreeDe('spells', pc.spellId, cat) : undefined;
  if (!pc || !spell || castInfoIsPrayer(spell) || teste.skill?.id !== castInfo(spell).skill.id) return [];
  const voit = (e: Combatant) => !!scene && !!e.pos && !!c.pos && cibleDegagee(scene, e.pos, c, makeLosMemo(scene, battle ? smokeOf(battle, e, cat) : [], cat).clear, cat);
  return (battle?.combatants ?? []).filter((e) => effectivelyHostile(e, c) && !isOutOfAction(e, cat) && !renoncent.includes(e.id)).flatMap((e) => passiveMods(e, cat).flatMap((m) => {
    const visee = m.op.op === 'grantReverseToken' ? m.op.incantationAdverse : undefined;
    return (visee === 'contreLePorteur' && e.id === pc.targetId && !zoneNonPosee(pc)) || (visee === 'enVue' && voit(e)) ? [sourceDuPassif(m, 'desavantage', cat)] : [];
  }));
}

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture, `sourcesDeMonture` ; ses séquelles ; ses Traits et ses Talents,
 *  `sourcesDAvantage`), le Test que lisent ses jetons (`q`, entre deux aventures tant qu'un intermède est ouvert), et les
 *  DR que sa composition ne range pas : séquelles, bras, et hors attaque et parade États et passifs (`drDuPorteur`). Lue par le dé
 *  (`modulerLeJet`) et par ses chances (`chancesDuJet`). CRB 024 l.50-54, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ;
 *  CRB 087 l.85 ; CRB 021 l.5 ; `malus` : la part négative de ces DR, que la levée ôte (`drCompte`), CRB 021 l.652 */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): { cible: Cible; q: ReverseQuery; dr: number; malus: number; echec: boolean } {
  const cat = catalogueDu(s);
  if (!c) return { cible, q: { ...jet.teste }, dr: 0, malus: 0, echec: false };
  const { teste, contexte, psych, domaine, menace, vsGroups } = jet;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const activite = activiteJetee(s, c.id);
  const q: ReverseQuery = { ...teste, ...(contexte ? { contexte } : {}), ...(menace ? { menace } : {}), ...(vsGroups ? { vsGroups } : {}), ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) };
  const sources = [...sourcesDeMonture(s, c, cat), ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, conditionsTenues(s), cat),
    ...(avantageParInversion(cat) ? inversionsPassives(c, q, cat) : []), ...inversionsDeLIncantation(s, c, teste, cat)];
  const bras = effets?.prise;
  const drs = [drDesTestsBruts(c, q), effets?.dr ?? 0,
    bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0,
    ...(cible.combat ? [] : drDuPorteur(c, { teste, contexte, psych, domaine }, cat).map((l) => l.dr))];
  return {
    cible: sources.reduce(avecSource, cible), q, echec: !!effets?.echec,
    dr: drs.reduce((n, dr) => n + drCompte(cible, dr), 0), malus: drs.reduce((n, dr) => n + Math.min(0, dr), 0),
  };
}

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et sa
 *  modulation. CRB 024 l.50-54 */
function jetModule(s: PartieLue, jet: JetDUneFiche, cible: Cible): { cible: Cible; modulation: ModulationDuJet; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.cible, modulation: { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr }, echec: a.echec };
}

/** Le solde net d'Avantage du jet neuf `jet` contre `cible` (`jetModule`), avant son dé. CRB 024 l.50-54 */
export const soldeAttendu = (s: PartieLue, jet: JetDUneFiche, cible: Cible): number => jetModule(s, jet, cible).modulation.solde;

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible` (`jetModule`) : la fréquence que rendrait le dé.
 *  CRB 024 l.50-54 */
export function chancesDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return j.echec ? 0 : probabiliteDeReussite(j.cible, undefined, catalogueDu(s), j.modulation);
}

/** Le seuil que le jet neuf `jet` contre `cible` (`jetModule`) annoncera : son plus haut dé qui réussit. CRB 024 l.24-27, l.50-54 */
export function seuilDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return seuilModule(j.cible, j.modulation, undefined, catalogueDu(s));
}
