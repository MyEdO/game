/**
 * LES DÉFAUTS DE RUNE EN JEU (`engine/defautDeRune.ts`) : la première activation d'une rune tire son défaut, l'horloge et la
 * fin de l'aventure le mènent à terme, où que soit l'objet : porté, en poste, posé au sol, ou d'une Possession. DPG 33 l.45-60
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { defautsALaFinDeLAventure, finirLesDefauts, runesALEveil, type EveilDeRune } from '../engine/defautDeRune';
import { rollDice } from '../engine/dice';
import { demandesDeDes } from '../engine/faitsDOp';
import { recomputeLoadout, rederiverLArmeTenue } from '../engine/items';
import type { EntreeDuJournal } from '../engine/journal';
import { exemplairesDeLaPossession } from '../engine/possession';
import { applyOps, type GameOp, type OpsCtx } from '../engine/ops';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { battleRng } from './battleRng';
import { combattantsMutes } from './combattantsDeLEtat';
import type { Get, Set as SetFn } from './flowTypes';

/** Re-dérive de `c` ce qu'il tient de `it`, sa pièce servie comprise. */
function rederiver(c: Combatant, it: ItemInstance, get: Get): void {
  const { catalogue } = get();
  const arme = c.weapons.find((w) => w.uid === it.uid);
  if (arme) rederiverLArmeTenue(c, arme, catalogue);
  else if (c.items?.includes(it)) recomputeLoadout(c, catalogue);
}

/** L'objet `it` agit par ses runes que révèle `eveil`, d'un seul exemplaire de `rune` s'il en est une : le défaut caché de chacune se tire à
 *  sa table (fiche `runes-naines-regles`), par l'op de la rangée. `porteur` le porte, le sert, ou assiste à ce qu'un objet
 *  posé fait. Rend ce qui le dit. DPG 33 l.51-60 */
export function revelerLesDefauts(get: Get, porteur: Combatant, it: ItemInstance, eveil: EveilDeRune, rune?: string): EntreeDuJournal[] {
  const { catalogue, forgerUnId, gameTime, battle } = get();
  const runes = it.magieEndormie !== undefined || it.destroyed ? [] : runesALEveil(it, eveil, catalogue);
  const eveillees = rune === undefined ? runes : runes.filter((id) => id === rune).slice(0, 1);
  if (!eveillees.length) return [];
  const { defauts } = garanti(entreeDe('regles', 'runes-naines-regles', catalogue)?.runesNaines, 'runes-naines-regles', 'table des défauts');
  const sujet = porteur.items?.includes(it) ? porteur : { ...porteur, items: [it] };
  const ops: GameOp[] = [{ op: 'rollTable', table: { id: defauts.id } }];
  const lignes = eveillees.flatMap((id) => {
    const ctx: OpsCtx = { catalogue, idNeuf: forgerUnId, auteurId: null, now: gameTime, objet: it.uid, source: { kind: 'qualite', id } };
    const des = new Map(demandesDeDes(ops, sujet, ctx).map(({ cle, spec }) => [cle, rollDice(spec, battleRng())]));
    return applyOps(sujet, ops, { ...ctx, des });
  });
  for (const poste of battle?.combatants.flatMap((c) => c.postes ?? []) ?? []) if (poste.item.uid === it.uid) poste.item = it;
  rederiver(porteur, it, get);
  return lignes;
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

/** À la minute `a`, l'horloge arrête les runes dont le défaut ne laissait qu'une minute ; le dit au journal. DPG 33 l.57-58 */
export function arreterLesDefautsEchus(get: Get, set: SetFn, a: number): void {
  const lignes = surLesObjets(get, set, (it) => finirLesDefauts(it, a, get().catalogue));
  if (lignes.length) get().ecrireAuJournal(lignes);
}

/** La fin de l'aventure éteint les runes éphémères et use les objets que leurs runes abîment. Rend ce qui le dit. DPG 33 l.59-60 */
export const cloreLAventureDesRunes = (get: Get, set: SetFn): EntreeDuJournal[] =>
  surLesObjets(get, set, (it, items) => defautsALaFinDeLAventure(items, it, get().catalogue));
