/**
 * Résolveur de PORTEUR unique (#614 doctrine « un héros, un mercenaire, une mule : le MÊME portage » ;
 * #620 SOCLE POSSESSIONS T1-e) — un porteur d'objets est soit un HÉROS (`state.party`, par `id`), soit
 * une POSSESSION (`state.possessions`, par `uid`). Les actions d'inventaire (équiper/ranger/transférer/
 * teinte) résolvent le porteur ICI plutôt que de dupliquer la recherche party/possessions à chaque site.
 */
import type { Combatant, GriefDeLObjet, ItemInstance } from '../../engine/types';
import { ecrireLeCorpsDeLaBete, estVivante, objetsSurElle, type Possession } from '../../engine/possession';
import type { PorteurLocalise } from '../../engine/cargo';
import type { Jeu } from '../etat';
import { armuresSansLeurDoublure } from '../../engine/items/port';
import { armuresSousLesRegles, porteurALEquipementEffectif, recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { poserLInventaire } from '../../engine/items/pose';
import { cocherLesDotationsRecues, recevoirLesObjets } from '../../engine/items/reception';
import { partagerLeLot, unitesDeLObjet } from '../../engine/items/inventaire';
import { quitterSonPorteur } from '../../engine/items/charge';
import { refusHorsDuMonde } from '../../engine/items/mecanisme';
import { BOURSE_TRAPPING_ID, bourseInstanceOf, bourseOf } from '../../engine/bourse';
import { entreeDeFait, faitDArgent, faitDePossession, objetPossede } from '../../engine/faits';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { fromBrass, toBrass } from '../../engine/money';
import {
  apresLeReport,
  ecrireActeur,
  inBattleId,
  fichesDeLaCourse,
} from './combatants';
import { crewPosteOf } from './shipPostes';
import { compagnieDeLaPlace, compagnieDeLaPossession, factionDuMembre, herosPlaces, placeDuHeros, possessionLaOuEstLeGroupe } from '../compagnies';
import { faitsDesGriefs, type GriefDetenu } from '../griefs';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

export type Carrier = { nature: 'heros'; hero: Combatant } | { nature: 'possession'; possession: Possession };

/** Porteur d'objets par id — héros à sa place (`placeDuHeros` : groupe ou réserve, MyEdO/game#5251) sinon possession de
 *  `possessions` (par `uid`). */
export function resolveCarrier(state: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'possessions'>, carrierId: string): Carrier | undefined {
  const hero = placeDuHeros(state, carrierId)?.heros;
  if (hero) return { nature: 'heros', hero };
  const possession = state.possessions.find((p) => p.uid === carrierId);
  return possession ? { nature: 'possession', possession } : undefined;
}

/** Les objets du porteur `c`. */
export const objetsDuPorteur = (c: Carrier): readonly ItemInstance[] => (c.nature === 'heros' ? (c.hero.items ?? []) : c.possession.items);

/** L'id du porteur de l'objet `uid` : le combattant (bataille, groupe, puis réserves des compagnies, MyEdO/game#5251) ou
 *  la possession qui l'a dans ses `items`, `undefined` si personne ne le porte. Un uid n'a qu'un porteur (#2907). */
export function porteurDeLObjet(s: EtatDesPorteurs, uid: string): string | undefined {
  const porte = (items: readonly { uid: string }[] | undefined) => (items ?? []).some((i) => i.uid === uid);
  return [...(s.battle?.combatants ?? []), ...herosPlaces(s)].find((c) => porte(c.items))?.id
    ?? s.possessions.find((p) => porte(p.items))?.uid;
}

/** Les exemplaires de `h`, en propre : ce que porte son sac, et chacun de ses engins de siège présent là où est sa compagnie
 *  (`possessionLaOuEstLeGroupe`). Lecture UNIQUE de ce qu'un ouvrage (réparation, gravure) peut viser. DPG 33 l.7 ;
 *  MyEdO/game#7464 */
export function exemplairesDuHeros(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>, h: Combatant): ItemInstance[] {
  const place = placeDuHeros(s, h.id);
  const compagnie = place && compagnieDeLaPlace(s, place);
  const engins = compagnie === undefined ? [] : s.possessions.flatMap((p) =>
    (p.nature === 'engin' && p.ownerId === h.id && possessionLaOuEstLeGroupe(s, p, compagnie) ? [p.exemplaire] : []));
  return [...(h.items ?? []), ...engins];
}

/** Le patch d'état où `ouvrer` a travaillé l'exemplaire `uid` du héros `heroId` (`exemplairesDuHeros`) : l'engin dans sa
 *  possession, l'objet dans le sac, ses armes re-dérivées. MyEdO/game#7464 */
export function ecrireLExemplaire(s: Pick<Jeu, 'party' | 'battle' | 'compagnies' | 'detenus' | 'possessions'>, heroId: string, uid: string, ouvrer: (it: ItemInstance) => void, cat: Catalogue) {
  const travaille = (it: ItemInstance): ItemInstance => { const ouvre = structuredClone(it); ouvrer(ouvre); return ouvre; };
  if (s.possessions.some((p) => p.nature === 'engin' && p.exemplaire.uid === uid)) {
    return { possessions: s.possessions.map((p) => (p.nature === 'engin' && p.exemplaire.uid === uid ? { ...p, exemplaire: travaille(p.exemplaire) } : p)) };
  }
  return ecrireActeur(s, heroId, (h) => {
    const c: Combatant = { ...structuredClone(h), items: h.items?.map((it) => (it.uid === uid ? travaille(it) : structuredClone(it))) };
    recomputeLoadout(c, cat);
    return c;
  });
}

/** L'id de qui se sert de l'objet `uid` : son porteur (`porteurDeLObjet`), ou le combattant du Tour en cours quand il en sert la
 *  pièce (`crewPosteOf`). DPG 34 l.431 */
export function utilisateurDeLObjet(s: EtatDesPorteurs, uid: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const actif = s.battle?.order[s.battle.turn];
  return porteurDeLObjet(s, uid)
    ?? (actif !== undefined && crewPosteOf(actif, s.battle!.combatants, cat)?.poste.item.uid === uid ? actif : undefined);
}

type EtatDesPorteurs = Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'possessions'>;

/** Refus d'un geste sur l'objet `uid` que personne ne porte, ou rangé hors du monde (`refusHorsDuMonde`) ; `null` sinon. */
export function refusSansPorteur(s: EtatDesPorteurs & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  const id = porteurDeLObjet(s, uid);
  if (id === undefined) return { motif: 'objetSansPorteur' };
  const porteur = resolveCarrier(s, id);
  const objet = porteur && objetsDuPorteur(porteur).find((i) => i.uid === uid);
  return objet ? refusHorsDuMonde(objet, catalogueDu(s)) : null;
}

/** Refus d'un geste d'un héros sur l'objet `uid` (sa bourse, ses PX, son Test) : personne ne le porte, ou son porteur
 *  n'est pas un héros à sa place (`placeDuHeros`, MyEdO/game#5251) ; `null` sinon. */
export function refusDuHerosPorteur(s: EtatDesPorteurs & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  return refusSansPorteur(s, uid) ?? (placeDuHeros(s, porteurDeLObjet(s, uid)!) ? null : { motif: 'objetHorsDesHeros' });
}

/** Ce qui SITUE un porteur (`carriersColocated`, `engine/cargo.ts`) : un héros est avec la compagnie de sa place
 *  (`compagnieDeLaPlace`, MyEdO/game#5251) ; une possession qui suit son propriétaire, avec la sienne
 *  (`compagnieDeLaPossession`, MyEdO/game#5474) ; sans place, nulle part. Une possession laissée ou embarquée porte sa
 *  localisation. */
export function porteurLocalise(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, c: Carrier): PorteurLocalise {
  if (c.nature === 'possession' && c.possession.location.kind !== 'avec-son-proprietaire') return { id: c.possession.uid, location: c.possession.location };
  const place = c.nature === 'heros' ? placeDuHeros(s, c.hero.id) : undefined;
  const compagnie = c.nature === 'heros' ? place && compagnieDeLaPlace(s, place) : compagnieDeLaPossession(s, c.possession);
  return { id: c.nature === 'heros' ? c.hero.id : c.possession.uid, location: compagnie === undefined ? null : { kind: 'avec', compagnie } };
}

/** Le lot qui change de porteur avec l'objet `uid` de `items` : l'objet, puis le contenu de son contenant ; vide sans lui. */
export function lotDeLObjet(items: readonly ItemInstance[], uid: string): ItemInstance[] {
  const it = items.find((i) => i.uid === uid);
  return it ? [it, ...(it.container ? items.filter((i) => i.inside === uid) : [])] : [];
}

/** `items` sans le lot `lot`. */
function sansLeLot(items: readonly ItemInstance[], lot: readonly ItemInstance[]): ItemInstance[] {
  const uids = new Set(lot.map((i) => i.uid));
  return items.filter((i) => !uids.has(i.uid));
}

/** L'objet arrivé à son porteur : non équipé, sa tenue (`tenuDepuis`) à compter de nouveau. ADE II 21 l.159 */
const arrive = ({ tenuDepuis: _, ...objet }: ItemInstance): ItemInstance => ({ ...objet, equipped: false });

/** `items` avec le lot `lot` (son objet en tête) : l'objet arrive (`arrive`) libre, son contenu garde son contenant.
 *  Chez un combattant (`combattant`), une Bourse rejoint la sienne s'il en a une : son argent s'y ajoute, son contenu y
 *  passe, car seule la première Bourse d'un porteur se lit (`bourseOf`, LDB 61 l.29). */
function avecLeLot(items: readonly ItemInstance[], lot: readonly ItemInstance[], combattant: boolean): ItemInstance[] {
  const [objet, ...contenu] = lot;
  const bourse = combattant && objet.trappingId === BOURSE_TRAPPING_ID ? bourseInstanceOf({ items: [...items] }) : undefined;
  if (!bourse) return [...items, { ...arrive(objet), inside: undefined }, ...contenu.map(arrive)];
  const brass = toBrass(bourse.money ?? fromBrass(0)) + toBrass(objet.money ?? fromBrass(0));
  return [...items.map((i) => (i === bourse ? { ...i, money: fromBrass(brass) } : i)), ...contenu.map((i) => ({ ...arrive(i), inside: bourse.uid }))];
}

/** Les objets `ecrits` d'un porteur qui avait `avant` : l'armure qui exigeait la doublure sortie s'ôte
 *  (`armuresSansLeurDoublure`), puis la passe des règles en vigueur (`armuresSousLesRegles`). ADE3 25 l.46 */
function objetsEcrits(avant: readonly ItemInstance[], ecrits: readonly ItemInstance[], cat: Catalogue): readonly ItemInstance[] {
  const otees = new Set(armuresSansLeurDoublure(avant, ecrits, cat));
  return armuresSousLesRegles(ecrits.map((i) => (otees.has(i) ? { ...i, equipped: false } : i)), cat);
}

/** Le patch d'état qui réécrit les objets de chaque porteur de `ecritures` (son id, puis ce qu'il porte ensuite), par
 *  `objetsEcrits` : une possession dans `possessions` ; un combattant par `ecrireActeur`, ses
 *  armes re-dérivées (`recomputeLoadout`) et la dotation de carrière de chaque objet reçu cochée
 *  (`cocherLesDotationsRecues`) ; une bête ou un serviteur de la file, jusqu'au report (`apresLeReport`), sur ce que lui rend sa copie
 *  (`ecrireLeCorpsDeLaBete`) : sa copie n'y prend que ce qu'elle a sur elle (`objetsSurElle`), sa possession le tout et ses
 *  sets d'armes. #6267 #7465 */
export function ecrireLesPorteurs(
  s: Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>,
  ecritures: Readonly<Record<string, (items: readonly ItemInstance[]) => readonly ItemInstance[]>>,
  cat: Catalogue,
): Partial<Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>> {
  const possessionDe = (id: string) => s.possessions.find((p) => p.uid === id);
  const engagees = new Map(s.possessions.flatMap((p) => {
    const copie = estVivante(p) && p.uid in ecritures && !apresLeReport(s) ? inBattleId(s.battle, p.uid) : undefined;
    if (!estVivante(p) || !copie) return [];
    const rendue = ecrireLeCorpsDeLaBete(p, copie, cat);
    return [[p.uid, { ...rendue, items: objetsEcrits(rendue.items, ecritures[p.uid](structuredClone(rendue.items)), cat) }] as const];
  }));
  const acteurs = Object.keys(ecritures).filter((id) => !possessionDe(id) || engagees.has(id));
  const patch: Partial<Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>> = acteurs.length
    ? ecrireActeur(s, acteurs, (h) => {
      const c: Combatant = structuredClone(h);
      const avant = new Set((c.items ?? []).map((i) => i.uid));
      const bete = engagees.get(h.id);
      const ecrits = bete ? structuredClone(objetsSurElle(bete, cat)) : ecritures[h.id](c.items ?? []);
      if (bete && !ecrits.length && !avant.size) return h;
      poserLInventaire(c, bete ? ecrits : objetsEcrits(h.items ?? [], ecrits, cat));
      recomputeLoadout(c, cat);
      cocherLesDotationsRecues(c, ecrits.filter((it) => !avant.has(it.uid)), cat);
      return c;
    })
    : {};
  if (!Object.keys(ecritures).some(possessionDe)) return patch;
  return {
    ...patch,
    possessions: s.possessions.map((p) => {
      if (!(p.uid in ecritures)) return p;
      const bete = engagees.get(p.uid);
      if (!bete || !estVivante(p)) return { ...structuredClone(p), items: objetsEcrits(p.items, ecritures[p.uid](structuredClone(p.items)), cat) };
      const { items, corps } = ecrireLeCorpsDeLaBete(bete, inBattleId(patch.battle!, p.uid)!, cat);
      return { ...structuredClone(p), items, ...(corps?.loadouts ? { corps: { ...structuredClone(p.corps), loadouts: corps.loadouts, activeLoadoutId: corps.activeLoadoutId } } : {}) };
    }),
  };
}

/** Met à part `unites` du paquet `uid` du porteur `porteurId` (`partagerLeLot`) et en rend l'uid ; le sien quand il part entier. */
export function mettreAPart(get: Get, set: SetFn, porteurId: string, uid: string, unites: number | undefined): string {
  const porteur = resolveCarrier(get(), porteurId);
  const total = unitesDeLObjet(garanti(porteur && objetsDuPorteur(porteur).find((i) => i.uid === uid), uid, 'objet du porteur'));
  const n = Math.max(1, Math.trunc(unites ?? total));
  if (n >= total) return uid;
  const neuf = get().forgerUnId('it');
  set((s) => ecrireLesPorteurs(s, { [porteurId]: (items) => partagerLeLot(items, uid, n, neuf) }, get().catalogue));
  return neuf;
}

/** La faction du porteur `id` : celle dont est membre le héros, ou le propriétaire d'une possession (`factionDuMembre`). */
function factionDuPorteur(s: Pick<Jeu, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, id: string) {
  const c = resolveCarrier(s, id);
  return c && factionDuMembre(s, c.nature === 'heros' ? c.hero : { id: c.possession.ownerId });
}

/** Le lot `lot` rendu au porteur `vers` : chaque objet dont le grief désigne lésée la faction de ce porteur
 *  (`factionDuPorteur`) le perd ; l'armure faite pour son propriétaire, que personne n'a essayée, perd ses mesures. Seul
 *  lieu de l'extinction d'un grief. Lustria 85 l.23-51 ; ADE3 22 l.11 ; MyEdO/game#6501 */
function renduAuPorteur(s: Pick<Jeu, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, vers: string, lot: readonly ItemInstance[]): ItemInstance[] {
  const faction = factionDuPorteur(s, vers);
  const c = resolveCarrier(s, vers);
  const proprietaire = c?.nature === 'heros' ? c.hero.id : c?.possession.ownerId;
  return lot.map(({ grief, mesures, ...objet }) => ({
    ...objet,
    ...(grief && (grief.lese === undefined || grief.lese !== faction) ? { grief } : {}),
    ...(mesures && (mesures.pour === undefined || mesures.pour.id !== proprietaire || Object.keys(mesures.essais).length) ? { mesures } : {}),
  }));
}

/** Le patch qui remet à chaque combattant de `parPorteur`, sur chacune de ses copies (`ecrireActeur`), ses objets neufs (`recevoirLesObjets`), et
 *  les faits qui le disent, sous `source`. MyEdO/game#6783 */
export function patchDeLaRemise(
  s: Parameters<typeof ecrireActeur>[0], parPorteur: Readonly<Record<string, readonly ItemInstance[]>>, source: SourceDuFait | undefined, cat: Catalogue,
): { patch: ReturnType<typeof ecrireActeur>; faits: EntreeDuJournal[] } {
  const faits = new Map<string, EntreeDuJournal[]>();
  const patch = ecrireActeur(s, Object.keys(parPorteur), (h) => {
    const porteur: Combatant = structuredClone(h);
    const dits: EntreeDuJournal[] = [];
    recevoirLesObjets(porteur, structuredClone(parPorteur[h.id]), dits, source, cat);
    faits.set(h.id, dits);
    return porteur;
  });
  return { patch, faits: [...faits.values()].flat() };
}

/** Le patch qui fait passer chaque lot (`lotDeLObjet`) de `mouvements` de son porteur `de` (`sansLeLot` ; sans lui, le
 *  sol ou un porteur hors des héros) à son porteur `vers` (`avecLeLot`, son grief éteint s'il est rendu à sa puissance
 *  lésée, l'armure rendue à qui elle va, `renduAuPorteur` ; sans lui, le sol), et les faits de ce transfert, sous `source`, sur le propriétaire de chaque
 *  porteur (le héros, ou celui d'une possession) : `possession` ± les unités de l'objet de tête de chaque lot, sauf entre
 *  deux porteurs d'un même propriétaire ; d'une Bourse versée dans celle du receveur, le receveur ne gagne que son
 *  contenu ; `argent`, l'écart de la bourse de chaque héros touché sur tout le transfert ; et les faits du tour de ses
 *  griefs déplacés ou éteints (`faitsDesGriefs`) ; et les lots de `mouvements`, l'armure que son propriétaire quitte
 *  faite pour lui (`quitterSonPorteur`), chacun de la provenance de qui le tenait le premier (`ItemInstance.provenance`). LDB 57 l.9 ; ADE3 22 l.11 ; MyEdO/game#6501 */
export function patchDuTransfert(
  s: Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne'>,
  transferts: readonly { de?: string; vers?: string; lot: readonly ItemInstance[] }[],
  cat: Catalogue,
  source: SourceDuFait | undefined,
): { patch: Partial<Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>>; faits: EntreeDuJournal[]; lots: ItemInstance[][] } {
  const proprietaire = (etat: typeof s, id: string | undefined): Combatant | undefined => {
    const c = id === undefined ? undefined : resolveCarrier(etat, id);
    return c?.nature === 'heros' ? c.hero : c && placeDuHeros(etat, c.possession.ownerId)?.heros;
  };
  const mouvements = transferts.map((m) => {
    const quitte = proprietaire(s, m.de) ?? inBattleId(s.battle, m.de);
    const vers = proprietaire(s, m.vers)?.id;
    if (quitte && vers === quitte.id) return m;
    return { ...m, lot: m.lot.map(({ provenance = quitte?.id, ...i }) => ({ ...(quitte ? quitterSonPorteur(i, quitte, cat) : i), ...(provenance === undefined || provenance === vers ? {} : { provenance }) })) };
  });
  const ecritures: Record<string, (items: readonly ItemInstance[]) => readonly ItemInstance[]> = {};
  for (const id of new Set(mouvements.flatMap((m) => [m.de, m.vers].filter((x) => x !== undefined)))) {
    const sortants = mouvements.filter((m) => m.de === id).flatMap((m) => m.lot);
    const entrants = mouvements.filter((m) => m.vers === id);
    const combattant = resolveCarrier(s, id)?.nature === 'heros';
    ecritures[id] = (items) => entrants.reduce((acc, m) => avecLeLot(acc, renduAuPorteur(s, id, m.lot), combattant), sansLeLot(items, sortants));
  }
  const patch = ecrireLesPorteurs(s, ecritures, cat);
  const apres = { ...s, ...patch };
  const bourses = (etat: typeof s, id: string) => {
    const c = resolveCarrier(etat, id);
    return (c?.nature === 'heros' ? c.hero.items ?? [] : c?.possession.items ?? []).filter((i) => i.trappingId === BOURSE_TRAPPING_ID).length;
  };
  const bourseMontee = new Map<string, number>();
  const faits: EntreeDuJournal[] = [];
  const touches = new Map<string, Combatant>();
  for (const { de, vers, lot: [tete, ...contenu] } of mouvements) {
    const donneur = proprietaire(apres, de);
    const receveur = proprietaire(apres, vers);
    for (const h of [proprietaire(s, de), proprietaire(s, vers)]) if (h && !touches.has(h.id)) touches.set(h.id, h);
    if (donneur && receveur && donneur.id === receveur.id) continue;
    if (donneur) faits.push(entreeDeFait(donneur, faitDePossession(donneur, objetPossede(tete, cat), -unitesDeLObjet(tete)), source));
    if (!receveur || vers === undefined) continue;
    if (tete.trappingId === BOURSE_TRAPPING_ID) {
      const montee = bourseMontee.get(vers) ?? bourses(apres, vers) - bourses(s, vers);
      bourseMontee.set(vers, montee - 1);
      if (montee <= 0) {
        for (const i of contenu) faits.push(entreeDeFait(receveur, faitDePossession(receveur, objetPossede(i, cat), unitesDeLObjet(i)), source));
        continue;
      }
    }
    faits.push(entreeDeFait(receveur, faitDePossession(receveur, objetPossede(tete, cat), unitesDeLObjet(tete)), source));
  }
  for (const [id, avant] of touches) {
    const h = proprietaire(apres, id) ?? avant;
    const ecart = toBrass(bourseOf(h)) - toBrass(bourseOf(avant));
    if (ecart) faits.push(entreeDeFait(h, faitDArgent(h, ecart), source));
  }
  return { patch, faits: [...faits, ...faitsDesGriefs(s, apres)], lots: mouvements.map((m) => [...m.lot]) };
}

/** Le patch qui réécrit, chez son porteur (`ecrireLesPorteurs`), le grief de chaque objet de `detenus` en
 *  `changer(grief)`. MyEdO/game#6501 */
export function patchDesGriefs(
  s: Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>, detenus: readonly GriefDetenu[], changer: (g: GriefDeLObjet) => GriefDeLObjet, cat: Catalogue,
): Partial<Pick<Jeu, 'party' | 'battle' | 'possessions' | 'compagnies' | 'detenus'>> {
  const uids = new Set(detenus.map((g) => g.objet.uid));
  const ecrire = (items: readonly ItemInstance[]) => items.map((i) => (i.grief && uids.has(i.uid) ? { ...i, grief: changer(i.grief) } : i));
  return ecrireLesPorteurs(s, tableTotale([...new Set(detenus.map((g) => g.porteur))], () => ecrire), cat);
}

/** Reprojette l'équipement des porteurs (`porteurALEquipementEffectif`, `armuresSousLesRegles`) lorsqu'une règle d'équipement
 *  ou l'état chargé change. Les armes déjà capturées par un jet restent dans ses pendings. AA 04 l.7, l.11 ; AA 48 l.53 ;
 *  #4208 */
export function patchDeLEquipement(
  s: Pick<Jeu, 'party' | 'battle' | 'serieSubie' | 'possessions' | 'compagnies' | 'detenus' | 'sequence'>, cat: Catalogue = catalogueDuProcessus()
): Partial<Pick<Jeu, 'party' | 'battle' | 'serieSubie' | 'possessions' | 'compagnies' | 'detenus' | 'sequence'>> | undefined {
  const ids = [...herosPlaces(s), ...(s.battle?.combatants ?? [])].filter((c) => porteurALEquipementEffectif(c, cat) !== c).map((c) => c.id);
  const acteurs = ids.length ? ecrireActeur(s, ids, (c) => porteurALEquipementEffectif(c, cat)) : undefined;
  const possessions = s.possessions.map((p) => {
    const items = armuresSousLesRegles(p.items, cat);
    return items === p.items ? p : { ...p, items };
  });
  const fiches = fichesDeLaCourse(s);
  const reprojetees = fiches.map((f) => porteurALEquipementEffectif(f, cat));
  const sansCourse = possessions.some((p, i) => p !== s.possessions[i]) ? { ...acteurs, possessions } : acteurs;
  const sansSerie = reprojetees.some((f, i) => f !== fiches[i]) && s.sequence
    ? { ...sansCourse, sequence: { ...s.sequence, chargeUtile: { ...s.sequence.chargeUtile, fiches: reprojetees } } as Jeu['sequence'] } : sansCourse;
  const serie = s.serieSubie;
  if (!serie) return sansSerie;
  const assaillant = porteurALEquipementEffectif(serie.assaillant, cat);
  const cibleAvant = serie.membre ? serie.membre.combattant : serie.avant;
  const cible = porteurALEquipementEffectif(cibleAvant, cat);
  if (assaillant === serie.assaillant && cible === cibleAvant) return sansSerie;
  return {
    ...sansSerie,
    serieSubie: serie.membre
      ? { ...serie, assaillant, membre: { ...serie.membre, combattant: cible } }
      : { ...serie, assaillant, avant: cible },
  };
}
