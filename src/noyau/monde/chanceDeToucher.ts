/**
 * CE QU'UN COUP D'ARME TOUCHE ET BLESSE, à l'espérance : la chance de toucher, les défenses et les sauvegardes de sa cible,
 * et les Blessures d'une touche moyenne. PUR, sans dé : lu par l'évaluateur de l'IA (`aiSpellValue.ts`) et la décision (`ai.ts`).
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { sommeDesModificateursDR, type Combatant, type LigneDeSource, type Weapon } from '../../engine/types';
import { forceDuPorteur } from '../../engine/characteristics';
import { attackTestOf, combatValue, combatBaseValue, defaultParryWeapon, defenseBaseValue, defenseValue, ESQUIVE } from '../../engine/modeDeCombat';
import { jetDAttaque, woundsFromHit, partDeTailleDuCoup} from '../../engine/combat';
import {
  circonstancesDe,
  attackModifiers,
  combineMods,
  type AttackModOpts,
  defenseTargetMods,
  isHelplessTarget,
} from '../../engine/modificateursDAttaque';
import { esquiveSeule, armeALaBandeDuTir, belowMinRangeBand, porteeDuTir } from '../../engine/toucheResolue';
import { porteeDeTir } from '../../engine/items/munitions';
import { loadRegister } from '../../engine/weaponLoad';
import { drDeLExplosion, estATirer, incidentAChaqueTir, incidentDeTir, testMaladroit, touchesDeLExplosion, type Maladresse } from '../../engine/oups';
import { tablesDIncidentDeTir } from '../../data/schemas/catalogue/oups';
import { brasDeLaMain } from '../../engine/localisations';
import { hasActiveFlag } from '../../engine/activeFlags';
import { talentDamageBonus, reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { modulationDeLaFiche } from '../../engine/apportsDeLaFiche';
import { vientDeMagie } from '../../engine/ops/passifs';
import { avecDR, avecSource, cibleDuJetDeCombat, type Cible, cibleDuTest, bumpSL, type TestResult } from '../../engine/tests';
import { issueModulee, probabiliteDeReussite, type ModulationDuJet } from '../../engine/probabilitesDeTest';
import { resolveOpposed } from '../../engine/testOppose';
import { getTestPolicy } from '../../engine/testPolicy';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { sansEsquive } from '../../engine/jambes';
import { sourceDuCoup } from '../../engine/typesDeDegats';
import { incomingDamageNullified, traitsContre } from '../../engine/mitigation';
import { attackDRAdjust, parryDRAdjust, qualityDamageStep, vsDefenseDRAdjust, lignesDuTestRateALObjet } from '../../engine/qualities/dispatch';
import { wardSaves } from '../../engine/traits/dispatch';
import { toucheeDOffice } from '../../engine/structures';
import { mesureDesFiches } from '../../engine/fichesFigees';
import { attaqueDuTest, type PorteeDuCoup } from '../../engine/attaqueSansOpposition';
import { psychDRAdjust } from '../../engine/psych/drDuCoup';
import { traitsAgissants } from '../../engine/suspension';
import { tailleCourante } from '../../engine/size';

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
export const AVG_DR = 1;
/** Le dé moyen des unités du jet de toucher. LDB 62 l.242, l.264 */
const UNITES_MOYENNES = 4.5;

/** `mesurer`, une fois pour la fiche `c` tant qu'elle est figée (`surFichesFigees`), sous ce que `lu` nomme. */
export const uneFoisParFiche = <T>(c: Combatant, lu: readonly unknown[], cat: Catalogue, mesurer: () => T): T => mesureDesFiches(c, c, lu, cat, mesurer);

/** Garde NaN : une grandeur dérivée du moteur peut être NaN si les Caractéristiques d'un combattant de
 *  test sont absentes (`{} as never`). On retombe alors sur `fallback` (neutre) → scoring déterministe. */
export const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);

/** Les options d'une frappe attendue : celles de l'attaque, l'attaque gratuite ou supplémentaire, et les sources que sa
 *  monture donne au porteur (`sourcesDeMonture`), l'Effort supplémentaire qu'il y met (`sourceDeLEffort`) ; `nue` : sans le mal des effets à la touche. */
export type OptionsDeLaFrappe = AttackModOpts & { gratuite?: true; nue?: true; monture?: readonly LigneDeSource[]; effort?: LigneDeSource };

