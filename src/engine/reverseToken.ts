/**
 * Jeton d'INVERSION de Test CONSOMMABLE « pour votre prochaine aventure » (LDB 23 l.209 « Entraînement
 * au Combat » / l.218 « Observer une cible ») : posé par l'op `grantReverseToken` (`ActiveEffect.reverseToken`,
 * `duration:{scale:'adventure'}`) — MÊME canal que `statusMod` (Réputation, l.228-234), purgé s'il n'est
 * jamais consommé à l'ouverture de l'interlude suivant (`noyau/upkeep.purgeAdventureEffects`).
 *
 * « Inverser un Test » (LDB 12 l.42) = intervertir le chiffre des unités et des dizaines du d100
 * (`reverseRoll`, engine/tests.ts) — PAS une relance. Deux VOIES, deux gates RAW DISTINCTES (#508
 * réfutation) :
 *  - le Talent PERMANENT (`talentReverseFailed`, LDB 10 — Chat de gouttière/Lecture rapide/Noctambule/
 *    Pansement de fortune/Pharmacologie/Pilote/Sociable/Studieux ; Trait À sang-froid, LDB 85 l.13) : « inverser un Test RATÉ si cela
 *    entraîne un succès » — gate STRICTE (jet actuellement raté ET le renversé réussit).
 *  - le jeton d'Activité (LDB 23 l.209/218) : « vous pouvez inverser un Test [de la Compétence
 *    associée / concernant votre cible] » — AUCUNE restriction d'échec ni de conversion. Offert dès
 *    que le jeton matche le Test, réussi OU raté ; son application PERMUTE toujours, le choix
 *    appartenant au joueur (#558) — elle peut donc dégrader un succès existant, assumé par le clic.
 * Au 5e, inverser est l'Avantage du jet : `avantageDuTest` applique le jeton d'office (CRB 024 l.50-54).
 * `reverseAvailable` pilote l'offre du verbe (rangée d'influence, jamais un popup) ; `applyReverse`
 * l'exécute SEULEMENT sur clic, Talent d'abord (gratuit, illimité) PUIS jeton (consommé).
 *
 * Chaque source ne vaut que sur les Tests que son passage vise (LDB 12 l.42) : la Compétence ET le
 * contexte (`ReverseQuery.contexte`), lus par les deux voies. L'issue jugée (« si cela entraîne un
 * succès ») et annoncée est celle de la RANGÉE du flux (`EvaluationDeRangee` : ré-opposition, +DR), la
 * même que celle qu'elle écrit.
 */
import type {
  ActiveEffect,
  CharKey,
  Combatant,
  JetonDInversion,
  LigneDeSource,
  ReverseQuery,
  SensDuJeton,
} from './types';
import { refCouvre } from '../data/schemas/grammaire/ref';
import {
  avecDR,
  bumpSL,
  evaluateTest,
  issueSousLeSolde,
  moduleParLeSolde,
  reverseRoll,
  type Cible,
  type TestResult,
  contexteTenu,
} from './tests';
import { getTestPolicy, type TestPolicy } from './testPolicy';
import { talentReverseFailed } from './combatFeatures/dispatch';
import { isColdBlooded } from './traits/dispatch';
import { estDistrait } from './effetsActifs';
import { effectiveSkillCharKey } from './skills';
import { desavantageDesEtats, finDEffet, isMovementSkill, removeActiveEffects } from './conditions';
import { entreeDeFait, type Applique } from './faits';
import { peutDepenserLaChance } from './fortune';
import { varierLaReserve } from './talentEffects';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanDe, regleDElanJoue } from './elan';
import { avantageCompteAuTest, weaponSkillId } from './combat';
import { competenceDeGain } from './careerSlots';
import { groupMatch } from './groups';
import { passiveMods, passivePartLine } from './trauma';
import type { PassiveMod } from './ops';
import { desavantagesDePrivation } from './passifsDePrivation';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants } from './suspension';

/** Issue d'un dé pour une rangée : dé, DR, réussite. */
export type IssueDuDe = Pick<TestResult, 'roll' | 'sl' | 'success'>;

