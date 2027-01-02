/**
 * LES DÉFAUTS DE RUNE EN JEU (`engine/defautDeRune.ts`) : la première activation d'une rune tire son défaut, l'horloge et la
 * fin de l'aventure le mènent à terme, où que soit l'objet : porté, en poste, posé au sol, ou d'une Possession. DPG 33 l.45-60
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectTableDie } from '../data/schemas/catalogue/effectTables';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  actionEnCours,
  defautsALaFinDeLAventure,
  direLeReveil,
  estCapricieusePassive,
  finirLesDefauts,
  runesALEveil,
  runesAReveiller,
  type EveilDeRune,
} from '../engine/defautDeRune';
import { demandesDeDes } from '../engine/faitsDOp';
import { itemLabel } from '../engine/items/don';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { rederiverLArmeTenue } from '../engine/items/lacher';
import type { EntreeDuJournal } from '../engine/journal';
import type { FermetureDuJet } from '../engine/raisonsDuRefus';
import { exemplairesDeLaPossession } from '../engine/possession';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { objetAgissant } from '../engine/passifsDObjet';
import { chanceInterdite } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { combattantsMutes } from './combattantsDeLEtat';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { depenserLaChance } from './corruptionFlow';
import type { Get, Set as SetFn } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { deEnSilence, dieStep } from './etapesSansTest';
import { idDansLaSequence, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { daterLesQualites } from '../engine/magieDesObjets';
import { deSansFenetre } from './testSansFenetre';
import { telQueSu } from '../engine/items/connaissance';
import { sourceDeSaQualite } from '../engine/qualities/dispatch';

/** Re-dérive de `c` ce qu'il tient de `it`, sa pièce servie comprise. */
function rederiver(c: Combatant, it: ItemInstance, get: Get): void {
  const { catalogue } = get();
  const arme = c.weapons.find((w) => w.uid === it.uid);
  if (arme) rederiverLArmeTenue(c, arme, catalogue);
  else if (c.items?.includes(it)) recomputeLoadout(c, catalogue);
}

const tableDesDefauts = (cat: Catalogue) =>
  garanti(entreeDe('regles', 'runes-naines-regles', cat)?.runesNaines, 'runes-naines-regles', 'table des défauts').defauts.id;

/** L'objet `it` agit par ses runes que révèle `eveil`, d'un seul exemplaire de `rune` s'il en est une : le défaut caché de chacune se
 *  tire à sa table (fiche `runes-naines-regles`), en silence, ou par le dé du monde que le MJ jette (`deEnSilence`). `porteur` le
 *  porte, le sert, ou assiste à ce qu'un objet posé fait. Rend ce qui le dit. DPG 33 l.51-60 */
export function revelerLesDefauts(get: Get, set: SetFn, porteur: Combatant, it: ItemInstance, eveil: EveilDeRune, rune?: string): EntreeDuJournal[] {
  const { catalogue, battle } = get();
  const runes = it.magieEndormie !== undefined || it.destroyed ? [] : runesALEveil(it, eveil, catalogue);
  const eveillees = rune === undefined ? runes : runes.filter((id) => id === rune).slice(0, 1);
  if (!eveillees.length) return [];
  const spec = effectTableDie(tableDesDefauts(catalogue), catalogue);
  const lignes = eveillees.flatMap((id) => {
    const enSilence = deEnSilence(get, spec);
    if (enSilence !== undefined) return ecrireLeDefaut(get, porteur, it, porteur.items?.includes(it) ? porteur.items : [it], id, enSilence);
    const label = t('rune.defaut.de', { objet: dataLabel(itemLabel(it, catalogue)) });
    const etape = dieStep({
      id: idDansLaSequence(get, `defaut-${it.uid}`, 'test'), kind: DEFAUT_DE_RUNE, icon: 'navigation/des', worldOwner: true, auMJ: true, label, spec,
      meta: { porteur: porteur.id, objet: it.uid, rune: id },
    });
    if (etape) ouvrirLEtape(get, set, etape, label);
    return [];
  });
  if (!lignes.length) return [];
  for (const poste of battle?.combatants.flatMap((c) => c.postes ?? []) ?? []) if (poste.item.uid === it.uid) poste.item = it;
  rederiver(porteur, it, get);
  return lignes;
}

