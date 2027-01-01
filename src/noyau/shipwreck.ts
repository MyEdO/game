// LDB 09 l.370-374 ; LDB 18 l.342-344 ; MDG 56 l.79 ; MDG 67 l.63, MDG 70 l.5/23
import { nomDe } from '../engine/nom';
import { nomDuNavire } from './carriers';
import { garanti } from '../lib/garanti';
import { checkPartyWiped } from './partyWipe';
import { arriverAuLieu } from './lieuFlow';
import { designeLeLieu, lieuDuGroupe, placeById, visiblePlaces, type WorldMap, type MapPlace } from './worldMap';
import { condCtx } from './bourseFlow';
import { tireLaCoque } from '../engine/shipCritical';
import { contenanceDuNavire, hullNavalTraits, vesselNavalTraits } from '../engine/navalTraits';
import { overloadMaxEnc } from '../engine/seaVoyage';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { effectiveSize, sizeShipboardEnc } from '../engine/size';
import { hasCondition, isOutOfAction, rentrerDansLaRencontre } from '../engine/conditions';
import { fateSaveOrDie } from '../engine/fortune';
import { coeurDeLaPartie, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { libelleDeDifficulte, type Combatant, type Difficulty, type NavalTraitRef } from '../engine/types';
import { dropSceneEntrySteps } from './cascade';
import { jouerLaSequence, monoStep } from './rollSeam';
import { EMBARK_CHILD_NATURES } from '../engine/possession';
import { detruireLaPossession, perdreLeNavireDeCampagne } from './possessionsFlow';
import { appliquerAuNavire, navireVise } from './navireOps';
import { coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { ecrireLePorteur } from './monde/combatants';
import { estUneJourneeDeMer } from './voyageEnMer/etat';
import { quitterLeTrajet } from './finDuTrajet';
import type { Get, Set } from './flowTypes';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeJalon, type Designe, type EntreeDuJournal, type JalonDeFlux } from '../engine/journal';
import type { Applique } from '../engine/faits';

/** Libellé du Test de survie : la Compétence vient de `skills.json` (jamais bakée), sa difficulté de
 *  la policy `mer-naufrage-natation`. Lu par la rangée de jet et le document que l'hôte rédige. */
export const swimTestLabel = (diff: Difficulty): PlayerText =>
  t('step.sujetPrecision', { sujet: refLabel('skills', SUJET_NATATION.skill, undefined, catalogueDuProcessus()), precision: libelleDeDifficulte(diff, coeurDeLaPartie(catalogueDuProcessus())) });

/** Le Test de Natation de qui est à l'eau, que la Force joue sans la Compétence. LDB 09 l.370-374 */
export const SUJET_NATATION = { skill: { id: 'natation' }, characteristic: 'force' } as const;

// LDB 18 l.342-344 ; `canot` : MDG 56 l.79
export type IssueDuNaufrage =
  | { issue: 'inconscient' }
  | { issue: 'canot' }
  | { issue: 'nage' | 'emporte'; test: { roll: number; target: number; sl: number; difficulty: Difficulty } };

/** Le document d'un naufrage (MDG 70 l.23) : ses FAITS, les noms vus gelés à l'écriture (`nomDe`), que l'hôte
 *  rédige. `rivage` : le lieu où les rescapés s'échouent, `null` sans carte. */
export interface DocumentDeNaufrage {
  genre: 'naufrage';
  navire: { nom: string };
  heros: ({ id: string; nom: string } & IssueDuNaufrage)[];
  rivage: { id: string; nom: string } | null;
}

/** L'issue d'un héros qui touche terre. */
export const estRescape = ({ issue }: Pick<IssueDuNaufrage, 'issue'>): boolean => issue === 'nage' || issue === 'canot';

/** Qui ne peut pas nager quand son navire coule. LDB 18 l.342-344 */
const horsDEtatDeNager = (h: Combatant): boolean => isOutOfAction({ ...h, outOfRencontre: false });

/** Ce qu'un naufrage sait dès qu'il coule, porté jusqu'à sa clôture (`finishShipwreck`) : le navire, les héros hors
 *  d'état qui sombrent sans jet, ceux du canot (`auCanot`), et le rivage. */
interface NaufrageEnCours {
  navire: DocumentDeNaufrage['navire'];
  inconscients: string[];
  canot: string[];
  rivage: MapPlace | undefined;
}

/** Le Test de Natation d'un nageur, résolu. */
interface Nage { id: string; roll: number; target: number; sl: number; success: boolean }

/** Lieu le plus proche d'un point de la carte (distance euclidienne sur `pos`) — pris dans la liste
 *  fournie par l'appelant, jamais dans `map.places` brut (un naufrage n'échoue pas le groupe sur un
 *  lieu que le récit n'a pas révélé, #684). */
function nearestPlaceTo(places: MapPlace[], pos: { x: number; y: number }): MapPlace | undefined {
  let best: MapPlace | undefined;
  let bestD = Infinity;
  for (const p of places) {
    const d = (p.pos.x - pos.x) ** 2 + (p.pos.y - pos.y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Lieu d'échouage : le plus proche de la position estimée sur la traversée (`kmDone/km` interpolé entre
 *  départ et arrivée), sinon le lieu où se tient le groupe. `undefined` = pas de carte (on reste sur place). */
export function shorePlace(get: Get): MapPlace | undefined {
  const map = get().worldMap as WorldMap | undefined;
  if (!map) return undefined;
  const plan = get().travelPlan;
  if (plan?.fromPlaceId && plan.toPlaceId) {
    const from = placeById(map, plan.fromPlaceId);
    const to = placeById(map, plan.toPlaceId);
    if (from && to) {
      const frac = plan.km > 0 ? Math.max(0, Math.min(1, plan.kmDone / plan.km)) : 0;
      const est = { x: from.pos.x + (to.pos.x - from.pos.x) * frac, y: from.pos.y + (to.pos.y - from.pos.y) * frac };
      return nearestPlaceTo(visiblePlaces(map, condCtx(get)), est);
    }
  }
  return lieuDuGroupe(get());
}

/** LE TRAJET PERDU dans les airs : il s'efface, se dit par `jalon`, et les vivants gagnent à pied le lieu le
 *  plus proche (`shorePlace`). EER 014 l.109 */
export function cloreLeTrajetPerdu(get: Get, set: Set, jalon: (lieu: Designe | null) => JalonDeFlux): void {
  const lieu = shorePlace(get);
  quitterLeTrajet(get, set, 'groupe');
  if (checkPartyWiped(get, set)) return;
  get().ecrireAuJournal([entreeDeJalon(jalon(lieu ? designeLeLieu(get().worldMap, lieu.id) : null))]);
  if (lieu) arriverAuLieu(get, set, lieu);
}

const NAUFRAGE = 'naufrage';

/** Le navire de campagne sombre : l'État Naufrage sur sa coque, à moins que l'Inondation ne l'y ait déjà posé.
 *  MDG 70 l.23 */
function sombrerAvecLeNavire(get: Get, set: Set): Applique {
  const coque = navireVise(get())?.coque;
  if (!coque || hasCondition(coque, NAUFRAGE, get().catalogue)) return [];
  return appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'condition', id: { id: NAUFRAGE }, value: 1 }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: t('wreck.title'),
  });
}