/** ÉVALUATION de la rangée d'un flux : ce qu'elle fait du Test naturel `tr` (ré-opposition au jet figé,
 *  +DR de Talent…). `null` = la rangée ne s'évalue pas. Absente : l'issue est celle du Test naturel. */
export type EvaluationDeRangee = (tr: TestResult) => IssueDuDe | null;

const TEST_NATUREL: EvaluationDeRangee = (tr) => tr;

/** L'issue d'une rangée réduite à son dé, son DR et son verdict. */
const issueDuDe = (r: IssueDuDe | null): IssueDuDe | null => (r ? { roll: r.roll, sl: r.sl, success: r.success } : null);

function naturel(roll: number, cible: Cible, policy: TestPolicy): TestResult {
  return evaluateTest(roll, cible, undefined, policy);
}

/** Caractéristique du Test `q` pour `c` : celle de sa Compétence, sinon la Caractéristique testée. */
function caracDuTest(c: Combatant, q: ReverseQuery, cat: Catalogue): CharKey | undefined {
  return q.skill ? effectiveSkillCharKey(c, { skill: q.skill }, undefined, cat) : q.characteristic;
}

/** Un jeton d'inversion couvre-t-il le Test `q` de `c` ? Aucun hors d'une aventure (LDB 23 l.209/218 :
 *  « pendant votre prochaine aventure »). Activité, puis sort (Lustria 88 l.27), puis contexte (un jeton à contexte ne vaut que dans ce
 *  contexte, ADE II 09 l.33), puis Compétence : `skill` absent sur le jeton = tout Test (l.218) ; sinon
 *  match STRUCTURÉ par id (comme `talentReverseFailed`). */
function tokenMatches(c: Combatant, tok: JetonDInversion, q: ReverseQuery, cat: Catalogue): boolean {
  if (tok.entreDeuxAventures ? !q.horsAventure : q.horsAventure) return false;
  if (tok.movementOnly && !isMovementSkill(q.skill?.id, cat)) return false;
  if (tok.activite != null && tok.activite !== q.activite) return false;
  if (tok.sort != null && tok.sort !== q.sort) return false;
  if (tok.cible && !q.concerne?.(tok.cible.designee)) return false;
  return sujetCouvert(c, tok, q, cat);
}

/** Le contexte, la Caractéristique et la Compétence d'une source d'inversion couvrent-ils le Test `q` de `c` ? */
function sujetCouvert(c: Combatant, vise: Pick<JetonDInversion, 'contexte' | 'characteristic' | 'competenceDeGain' | 'skill' | 'competences' | 'domaines'>, q: ReverseQuery, cat: Catalogue): boolean {
  if (vise.domaines && !(q.domaine && vise.domaines.includes(q.domaine))) return false;
  if (vise.competences && !(q.skill && vise.competences.includes(q.skill.id))) return false;
  if (vise.contexte != null && !contexteTenu(vise.contexte, q, cat) && !(vise.contexte === 'rencontreDExpedition' && q.suiteDeRencontre)) return false;
  if (vise.characteristic != null && vise.characteristic !== caracDuTest(c, q, cat)) return false;
  if (vise.competenceDeGain && !competenceDeGain(c, cat)?.options.some((o) => o.optionId !== undefined && refCouvre({ id: o.optionId, ...(o.spec ? { spec: o.spec } : {}) }, q.skill ?? {}))) return false;
  return vise.skill == null || refCouvre(vise.skill, q.skill ?? {});
}

/** Les passifs de `c` qui inversent son Test `q` (`InversionPassive`), sources d'Avantage au nom de ce qui les octroie.
 *  LDB 12 l.42 ; CRB 024 l.50-54 ; DPG 34 l.249, l.337, l.361 ; DPG 21 l.145 */
