/**
 * LES CHANCES D'UN JET EN VUE : celles de réussir son propre Test et, dans un Test opposé, celles de l'emporter sur l'adversaire, comptées
 * sur toutes les paires de dés par le départage que le jet subira ; et ce qu'elles deviennent quand la Chance donne l'Avantage ou relance
 * le dé. Lecteur PUR, sans dé. LDB 12 l.160 ; CRB 024 l.50-54, l.81-83 ; CRB 025 l.7-13
 */
import {
  chancesDuCoupOppose,
  jetDAttaque,
  testDuDefenseur,
  type CampDuCoup,
  type DefenseDuDepartage,
} from '../engine/combat';
import { catalogueDu } from '../engine/catalogueDu';
import {
  auDRRequis,
  avecSource,
  bumpSL,
  cibleDe,
  cibleMesuree,
  estJete,
  soldeDesSources,
  sommeDesDRComptes,
  type Cible,
  type TestResult,
} from '../engine/tests';
import { issueTombee, issuesDistinctes, issuesDuRejet, issuesPesees, partDesPaires, type IssuePesee } from '../engine/probabilitesDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import { gagnerLElan } from '../engine/elan';
import type { Combatant, HitLocation, LigneDeDR, LigneDeSource } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { bouclierQuiCouvreEnJeu } from './combat/surnombre';
import { previewAttack, reactionSous, type AttackPreview } from './combat/apercu';
import { elanDeLaCharge } from './combat/gratuites';
import { reglagesDuCombat } from './combat/fenetres';
import { activeCombatant, attackWeaponOf } from './combat/arme';
import { distanceDeLAttaque } from './combat/environnement';
import { cibleDeLaDefense, defenseDeLEtape, defenseSubOf, parryWeaponOf, porteeDuCoup } from './combat/oppositionDuCoup';
import { attaqueDeLEtape } from './etapeDAttaque';
import type { Jeu } from './etat';
import type { Set as Poser } from './flowTypes';
import { feinteImposee, fenetreDAttaque, reactionAttendue } from './fenetreDAttaque';
import { sourceDeLAvantageAchete } from './fluxDeJet/depenses';
import { jetsEnVue } from './jetsEnVue';
import { chancesDeLaLigne } from './ligneDeJet';
import type { CatalogueDeLaPartie, JeuDuNoyau } from './machinerieDuNoyau';
import { voileDuLieu } from './meteoDuLieu';
import { porteurParId } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { JET_FIGE, jetFigeRevele } from './netOwnership';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { CascadeRollStep } from './pendings/etape';
import { FLOWS } from './rollFlowSpecs';
import { compagnieDuCombattant } from './sieges';
import { modulationDuJet } from './soldeDuJet';
import { attaqueDuTest } from '../engine/attaqueSansOpposition';
import { defaultParryWeapon } from '../engine/modeDeCombat';
import { frozenDifficulty, hydrateAttackTR } from '../engine/modificateursDAttaque';
import { drDuJetDeCascade, jetDeLEtape, jetDeLaRangee, jetDeLOpposition, opposedCascadeRoll, stepOpposedFreeze } from './jetDeLEtape';
import { apercuSurLaCible } from './apercusDuCiblage';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'un jet a de chances, en pour cent : de réussir son propre Test (`siennes`), et de l'emporter dans un Test opposé (`emporter`),
 *  `null` quand il ne s'oppose à rien ou que le jeu ne les dit pas (`connues`). */
export interface ChancesDuJet {
  readonly siennes: number;
  readonly emporter: number | null;
  readonly oppose: boolean;
}

/** Les chances du jet en attente, celles qu'il aurait avec l'Avantage de la Chance, et celles du dé tombé une fois relancé ; `null` hors de
 *  son moment. CRB 025 l.9-10 */
export interface ChancesEnVue {
  readonly jet: ChancesDuJet | null;
  readonly avantage: ChancesDuJet | null;
  readonly relance: ChancesDuJet | null;
}

/** Les chances d'un jet, parts de 0 à 1 ; `emporter` absent : il ne s'oppose à rien ; `null` : ses dés ne se comptent pas d'avance. */
type Parts = { siennes: number; emporter?: number | null };
/** Un jet qui attend ou que l'on relance : qui lui fait face, son dé tombé ou non, et ses chances avec les sources `prises` en plus. */
interface JetCompte { adverse: string | null; tombe: boolean; compter(prises: readonly LigneDeSource[]): Parts | null }