/** Joue l'op de la rangée que désigne le dé `jet` sur la rune `rune` de `it`, porté parmi `items`, devant `porteur` ; en combat, la
 *  rune révélée capricieuse agit jusqu'au bout de l'Action. Rend ce qui le dit. DPG 33 l.51-60 */
function ecrireLeDefaut(get: Get, porteur: Combatant, it: ItemInstance, items: readonly ItemInstance[], rune: string, jet: number): EntreeDuJournal[] {
  const { catalogue, forgerUnId, gameTime, battle } = get();
  const sujet = porteur.items === items ? porteur : { ...porteur, items: [...items] };
  const ops: GameOp[] = [{ op: 'rollTable', table: { id: tableDesDefauts(catalogue) } }];
  const ctx: OpsCtx = { catalogue, idNeuf: forgerUnId, auteurId: null, now: gameTime, objet: it.uid, source: sourceDeSaQualite(it, rune, catalogue) };
  const caprices = () => it.qualities.filter((q) => q.id === rune && estCapricieusePassive(q, catalogue)).length;
  const avant = caprices();
  const dites = applyOps(sujet, ops, { ...ctx, des: new Map(demandesDeDes(ops, sujet, ctx).map(({ cle }) => [cle, jet])) });
  if (battle && caprices() > avant) (battle.runesReveillees ??= []).push({ objet: it.uid, rune, action: actionEnCours(battle) });
  return dites;
}