export function inversionsPassives(c: Combatant, q: ReverseQuery, cat: Catalogue): LigneDeSource[] {
  return passiveMods(c, cat).flatMap((m) => {
    const { op } = m;
    if (op.op !== 'grantReverseToken' || op.incantationAdverse || (op.menace && op.menace !== q.menace)) return [];
    if (op.groupes && !op.groupes.some((g) => groupMatch(g, q.vsGroups ?? [], cat))) return [];
    return sujetCouvert(c, op, q, cat) ? [sourceDuPassif(m, 'avantage', cat)] : [];
  });
}

/** La source d'Avantage ou de Désavantage que fait le passif `m`, au nom de ce qui l'octroie. */
export function sourceDuPassif(m: PassiveMod, sens: SensDuJeton, cat: Catalogue): LigneDeSource {
  const { label, ref } = passivePartLine(m, 0, cat);
  return { label, famille: 'jet', ref, sens, cause: ref ? `${ref.category}/${ref.id}` : label };
}

/** Le jeton ajoute-t-il d'office des DR ou des points de d100 au Test (`dr`, `de`) ? */
export const ajouteAuTest = (tok: Pick<JetonDInversion, 'dr' | 'de'>): boolean => tok.dr !== undefined || tok.de !== undefined;

/** Les effets de `c` qui ajoutent au Test `q` (`ajouteAuTest`) : ceux que nul Test n'a pris, ou les `entame`s, que le
 *  Test en cours a pris. VDM 05 l.435, l.486 */
export const apportsAuProchainTest = (c: Combatant, q: ReverseQuery, entame: boolean, cat: Catalogue): ActiveEffect[] =>
  effetsAgissants(c).filter((e) => e.reverseToken && ajouteAuTest(e.reverseToken) && !!e.reverseToken.entame === entame && tokenMatches(c, e.reverseToken, q, cat));

/** Rang d'un jeton : le payant en dernier, l'illimité d'abord (rien ne se brûle), puis contexte ou cible, Compétence, Spécialisation. */
function specificite(tok: JetonDInversion): number {
  return (tok.coutEnChance === undefined ? 0 : -16) + (tok.illimite ? 8 : 0) + (tok.contexte != null || tok.cible ? 4 : 0) + (tok.skill != null || tok.characteristic != null || tok.competenceDeGain ? 2 : 0) + (tok.skill?.spec != null ? 1 : 0);
}

/** Un jeton d'inversion et celui qui le porte. */
export interface JetonPorte { porteur: Combatant; effet: ActiveEffect }

/** Le jeton qui couvre le Test `q` de `c`, porté par lui ou cessible par l'un de ses alliés (`ReverseQuery.allies`), les
 *  siens d'abord — le PLUS SPÉCIFIQUE : un jeton générique (« tout Test ») ne se brûle pas là où un jeton
 *  taillé pour ce Test s'applique ; `unique` : à usage unique seulement ; `rate` : le Test est raté, ce qu'exige un jeton payant
 *  (`coutEnChance`), que son porteur peut payer. Lustria 88 l.60 ; ZI 13 l.656 */
function jetonApplicable(c: Combatant, q: ReverseQuery, cat: Catalogue, { unique = false, rate = false }: { unique?: boolean; rate?: boolean } = {}): JetonPorte | undefined {
  let best: JetonPorte | undefined;
  for (const porteur of [c, ...(q.allies?.() ?? []).filter((a) => a.id !== c.id && !a.dead)]) {
    for (const effet of effetsAgissants(porteur)) {
      const jeton = effet.reverseToken;
      if (!jeton || jeton.sens || ajouteAuTest(jeton) || jeton.comptePour !== undefined || (unique && jeton.illimite) || (porteur !== c && !jeton.cessible)
        || (jeton.coutEnChance !== undefined && !(rate && peutDepenserLaChance(porteur, jeton.coutEnChance, cat))) || !tokenMatches(c, jeton, q, cat)) continue;
      if (!best || specificite(jeton) > specificite(best.effet.reverseToken!)) best = { porteur, effet };
    }
  }
  return best;
}