const reussies = (issues: readonly IssuePesee[], reussit: (t: TestResult) => boolean = (t) => t.success): number =>
  issues.reduce((n, { jet, paires }) => n + (reussit(jet) ? paires : 0), 0) / 10000;

/** La part du coup que son propre Test réussit, DR d'après le dé compris. */
const siennesDuCamp = (c: CampDuCoup, cat: Catalogue): number => reussies(c.issues, (t) => bumpSL(t, sommeDesDRComptes(t, c.modsDR), getTestPolicy(cat)).success);

/** L'attaque de l'étape `step` : face à la défense attendue avant son dé, au jet de défense tombé après lui. */
function attaqueComptee(s: Partie, step: CascadeStep): JetCompte | null {
  const cat = catalogueDu(s);
  const pa = attaqueDeLEtape(step);
  const attaquant = pa && porteurParId(s, pa.attackerId), cible = pa && porteurParId(s, pa.targetId);
  const fenetre = fenetreDAttaque(s);
  if (!pa || !attaquant || !cible || !fenetre?.jet) return null;
  const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, s.battle, attaquant, cible, pa, cat, voileDuLieu(s, attaquant));
  if (pa.result) {
    const bouclierDuBinome = bouclierQuiCouvreEnJeu(s, cible, attaquant, arme, cat);
    const { attackerDetail: ad, defenderDetail: dd, parryWeapon = defaultParryWeapon(cible, cat), opposant } = pa.result;
    if (!ad) return null;
    const attaque: CampDuCoup = { issues: issuesDuRejet(hydrateAttackTR(ad, cat), cat), modsDR: frozenDifficulty(ad)?.modsDR };
    const jeteur = opposant === undefined ? cible : porteurParId(s, opposant) ?? cible;
    return {
      adverse: jeteur.id, tombe: true,
      compter: () => ({
        siennes: siennesDuCamp(attaque, cat),
        ...(dd?.mode ? { emporter: chancesDuCoupOppose(attaquant, cible, arme, attaque, { issues: issueTombee(hydrateAttackTR(dd, cat)), modsDR: frozenDifficulty(dd)?.modsDR, jeteur, mode: dd.mode, parryWeapon, bouclierDuBinome }, cat).attaquant }
          : fenetre.defenseAttendue ? { emporter: null } : {}),
      }),
    };
  }
  if (!('pending' in fenetre.jet)) return null;
  const apercu = previewAttack(() => s, attaquant, cible, pa.location ?? undefined, { dansLeTas: pa.dansLeTas, tirImmobile: pa.tirImmobile, weaponUid: pa.weaponUid, harpoonRopeCut: pa.harpoonRopeCut, weapon: arme, tirIndirect: pa.siege, emplacement: pa.emplacement });
  const nue = (fenetre.jet.pending.sources ?? []).reduce(avecSource, cibleDe({ ...cibleMesuree(apercu), combat: true }));
  const reaction = fenetre.defense ? reactionAttendue(s, attaquant, cible, arme, feinteImposee(s, pa, attaquant, cible)) : undefined;
  return { adverse: reaction?.defenseur.id ?? null, tombe: false, compter: compterLeCoup(s, attaquant, cible, apercu, pa.location ?? undefined, nue, reaction) };
}

