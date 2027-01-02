/** Le Critique d'une Structure et son Effondrement : ce qu'ils font à la Structure, à qui s'y tient ou s'y abrite, et aux pièces
 *  qu'elle porte. AA 77 l.20-35 */
import { pushDie } from '../etapesSansTest';
import { parapetTilesAbove } from '../monde/vueDesAretes';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CritiqueDeStructureDu } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Pt } from '../monde/path';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t as tr } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { clearEngagementOf } from '../../engine/engagement';
import { applyOps } from '../../engine/ops';
import { formuleDuCtx, type OpsCtx } from '../../engine/ops/contexte';
import { reecrireLesOps } from '../../engine/marcheDuFlux';
import { poserEnjeu } from '../../engine/enjeuDuTest';
import { jeuDeCritique, severiteDuPorteur } from '../../engine/critical';
import { isEngin, isInanimate } from '../../engine/structures';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, lireCritiqueDeStructure } from '../../engine/structureCritical';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { bus, EVT } from '../bus';
import type { CascadeApplier } from '../cascade';
import { touchActors } from '../combatOrParty';
import { ev, journaliser, prolonger, type CombatEvent } from '../combatLog';
import { ecrireLesZones, peutSePoser, sousLAppui } from '../combatPlacement';
import { drainPendingLog, revealPurpose } from '../effets/journal';
import { inBattleId, porteurParId } from '../monde/combatants';
import { structureAbrite } from '../monde/lineOfSight';
import { perdreDuCouvert, setStructureDown, setTileCollapsed, structureAt, type Scene } from '../monde/scene';
import { placeCombatant } from '../monde/spawn';
import { zonesEnJeu } from '../monde/zones';
import { jouerLesVictimes } from '../problemeDeVehicule';
import { pushTable } from '../rollSeam';
import { accorderLesSols } from './coup';

type Rangee = EntreeDuDataset<'structureCriticals'>;
type CoupAuxOccupants = NonNullable<Rangee['victimes']>[number];
/** Un Personnage atteint, et la hauteur dont il tombe quand la Structure n'est plus là pour la mesurer, 0 s'il se pose. */
interface Atteint { c: Combatant; metres?: number }

/** AA 77 l.24-35 */
export const STRUCTURE_CRIT_TABLE = 'structure-criticals';

/** Ouvre à la porte le Critique de Structure de `target`, au dépassement `overkill` du coup ; l'applier
 *  `critiqueDeStructure` l'applique une fois son dé tombé. AA 77 l.20-35 ; AA 45 l.15 ; LDB 18 l.17 */
export function ouvrirLeCritiqueDeStructure(get: Get, set: SetFn, target: Combatant, overkill: number, du: Omit<CritiqueDeStructureDu, 'structureId'> = {}): void {
  const { catalogue } = get();
  pushTable(set, {
    id: `critique-de-structure-${target.id}`, kind: 'critiqueDeStructure', actorId: target.id, icon: 'journal/critique', label: tr('step.critiqueStructure'),
    table: { tableId: STRUCTURE_CRIT_TABLE, mod: severiteDuPorteur(jeuDeCritique(false, catalogue), target, overkill, catalogue), clamp: 'minimum' },
    stake: combatStakeRef('structure-critique', undefined, catalogue),
    meta: { differeLaSuite: true, critiqueDeStructure: { structureId: target.id, ...du } },
  });
}

/** Ceux que porte la passerelle au-dessus de `structure`, au sol. AA 77 l.26-35 */
function surLaStructure(get: Get, structure: Combatant): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  const tuiles = scene && structure.structureEdge ? parapetTilesAbove(scene, structure.structureEdge, cat) : [];
  return (battle?.combatants ?? []).filter((c) => c.id !== structure.id && !c.altitude && tuiles.some((t) => c.pos?.x === t.x && c.pos.y === t.y && (c.pos.z ?? 0) === t.z));
}

const estUnPersonnage = (c: Combatant): boolean => !c.dead && !c.outOfRencontre && !isInanimate(c) && !isEngin(c);