/** Dépense `jeton` : sa Chance payée (`coutEnChance`), son effet retiré sauf s'il est illimité ; ce qui s'en dit va dans `recueil`. */
function depenserLeJeton({ porteur, effet }: JetonPorte, recueil: Applique, cat: Catalogue): void {
  const { coutEnChance, illimite } = effet.reverseToken!;
  const depense = coutEnChance === undefined ? null : varierLaReserve(porteur, 'fortune', -coutEnChance, cat);
  if (depense) recueil.push(entreeDeFait(porteur, depense));
  if (!illimite) {
    const portes: Applique = [];
    const echus = removeActiveEffects(porteur, (e) => e === effet, portes, cat);
    recueil.push(...echus.map((e) => finDEffet(porteur, e)), ...portes);
  }
}

/** Un effet de `c` change-t-il le dé au choix de son joueur là même où inverser est l'Avantage du jet : une inversion payée de
 *  Chance (`coutEnChance`) ou un dé compté (`comptePour`) ? ZI 13 l.656 ; DPG 34 l.447 */
export const inverseSansAvantage = (c: Combatant): boolean =>
  effetsAgissants(c).some(({ reverseToken: j }) => j?.coutEnChance !== undefined || j?.comptePour !== undefined);

/** Capacité PERMANENTE d'inverser un Test RATÉ de `c` : un Talent (LDB 10), ou le Trait À sang-froid
 *  sur un Test de Force Mentale (LDB 85 l.13). Son plafond de DR éventuel, `null` si aucune. */
function capacitePermanente(c: Combatant, q: ReverseQuery, cat: Catalogue): { capDR?: number; libre?: true } | null {
  return talentReverseFailed(c, q, cat) ?? (isColdBlooded(c.traits, cat) && caracDuTest(c, q, cat) === 'force-mentale' ? {} : null);
}

/** Le Test naturel que la voie TALENT pose (dé renversé, DR plafonné), `null` si elle n'est pas offerte :
 *  gate STRICTE RAW (LDB 10 ; LDB 85 l.13) — la rangée est RATÉE et l'inversion la rend réussie. */
function voieTalent(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, evaluer: EvaluationDeRangee, policy: TestPolicy, cat: Catalogue): TestResult | null {
  const rf = capacitePermanente(c, q, cat);
  if (!rf) return null;
  const actuel = evaluer(naturel(roll, cible, policy));
  if (!actuel || actuel.success) return null;
  const nat = naturel(reverseRoll(roll), cible, policy);
  const tr = rf.capDR != null && nat.sl > rf.capDR ? bumpSL(nat, rf.capDR - nat.sl, policy) : nat;
  return evaluer(tr)?.success ? tr : null;
}

/** L'effet de `c` dont son Test `q` compte le dé (`JetonDInversion.comptePour`), au plus bas, sans jamais s'user. DPG 34 l.447 */
export function deCompte(c: Combatant, q: ReverseQuery, cat: Catalogue): number | undefined {
  const des = effetsAgissants(c).flatMap(({ reverseToken: r }) => (r?.comptePour !== undefined && tokenMatches(c, r, q, cat) ? [r.comptePour] : []));
  return des.length ? Math.min(...des) : undefined;
}

/** Le Test naturel que l'inversion pose et sa voie, le `jeton` qu'elle dépense ou une voie gratuite, `null` si aucune n'est
 *  offerte. Le jeton est LIBRE (LDB 23 l.209/218 « vous pouvez inverser un Test », sans condition), sauf le payant, qui veut
 *  un Test raté ; la capacité `libre` (DPG 21 l.205), un passif du porteur ou de l'arme le sont aussi. Là où inverser est
 *  l'Avantage du jet, seuls le dé compté et le payant s'offrent ici. DPG 34 l.103, l.249 */