const DEFAUT_DE_RUNE = 'defautDeRune';
/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DEFAUT_DE_RUNE] as const;
/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [DEFAUT_DE_RUNE]: (get, set, { id, de, meta }) => {
      const porteur = porteurParId(get(), garanti(meta?.porteur, id, 'porteur de la rune'));
      const jet = garanti(de?.result, id, 'dé tombé').total;
      return porteur ? { applique: surLesObjets(get, set, (it, items) => (it.uid === meta?.objet ? ecrireLeDefaut(get, porteur, it, items, garanti(meta.rune, id, 'rune'), jet) : [])) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** Ce que porte ou sert `c` : ses objets, et la pièce de son poste. */
export const objetsEnMain = (c: Combatant): ItemInstance[] => [...(c.items ?? []), ...(c.mannedPoste ? [c.mannedPoste.item] : [])];

/** Les runes capricieuses qui dorment sur ce que porte ou sert `c` (`runesAReveiller`) et que le groupe connaît, une par rune et par
 *  objet. DPG 33 l.60 */
export const runesDormantesDe = (c: Combatant): { item: ItemInstance; rune: string }[] =>
  objetsEnMain(c).flatMap((item) => [...new Set(runesAReveiller(telQueSu(item)))].map((rune) => ({ item, rune })));

/** Ce qui ferme à `c` la dépense d'un point de Chance hors d'un Test. LDB 17 l.23 ; Lustria 83 l.126 */
export const fermetureDuReveil = (c: Combatant, cat: Catalogue): Extract<FermetureDuJet, 'sansChance' | 'chanceInterdite'> | null =>
  (chanceInterdite(c, undefined, cat) ? 'chanceInterdite' : (c.fortune ?? 0) > 0 ? null : 'sansChance');

/** `porteur` paie 1 point de Chance : un exemplaire de la rune capricieuse `rune` de `it` agit jusqu'à la fin du combat. DPG 33 l.60 */
export function reveiller(get: Get, set: SetFn, porteur: Combatant, it: ItemInstance, rune: string): void {
  depenserLaChance(porteur, get, set, (depense) => {
    depense();
    const battle = garanti(touchActors(get()).battle, porteur.id, 'combat du réveil');
    set({ battle: { ...battle, runesReveillees: [...(battle.runesReveillees ?? []), { objet: it.uid, rune }] } });
  });
  journaliser(get, set, [direLeReveil(it, rune, get().catalogue)], 'information', { actorId: porteur.id });
}

/** `c`, que mène l'IA, réveille tant qu'il a de la Chance les runes capricieuses des objets dont il se sert. DPG 33 l.60 */
export function reveillerDOffice(get: Get, set: SetFn, c: Combatant): void {
  const { catalogue } = get();
  for (const it of objetsEnMain(c)) {
    if (!objetAgissant(c, it) && it !== c.mannedPoste?.item) continue;
    for (const rune of runesAReveiller(it)) if (!fermetureDuReveil(c, catalogue)) reveiller(get, set, c, it, rune);
  }
}

/** Joue `f` une fois sur chaque objet de l'état, celui-ci et ceux portés avec lui : ce que porte ou sert un combattant, ce
 *  que porte ou est une Possession (`exemplairesDeLaPossession`), les pièces du navire de campagne, ce qui est posé au sol. Un objet dont `f` dit quelque chose a changé. Rend ce qui s'est dit. */
function surLesObjets(get: Get, set: SetFn, f: (it: ItemInstance, items: readonly ItemInstance[]) => EntreeDuJournal[]): EntreeDuJournal[] {
  const s = get();
  const joues = new Map<ItemInstance, boolean>();
  const dites = new Map<string, EntreeDuJournal[]>();
  const jouer = (it: ItemInstance, items: readonly ItemInstance[]): boolean => {
    const deja = joues.get(it);
    if (deja !== undefined) return deja;
    const lignes = f(it, items);
    joues.set(it, lignes.length > 0);
    if (lignes.length) dites.set(it.uid, lignes);
    return lignes.length > 0;
  };
  const combattants = combattantsMutes(s, (c) => {
    const items = c.items ?? [];
    const changes = [...items, ...[c.mannedPoste, ...(c.postes ?? [])].flatMap((p) => p?.item ?? [])].filter((it) => jouer(it, items.includes(it) ? items : [it]));
    for (const it of changes) rederiver(c, it, get);
    return changes.length > 0;
  });
  const possessions = s.possessions.map((p) => {
    if (!exemplairesDeLaPossession(p).filter((it) => jouer(it, p.items.includes(it) ? p.items : [it])).length) return p;
    return p.nature === 'engin' && p.exemplaire.destroyed ? { ...p, destroyed: true } : { ...p };
  });
  const pieces = (s.vessel?.pieces ?? []).filter(({ item }) => jouer(item, [item]));
  const objetsAuSol = tableTotale(Object.keys(s.objetsAuSol), (id) => (s.objetsAuSol[id].filter((it) => jouer(it, [it])).length ? [...s.objetsAuSol[id]] : s.objetsAuSol[id]));
  if (dites.size) set({ ...combattants, possessions, objetsAuSol, ...(s.vessel && pieces.length ? { vessel: { ...s.vessel, pieces: [...(s.vessel.pieces ?? [])] } } : {}) });
  return [...dites.values()].flat();
}

/** Vers la minute `a`, l'horloge date les Qualités qui s'éteignent (`daterLesQualites`), puis arrête les runes dont le défaut ne laissait
 *  qu'une minute ; le dit au journal. DPG 33 l.57-58 ; VDM 77 l.24 */
export function arreterLesDefautsEchus(get: Get, set: SetFn, a: number): void {
  const { gameTime, catalogue } = get();
  const lignes = surLesObjets(get, set, (it) => {
    daterLesQualites(it, gameTime, deSansFenetre, catalogue);
    return finirLesDefauts(it, a, catalogue);
  });
  if (lignes.length) get().ecrireAuJournal(lignes);
}

/** La fin de l'aventure éteint les runes éphémères et use les objets que leurs runes abîment. Rend ce qui le dit. DPG 33 l.59-60 */
export const cloreLAventureDesRunes = (get: Get, set: SetFn): EntreeDuJournal[] =>
  surLesObjets(get, set, (it, items) => defautsALaFinDeLAventure(items, it, get().catalogue));