/** Ceux que `structure` abrite de l'auteur du coup. AA 76 l.15 ; AA 77 l.26-35 */
function derriereLaStructure(get: Get, { structureEdge: a }: Combatant, auteurId: string | null): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  const seg = scene && a && structureAt(scene, a.x, a.y, a.side, a.z);
  const de = auteurId === null ? undefined : porteurParId(get(), auteurId);
  if (!battle || !seg || !de?.pos) return [];
  const { pos } = de;
  return battle.combatants.filter((c) => c.id !== de.id && c.pos && structureAbrite(scene, seg, { ...de, pos }, { ...c, pos: c.pos }, cat));
}

/** L'épreuve de `coup`, enjeu posé à sa `rangee` ; sans épreuve, `undefined`. AA 77 l.24-35 */
export const epreuveDesOccupants = ({ test }: CoupAuxOccupants, rangee: Rangee['id'], cat: Catalogue): CoupAuxOccupants['test'] =>
  test && { ...test, test: poserEnjeu(test.test, combatStakeRef('structure-coup-aux-siens', { entryId: rangee, entryCategory: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE }, cat)) };

/** Frappe `atteints` du coup de rang `rang` de `rangee` : ses Formules lues sur `structure`, puis son épreuve. AA 77 l.24-35 */
function frapper(get: Get, set: SetFn, structure: Combatant, rangee: Rangee, rang: number, atteints: readonly Atteint[], auteurId: string | null): EntreeDuJournal[] {
  const { catalogue, forgerUnId, gameTime: now } = get();
  const coup = garanti(rangee.victimes?.[rang], rangee.id, 'coup aux occupants');
  const { ops = [] } = coup, test = epreuveDesOccupants(coup, rangee.id, catalogue);
  const ctx: OpsCtx = { idNeuf: forgerUnId, auteurId, now, catalogue, label: dataLabel(rangee.label) };
  const hauteurs = [...new Set(atteints.map((a) => a.metres))];
  return hauteurs.flatMap((metres) => {
    const lue = (o: GameOp): GameOp => (o.op === 'wounds' ? { ...o, amount: formuleDuCtx(o.amount, { ref: structure, cible: structure }, ctx) }
      : o.op === 'fall' && 'appui' in o.hauteur && metres !== undefined ? { ...o, hauteur: { metres } } : o);
    return jouerLesVictimes(get, set, {
      id: `structure-${structure.id}-${rangee.id}-${rang}${metres === undefined ? '' : `-${metres}`}`,
      victimes: atteints.flatMap((a) => (a.metres === metres ? [a.c] : [])), ops: ops.map(lue), ctx, ctxDeLEpreuve: ctx,
      ...(test && metres !== 0 ? { testFlow: { ...test, echec: reecrireLesOps(test.echec, lue) } } : {}),
    });
  });
}

/** Joue sur `atteints`, par place, les coups de `rangee` : un seul Personnage se tire à la porte (`debrisDeStructure`). AA 77 l.24-35 */
function jouerLesCoups(get: Get, set: SetFn, structure: Combatant, rangee: Rangee, atteints: Partial<Record<CoupAuxOccupants['places'][number], readonly Atteint[]>>, auteurId: string | null): EntreeDuJournal[] {
  return (rangee.victimes ?? []).flatMap(({ places, auHasard }, rang) => {
    const vus = places.flatMap((p) => atteints[p] ?? []);
    const vises = vus.filter((a, i) => estUnPersonnage(a.c) && vus.findIndex((b) => b.c === a.c) === i);
    if (!vises.length) return [];
    if (!auHasard || vises.length === 1) return frapper(get, set, structure, rangee, rang, vises, auteurId);
    pushDie(set, {
      id: `debris-${structure.id}`, kind: 'debrisDeStructure', actorId: structure.id, icon: 'journal/critique', spec: { n: 1, sides: vises.length },
      label: tr('structCrit.debris', { label: dataLabel(rangee.label), candidats: vises.map(({ c }, i) => `${i + 1} ${nomDe(c)}`).join(', ') }),
      meta: { differeLaSuite: true, candidats: vises.map(({ c }) => c.id), debris: { structureId: structure.id, rangee: rangee.id, rang, auteurId } },
    }, revealPurpose('sequence', false));
    return [];
  });
}