/** Les possessions qui accompagnent `proprietaires` sombrent avec le navire, leurs bêtes noyées : chacune quand le sort de son
 *  propriétaire est joué, pour qu'un lien de vie n'éprouve que les vivants ; celles qui le tiraient (`tireLaCoque`) n'étaient pas à
 *  son bord. MDG 70 l.23 ; ADE3 70 l.49 ; TOS 24 l.9 ; #6877 */
function coulerLesPossessions(get: Get, set: Set, proprietaires: readonly string[]): Applique {
  return get().possessions.filter((p) => !p.destroyed && p.location.kind === 'avec-son-proprietaire'
    && EMBARK_CHILD_NATURES.has(p.nature) && proprietaires.includes(p.ownerId)
    && !(p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, get().catalogue)))
    .flatMap((p) => detruireLaPossession(get, set, p.uid, { libelle: t('wreck.title') }, { genre: 'noyade' }));
}

/** Ce que portent les canots d'une coque aux Traits `traits`, chacun du modèle choisi à sa pose (`modele`), sinon de celui de la donnée (`canot`,
 *  `naval-traits.json`), en Enc de ceux qui y montent : leur
 *  Équipage et leur Contenance, jusqu'au plafond dur. MDG 54 l.21-37, l.71-76 ; MDG 56 l.79 */