/** La portée du coup attendu, à la distance de `opts`. */
const porteeAttendue = (attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue): PorteeDuCoup =>
  opts.kind === 'melee' ? 'melee' : opts.distanceTiles === undefined ? 'distance' : porteeDuTir(opts.distanceTiles, porteeDeTir(opts.resolveTrapping, attacker, weapon, cat), opts.metresPerTile, attacker, target, cat, reglesIgnorees(attacker, weapon, cat));

/** La cible du Test d'attaque attendu, sources d'Avantage comprises, et ce que la fiche de l'attaquant y apporte
 *  (`modulationDeLaFiche`, `null` si elle l'impose raté) ; `null` sur une valeur indéfinie. */
export function attaqueAttendue(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue): { cible: Cible; modulation: ModulationDuJet | null; dOffice: boolean } | null {
  const val = uneFoisParFiche(attacker, ['valeur', opts.kind, weapon], cat, () => combatValue(attacker, opts.kind, weapon, cat));
  const m = attackModifiers(attacker, target, weapon, { ...opts, aVenir: true }, cat);
  const targetVal = finite(val + combineMods(m.mods, cat), NaN);
  if (!Number.isFinite(targetVal)) return null;
  const cible = [...m.sources, ...(opts.effort ? [opts.effort] : [])].reduce(avecSource, cibleDuJetDeCombat(targetVal, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR)));
  return { cible, modulation: modulationDeLaFiche(attacker, { ...jetDAttaque(attacker, weapon, opts.kind, cat), attaque: attaqueDuTest(porteeAttendue(attacker, target, weapon, opts, cat), target, opts.location) }, cible, cat, { monture: opts.monture }), dOffice: opts.kind === 'melee' && toucheeDOffice(target, opts.emplacement, cat) };
}

export const chancesDeToucher = ({ cible, modulation, dOffice }: NonNullable<ReturnType<typeof attaqueAttendue>>, cat: Catalogue): number =>
  (dOffice ? 1 : modulation ? probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulation) : 0);

/**
 * Probabilité de TOUCHER (0..1) d'une attaque, dérivée de la valeur cible RAW (base + modificateurs
 * plafonnés par `combineMods`, comme la résolution) : la réussite du Test à cette cible (`probabiliteDeReussite`), ce que
 * la fiche de l'attaquant y apporte compris (`modulationDeLaFiche`), 0 si elle l'impose raté ; 1 contre une cible
 * `toucheeDOffice`.
 * PUR, sans dé.
 */
export function hitProbability(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  return attaque ? chancesDeToucher(attaque, cat) : NaN;
}

/** La chance que les sauvegardes des Traits de `target` laissent passer une touche de `weapon`, aucune si sa fiche l'annule
 *  (`incomingDamageNullified`). LDB 85 l.98, l.134, l.278 ; CRB 115 l.88 */
export function chanceDePasserLesSauvegardes(attacker: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue): number {
  const source = { ...sourceDuCoup(weapon, attacker, cat), magique: vientDeMagie(target, { weapon, caster: attacker }, cat) };
  return incomingDamageNullified(target, source, cat) ? 0
    : wardSaves({ traits: [...traitsAgissants(target), ...traitsContre(target, source, cat)] }, cat, source.magique).reduce((n, seuil) => n * Math.max(0, Math.min(1, (seuil - 1) / 10)), 1);
}

/** Une issue d'un jet, et la part des dés qui la donnent. */
type PartDuDe = { issue: TestResult; part: number };
const memoDesIssues = memoParIdentite((_cat: Catalogue) => new Map<string, readonly PartDuDe[]>());

/** Les issues distinctes, DR et verdict, d'un jet contre `cible` modulé par `modulation`, et leur part des cent dés ; de deux
 *  jets, le meilleur. CRB 024 l.50-54 ; VDM 45 l.187 */
function issuesDuDe(cible: Cible, modulation: ModulationDuJet, cat: Catalogue): readonly PartDuDe[] {
  const memo = memoDesIssues(cat);
  const cle = JSON.stringify([cible, modulation]);
  const connues = memo.get(cle);
  if (connues) return connues;
  const policy = getTestPolicy(cat);
  const rang = (t: TestResult): number => t.sl + (t.success ? 0.5 : 0);
  const jets = Array.from({ length: 100 }, (_, i) => issueModulee(i + 1, cible, modulation, undefined, policy, cat)).sort((a, b) => rang(a) - rang(b));
  const parts = new Map<number, PartDuDe>();
  for (const [i, issue] of jets.entries()) {
    const part = modulation.deuxJets ? (2 * i + 1) / 10000 : 0.01;
    parts.set(rang(issue), { issue, part: part + (parts.get(rang(issue))?.part ?? 0) });
  }
  const issues = [...parts.values()];
  memo.set(cle, issues);
  return issues;
}