/** Le Personnage que le dé des débris a désigné les reçoit. AA 77 l.28 */
export const debrisDeStructure: CascadeApplier = (get, set, step) => {
  const { catalogue, battle } = get();
  const { structureId, rangee, rang, auteurId } = garanti(step.meta?.debris, step.id, 'débris de Structure');
  const structure = inBattleId(battle, structureId);
  const atteint = inBattleId(battle, garanti(step.meta?.candidats?.[garanti(step.de?.result, step.id, 'dé des débris').total - 1], step.id, 'Personnage désigné'));
  if (!structure || !atteint) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const applique = frapper(get, set, structure, garanti(entreeDe('structureCriticals', rangee, catalogue), rangee, 'rangée de Critique de Structure'), rang, [{ c: atteint }], auteurId);
  set(touchActors(get()));
  return { applique };
};

/** `piece` tombe hors service sur la surface `to`. AA 77 l.33, l.35 */
function laisserTomberLaPiece(scene: Scene, piece: Combatant, to: Pt, cat: Catalogue, battle: Jeu['battle']): EntreeDuJournal {
  const nom = nomDe(piece);
  placeCombatant(piece, scene, to, cat, battle);
  for (const poste of piece.postes ?? []) poste.horsService = true;
  return { sorte: 'pieceTombee', nom };
}

/** La Limite d'Encombrement de `structure` tombe de moitié : les pièces de `dessus` qui la dépassent tombent. AA 77 l.33 */
function reduireLaLimite(get: Get, structure: Combatant, dessus: readonly Combatant[]): EntreeDuJournal[] {
  const { scene, battle, catalogue: cat } = get();
  const limite = structure.limiteDEncombrement ?? entreeDe('structures', structure.creatureId, cat)?.encLimit;
  if (!scene || limite === undefined) return [];
  structure.limiteDEncombrement = limite / 2;
  return dessus.filter((c) => isEngin(c) && (c.postes ?? []).some(({ item }) => item.enc > limite / 2))
    .flatMap((c) => (c.pos ? [laisserTomberLaPiece(scene, c, sousLAppui(scene, scene, c.pos, cat).to, cat, battle)] : []));
}

/** Applique à `target` la rangée que son Critique de Structure a tirée au dé effectif `die`, et ce qu'elle fait à ses occupants et
 *  à son couvert ; rend le Critique, puis ce qu'il a appliqué. Qui est sur la Structure qui s'effondre subit sa part à
 *  l'Effondrement (`collapseStructure`). AA 77 l.20-35 */
export function appliquerLeCritiqueDeStructure(get: Get, set: SetFn, target: Combatant, die: number, auteurId: string | null): EntreeDuJournal[] {
  const { catalogue, forgerUnId } = get();
  const { critique, wounds } = lireCritiqueDeStructure(die, catalogue);
  const rangee = garanti(entreeDe('structureCriticals', critique.rangee.id, catalogue), critique.rangee.id, 'rangée de Critique de Structure');
  if (!critique.triviale) target.criticalWounds = (target.criticalWounds ?? 0) + 1; // AA 46 l.13
  if (critique.effondree) target.effondree = true; // AA 77 l.35
  const lignes: EntreeDuJournal[] = wounds > 0 ? applyOps(target, [{ op: 'wounds', amount: wounds }], { idNeuf: forgerUnId, auteurId, catalogue }) : [];
  const dessus = surLaStructure(get, target);
  const couvert = derriereLaStructure(get, target, auteurId).map((c) => ({ c }));
  lignes.push(...jouerLesCoups(get, set, target, rangee, critique.effondree ? { couvert } : { dessus: dessus.map((c) => ({ c })), couvert }, auteurId));
  if (rangee.limiteReduite) lignes.push(...reduireLaLimite(get, target, dessus));
  const { scene } = get(), { couvertPerdu } = rangee, { structureEdge } = target;
  if (scene && couvertPerdu && structureEdge) set({ scene: perdreDuCouvert(scene, structureEdge, couvertPerdu) });
  return [{ sorte: 'critiqueDeStructure', critique }, ...lignes.map((l) => ({ ...l, rattache: true as const }))];
}