const encDesCanots = (traits: readonly NavalTraitRef[], cat: Catalogue): number => traits.reduce((somme, { id, modele }) => {
  const deLaDonnee = entreeDe('navalTraits', id, cat)?.canot?.id;
  if (!deLaDonnee) return somme;
  const canot = modele?.id ?? deLaDonnee;
  const contenance = overloadMaxEnc(contenanceDuNavire(canot, undefined, cat), procedureDeLaVoie(premiereVoie(canot, cat), cat), cat);
  return somme + (entreeDe('vehicles', canot, cat)?.ship?.crew ?? 0) * sizeShipboardEnc(cat).moyenne + contenance;
}, 0);

/** Ceux de `aBord` qui montent au canot, tant que `enc` les porte, chacun à sa Taille : ceux qui ne peuvent nager d'abord, puis
 *  dans l'ordre du groupe. MDG 54 l.25-37 ; MDG 56 l.79 */
function auCanot(aBord: readonly Combatant[], enc: number, cat: Catalogue): string[] {
  let libre = enc;
  return [...aBord.filter(horsDEtatDeNager), ...aBord.filter((h) => !horsDEtatDeNager(h))].flatMap((h) => {
    const pris = sizeShipboardEnc(cat)[effectiveSize(h.size)];
    if (pris > libre) return [];
    libre -= pris;
    return [h.id];
  });
}

/** Le navire du groupe coule, au combat, en mer ou au fleuve : celui du trajet, sinon le navire de campagne, perdu avec sa cale ; qui
 *  est à bord monte au canot (`auCanot`), ou nage. MDG 56 l.79 ; MDG 70 l.23 ; MSRC 28 l.24, MSRC 29 l.59 */
export function beginShipwreck(get: Get, set: Set, opts: { aboardIds?: string[] } = {}): void {
  const cat = get().catalogue;
  const { travelPlan, vessel: deCampagne } = get();
  const vessel = travelPlan?.vehicle && !coqueDuNavireDeCampagne(travelPlan, deCampagne) ? null : deCampagne;
  const navire = { nom: vessel ? nomDuNavire(vessel, cat) : nomDe(garanti(travelPlan?.vehicle, travelPlan?.routeId, 'navire qui sombre')) };
  const diff = regle('mer-naufrage-natation', cat);
  const shore = shorePlace(get);
  const aboardSet = opts.aboardIds ? new Set(opts.aboardIds) : null;
  const isAboard = (h: Combatant) => (aboardSet ? aboardSet.has(h.id) : !h.dead);
  const traits = vessel ? vesselNavalTraits(vessel, cat) : hullNavalTraits(travelPlan!.vehicle!, cat);
  const canot = auCanot(get().party.filter((h) => isAboard(h) && !h.dead), encDesCanots(traits, cat), cat);

  const noyades: Applique = [];
  const swimmerIds: string[] = [];
  const inconscients: string[] = [];
  const party = get().party.map((h) => {
    if (!isAboard(h) || h.dead) return h;
    if (canot.includes(h.id)) {
      const sauf = { ...h };
      rentrerDansLaRencontre(sauf);
      return sauf;
    }
    if (horsDEtatDeNager(h)) {
      inconscients.push(h.id);
      const noye = { ...h };
      fateSaveOrDie(noye, { genre: 'noyade' }, null, false, noyades, cat);
      return noye;
    }
    swimmerIds.push(h.id);
    return h;
  });
  const stake = swimmerIds.length ? stakeRef('voyage', 'mer-naufrage-nage', undefined, cat) : undefined;

  // MDG 70 l.23 ; #6877
  const source = { libelle: t('wreck.title') };
  const opening: EntreeDuJournal[] = vessel ? sombrerAvecLeNavire(get, set) : [];
  if (vessel) opening.push(...perdreLeNavireDeCampagne(get, set, vessel, source));
  opening.push(...coulerLesPossessions(get, set, get().party.filter((h) => isAboard(h) && !swimmerIds.includes(h.id)).map((h) => h.id)));
  // La journée en vol et la carte d'entrée du pont tombent avec la traversée. #4119
  set((s) => ({ party, travelRecap: null, worldMapOpen: false, suspendedCascades: s.suspendedCascades.filter((c) => !estUneJourneeDeMer(c)) }));
  quitterLeTrajet(get, set, 'groupe');
  dropSceneEntrySteps(get, set);
  get().ecrireAuJournal([entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }), ...opening, ...noyades]);

  const naufrage: NaufrageEnCours = { navire, inconscients, canot, rivage: shore };
  if (!stake) { get().ecrireAuJournal(finishShipwreck(get, set, naufrage, [], diff)); return; }

  // La clôture (dernière étape validée) exécute `finishShipwreck`.
  const meta = { ...(shore ? { lieu: shore.id } : {}), navire: navire.nom, inconscients, canot };
  const steps = get().party.filter((h) => swimmerIds.includes(h.id)).flatMap((h) => monoStep({
    id: `shipwreck-${h.id}`, kind: 'naufrageNatation', icon: 'nautique/natation', label: t('step.natation'),
    actor: h, ligne: { test: SUJET_NATATION }, difficulty: diff, stake, meta,
  }, cat) ?? []);
  jouerLaSequence(get, set, { title: t('wreck.title'), icon: 'nautique/natation', purpose: 'test', steps });
}