/** Le compte du coup de `attaquant` sur `cible` avant son dé, tel que `apercu` le prépare : sa cible `nue`, et la `reaction` qui s'y oppose. */
function compterLeCoup(s: Partie, attaquant: Combatant, cible: Combatant, apercu: AttackPreview, location: HitLocation | undefined, nue: Cible, reaction: ReturnType<typeof reactionAttendue>): JetCompte['compter'] {
  const cat = catalogueDu(s), arme = apercu.weapon;
  const distanceTiles = apercu.kind === 'distance' ? distanceDeLAttaque(s, attaquant, cible, arme, cat) : undefined;
  const jet = { ...jetDAttaque(attaquant, arme, apercu.kind, cat), attaque: attaqueDuTest(porteeDuCoup(s, attaquant, cible, { distanceTiles }, arme, cat), cible, location) };
  return (prises) => {
    const visee = prises.reduce(avecSource, nue);
    const modulation = modulationDuJet(s, jet, visee);
    if (!modulation) return { siennes: 0, ...(reaction ? { emporter: 0 } : {}) };
    const attaque: CampDuCoup = { issues: issuesPesees(visee, modulation, apercu.base, cat), modsDR: apercu.modsDR };
    const siennes = siennesDuCamp(attaque, cat);
    if (!reaction) return { siennes };
    const { defenseur, ctx } = reaction, { arme: parade, armee } = reactionSous(defenseur, ctx, cat), mode = ctx.sub ? 'substituee' : armee;
    const d = testDuDefenseur(defenseur, mode, ctx.defenseEnv, parade, ctx.vsWeapon, ctx.sub, cat);
    const adverse = modulationDuJet(s, d.jet, d.cible);
    const defense: (CampDuCoup & DefenseDuDepartage) | null = adverse && { issues: issuesPesees(d.cible, adverse, d.base, cat), modsDR: d.modsDR, jeteur: defenseur, mode, parryWeapon: parade, bouclierDuBinome: bouclierQuiCouvreEnJeu(s, cible, attaquant, arme, cat) };
    return { siennes, emporter: defense && chancesDuCoupOppose(attaquant, cible, arme, attaque, defense, cat).attaquant };
  };
}

/** La défense de l'étape `step` contre le coup qu'elle subit : tous les dés que ce jet d'attaque pouvait donner tant qu'il est caché, le
 *  sien une fois montré. */
function defenseComptee(s: Partie, step: CascadeStep): JetCompte | null {
  const cat = catalogueDu(s);
  const p = defenseDeLEtape(s, step);
  const attaquant = porteurParId(s, p.attackerId), jeteur = porteurParId(s, p.defenderId);
  if (!attaquant || !jeteur || p.renonce || p.sansOpposition) return null;
  const cible = cibleDeLaDefense(s, p) ?? jeteur;
  const parryWeapon = parryWeaponOf(jeteur, p, cat), sub = defenseSubOf(s, jeteur, p);
  const d = testDuDefenseur(jeteur, p.mode, p.defenseEnv, parryWeapon, p.weapon, sub, cat);
  const montree = !!p.def || !!p.atk.forcee || jetFigeRevele(s, JET_FIGE.defense(p));
  const attaque: CampDuCoup = { issues: montree ? issueTombee(p.atk) : issuesDuRejet(p.atk, cat), modsDR: p.atkCompo?.modsDR };
  const contre = (issues: readonly IssuePesee[], modsDR: readonly LigneDeDR[] | undefined): Parts => ({
    siennes: siennesDuCamp({ issues, modsDR }, cat),
    emporter: chancesDuCoupOppose(attaquant, cible, p.weapon, attaque, { issues, modsDR, jeteur, mode: p.mode, parryWeapon, bouclierDuBinome: bouclierQuiCouvreEnJeu(s, cible, attaquant, p.weapon, cat) }, cat).defenseur,
  });
  return {
    adverse: attaquant.id, tombe: !!p.def,
    compter: (prises) => {
      if (p.def) return contre(issuesDuRejet(p.def, cat), step.modsDR ?? d.modsDR);
      const visee = prises.reduce(avecSource, d.cible);
      const modulation = modulationDuJet(s, d.jet, visee);
      return modulation ? contre(issuesPesees(visee, modulation, d.base, cat), d.modsDR) : { siennes: 0, emporter: 0 };
    },
  };
}

