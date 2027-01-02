/**
 * LA DÉROUTE D'UNE BANDE (MyEdO/game#5539) : chaque camp de la rencontre est une bande, figée à l'ouverture du combat.
 * Ses pertes (tués ou réduits à 0 Blessure), que `checkBattleOver` balaie, et les sorts qui la visent font tester le
 * Commandement de son chef ; l'échec, ou ses tués et hors de combat au-delà du seuil de fuite, la font fuir : chaque membre
 * debout sort de la rencontre (`exitReason: 'fuite'`), et `checkBattleOver` en tire l'issue. Un camp a sa morale propre
 * (`CampDeBataille.deroute`), et sa Condition de fuite (`CampDeBataille.fuite`) ; la morale de la rencontre
 * (`EncounterDef.deroute`), celle des adversaires du groupe, remplace pour eux en entier les règles optionnelles
 * `deroute-seuil-premier-test`, `deroute-difficulte`, `deroute-seuil-fuite` ; sa coque au contact d'une coque adverse,
 * la bande est à l'abordage. La première Blessure d'un de ses hommes peut aussi faire tester ce Commandement, dont l'échec
 * leur donne à chacun un État (`aLaBlessure`). MSRC 43 l.72-74 ; EDO 36 l.27 ; AU1 24 l.74 ; LDB 13 l.19 ; LDB 75 l.7
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { francTireur } from '../engine/gages';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isOutOfAction, estTue, poserLEtat } from '../engine/poseDesEtats';
import { partiDebout, sortirDeLaRencontre} from '../engine/conditions';
import { isVehicle } from '../engine/coque';
import type { Applique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { isPsychImmune } from '../engine/psychology';
import { adverseAuGroupe, bandeDe, campOf, type Camp } from '../engine/relations';
import type { Combatant, Difficulty } from '../engine/types';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import { blocDuCamp, deboutDeLaBande, enBataille, marinsEnReserve, membresDe } from './blocs';
import { conditionCtxDe } from './bourseFlow';
import { evalCondition } from '../engine/conditionsDuFlux';
import { poidsDansLaBande } from '../engine/combatFeatures/dispatch';
import { avantLeCoupEnSuspens } from './combat/hitModifiers';
import type { CombatHook } from './combatHooks';
import type { Get, Set } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { inBattleId, meneurDuMonde } from './monde/combatants';
import { pontsAuContact, provenanceDesNavires } from './planDeNavire';
import { contexteDeBord } from './monde/shipPostes';
import { pushMono } from './rollSeam';
import { testeurPrevu } from './jetDeGroupe';
import { type RollRequest } from './jetMonte';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { conditionsTenues } from './soldeDuJet';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { durcir } from '../engine/types';
import { garanti } from '../lib/garanti';
import { estDUneMenace } from './compagnies';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const DEROUTE = 'deroute';

/** MSRC 43 l.72 */
const COMMANDEMENT = { skill: { id: 'commandement' } } as const satisfies RollRequest['test'];

/** Un membre d'une bande : ni engin servi, ni monture, ni coque. */
const estMembre = (c: Combatant): boolean => !c.inert && !c.mountable && !isVehicle(c);

/** Une perte qui compte au Test : tué, hors de combat ou réduit à 0 Blessure, jamais qui est parti debout. MSRC 43 l.72 */
const estUnePerte = (c: Combatant, cat: Catalogue): boolean => !partiDebout(c) && (isOutOfAction(c, cat) || (!!c.wounds && c.wounds.current <= 0));

/** Un membre qui a perdu des Blessures. */
const estBlesse = (c: Combatant): boolean => !!c.wounds && c.wounds.current < c.wounds.max;

/** La morale de la bande `camp` : la sienne, celle de la rencontre pour les adversaires du groupe, sinon celle des règles
 *  optionnelles. MSRC 43 l.72-74 ; #5222 */
const moraleDe = (battle: BattleState, camp: Camp, cat: Catalogue): NonNullable<BattleState['deroute']> => (camp === 'neutre' ? undefined : battle.camps?.[camp]?.deroute) ?? (adverseAuGroupe(blocDuCamp(battle, camp)) ? battle.deroute : undefined)
  ?? { premierTest: regle('deroute-seuil-premier-test', cat), difficulty: regle('deroute-difficulte', cat), fuite: regle('deroute-seuil-fuite', cat) };

