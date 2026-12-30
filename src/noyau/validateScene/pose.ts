/** Où se posent les entités, les points d'entrée, les ancres et le départ du groupe d'une scène. */
import { tailleEcrite } from '../../engine/croissances';
import { HEAL_SKILL } from '../../engine/healing';
import { individusNommes } from '../../engine/psych/ciblage';
import { possesses } from '../../engine/skills';
import { refusDesSortsChoisis } from '../../engine/sortsDuPnj';
import { sceneMetresPerTile } from '../../geometry/grid';
import { humanizeRefus } from '../codex/refus';
import { unreachableDescriptiveZones } from '../mapQC';
import { entiteFootTiles } from '../monde/footprint';
import { fauteDAppui, solDEtage, type FauteDAppui } from '../monde/poseDuDecor';
import { dansLaZoneJouable, isWalkable, startOf, type SceneEntity } from '../monde/scene';
import { seatAssignmentDefects } from '../monde/seating';
import { aUnRoleEnJeu } from '../monde/usable';
import { borneALaCarte } from '../sceneEdit/selection';
import { colonneDeDisponibiliteDuMarchand, lieuDeLaScene } from '../worldMap';
import type { SceneValidee } from './scene';

/** Ce que l'auteur lit d'un appui qui ne tient pas (`fauteDAppui`). */
const DIT_DE_L_APPUI: Readonly<Record<FauteDAppui['faute'], (support: string) => string>> = {
  support: (id) => `posé sur « ${id} », qui n’est pas un décor de la scène`,
  couche: (id) => `posé sur « ${id} », qui est sur une autre couche`,
  dessus: (id) => `posé sur « ${id} » hors de son dessus`,
  cycle: (id) => `posé sur « ${id} », qui repose lui-même sur lui`,
};

const cases = (tuiles: readonly { x: number; y: number }[]): string => tuiles.map((t) => `(${t.x},${t.y})`).join(' ');

/** Une Cible psy désigne un personnage de sa scène. EDOC 11 l.646 ; #3045 */
export function validerLesCibles({ p, s, refs, signaler }: SceneValidee): void {
  const absents = (de: Parameters<typeof individusNommes>[0]) => individusNommes(de, p.cat).filter((id) => !refs.entityIds.has(id));
  for (const e of s.entities) for (const id of absents(e))
    signaler('error', 'entity', e.id, `${p.nomDe(e)} → Cible psy « ${id} » : aucun personnage de la scène ne porte cet id.`);
  for (const id of absents({ ...s, entities: [] })) signaler('error', 'scene', undefined, `Cible psy « ${id} » : aucun personnage de la scène ne porte cet id.`);
}

/** La colonne de Disponibilité d'un marchand se résout (`colonneDeDisponibiliteDuMarchand`) au lieu où se tient la scène. */
export function validerLesMarchands({ p, s, signaler }: SceneValidee): void {
  const lieu = lieuDeLaScene(p.worldMap, s.id), taille = lieu && tailleEcrite(lieu);
  for (const e of s.entities)
    if (e.merchant && colonneDeDisponibiliteDuMarchand(e.merchant.settlement, taille, p.cat) === undefined)
      signaler('error', 'entity', e.id, `${p.nomDe(e)} → marchand hors de tout lieu de Taille connue : pose une Taille au lieu de la scène, ou choisis sa colonne de Disponibilité hors lieu.`);
}

function validerLaPlace({ p, s, dedans, signaler }: SceneValidee, e: SceneEntity): void {
  if (!dedans(e.pos.x, e.pos.y)) return signaler('warn', 'entity', e.id, `${p.nomDe(e)} hors carte (${e.pos.x},${e.pos.y})`);
  if (!aUnRoleEnJeu(s, e, p.cat)) return;
  // Une case hors de la grille se dit « hors de la carte » (empreinte des membres de rencontre).
  const horsZone = entiteFootTiles(e, sceneMetresPerTile(s), p.cat).filter((t) => dedans(t.x, t.y) && !dansLaZoneJouable(s, t.x, t.y));
  if (horsZone.length)
    signaler('error', 'entity', e.id, `${p.nomDe(e)} hors de la zone jouable — ${cases(horsZone)} : il a un rôle en jeu (rencontre, dialogue, marchand, usage ou départ du groupe) — ramène-le dans la zone au glissé, ou agrandis la zone.`);
}