/** Clôture : rescapés = ceux du canot et les nageurs dont le Test de Natation a réussi, échouage au
 *  rivage le plus proche (`arriverAuLieu`), document du naufrage (`DocumentDeNaufrage`, l'issue de chaque héros dans
 *  l'ordre du groupe), puis `checkPartyWiped`. Renvoie les lignes à journaliser par l'appelant. */
function finishShipwreck(get: Get, set: Set, naufrage: NaufrageEnCours, nages: Nage[], difficulty: Difficulty): EntreeDuJournal[] {
  const shore = naufrage.rivage;
  const heros = get().party.flatMap((h): DocumentDeNaufrage['heros'] => {
    const nage = nages.find((n) => n.id === h.id);
    if (nage) return [{ id: h.id, nom: nomDe(h), issue: nage.success ? 'nage' : 'emporte', test: { roll: nage.roll, target: nage.target, sl: nage.sl, difficulty } }];
    if (naufrage.canot.includes(h.id)) return [{ id: h.id, nom: nomDe(h), issue: 'canot' }];
    return naufrage.inconscients.includes(h.id) ? [{ id: h.id, nom: nomDe(h), issue: 'inconscient' }] : [];
  });
  const rescapes = heros.filter(estRescape).map(({ id, nom }) => ({ id, nom }));
  const lines: EntreeDuJournal[] = [];
  set((s) => ecrireLePorteur(s, s.possessions.flatMap((p) => (p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, get().catalogue) ? [p.uid] : [])), (c) => ({ ...c, station: undefined })));
  if (shore) lines.push(entreeDeJalon({ flux: 'naufrage', moment: 'cloture', rescapes, rivage: designeLeLieu(get().worldMap, shore.id) }));
  // #686
  if (rescapes.length && shore) arriverAuLieu(get, set, shore);
  get().remettreLeDocument({
    genre: 'naufrage', navire: naufrage.navire, heros,
    rivage: shore ? { id: shore.id, nom: shore.label } : null,
  });
  // Aucun survivant → défaite hors combat (écran unique `checkPartyWiped`).
  checkPartyWiped(get, set);
  return lines;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['naufrageNatation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // LDB 18 l.342-344
    naufrageNatation: (get, set, step, hero, ctx) => {
      if (!step.result || !hero) return;
      const cat = get().catalogue;
      const diff = regle('mer-naufrage-natation', cat);
      const a: Applique = coulerLesPossessions(get, set, [hero.id]);
      if (step.result.success) rentrerDansLaRencontre(hero); else fateSaveOrDie(hero, { genre: 'noyade' }, null, false, a, cat);
      set({ party: [...get().party] });
      if (ctx.steps.slice(ctx.index + 1).some((s) => s.kind === step.kind)) return { applique: a };
      const m = step.meta ?? {};
      const naufrage: NaufrageEnCours = {
        navire: { nom: String(m.navire) },
        inconscients: (m.inconscients as string[] | undefined) ?? [],
        canot: (m.canot as string[] | undefined) ?? [],
        rivage: m.lieu ? placeById(get().worldMap as WorldMap, m.lieu) : undefined,
      };
      // L'étape en cours porte SON résultat ; les nageurs précédents, le leur (`ctx.steps`).
      const nages = ctx.steps.filter((s) => s.kind === 'naufrageNatation').map((s) => {
        const r = garanti(s.id === step.id ? step.result : s.result, s.id, 'Test de Natation résolu');
        return { id: s.actorId!, roll: garanti(r.roll, s.id, 'dé de Natation'), target: garanti(r.target, s.id, 'cible de Natation'), sl: r.sl, success: r.success };
      });
      return { applique: [...a, ...finishShipwreck(get, set, naufrage, nages, diff)] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