function inversion(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, evaluer: EvaluationDeRangee, policy: TestPolicy | undefined, cat: Catalogue): { tr: TestResult; jeton?: JetonPorte } | null {
  const pol = policy ?? getTestPolicy(cat);
  const de = deCompte(c, q, cat);
  if (de !== undefined) return de === roll ? null : { tr: naturel(de, cible, pol) };
  const rate = evaluer(naturel(roll, cible, pol))?.success === false;
  const inverse = naturel(reverseRoll(roll), cible, pol);
  if (pol.inversion === 'avantage') {
    const payant = jetonApplicable(c, q, cat, { rate });
    return payant?.effet.reverseToken!.coutEnChance === undefined ? null : { tr: inverse, jeton: payant };
  }
  const talent = voieTalent(c, q, roll, cible, evaluer, pol, cat);
  if (talent) return { tr: talent };
  if (q.parLArme || capacitePermanente(c, q, cat)?.libre || inversionsPassives(c, q, cat).length > 0) return { tr: inverse };
  const jeton = jetonApplicable(c, q, cat, { rate });
  return jeton ? { tr: inverse, jeton } : null;
}

/** Issue de la RANGÉE au dé que son effet compte (`deCompte`), sinon inversée par la seule voie TALENT, `null` si aucune n'est
 *  offerte : la rangée qu'aucun joueur ne tient la prend d'office, gratuite et sans perte (LDB 10 ; LDB 85 l.13 ;
 *  DPG 34 l.447). */
export function inversionDOffice(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, evaluer: EvaluationDeRangee = TEST_NATUREL, cat: Catalogue = catalogueDuProcessus()): IssueDuDe | null {
  const de = deCompte(c, q, cat);
  const tr = de !== undefined ? naturel(de, cible, getTestPolicy(cat)) : voieTalent(c, q, roll, cible, evaluer, getTestPolicy(cat), cat);
  return tr ? issueDuDe(evaluer(tr)) : null;
}

/** `c` dispose-t-il d'une inversion OFFERTE (Talent OU jeton) pour ce jet ? Pure (aucune consommation) —
 *  pilote l'affichage du verbe « Inverser » dans la rangée d'influence (RollRow). */
export function reverseAvailable(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, evaluer: EvaluationDeRangee = TEST_NATUREL, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return inversion(c, q, roll, cible, evaluer, policy, cat) != null;
}

/** Issue de la RANGÉE après inversion (SANS consommer le jeton) — même sélection Talent/jeton
 *  qu'`applyReverse`. `null` si aucune voie n'est offerte. */
export function reversePreview(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, evaluer: EvaluationDeRangee = TEST_NATUREL, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): IssueDuDe | null {
  const inv = inversion(c, q, roll, cible, evaluer, policy, cat);
  return inv ? issueDuDe(evaluer(inv.tr)) : null;
}

/** Applique RÉELLEMENT l'inversion (Talent ou passif d'abord — gratuits, illimités — puis jeton, consommé) : rend le
 *  Test naturel que la rangée évalue, `null` si aucune voie n'est offerte (0 gaspillage). Le jeton permute
 *  TOUJOURS une fois offert (choix du joueur, #558) : l'issue peut rester ratée ou dégrader un succès. Ce que le retrait
 *  du jeton dit va dans `recueil`. */
export function applyReverse(c: Combatant, q: ReverseQuery, roll: number, cible: Cible, recueil: Applique, evaluer: EvaluationDeRangee = TEST_NATUREL, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): TestResult | null {
  const inv = inversion(c, q, roll, cible, evaluer, policy, cat);
  if (!inv) return null;
  if (inv.jeton) depenserLeJeton(inv.jeton, recueil, cat);
  return inv.tr;
}

/** Le solde net des sources d'Avantage et de Désavantage de `c` à son Test `q` contre `cible`, et ses jetons de chaque
 *  polarité ; Avantage et Désavantage s'annulent source pour source. Les sources sont les jetons à `sens`
 *  (`JetonDInversion`), ceux d'inversion illimités là où inverser est l'Avantage du jet (`PolitiqueDuCoeur.inversion`), le
 *  Momentum du porteur à un Test de Corps à corps (`momentumAuCorpsACorps`), sauf celui que son geste dépense (`elanEngage`), ou
 *  compté sans être gagné (`avantageCompteAuTest`), ses privations, ses
 *  États et celles que porte la cible (`Cible.sources`, où `sourcesDAvantage` verse les siennes), seules comptées sans
 *  porteur résolu (`c` à `null`) ; un porteur distrait (`estDistrait`) n'en compte aucune d'Avantage.
 *  CRB 024 l.50-54, l.144 ; CRB 037 l.13 ; CRB 021 l.199 */
