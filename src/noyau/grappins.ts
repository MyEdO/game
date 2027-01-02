/**
 * LES LIGNES DE GRAPPIN (MSRC 43 l.68-70) : les lanceurs d'une rencontre (`EncounterDef.grappins`) jettent chacun une
 * corde sur le pont de la coque visée à l'ouverture du combat ; chaque corde est un objet noté BE et B (EDO 80 l.13),
 * qui se brise à 0 Blessure. Tant qu'une corde tient, la coque des lanceurs est halée vers la coque visée à chaque fin de
 * Round, au contact dans le délai de la fiche (`roundsDuRapprochement`) ; les deux coques amarrées ne manœuvrent pas ; un lanceur tient sa ligne. Toutes les
 * cordes rompues avant le contact, la rencontre se termine sur l'échappée.
 */
import type { Combatant } from '../engine/types';
import { inanimateCombatant } from '../engine/inanimate';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { chebyshev } from '../engine/grid';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { CombatHook } from './combatHooks';
import type { Amarrage, BattleState } from './etatDeBataille';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { casesTenues, tientDebout } from './monde/combatGeometry';
import { lineOfSightCover } from './monde/lineOfSight';
import { pointDeCase, tileKey, type Pt } from './monde/path';
import { plafondDe, type EncounterDef, type Scene } from './monde/scene';
import { pontsAuContact, provenanceDesNavires } from './planDeNavire';
import { manoeuvrerLeNavirePose } from './shipManeuver';
import type { FragmentDeTables } from './tablesPosees';

const FICHE = 'lignes-de-grappin';
/** Les Rounds qu'il faut aux coques pour se réunir. MSRC 43 l.70 */
export const roundsDuRapprochement = (cat: Catalogue): number => garanti(entreeDe('regles', FICHE, cat)?.roundsDuRapprochement, FICHE, 'Rounds du rapprochement');

/** La corde `id` est-elle en bataille et entière ? */
const tient = (battle: Pick<BattleState, 'combatants'>, id: string, cat: Catalogue = catalogueDuProcessus()): boolean => {
  const corde = inBattleId(battle, id);
  return !!corde && !isOutOfAction(corde, cat);
};

/** L'amarrage tient-il ses coques : réunies, ou une corde entière. */
const tientSesCoques = (battle: Pick<BattleState, 'combatants'>, a: Amarrage, cat: Catalogue = catalogueDuProcessus()): boolean =>
  a.reunies || a.cordes.some((c) => tient(battle, c.corde, cat));

/** La coque `coque` est-elle amarrée : liée par un amarrage dont une corde tient ou dont les coques sont réunies ?
 *  MSRC 43 l.70 */
export function estAmarree(battle: Pick<BattleState, 'combatants' | 'amarrages'>, coque: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (battle.amarrages ?? []).some((a) => (a.coque === coque || a.cible === coque) && tientSesCoques(battle, a, cat));
}

/** Les lignes que tiennent leurs lanceurs : chaque corde entière, les coques séparées. MSRC 43 l.68 */
const lignesTenues = (battle: Pick<BattleState, 'combatants' | 'amarrages'>, cat: Catalogue = catalogueDuProcessus()): Amarrage['cordes'] =>
  (battle.amarrages ?? []).flatMap((a) => (a.reunies ? [] : a.cordes.filter((c) => tient(battle, c.corde, cat))));