/** Effondrement d'une STRUCTURE (AA 77 l.35) : sa brèche s'ouvre (`structureDown`), sa passerelle cède, et elle quitte la bataille.
 *  Qui était dessus se retrouve sur la surface d'en dessous et subit la rangée Effondrement, sa chute mesurée avant la brèche ; les
 *  pièces y tombent hors service. Appelée par le balayage de `checkBattleOver`, APRÈS le `set` qui réécrit `battle` depuis sa
 *  capture. */
export function collapseStructure(get: Get, set: SetFn, target: Combatant): void {
  const e = target.structureEdge;
  const tenues = target.zoneTenue ? zonesEnJeu(get(), get().catalogue).filter((z) => z.id === target.id) : [];
  if (tenues.length) { ecrireLesZones(get, set, zonesEnJeu(get(), get().catalogue).filter((z) => !tenues.includes(z))); accorderLesSols(get, set, tenues); }
  const avant = get(), cat = avant.catalogue, { scene } = avant;
  const dessus = surLaStructure(get, target);
  let apres = scene;
  if (scene && e) {
    let brechee = setStructureDown(scene, e.x, e.y, e.side, e.z ?? 0, true);
    for (const t of parapetTilesAbove(scene, e, cat)) brechee = setTileCollapsed(brechee, t.x, t.y, t.z);
    apres = brechee;
  }
  const prives = scene && apres ? dessus.flatMap((c) => (c.pos ? [{ id: c.id, enVol: peutSePoser(avant, c), ...sousLAppui(scene, apres, c.pos, cat) }] : [])) : [];
  set((s: Jeu) => {
    const chutes: CombatEvent[] = [];
    const combatants = (s.battle?.combatants.filter((c) => c.id !== target.id) ?? []).map((c) => {
      const prive = prives.find((x) => x.id === c.id);
      if (!prive || !apres) return c;
      const pose = { ...c, wounds: { ...c.wounds }, conditions: c.conditions.map((x) => ({ ...x })), ...(c.postes ? { postes: c.postes.map((p) => ({ ...p })) } : {}) };
      if (isEngin(c)) chutes.push(ev('degats', laisserTomberLaPiece(apres, pose, prive.to, cat, s.battle), c.id));
      else {
        chutes.push(ev('detail', { sorte: 'chuteDeLaPasserelle', nom: nomDe(c), sansSurface: prive.sansSurface, enVol: prive.enVol }, c.id));
        placeCombatant(pose, apres, prive.to, cat, s.battle);
      }
      return pose;
    });
    return { scene: apres, battle: s.battle ? { ...s.battle, combatants, log: prolonger(s, s.battle.log, [ev('mort', { sorte: 'effondrementDeStructure', structure: nomDe(target) }, target.id), ...chutes]) } : s.battle };
  });
  const atteints = prives.flatMap(({ id, enVol, metres }) => {
    const c = inBattleId(get().battle, id);
    return c ? [{ c, metres: enVol ? 0 : metres }] : [];
  });
  const rangee = collectionDuCatalogue('structureCriticals', cat).find((r) => r.blessures === 'detruite');
  if (rangee && atteints.length) journaliser(get, set, jouerLesCoups(get, set, target, rangee, { dessus: atteints }, null), 'degats', { extra: drainPendingLog(get, set) });
  clearEngagementOf(get().battle?.combatants ?? [], target.id); // l'attaquant n'est plus Engagé avec la brèche
  bus.emit(EVT.SCENE_DIRTY);
}