/** Le Test `p` de l'étape `step`, le sien ou celui d'une rangée de sa bande, contre le jet figé que l'étape oppose (`meta.opposed`). */
function testCompte(s: Partie, step: CascadeStep, p: CascadeRollStep | BatchParticipant): JetCompte | null {
  if (('evaluation' in p && p.evaluation === 'seuil') || p.second) return null;
  const cat = catalogueDu(s);
  const jet = 'actorId' in p || !step.participants ? jetDeLEtape(p as Parameters<typeof jetDeLEtape>[0]) : jetDeLaRangee(p as BatchParticipant);
  const fige = stepOpposedFreeze(step);
  const tombe = estJete(p.result) ? p.result : null;
  const nue = (tombe?.sources ?? []).reduce(avecSource, cibleDe(p));
  const requis = 'requireSL' in p ? p.requireSL ?? 0 : 0;
  const modulee = (visee: Cible) => {
    const { teste } = jet;
    return 'puissance' in teste ? { solde: soldeDesSources(visee.sources), dr: 0 } : modulationDuJet(s, { ...jet, teste }, visee);
  };
  return {
    adverse: step.meta?.opposed?.attackerId ?? null, tombe: !!tombe,
    compter: (prises) => {
      const visee = prises.reduce(avecSource, nue);
      const modulation = modulee(visee);
      if (!modulation) return { siennes: 0, ...(fige ? { emporter: 0 } : {}) };
      const issues = issuesDistinctes(issuesPesees(visee, modulation, p.base, cat).map(({ jet: t, paires }) => ({ jet: jetDeLOpposition(p, drDuJetDeCascade(p, t), cat), paires })));
      const siennes = reussies(issues, (t) => auDRRequis(t, requis));
      if (!fige) return { siennes };
      const { aT } = fige;
      const adverses = tombe || aT.forcee || aT.sansDe || jetFigeRevele(s, JET_FIGE.cascade(step)) ? issueTombee(aT) : issuesDistinctes(issuesDuRejet(aT, cat));
      return { siennes, emporter: partDesPaires(issues, adverses, (a, b) => auDRRequis(opposedCascadeRoll(a.jet, { ...fige, aT: b.jet }, p.target, p.base), requis)) };
    },
  };
}

/** La bande du groupe a-t-elle déjà vu se battre la compagnie de `adverse` : une rencontre où elles étaient toutes deux, et qui a eu son
 *  issue (`EtatDeJeu.faitsDuTour`). */
function dejaVuSeBattre(s: Partie, adverse: Combatant): boolean {
  const compagnie = compagnieDuCombattant(s, adverse)?.id;
  return compagnie !== undefined && s.faitsDuTour.some(({ fait }) => {
    const rencontre = fait.genre === 'issue' ? s.faitsDuTour.find((f) => f.rang === fait.origine)?.fait : undefined;
    const presentes = rencontre?.genre === 'rencontre' ? rencontre.camps.flat().map((c) => c.id) : [];
    return presentes.includes(s.compagnieDuGroupe) && presentes.includes(compagnie);
  });
}

/** Le jeu dit-il les chances de l'emporter sur `adverse` (`ReglageDuTour.chancesAdverses`) ? Toujours sans ce réglage. */
function connues(s: Partie, adverse: string | null): boolean {
  const regle = s.reglageDuTour?.chancesAdverses ?? 'toujours';
  const porteur = regle === 'dejaVu' && adverse !== null ? porteurParId(s, adverse) : undefined;
  return regle === 'toujours' || (!!porteur && dejaVuSeBattre(s, porteur));
}

/** Les `parts` d'un jet contre `adverse`, en pour cent et telles que le jeu les dit (`connues`). */
const dites = (s: Partie, adverse: string | null, parts: Parts | null): ChancesDuJet | null => parts && {
  siennes: Math.round(100 * parts.siennes), oppose: parts.emporter !== undefined,
  emporter: parts.emporter != null && connues(s, adverse) ? Math.round(100 * parts.emporter) : null,
};

/** L'incantation de l'étape courante avant son dé, à la ligne que sa fenêtre en montre ; `null` sans Test à jeter. LDB 46 l.22 */
function incantationEnVue(s: Partie): ChancesEnVue | null {
  const cat = catalogueDu(s);
  const l = jetsEnVue(s)[0]?.lignes[0];
  if (l?.genre !== 'test' || l.etat !== 'aJouer') return null;
  const dire = (prises: readonly LigneDeSource[]): ChancesDuJet | null => {
    const siennes = chancesDeLaLigne({ ...l, sources: [...(l.sources ?? []), ...prises] }, cat);
    return siennes === null ? null : { siennes, emporter: null, oppose: false };
  };
  return { jet: dire([]), avantage: dire([sourceDeLAvantageAchete(cat)]), relance: null };
}

/** Les chances du jet `pid` de l'étape courante, le sien sans lui ou celui d'une rangée de sa bande ; `null` quand elle ne jette pas de
 *  Test. */