/** Le lanceur `id` tient-il sa ligne (`lignesTenues`) ? MSRC 43 l.68 */
export const tientSaLigne = (battle: Pick<BattleState, 'combatants' | 'amarrages'>, id: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  lignesTenues(battle, cat).some((c) => c.lanceur === id);

/** Le lanceur qui tient la ligne de la corde `corde` (`lignesTenues`), aucun sans elle. MSRC 43 l.68 */
export const lanceurDeLaCorde = (battle: Pick<BattleState, 'combatants' | 'amarrages'>, corde: string, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  lignesTenues(battle, cat).find((c) => c.corde === corde)?.lanceur;

/** Les cases `x,y,z` d'une flottaison ou d'un pont de `navire`, lues dans une table de `provenanceDesNavires`. */
const casesDe = (table: ReadonlyMap<string, string>, navire: string): Required<Pt>[] =>
  [...table].filter(([, id]) => id === navire).map(([cle]) => {
    const [x, y, z] = cle.split(',').map(Number);
    return { x, y, z };
  });

/** Les cordes des lignes de grappin `grappins` de la rencontre, posées sur des cases distinctes du pont de la coque visée,
 *  à l'étage de leur lanceur, à ciel ouvert (`plafondDe`) et en vue de lui (`lineOfSightCover`), les plus proches de la coque des lanceurs, et les
 *  amarrages qu'elles tiennent. Un lanceur absent de `combatants` ou sans case libre ne pose rien. PUR.
 *  MSRC 43 l.68-70 ; EDO 80 l.13 ; LDB 13 l.114 */
export function poserLesGrappins(grappins: EncounterDef['grappins'], scene: Scene, combatants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): { cordes: Combatant[]; amarrages: Amarrage[] } {
  const { cases, flottaison } = provenanceDesNavires(scene, cat);
  const cordes: Combatant[] = [];
  const amarrages = (grappins ?? []).map((g): Amarrage => {
    const bord = casesDe(flottaison, g.coque.id);
    const distance = (p: Pt) => Math.min(...bord.map((b) => chebyshev(p, b)));
    const amarrage: Amarrage = { coque: g.coque.id, cible: g.target.id, cordes: [], reunies: pontsAuContact(scene, g.coque.id, g.target.id, cat) };
    for (const { id } of g.lanceurs) {
      const lanceur = combatants.find((c) => c.id === id && c.pos);
      if (!lanceur) continue;
      const z = lanceur.pos!.z ?? 0;
      const pont = casesDe(cases, g.target.id).filter((p) => p.z === z)
        .sort((a, b) => distance(a) - distance(b) || a.y - b.y || a.x - b.x);
      const tenues = casesTenues([...combatants, ...cordes], lanceur.altitude, () => true, cat);
      const debout = pont.length ? tientDebout(scene, pont[0], tenues, cat) : () => false;
      const atteinte = (p: Required<Pt>) => plafondDe(scene, p, cat) === Infinity && !lineOfSightCover(scene, lanceur.pos!, p, [], undefined, cat).blocked;
      const ou = pont.find((p) => !tenues.has(tileKey(p.x, p.y, z)) && debout(p.x, p.y) && atteinte(p));
      if (!ou) continue;
      const corde = inanimateCombatant({
        id: `corde-${id}`, label: t('grappins.corde', { lanceur: nomDe(lanceur) }), refId: 'grappin', bodyShape: 'objet',
        hull: { e: g.BE * 10, woundsB: g.B },
      }, cat);
      corde.pos = pointDeCase(ou.x, ou.y, z);
      cordes.push(corde);
      amarrage.cordes.push({ corde: corde.id, lanceur: id });
    }
    return amarrage;
  });
  return { cordes, amarrages };
}

/** Le pas de halage de la coque `coque` vers la coque `cible` : l'écart en rangées entre leurs flottaisons,
 *  perpendiculairement au cap de `coque`, et son sens ; `undefined` si elles ne se font pas face sur cet axe. */
function ecartDesCoques(scene: Scene, coque: string, cible: string, cat: Catalogue): { dx: number; dy: number; rangs: number } | undefined {
  const { flottaison } = provenanceDesNavires(scene, cat);
  const facing = scene.entities.find((e) => e.id === coque)?.facing;
  const axe = facing === 'N' || facing === 'S' ? 'x' : 'y';
  const de = casesDe(flottaison, coque).map((p) => p[axe]);
  const vers = casesDe(flottaison, cible).map((p) => p[axe]);
  if (!de.length || !vers.length) return undefined;
  const sens = Math.max(...de) < Math.min(...vers) ? 1 : Math.max(...vers) < Math.min(...de) ? -1 : 0;
  if (!sens) return undefined;
  const rangs = sens > 0 ? Math.min(...vers) - Math.max(...de) - 1 : Math.min(...de) - Math.max(...vers) - 1;
  return { dx: axe === 'x' ? sens : 0, dy: axe === 'y' ? sens : 0, rangs };
}

/** Hale chaque coque d'un amarrage qui tient vers sa cible : `⌈écart ÷ Rounds restants⌉` rangées par la pose contrôlée
 *  (`manoeuvrerLeNavirePose`), tout l'écart au-delà du délai ; un refus la laisse en place ce Round. Au contact, les coques
 *  sont réunies. MSRC 43 l.70 */
function halerLesCoques(get: Get, set: Set, battle: BattleState, sink: (e: EntreeDuJournal) => void): void {
  for (const a of battle.amarrages ?? []) {
    if (a.reunies || !tientSesCoques(battle, a, get().catalogue)) continue;
    const { scene, catalogue: cat } = get();
    const coque = inBattleId(battle, a.coque);
    const ent = scene?.entities.find((e) => e.id === a.coque);
    const ecart = scene && ecartDesCoques(scene, a.coque, a.cible, cat);
    if (!coque || !ent || !ecart) continue;
    if (ecart.rangs > 0) {
      const pas = Math.ceil(ecart.rangs / Math.max(1, roundsDuRapprochement(cat) + 1 - battle.round));
      const refus = manoeuvrerLeNavirePose(get, set, coque, { pos: { x: ent.pos.x + ecart.dx * pas, y: ent.pos.y + ecart.dy * pas }, facing: ent.facing });
      sink({ sorte: 'grappin', fait: refus ? { genre: 'retenue', coque: nomDe(coque), refus: refus.kind } : { genre: 'halage', coque: nomDe(coque), rangees: pas } });
    }
    if (pontsAuContact(get().scene!, a.coque, a.cible, cat)) {
      a.reunies = true;
      sink({ sorte: 'grappin', fait: { genre: 'reunies', coque: nomDe(coque) } });
    }
  }
}

/** Retire de la bataille chaque corde rompue, et dit si un amarrage a perdu toutes ses cordes avant le contact : la
 *  rencontre se termine sur l'échappée. Balayage de `checkBattleOver`. MSRC 43 l.70 ; EDO 80 l.17 */
export function balayerLesGrappins(battle: BattleState, cat: Catalogue = catalogueDuProcessus()): { journal: EntreeDuJournal[]; echappee: boolean } {
  const journal: EntreeDuJournal[] = [];
  const rompues = new Set<string>();
  for (const a of battle.amarrages ?? []) {
    for (const { corde } of a.cordes) {
      const c = inBattleId(battle, corde);
      if (c && isOutOfAction(c, cat)) {
        rompues.add(corde);
        journal.push({ sorte: 'grappin', fait: { genre: 'rompue', nom: nomDe(c) } });
      }
    }
  }
  if (rompues.size) battle.combatants = battle.combatants.filter((c) => !rompues.has(c.id));
  const echappee = (battle.amarrages ?? []).some((a) => !a.reunies && a.cordes.length > 0 && !tientSesCoques(battle, a, cat));
  if (echappee) journal.push({ sorte: 'grappin', fait: { genre: 'echappee' } });
  return { journal, echappee };
}

/** Le halage de fin de Round. MSRC 43 l.70 */
const halage: CombatHook = {
  id: 'grappins-halage',
  phase: 'onRoundEnd',
  order: 20,
  run: ({ get, set, battle, sink }) => halerLesCoques(get, set, battle, sink),
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  crochetsDeCombat: [halage],
} satisfies FragmentDeTables;