/** Relève, pour chaque bande, ses membres posés sur le pont d'une coque d'un autre bloc (ses abordeurs, cumulés), et la
 *  passe à l'abordage quand une coque de son bloc touche une coque adverse (`pontsAuContact`). MSRC 43 l.74 */
function releverLAbordage(get: Get, battle: BattleState): void {
  const { scene, catalogue: cat } = get();
  if (!scene || !battle.bandes) return;
  const { cases } = provenanceDesNavires(scene, cat);
  const coques = battle.combatants.filter((c) => isVehicle(c) && !isOutOfAction(c, cat));
  for (const camp of Object.keys(battle.bandes) as Camp[]) {
    const bande = battle.bandes[camp]!;
    const bloc = blocDuCamp(battle, camp);
    for (const c of membresDe(battle, camp)) {
      const coque = c.pos && inBattleId(battle, cases.get(`${c.pos.x},${c.pos.y},${c.pos.z ?? 0}`) ?? '');
      if (coque && campOf(coque) !== bloc && !bande.abordeurs?.includes(c.id)) (bande.abordeurs ??= []).push(c.id);
    }
    const auContact = coques.some((h) => campOf(h) === bloc && coques.some((o) => campOf(o) !== bloc && pontsAuContact(scene, h.id, o.id, cat)));
    if (auContact) bande.aLAbordage = true;
  }
}

/** Une étape de déroute de la bande `camp` attend-elle sa validation (au curseur de sa séquence ou derrière) ? */
const etapeEnAttente = (s: Jeu, camp: Camp): boolean =>
  [s.pendingCascade, ...s.suspendedCascades].some((c) => c?.participants.slice(c.cursor).some((e) => e.kind === DEROUTE && e.meta?.bande === camp));

/** Le chef de la bande parmi ses membres debout, un franc-tireur seulement s'ils le sont tous (`francTireur`) : le meneur pour
 *  le groupe, sinon le premier au meilleur Commandement, ou au meilleur `test`. MyEdO/game#5215 */
export function chefDe(s: Jeu & Partial<CatalogueDeLaPartie>, camp: Camp, aptes: Combatant[], test: RollRequest['test'] = COMMANDEMENT): Combatant | undefined {
  const meneur = camp === 'groupe' ? meneurDuMonde(s, catalogueDu(s)) : undefined;
  const siens = aptes.filter((c) => !francTireur(c, catalogueDu(s)));
  const membres = siens.length ? siens : aptes;
  const enTete = meneur && membres.some((c) => c.id === meneur.id) ? meneur.id : testeurPrevu({ membres, sansSoutien: true }, test, catalogueDu(s))?.id;
  return membres.find((c) => c.id === enTete);
}

