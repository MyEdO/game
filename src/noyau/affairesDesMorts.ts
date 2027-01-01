/**
 * LES AFFAIRES DES MORTS (MyEdO/game#7616) : les vivants d'une compagnie prennent à leurs morts ce qui leur sert encore,
 * l'armure et l'arme à qui s'en trouve mieux, les munitions à qui les tire, le matériel que leur route demande à qui en
 * manque, leurs montures, leurs véhicules et leurs engins ; le reste demeure sur les morts. L'IA le joue par les verbes du joueur (`transmettreLObjet`, `equiperLObjet`,
 * `garnirLaPanoplie`).
 */
import { leguerLaPossession } from './compositionDuGroupe';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { surFichesFigees } from '../engine/fichesFigees';
import { armeDeMainPrincipale } from '../engine/combat';
import { palierAtteint } from '../engine/encumbrance';
import { armesDuSet, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { compatibleAmmo } from '../engine/items/munitions';
import { isShieldItem } from '../engine/items/arme';
import { estUneArmureDuPorteur } from '../engine/items/dotations';
import { itemsEncumbrance, maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { loadoutSetSlot } from '../engine/items/lots';
import { setADeuxMains } from '../engine/items/maniement';
import { heroMount } from '../engine/mountTravel';
import type { Possession } from '../engine/possession';
import type { Combatant, ItemInstance, Main } from '../engine/types';
import { memoParIdentite } from '../lib/memoParIdentite';
import { lignesPareilles, objetsDeLaLigne } from './effets/butin';
import { effectifDeLaCompagnie, membreParId } from './compagnies';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import { gestesDeLObjet } from './gestesDeLObjet';
import { tientSaBourse, type EtatDesRangs } from './lieutenants';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { expectedDamage } from './monde/aiSpellValue';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Jeu } from './etat';
import { applyEquip, refusDePorter, refusEmplacementDeMain } from './progressionDuHeros';
import type { LootGear } from './pendings/butin';
import type { ObjetDuPreparatif, Preparatif } from './preparatifs';

/** Un objet pris à un mort : son uid, l'id de qui le prend, et la main du set où il le tient. */
export interface PriseSurUnMort { uid: string; vers: string; main?: { set: string; slot: Main } }

/** Un essai : le vivant une fois l'objet pris et tenu, et ce qu'il y gagne. */
export interface Essai { apres: Combatant; gain: number; main?: PriseSurUnMort['main'] }

/** Le vivant `h`, `it` ajouté à son sac. */
const avec = (h: Combatant, it: ItemInstance): Combatant =>
  ({ ...structuredClone(h), items: [...structuredClone(h.items ?? []), { ...structuredClone(it), equipped: false, inside: undefined }] });

/** L'essai de l'armure `it` sur `h` : ses Points d'Armure de plus, toutes localisations comprises. */
function essaiDArmure(h: Combatant, it: ItemInstance, cat: Catalogue): Essai | null {
  const apres = avec(h, it);
  if (refusDePorter(apres, it.uid, cat)) return null;
  applyEquip({ items: apres.items!, loadouts: apres.loadouts }, it.uid, true, { id: h.id, nom: h.label }, cat);
  recomputeLoadout(apres, cat);
  const pa = (c: Combatant) => Object.values(c.armour).reduce((n, p) => n + p, 0);
  return { apres, gain: pa(apres) - pa(h) };
}

/** Les Blessures que `h` espère de l'arme de main du set `set`, frappée sur son pareil ; sans arme de sorte `sorte`, de
 *  ce dont il frappe au corps à corps (`armeDeMainPrincipale`), 0 à distance. */
function coupDuSet(h: Combatant, set: string, sorte: 'melee' | 'distance', cat: Catalogue): number {
  const lo = h.loadouts?.find((l) => l.id === set);
  const duSet = lo && armesDuSet(h, lo, cat).find((w) => w.uid !== undefined && w.uid === lo.main && w.type === sorte);
  const arme = duSet ?? (sorte === 'melee' ? armeDeMainPrincipale(h, cat) : undefined);
  const espere = arme ? expectedDamage(h, h, arme, { kind: sorte }, cat) : 0;
  return Number.isFinite(espere) ? espere : 0;
}

/** L'essai de l'arme ou du bouclier `it` aux mains de `h` : au set qui tient déjà une arme de sa sorte, sinon au premier
 *  sans arme de main ; un bouclier à la main libre d'une arme à une main. Une arme à deux mains ne prend pas la place d'un
 *  bouclier. */
function essaiDArme(h: Combatant, it: ItemInstance, cat: Catalogue): Essai | null {
  const apres = avec(h, it);
  recomputeLoadout(apres, cat);
  const objet = (uid?: string) => apres.items!.find((i) => i.uid === uid);
  const sets = apres.loadouts ?? [];
  const slot: Main = isShieldItem(it) ? 'secondaire' : 'main';
  const lo = isShieldItem(it) ? sets.find((l) => l.main && l.main !== it.uid && !setADeuxMains(apres, l, cat))
    : sets.find((l) => l.main !== it.uid && objet(l.main)?.kind === it.kind) ?? sets.find((l) => !l.main || l.main === it.uid);
  if (!lo || (slot === 'secondaire' && lo.secondaire && lo.secondaire !== it.uid) || refusEmplacementDeMain({ battle: null, catalogue: cat }, apres, lo.id, slot, it.uid)) return null;
  const bouclier = lo.secondaire;
  loadoutSetSlot(apres, lo.id, slot, it.uid, cat);
  if (slot === 'main' && bouclier && bouclier !== it.uid && !lo.secondaire) return null;
  recomputeLoadout(apres, cat);
  const sorte = it.kind === 'distance' ? 'distance' : 'melee';
  const gain = slot === 'secondaire' ? 1 : surFichesFigees([h, apres], () => coupDuSet(apres, lo.id, sorte, cat) - coupDuSet(h, lo.id, sorte, cat));
  return { apres, gain, main: { set: lo.id, slot } };
}

/** L'essai de `it` pour `h` sous `cat`, une fois par référence, par sa sorte ; `null` pour ce qui ne se porte ni ne se tient au combat. */
export const essaiDe = memoParIdentite((cat: Catalogue) => memoParIdentite((h: Combatant) => memoParIdentite((it: ItemInstance): Essai | null =>
  (it.destroyed ? null : estUneArmureDuPorteur(it) ? essaiDArmure(h, it, cat) : it.kind === 'melee' || it.kind === 'distance' ? essaiDArme(h, it, cat) : null))));

/** L'objet `it` répond-il à l'objet `o` d'un préparatif : son trapping, et l'un de ses sujets s'il en demande. */
const repond = (it: ItemInstance, o: ObjetDuPreparatif): boolean => it.trappingId === o.id && !it.destroyed && (!o.sujets || (it.spec !== undefined && o.sujets.includes(it.spec)));

/** Ce que les `preneurs` prennent des objets `offerts`, sans qu'aucun passe un palier d'Encombrement (`palierAtteint`) :
 *  chaque armure, arme et bouclier à qui il apporte le plus, puis les munitions à qui en porte le moins de ceux qui les
 *  tirent, puis ce qui manque des `preparatifs`, la première voie que les offerts couvrent entière. PUR. MyEdO/game#7616 */
const prisesUtiles = (s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, preneurs: readonly Combatant[], offerts: readonly ItemInstance[], preparatifs: () => readonly Preparatif[]): PriseSurUnMort[] =>
  surFichesFigees(preneurs, () => choisirLesPrises(s, preneurs, offerts, preparatifs));

function choisirLesPrises(s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, preneurs: readonly Combatant[], offerts: readonly ItemInstance[], preparatifs: () => readonly Preparatif[]): PriseSurUnMort[] {
  const cat = s.catalogue;
  const vivants = new Map(preneurs.map((h) => [h.id, h]));
  let restes = [...offerts];
  if (!vivants.size || !restes.length) return [];
  const prises: PriseSurUnMort[] = [];
  const tient = (id: string, apres: Combatant): boolean => palierAtteint(apres, cat) <= palierAtteint(vivants.get(id)!, cat);
  const prendre = (it: ItemInstance, vers: string, apres: Combatant, main?: PriseSurUnMort['main']): void => {
    prises.push({ uid: it.uid, vers, ...(main && { main }) });
    vivants.set(vers, apres);
    restes = restes.filter((r) => r !== it);
  };
  for (const it of [...restes]) {
    const essais = [...vivants].flatMap(([id, h]) => {
      const essai = essaiDe(cat)(h)(it);
      return essai && essai.gain > 0 && tient(id, essai.apres) ? [{ id, ...essai }] : [];
    });
    if (!essais.length) continue;
    const { id, apres, main } = essais.reduce((a, b) => (b.gain > a.gain ? b : a));
    prendre(it, id, apres, main);
  }
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  for (const it of restes.filter((r) => r.kind === 'ammo')) {
    const tireurs = [...vivants].flatMap(([id, h]) => {
      const apres = avec(h, it);
      const chargent = (h.loadouts ?? []).flatMap((lo) => armesDuSet(h, lo, cat)).map((w) => compatibleAmmo(resoudre, apres, w, cat)).filter((m) => m.some((i) => i.uid === it.uid));
      return chargent.length && tient(id, apres) ? [{ id, apres, unites: chargent[0].filter((i) => i.uid !== it.uid).reduce((n, i) => n + (i.qty ?? 0), 0) }] : [];
    });
    if (!tireurs.length) continue;
    const { id, apres } = tireurs.reduce((a, b) => (b.unites < a.unites ? b : a));
    prendre(it, id, apres);
  }
  if (!restes.length) return prises;
  for (const p of preparatifs()) {
    if (p.present >= p.requis) continue;
    const enManque = p.duGroupe ? [[...vivants.keys()]] : Object.keys(p.manques).filter((id) => vivants.has(id)).map((id) => [id]);
    for (const candidats of enManque) {
      const voie = p.voies.map((objets) => objets.map((o) => restes.find((it) => repond(it, o)))).find((its) => its.every((it) => it !== undefined)) as ItemInstance[] | undefined;
      if (!voie) break;
      for (const id of candidats) {
        const apres = voie.reduce(avec, vivants.get(id)!);
        if (!tient(id, apres)) continue;
        for (const it of voie) prendre(it, id, apres);
        break;
      }
    }
  }
  return prises;
}

/** Ce que les vivants de `membres` prennent à leurs morts (`prisesUtiles`). PUR. MyEdO/game#7616 */
export const prisesSurLesMorts = (s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, membres: readonly Combatant[], preparatifs: () => readonly Preparatif[]): PriseSurUnMort[] =>
  prisesUtiles(s, membres.filter((h) => !h.dead), membres.filter((h) => h.dead).flatMap((h) => h.items ?? []), preparatifs);

/** Le destinataire de chaque ligne de `lignes` parmi `receveurs`, par `uid` : à qui son objet apporte le plus (`prisesUtiles`), sinon,
 *  les lignes pareilles (`lignesPareilles`) ensemble, à qui il reste le plus de place, jamais au-delà de sa charge maximale
 *  (`maxEncumbrance`) ; une dépouille que nul ne peut porter n'a pas de destinataire, un don va à qui il reste le plus de place.
 *  PUR. MyEdO/game#7875 */
export function repartirLeButin(s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, lignes: readonly LootGear[], receveurs: readonly Combatant[]): Record<string, string> {
  if (!receveurs.length) return {};
  const cat = s.catalogue;
  const place = new Map(receveurs.map((h) => [h.id, maxEncumbrance(h, cat) - totalEncumbrance(h, cat)]));
  const objets = new Map(lignes.map((g) => [g, objetsDeLaLigne(s, g)]));
  const poids = (its: readonly LootGear[], h: Combatant) => its.reduce((n, g) => n + itemsEncumbrance(objets.get(g)!, cat, h), 0);
  const destinataires: Record<string, string> = {};
  const donner = (its: readonly LootGear[], h: Combatant): void => {
    place.set(h.id, place.get(h.id)! - poids(its, h));
    for (const g of its) destinataires[g.uid] = h.id;
  };
  const tient = (its: readonly LootGear[], h: Combatant): boolean => poids(its, h) <= Math.max(0, place.get(h.id)!);
  const auPlusLarge = (hs: readonly Combatant[]): Combatant | undefined => hs.reduce<Combatant | undefined>((a, h) => (a && place.get(a.id)! >= place.get(h.id)! ? a : h), undefined);
  for (const { uid, vers } of prisesUtiles(s, receveurs, lignes.map((g) => objets.get(g)![0]), () => [])) {
    const g = lignes.find((l) => objets.get(l)![0].uid === uid)!;
    const h = receveurs.find((r) => r.id === vers)!;
    if (tient([g], h)) donner([g], h);
  }
  for (const pareilles of lignesPareilles(lignes.filter((g) => !(g.uid in destinataires)))) {
    const entier = auPlusLarge(receveurs.filter((h) => tient(pareilles, h)));
    if (entier) donner(pareilles, entier);
    else for (const g of pareilles) {
      const h = auPlusLarge(receveurs.filter((r) => tient([g], r))) ?? (g.effect && auPlusLarge(receveurs));
      if (h) donner([g], h);
    }
  }
  return destinataires;
}

/** Les possessions que se passent `membres` : à chaque vivant sans monture (`heroMount`) celle d'un mort, ou d'un vivant qui en garde
 *  une autre et ne tient pas sa bourse (`tientSaBourse`) ; puis au premier vivant ce que laissent les morts, une bête dételée
 *  tant que les vivants en ont moins que la compagnie n'a de membres. Valeur maison. PUR. MyEdO/game#6407 */
export function legsDesPossessions(s: EtatDesRangs & Pick<Jeu, 'possessions'> & CatalogueDeLaPartie, membres: readonly Combatant[]): Possession[] {
  const cat = s.catalogue;
  const porteurs = new Map(membres.map((h) => [h.id, h]));
  let biens = s.possessions.filter((p) => porteurs.has(p.ownerId) && !p.destroyed);
  const vivants = membres.filter((h) => !h.dead);
  if (!vivants.length || !biens.length) return [];
  const legs = new Map<string, Possession>();
  const passer = (p: Possession, vers: string): void => {
    const leguee = leguerLaPossession(p, porteurs.get(p.ownerId)!, vers, cat);
    if (!leguee) return;
    legs.set(p.uid, leguee);
    biens = biens.map((b) => (b.uid === p.uid ? leguee : b));
  };
  const enTrop = (p: Possession): boolean => {
    const h = porteurs.get(p.ownerId)!;
    return !!h.dead || (!tientSaBourse(s, h) && !!heroMount(h, biens.filter((b) => b.uid !== p.uid), cat));
  };
  for (const h of vivants) {
    if (heroMount(h, biens, cat)) continue;
    const libre = biens.find((p) => p.ownerId !== h.id && enTrop(p) && heroMount(h, [{ ...p, ownerId: h.id }], cat));
    if (libre) passer(libre, h.id);
  }
  const deteles = () => biens.filter((p) => p.nature === 'bete' && p.atteleeA === undefined && !porteurs.get(p.ownerId)!.dead).length;
  for (const p of biens.filter((b) => porteurs.get(b.ownerId)!.dead)) {
    if (p.nature !== 'bete' || p.atteleeA !== undefined || deteles() < membres.length) passer(p, vivants[0].id);
  }
  return [...legs.values()];
}

/** Les membres de la compagnie `id` se passent leurs possessions (`legsDesPossessions`). MyEdO/game#6407 */
export function passerLesPossessions(get: Get, set: Set, id: IdDeCompagnie): void {
  const legs = new Map(legsDesPossessions(get(), effectifDeLaCompagnie(get(), id)).map((p) => [p.uid, p]));
  if (legs.size) set((s) => ({ possessions: s.possessions.map((p) => legs.get(p.uid) ?? p) }));
}

/** Porte l'objet `uid` de `heroId` s'il se porte (`gestesDeLObjet`). */
export function porterSiPossible(actions: ActionsDuNoyau, get: Get, heroId: string, uid: string): void {
  const porter = gestesDeLObjet(get(), heroId, uid)?.porter;
  if (porter && !porter.porte && porter.refus === null) actions.equiperLObjet(uid, true);
}

/** Met aux mains de `heroId` l'arme ou le bouclier `uid` de son sac, qu'aucune de ses panoplies ne tient, ou sur lui l'armure, s'il y gagne (`essaiDe`). */
export function tenirSiMieux(actions: ActionsDuNoyau, get: Get, heroId: string, uid: string): void {
  const h = membreParId(get(), heroId);
  const it = h?.items?.find((i) => i.uid === uid);
  if (it?.equipped || h?.loadouts?.some((l) => l.main === uid || l.secondaire === uid)) return;
  const essai = h && it && essaiDe(get().catalogue)({ ...h, items: h.items!.filter((i) => i !== it) })(it);
  if (!essai || essai.gain <= 0) return;
  if (essai.main) actions.garnirLaPanoplie(heroId, essai.main.set, essai.main.slot, uid);
  else actions.equiperLObjet(uid, true);
}

/** Joue les `prises`, chacune portée ou tenue. */
export function prendreSurLesMorts(actions: ActionsDuNoyau, get: Get, prises: readonly PriseSurUnMort[]): void {
  for (const { uid, vers, main } of prises) {
    actions.transmettreLObjet(uid, vers);
    if (main) actions.garnirLaPanoplie(vers, main.set, main.slot, uid);
    else porterSiPossible(actions, get, vers, uid);
  }
}