/** Les `issues` d'un jet fait avec `arme`, ses Tests ratés au DR que ses Qualités leur donnent. LDB 60 l.58 */
function issuesDeLArme(issues: readonly PartDuDe[], arme: Weapon | undefined, cat: Catalogue): readonly PartDuDe[] {
  const dr = sommeDesModificateursDR(lignesDuTestRateALObjet(arme, false, cat));
  return dr ? issues.map(({ issue, part }) => ({ issue: issue.success ? issue : bumpSL(issue, dr, getTestPolicy(cat), cat), part })) : issues;
}

/** Les défenses de `cible` contre l'arme de mêlée `weapon` : la Parade et l'Esquive qui lui restent, à leur cible modifiée.
 *  CRB 021 l.9 ; CRB 021 l.63 */
function defensesAttendues(cible: Combatant, weapon: Weapon, cat: Catalogue): { base: number; issues: readonly PartDuDe[] }[] {
  return (['parade', 'esquive'] as const).filter((mode) => !(mode === 'parade' ? esquiveSeule(cible, cat) : sansEsquive(cible))).flatMap((mode) => {
    const parante = mode === 'parade' ? defaultParryWeapon(cible, cat) : undefined;
    const m = defenseTargetMods(cible, mode, undefined, parante, weapon, cat);
    const [seule, base] = uneFoisParFiche(cible, ['defense', mode], cat, () => [defenseValue(cible, mode, parante, undefined, cat), defenseBaseValue(cible, mode, parante, undefined, cat)]);
    const valeur = seule + combineMods(m.mods, cat);
    if (!Number.isFinite(valeur)) return [];
    const duTest = (mode === 'parade' ? cibleDuJetDeCombat : cibleDuTest)(valeur, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR));
    const visee = avecDR(m.sources.reduce(avecSource, duTest), sommeDesModificateursDR([...vsDefenseDRAdjust(weapon, cat), ...(mode === 'parade' ? parryDRAdjust(parante, weapon, cat) : [])]));
    const modulation = modulationDeLaFiche(cible, { teste: mode === 'parade' ? attackTestOf(cible, parante, 'melee', { enOpposition: true, cat }) : { skill: ESQUIVE }, enDefense: true, ...(parante ? { arme: parante } : {}) }, visee, cat);
    return modulation ? [{ base, issues: issuesDeLArme(issuesDuDe(visee, modulation, cat), parante, cat) }] : [];
  });
}

/** La chance qu'un coup de mêlée passe la meilleure des défenses de sa cible au Test opposé ; acquise contre qui ne se défend
 *  pas. LDB 12 l.160 ; LDB 13 l.161-167 ; CRB 036 l.183 */
export function chanceEnMelee(attacker: Combatant, target: Combatant, weapon: Weapon, attaque: NonNullable<ReturnType<typeof attaqueAttendue>>, cat: Catalogue): number {
  if (!attaque.modulation) return 0;
  if (isHelplessTarget(target, cat)) return 1;
  const policy = getTestPolicy(cat);
  const base = uneFoisParFiche(attacker, ['base', weapon], cat, () => combatBaseValue(attacker, 'melee', weapon, { cat }));
  const coups = issuesDeLArme(issuesDuDe(avecDR(attaque.cible, sommeDesModificateursDR([...psychDRAdjust(attacker, target, cat), ...attackDRAdjust(weapon, false, cat)])), attaque.modulation, cat), weapon, cat);
  const contre = (defense: ReturnType<typeof defensesAttendues>[number]): number => coups.reduce((n, coup) => n + coup.part * defense.issues.reduce((k, d) =>
    k + (resolveOpposed({ ...coup.issue, base }, { ...d.issue, base: defense.base }, policy).attackerWins ? d.part : 0), 0), 0);
  const chances = uneFoisParFiche(target, ['defenses', weapon], cat, () => defensesAttendues(target, weapon, cat)).map(contre);
  return chances.length ? Math.min(...chances) : chancesDeToucher(attaque, cat);
}

/** Les Blessures d'un coup MOYEN qui touche, son jet au solde d'Avantage `solde`, à la part de Taille d'une attaque
 *  `gratuite` ou non, et au DR `drAccorde` que son jet reçoit sans s'opposer ; NaN sans Dégâts lisibles. */