export function soldeDuTest(c: Combatant | null, q: ReverseQuery, cible: Cible, cat: Catalogue = catalogueDuProcessus()): { net: number; pour: ActiveEffect[]; contre: ActiveEffect[] } {
  const sources = c ? effetsAgissants(c).filter(({ reverseToken: j }) => j && (j.sens || (j.illimite && j.coutEnChance === undefined && j.comptePour === undefined)) && tokenMatches(c, j, q, cat)) : [];
  const inverseParAvantage = getTestPolicy(cat).inversion === 'avantage';
  const pour = sources.filter(({ reverseToken: j }) => j!.sens === 'avantage' || (!j!.sens && inverseParAvantage));
  const contre = sources.filter((e) => e.reverseToken!.sens === 'desavantage');
  const momentum = c && regleDElanJoue('momentumAuCorpsACorps', cat)
    && ((q.skill?.id === weaponSkillId('melee') && elanDe(c) > (q.elanEngage ?? 0)) || avantageCompteAuTest(c, { skill: q.skill?.id }, cat) > 0) ? 1 : 0;
  const distrait = !!c && estDistrait(c);
  const deLaCible = (sens: SensDuJeton) => cible.sources.filter((s) => s.sens === sens).length;
  // CRB 037 l.57-67
  const privations = c ? desavantagesDePrivation(c, q.characteristic ?? caracDuTest(c, q, cat), cat) : 0;
  const ctx = c && !cible.combat ? { skill: q.skill?.id, characteristic: caracDuTest(c, q, cat) } : undefined;
  const etats = c && ctx ? desavantageDesEtats(c, ctx, cat).length : 0;
  const net = (distrait ? 0 : pour.length + momentum + deLaCible('avantage')) - contre.length - deLaCible('desavantage') - privations - etats;
  return { net, pour, contre };
}

/** Ce que l'Avantage et le Désavantage de `c` font du d100 `roll` de son Test `q` contre `cible` (`moduleParLeSolde`),
 *  le solde net qui l'a décidé (`solde`, `soldeDuTest`), et les jetons à usage unique de la polarité nette, consommés
 *  seulement s'ils ont changé l'issue ; `null` sans solde. Là où inverser est l'Avantage du jet, un jeton d'inversion à
 *  usage unique (`jetonApplicable`) y compte pour une source quand elle fait d'un Test raté une réussite, `drPropre` compté,
 *  le DR que le porteur apporte au Test (maison).
 *  CRB 024 l.50-54 ; Lustria 88 l.60 */
export function avantageDuTest(c: Combatant | null, q: ReverseQuery, roll: number, cible: Cible, cat: Catalogue = catalogueDuProcessus(), drPropre = 0): { roll: number; dr: number; solde: number; consommes: JetonPorte[] } | null {
  const { net, pour, contre } = soldeDuTest(c, q, cible, cat);
  const policy = getTestPolicy(cat);
  const reussit = (solde: number) => issueSousLeSolde(roll, avecDR(cible, drPropre), solde, policy).success;
  const jeton = c && !estDistrait(c) && policy.inversion === 'avantage' && !reussit(net) && reussit(net + 1) ? jetonApplicable(c, q, cat, { unique: true }) : undefined;
  const solde = jeton ? net + 1 : net;
  if (!solde && !jeton) return null;
  const m = moduleParLeSolde(roll, cible, solde, policy);
  const change = m.roll !== roll || m.dr !== 0;
  const siens = c && change ? (solde > 0 ? pour : contre).filter((e) => !e.reverseToken!.illimite).map((effet) => ({ porteur: c, effet })) : [];
  return { ...m, solde, consommes: jeton ? [...siens, jeton] : siens };
}