/** Les sorts choisis du personnage `e`, et sa fiche s'il veille les malades. LDB 09 l.265 */
function validerLaFiche({ p, s, signaler }: SceneValidee, e: SceneEntity): void {
  const npc = e.combat?.spells?.length ? p.pnj(s, e.id) : undefined;
  const refus = npc && refusDesSortsChoisis(npc, e.combat?.spells ?? [], p.cat, e.combat?.gabarits);
  if (refus) signaler('error', 'entity', e.id, `${p.nomDe(e)} → ${humanizeRefus(refus, p.cat)}`);
  // Un veilleur sans fiche a déjà la faute de tout personnage sans fiche (#1882).
  const veilleur = e.kind === 'personnage' && e.veilleLesMalades ? p.pnj(s, e.id) : undefined;
  if (veilleur && !possesses(veilleur, { id: HEAL_SKILL }, p.cat)) signaler('error', 'entity', e.id, `${p.nomDe(e)} veille les malades sans la Compétence Guérison sur sa fiche.`);
}

export function validerLesEntites(v: SceneValidee): void {
  const { p, s, vue, signaler } = v;
  // Une entité se pose aussi sur les ponts d'un navire, couches de la vue.
  const couches = new Set(vue.layers.map((l) => l.z));
  for (const e of s.entities) {
    validerLaPlace(v, e);
    if (e.z && !couches.has(e.z) && solDEtage(vue, e, p.cat) === undefined) signaler('warn', 'entity', e.id, `${p.nomDe(e)} sur étage ${e.z} inexistant`);
    const appui = fauteDAppui(vue, e, p.cat);
    if (appui) signaler('error', 'entity', e.id, `${p.nomDe(e)} ${DIT_DE_L_APPUI[appui.faute](appui.support)} — repose-le au glissé`);
    validerLaFiche(v, e);
  }
}

/** Les points d'entrée, à la convention de pose du noyau (`borneALaCarte`), les ancres de bataille et les assises écrites. */
export function validerLesReperes({ p, s, signaler }: SceneValidee): void {
  for (const [id, pos] of Object.entries(s.entryPoints ?? {})) {
    const borne = borneALaCarte(s, pos, false);
    if (borne.x !== pos.x || borne.y !== pos.y) signaler('warn', 'scene', id, `Point d'entrée « ${id} » hors carte ou hors d'une case entière (${pos.x},${pos.y}) — le groupe y arriverait hors de la grille. Repose-le sur une case de la carte.`);
    else if (!dansLaZoneJouable(s, pos.x, pos.y)) p.avis.push({ level: 'error', sceneId: s.id, scope: 'scene', refId: id, fautif: { entree: id }, message: `Point d'entrée « ${id} » hors de la zone jouable (${pos.x},${pos.y}) — le groupe y arriverait là où rien ne se joue. Repose-le dans la zone.` });
  }
  for (const [rang, { sceneId, pos }] of (s.stations ?? []).entries())
    if (!dansLaZoneJouable(s, pos.x, pos.y)) p.avis.push({ level: 'error', sceneId: s.id, scope: 'scene', refId: sceneId, fautif: { station: rang }, message: `Ancre de bataille « ${sceneId} » hors de la zone jouable (${pos.x},${pos.y}) — repose-la dans la zone.` });
  for (const defaut of seatAssignmentDefects(s, p.cat)) signaler('error', 'entity', defaut.at, defaut.message);
}

/** Le départ du groupe se tient sur un sol praticable, et chaque pièce écrite se rejoint depuis lui (`noyau/mapQC`). */
export function validerLeDepart({ p, s, vue, echelleDuPas, signaler }: SceneValidee): void {
  const depart = startOf(s), entite = s.entities.find((e) => e.kind === 'heroStart');
  // Hors de la zone jouable, l'erreur de pose (`aUnRoleEnJeu`) est le seul défaut du départ.
  if (!depart || !entite || !echelleDuPas || !dansLaZoneJouable(s, depart.x, depart.y)) return;
  // Depuis une case murée, la marche ne rejoint rien : un seul défaut, celui du départ.
  if (!isWalkable(vue, depart.x, depart.y, depart.z, undefined, p.cat))
    return signaler('warn', 'entity', entite.id, `Départ du groupe en (${depart.x},${depart.y}) à l'étage ${depart.z ?? 0} : la case n'est pas marchable — pose-le sur un sol praticable, sinon le groupe apparaît dans le décor.`);
  // Les pièces des ponts d'un navire viennent de son plan, qui les relie par ses échelles (`vehicles.json › amenagement`).
  const ecrites = new Set((s.effectZones ?? []).map((zone) => zone.id));
  for (const zone of unreachableDescriptiveZones(vue, depart, p.cat))
    if (ecrites.has(zone.id)) signaler('warn', 'scene', zone.id, `Pièce « ${zone.label ?? zone.id} » inatteignable, à pied comme en grimpant, depuis le départ du groupe (${depart.x},${depart.y}, étage ${depart.z ?? 0}) — perce une porte, ou relie-la par un escalier, une rampe ou une échelle.`);
}