/** Le combattant `c` ne fuit pas avec sa bande : immunisé à la Psychologie, ou d'une menace (`estDUneMenace`). LDB 85 l.179 ; MyEdO/game#5215 */
const neFuitPas = (s: Jeu, c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => isPsychImmune(c, undefined, cat) || estDUneMenace(s, c.id);

/** Chaque membre encore debout et de son camp la quitte en fuyant, sauf qui ne fuit pas (`neFuitPas`) ; rend les faits du journal.
 *  LDB 13 l.19 */
function fuir(s: Jeu, membres: Combatant[], camp: Camp, cat: Catalogue): Applique {
  const a: Applique = [];
  for (const c of membres.filter((m) => !isOutOfAction(m, cat) && bandeDe(m) === camp && !neFuitPas(s, m, cat))) sortirDeLaRencontre(c, 'fuite', null, a, cat);
  return a;
}

/** Le membre que la pesée compte : tel qu'avant le coup que son Destin peut encore éviter. LDB 17 l.29-32 */
const membrePese = (s: Jeu, c: Combatant): Combatant => avantLeCoupEnSuspens(s, c.id) ?? c;

/** Le chef `chef` de la bande `meta.bande` teste son Commandement, ou `test` ; sous `meta.etatDeLEchec`, son échec le donne à ses hommes au lieu de
 *  les faire fuir. MSRC 43 l.72 ; EDO 36 l.27 */
function testerLeChef(get: Get, set: Set, battle: BattleState, chef: Combatant, debout: Combatant[], meta: { bande: Camp; etatDeLEchec?: string }, difficulty: Difficulty, test: RollRequest['test'] = COMMANDEMENT): void {
  pushMono(set, (index) => ({
    id: `${DEROUTE}-${index}`, kind: DEROUTE, actor: chef, ligne: { test: { ...test, ...contexteDeBord(battle.combatants, chef.id, (debout.find((c) => c.id !== chef.id) ?? chef).id, 'equipage') }, whenHolds: conditionsTenues(get()) }, difficulty,
    label: t('deroute.test'), meta, stake: meta.etatDeLEchec === undefined ? stakeRef('flux', 'deroute-test', undefined, get().catalogue)
      : stakeRef('flux', 'deroute-blessure', { values: { etat: garanti(entreeDe('etats', meta.etatDeLEchec, get().catalogue), meta.etatDeLEchec, 'État de la bande').label } }, get().catalogue),
  }), get().catalogue);
}

/** À la première Blessure d'un homme de la bande `camp`, son chef debout teste son Commandement (`aLaBlessure`), une seule étape à la fois.
 *  EDO 36 l.27 */
function peserLesBlessures(get: Get, set: Set, battle: BattleState, camp: Camp): void {
  const regle = moraleDe(battle, camp, get().catalogue).aLaBlessure;
  if (!regle) return;
  const bande = battle.bandes![camp]!, cat = get().catalogue;
  const debout = deboutDeLaBande(battle, camp, cat);
  const chef = chefDe(get(), camp, debout);
  const neufs = membresDe(battle, camp).filter((c) => c.id !== chef?.id && !partiDebout(c) && estBlesse(membrePese(get(), c)) && !bande.blesses?.includes(c.id));
  if (!neufs.length) return;
  bande.blesses = [...bande.blesses ?? [], ...neufs.map((c) => c.id)];
  if (chef && !etapeEnAttente(get(), camp)) testerLeChef(get, set, battle, chef, debout, { bande: camp, etatDeLEchec: regle.etat.id }, regle.difficulty);
}

/** Ce que pèsent `membres` dans leur bande (`poidsDansLaBande`). MyEdO/game#5215 */
const poidsDe = (membres: readonly Combatant[], cat: Catalogue): number => membres.reduce((somme, c) => somme + poidsDansLaBande(c, cat), 0);

/** Pèse la bande `camp`, chacun à son poids (`poidsDansLaBande`) : au-delà du seuil de fuite en tués ou hors de combat elle fuit, à partir du seuil du premier
 *  Test en tués ou réduits à 0 Blessure son chef teste son Commandement, une seule étape à la fois ; une bande dont
 *  aucun membre debout et de son camp ne fuit (`neFuitPas`) ne fait ni l'un ni l'autre. Rend les faits de la fuite.
 *  MSRC 43 l.72-74 ; AU1 24 l.74 ; LDB 85 l.179 */
function peserLaBande(get: Get, set: Set, battle: BattleState, camp: Camp): EntreeDuJournal[] {
  const bande = battle.bandes![camp]!;
  const membres = membresDe(battle, camp);
  const cat = get().catalogue;
  const debout = deboutDeLaBande(battle, camp, cat);
  const peses = membres.map((c) => membrePese(get(), c));
  if (debout.every((c) => neFuitPas(get(), c, cat))) return [];
  const morale = moraleDe(battle, camp, get().catalogue);
  const abordage = bande.aLAbordage ? morale.abordage : undefined;
  const abordeurs = enBataille(battle, bande.abordeurs);
  if (abordage && abordeurs.filter((c) => estTue(c, cat)).length * 100 > abordeurs.length * abordage.fuiteDesAbordeurs) return fuir(get(), membres, camp, cat);
  const effectif = poidsDe(membres, cat) + bande.effectif.length - membres.length + marinsEnReserve(battle, camp);
  if (morale.fuite !== undefined && poidsDe(peses.filter((c) => isOutOfAction(c, cat) && !partiDebout(c)), cat) * 100 > effectif * morale.fuite) return fuir(get(), membres, camp, cat);
  const pertes = poidsDe(peses.filter((c) => estUnePerte(c, cat)), cat);
  if (pertes * 100 < effectif * morale.premierTest || etapeEnAttente(get(), camp)) return [];
  const test = morale.skill ? { skill: morale.skill } : COMMANDEMENT;
  const chef = chefDe(get(), camp, debout, test);
  const crans = morale.pertesParCran ? Math.floor(pertes / morale.pertesParCran) : 0;
  if (chef) testerLeChef(get, set, battle, chef, debout, { bande: camp }, durcir(abordage?.difficulty ?? morale.difficulty, crans), test);
  return [];
}

/** La Condition de fuite du camp `camp` tient-elle (`CampDeBataille.fuite`) ? MyEdO/game#5210 */
const doitFuir = (s: Jeu & CatalogueDeLaPartie, battle: BattleState, camp: Camp): boolean => {
  const quand = camp === 'neutre' ? undefined : battle.camps?.[camp]?.fuite;
  return !!quand && evalCondition(quand, conditionCtxDe(s), s.catalogue);
};

/** Fait fuir chaque bande que sa Condition met en fuite (`doitFuir`), puis compte les pertes neuves de chacune (tués ou réduits à
 *  0 Blessure, par quelque voie que ce soit) et pèse chaque bande qui en compte ; rend les faits des fuites. Balayage de `checkBattleOver`, que toute résolution franchit.
 *  MSRC 43 l.72-74 */
export function peserLesBandes(get: Get, set: Set, battle: BattleState): EntreeDuJournal[] {
  releverLAbordage(get, battle);
  return (Object.keys(battle.bandes ?? {}) as Camp[]).flatMap((camp) => {
    if (doitFuir(get(), battle, camp)) return fuir(get(), membresDe(battle, camp), camp, get().catalogue);
    peserLesBlessures(get, set, battle, camp);
    const bande = battle.bandes![camp]!;
    const neuves = membresDe(battle, camp).filter((c) => estUnePerte(membrePese(get(), c), get().catalogue) && !bande.pertes.includes(c.id));
    if (!neuves.length) return [];
    bande.pertes.push(...neuves.map((c) => c.id));
    return peserLaBande(get, set, battle, camp);
  });
}

/** L'effectif de chaque camp, ceux qui entrent en combat (`audience`), et à l'ouverture sa réserve (`BattleState.scenario`), et ses pertes d'avant.
 *  MSRC 43 l.72-74 ; AU1 24 l.74 */
const figerLesBandes: CombatHook = {
  id: 'deroute-bandes',
  phase: 'onCombatStart',
  run: ({ get, battle, audience = [] }) => {
    const cat = get().catalogue;
    const bandes: NonNullable<BattleState['bandes']> = battle.bandes ?? {};
    for (const c of audience.filter(estMembre)) {
      const camp = bandeDe(c);
      if (camp === 'neutre' || bandes[camp]?.effectif.includes(c.id)) continue;
      const bande = (bandes[camp] ??= { effectif: [], pertes: [] });
      bande.effectif.push(c.id);
      if (estUnePerte(c, cat)) bande.pertes.push(c.id);
      if (estBlesse(c)) (bande.blesses ??= []).push(c.id);
    }
    const reserve = battle.scenario?.reserve;
    if (reserve && !battle.bandes) (bandes[reserve.camp] ??= { effectif: [], pertes: [] }).effectif.push(...reserve.compagnies.flatMap((c) => c.membres));
    battle.bandes = bandes;
  },
};

/** Un sort qui vise une bande adverse au lanceur. MSRC 43 l.72 */
const sortContreLaBande: CombatHook = {
  id: 'deroute-sort',
  phase: 'onCastResolved',
  run: ({ get, set, battle, self, targets, sink }) => {
    if (!self || !targets?.length) return;
    for (const camp of Object.keys(battle.bandes ?? {}) as Camp[]) {
      if (blocDuCamp(battle, camp) !== campOf(self) && targets.some((c) => battle.bandes?.[camp]?.effectif.includes(c.id))) {
        for (const entree of peserLaBande(get, set, battle, camp)) sink(entree);
      }
    }
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DEROUTE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test raté fait fuir la bande, ou donne `meta.etatDeLEchec` à chacun des hommes du chef. MSRC 43 l.72 ; LDB 13 l.19 ; EDO 36 l.27 */
    [DEROUTE]: (get, _set, step) => {
      const battle = get().battle;
      const camp = step.meta?.bande;
      if (!battle || !camp || !step.result || step.result.success) return {};
      const etat = step.meta?.etatDeLEchec;
      if (etat !== undefined) {
        const cat = get().catalogue;
        return { applique: deboutDeLaBande(battle, camp, cat).filter((c) => c.id !== step.actorId).flatMap((c) => poserLEtat(c, etat, 1, cat, { auteur: null })) };
      }
      return { applique: fuir(get(), membresDe(battle, camp), camp, get().catalogue) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [figerLesBandes, sortContreLaBande],
} satisfies FragmentDeTables;