export function blessuresDUneTouche(attacker: Combatant, target: Combatant, weapon: Weapon, solde: number, cat: Catalogue, gratuite?: true, drAccorde = 0): number {
  const { bf, passif } = uneFoisParFiche(attacker, ['forceDuPorteur'], cat, () => forceDuPorteur(attacker, cat));
  const dr = AVG_DR + drAccorde + sommeDesModificateursDR([...psychDRAdjust(attacker, target, cat), ...attackDRAdjust(weapon, true, cat)]);
  const { dmgDR, bonus: deLArme } = qualityDamageStep(weapon, { effDR: dr, units: UNITES_MOYENNES, charged: !!attacker.chargedThisTurn, coup: { attaquant: attacker, cible: target } }, [], cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + dmgDR + deLArme
    + talentDamageBonus(attacker, weapon, circonstancesDe(attacker, target, solde, weapon), cat), NaN);
  if (!Number.isFinite(totalDamage)) return NaN;
  const taille = partDeTailleDuCoup(attacker, target, weapon, { sb: Number.isFinite(bf) ? bf : 0, size: tailleCourante(attacker), gratuite }, cat);
  return safeWounds(weapon, target, totalDamage * taille.multiplicateur + taille.ajout, attacker, cat);
}

function safeWounds(weapon: Weapon, target: Combatant, totalDamage: number, attaquant: Combatant | undefined, cat: Catalogue): number {
  return finite(woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, attaquant, cat, 0, AVG_DR), 0);
}

/** Les explosions que tire la Maladresse `m` : le DR et les touches de chacune, et sa part. LDB 14 l.34 ; CRB 036 l.108-113 */
function explosionsDe(m: Maladresse, chargee: number, cat: Catalogue): readonly { dr: number; touches: number; part: number }[] {
  if (!estATirer(m)) return m.explosion ? [{ dr: m.explosion.dr, touches: touchesDeLExplosion(m, chargee), part: 1 }] : [];
  const table = m.tableau === 'oups' ? undefined : tablesDIncidentDeTir(cat).get(m.tableau);
  return (table?.entries ?? []).flatMap(({ explosion, min, max }) => (explosion ? [{ dr: drDeLExplosion(explosion, m.jetDuTest), touches: 1, part: (max - min + 1) / table!.die.sides }] : []));
}

/** Les Blessures que le tir de `weapon` coûte en moyenne à son tireur, par l'explosion de ses Incidents de Tir (`incidentDeTir`) ;
 *  0 s'il ignore sa Maladresse. LDB 14 l.34 ; CRB 036 l.102 */
export function blessuresDeLIncident(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue): number {
  if (opts.kind !== 'distance' || hasActiveFlag(attacker, 'maladresseIgnoree')) return 0;
  const portee = opts.distanceTiles === undefined ? null : porteeDeTir(opts.resolveTrapping, attacker, weapon, cat);
  const auLoin = portee != null && opts.distanceTiles !== undefined
    && !belowMinRangeBand(opts.distanceTiles, portee, 'longue', opts.metresPerTile, attacker, target, cat);
  const incidents = uneFoisParFiche(attacker, ['incidents', weapon, auLoin], cat, () => {
    const { bf, passif } = forceDuPorteur(attacker, cat);
    const degats = effectiveWeaponDamage(armeALaBandeDuTir(weapon, null, cat), { bf: finite(bf), passif }, cat);
    const chargee = loadRegister(attacker, weapon).chambered ?? 0;
    return Array.from({ length: 100 }, (_, i) => i + 1).flatMap((roll) => {
      const m = incidentDeTir(weapon, roll, cat, auLoin);
      const mal = m ? explosionsDe(m, chargee, cat).reduce((n, { dr, touches, part }) => n + part * touches * finite(woundsFromHit(weapon, attacker, brasDeLaMain('main'), degats + dr, 0, 1, attacker, cat)), 0) : 0;
      return mal ? [{ roll, mal }] : [];
    });
  });
  const attaque = incidents.length ? attaqueAttendue(attacker, target, weapon, opts, cat) : null;
  if (!attaque?.modulation) return 0;
  const { cible, modulation } = attaque;
  return incidents.reduce((n, { roll, mal }) => {
    const { success } = issueModulee(roll, cible, modulation, undefined, getTestPolicy(cat), cat);
    return n + (incidentAChaqueTir(weapon, cat) || testMaladroit({ roll, success }, weapon, attacker, cat) ? mal / 100 : 0);
  }, 0);
}