export function chancesEnVue(s: Partie, pid?: string): ChancesEnVue | null {
  const pc = s.pendingCascade;
  const step = pc?.participants[pc.cursor];
  if (!step) return null;
  if (step.meta?.incantation) return incantationEnVue(s);
  const rangee = step.participants?.find((p) => p.id === pid);
  const compte = step.meta?.defense ? defenseComptee(s, step) : step.meta?.coup ? attaqueComptee(s, step)
    : step.participants ? rangee && rangee.refus == null ? testCompte(s, step, rangee) : null
      : step.target != null && step.refus == null ? testCompte(s, step, step as CascadeRollStep) : null;
  if (!compte) return null;
  const dire = (prises: readonly LigneDeSource[]) => dites(s, compte.adverse, compte.compter(prises));
  if (compte.tombe) return { jet: null, avantage: null, relance: dire([]) };
  const prises = FLOWS[step.participants ? 'cascadeEnBande' : 'cascade'].prisesEnAttente(() => s, rangee?.id ?? step.id)?.sources ?? [];
  return { jet: dire(prises), avantage: dire([...prises, sourceDeLAvantageAchete(catalogueDu(s))]), relance: null };
}

/** La partie `s` où l'actif a fini l'approche qu'il prépare vers `cible` : à sa case d'arrivée, sa Charge et son élan comptés. LDB 15 l.35-37 */
function auBoutDeLApproche(s: Partie, cible: string): Partie {
  const { battle } = s, pv = battle?.preview, actif = battle && activeCombatant(battle);
  if (!battle || !actif || !pv || !('dest' in pv) || !('targetId' in pv) || pv.targetId !== cible) return s;
  const arrive: Combatant = { ...actif, pos: pv.dest }, cat = catalogueDu(s);
  const elan = pv.kind === 'charge' ? elanDeLaCharge(arrive, pv.adv, cat) : 0;
  if (elan) gagnerLElan(arrive, elan, 'charge', cat);
  return { ...s, battle: { ...battle, combatants: battle.combatants.map((c) => (c === actif ? arrive : c)) } };
}

/** Les chances de l'attaque armée de l'actif sur `cible`, avant que sa fenêtre s'ouvre ; `null` sans attaque qui la tienne à portée. */
export function chancesDuCoupVise(partie: Partie, cible: string): ChancesDuJet | null {
  const s = auBoutDeLApproche(partie, cible), { battle } = s;
  const attaquant = battle && activeCombatant(battle), visee = porteurParId(s, cible), apercu = apercuSurLaCible(() => s, cible);
  if (!attaquant || !visee || !apercu?.inRange || apercu.blocked) return null;
  const reaction = reactionAttendue(s, attaquant, visee, apercu.weapon);
  return dites(s, reaction?.defenseur.id ?? null, compterLeCoup(s, attaquant, visee, apercu, undefined, cibleDe({ ...cibleMesuree(apercu), combat: true }), reaction)([]));
}

/** Les réglages d'un coup ou de sa défense dont chaque valeur a ses chances. */
const REGLAGES_A_CHANCES = ['arme', 'localisation', 'reaction'] as const;
type ReglageAChances = (typeof REGLAGES_A_CHANCES)[number];
export const reglageAChances = (reglage: unknown): reglage is ReglageAChances => (REGLAGES_A_CHANCES as readonly unknown[]).includes(reglage);

/** Le pour cent que la fenêtre écrit de `c` : de l'emporter quand le jeu le dit, de réussir son jet sinon. */
export const pourcentDit = (c: ChancesDuJet): number => c.emporter ?? c.siennes;

/** Les chances du coup ou de la défense de l'étape courante (`pourcentDit`), son réglage `reglage` posé à `valeur` sur une copie de la partie
 *  par le geste même qui le règle (`reglagesDuCombat`) ; `null` quand elles ne se comptent pas. */
export function chancesSous(s: Partie, reglage: ReglageAChances, valeur: string | null): number | null {
  let essai = { ...s, catalogue: catalogueDu(s) } as JeuDuNoyau;
  const poser = ((patch: Partial<Jeu> | ((e: Jeu) => Partial<Jeu>)) => { essai = { ...essai, ...(typeof patch === 'function' ? patch(essai) : patch) }; }) as Poser;
  const regler = reglagesDuCombat(() => essai, poser).cascade[reglage] as (v: string | null, pid?: string) => void;
  regler(valeur, s.pendingCascade?.participants[s.pendingCascade.cursor]?.id);
  const jet = chancesEnVue(essai)?.jet;
  return jet ? pourcentDit(jet) : null;
}
