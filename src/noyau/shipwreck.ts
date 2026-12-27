// LDB 09 l.372-376 ; LDB 18 l.344-346 ; MDG 13 l.522/656/674
import { nomDe } from '../engine/nom';
import { battleRng } from './battleRng';
import { nomDuNavire } from './carriers';
import { garanti } from '../lib/garanti';
import { checkPartyWiped } from './partyWipe';
import { arriverAuLieu } from './lieuFlow';
import { designeLeLieu, lieuDuGroupe, placeById, visiblePlaces, type WorldMap, type MapPlace } from './worldMap';
import { condCtx } from './bourseFlow';
import { testValue, type TestDesigne } from '../engine/skills';
import { tireLaCoque } from '../engine/shipCritical';
import { hasCondition, isOutOfAction, rentrerDansLaRencontre } from '../engine/conditions';
import { fateSaveOrDie } from '../engine/fortune';
import { coeurDeLaPartie, regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { libelleDeDifficulte, type Combatant, type Difficulty } from '../engine/types';
import { startCascade } from './cascade';
import { rollStep } from './rollSeam';
import { rollSansPilote } from './testSansFenetre';
import { humanControlled } from './netOwnership';
import { EMBARK_CHILD_NATURES } from '../engine/possession';
import { detruireLaPossession, perdreLeNavireDeCampagne } from './possessionsFlow';
import { appliquerAuNavire, navireVise } from './navireOps';
import { ecrireLePorteur } from './monde/combatants';
import type { CascadeStep } from './pendings/cascade';
import type { Get, Set } from './flowTypes';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { campDuJet, entreeDeJalon, type Designe, type EntreeDuJournal, type JalonDeFlux } from '../engine/journal';
import type { Applique } from '../engine/faits';

/** Libellé du Test de survie : la Compétence vient de `skills.json` (jamais bakée), sa difficulté de
 *  la policy `mer-naufrage-natation`. Lu par la rangée de jet et le document que l'hôte rédige. */
export const swimTestLabel = (diff: Difficulty): PlayerText =>
  t('step.sujetPrecision', { sujet: refLabel('skills', SUJET_NATATION.skill, undefined, catalogueDuProcessus()), precision: libelleDeDifficulte(diff, coeurDeLaPartie(catalogueDuProcessus())) });

// LDB 09 l.372-376
const SUJET_NATATION = { skill: { id: 'natation' }, characteristic: 'force' } as const;
const NATATION: TestDesigne = { skill: SUJET_NATATION.skill };

// LDB 18 l.344-346
export type IssueDuNaufrage =
  | { issue: 'inconscient' }
  | { issue: 'nage' | 'emporte'; test: { roll: number; target: number; sl: number; difficulty: Difficulty } };

/** Le document d'un naufrage (MDG 13 l.674) : ses FAITS, les noms vus gelés à l'écriture (`nomDe`), que l'hôte
 *  rédige. `rivage` : le lieu où les rescapés s'échouent, `null` sans carte. */
export interface DocumentDeNaufrage {
  genre: 'naufrage';
  navire: { nom: string };
  heros: ({ id: string; nom: string } & IssueDuNaufrage)[];
  rivage: { id: string; nom: string } | null;
}

/** Ce qu'un naufrage sait dès qu'il coule, porté jusqu'à sa clôture (`finishShipwreck`) : le navire, les héros hors
 *  d'état qui sombrent sans jet, et le rivage. */
interface NaufrageEnCours {
  navire: DocumentDeNaufrage['navire'];
  inconscients: string[];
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

/** LE TRAJET PERDU, au fleuve comme dans les airs : il s'efface, se dit par `jalon`, et les vivants gagnent à pied le lieu le
 *  plus proche (`shorePlace`). EER 014 l.109 */
export function cloreLeTrajetPerdu(get: Get, set: Set, jalon: (lieu: Designe | null) => JalonDeFlux): void {
  const lieu = shorePlace(get);
  set({ travelPlan: null });
  if (checkPartyWiped(get, set)) return;
  get().ecrireAuJournal([entreeDeJalon(jalon(lieu ? designeLeLieu(get().worldMap, lieu.id) : null))]);
  if (lieu) arriverAuLieu(get, set, lieu);
}

const NAUFRAGE = 'naufrage';

/** Le navire de campagne sombre : l'État Naufrage sur sa coque, à moins que l'Inondation ne l'y ait déjà posé.
 *  MDG 13 l.674 */
function sombrerAvecLeNavire(get: Get, set: Set): Applique {
  const coque = navireVise(get())?.coque;
  if (!coque || hasCondition(coque, NAUFRAGE, get().catalogue)) return [];
  return appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'condition', id: { id: NAUFRAGE }, value: 1 }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: t('wreck.title'),
  });
}

/** Les possessions qui accompagnent `proprietaires` sombrent avec le navire, leurs bêtes noyées : chacune quand le sort de son
 *  propriétaire est joué, pour qu'un lien de vie n'éprouve que les vivants ; celles qui le tiraient (`tireLaCoque`) n'étaient pas à
 *  son bord. MDG 13 l.674 ; ADE3 70 l.49 ; TOS 24 l.9 ; #6877 */
function coulerLesPossessions(get: Get, set: Set, proprietaires: readonly string[]): Applique {
  return get().possessions.filter((p) => !p.destroyed && p.location.kind === 'avec-son-proprietaire'
    && EMBARK_CHILD_NATURES.has(p.nature) && proprietaires.includes(p.ownerId)
    && !(p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, get().catalogue)))
    .flatMap((p) => detruireLaPossession(get, set, p.uid, { libelle: t('wreck.title') }, { genre: 'noyade' }));
}

// MDG 13 l.674
export function beginShipwreck(get: Get, set: Set, opts: { aboardIds?: string[] } = {}): void {
  const cat = get().catalogue;
  const vessel = get().vessel;
  const navire = { nom: vessel ? nomDuNavire(vessel, cat) : nomDe(garanti(get().travelPlan?.vehicle, get().travelPlan?.routeId, 'navire qui sombre')) };
  const diff = regle('mer-naufrage-natation', cat);
  const shore = shorePlace(get);
  const aboardSet = opts.aboardIds ? new Set(opts.aboardIds) : null;
  const isAboard = (h: Combatant) => (aboardSet ? aboardSet.has(h.id) : !h.dead);

  const pilotes = new Set<string>();
  const noyades: Applique = [];
  const swimmerIds: string[] = [];
  const inconscients: string[] = [];
  const party = get().party.map((h) => {
    if (!isAboard(h) || h.dead) return h;
    // LDB 18 l.344-346
    if (isOutOfAction({ ...h, outOfRencontre: false })) {
      inconscients.push(h.id);
      const noye = { ...h };
      fateSaveOrDie(noye, { genre: 'noyade' }, null, false, noyades, cat);
      return noye;
    }
    swimmerIds.push(h.id);
    if (humanControlled(get(), h)) pilotes.add(h.id);
    return h;
  });
  const stake = pilotes.size ? stakeRef('voyage', 'mer-naufrage-nage', undefined, cat) : undefined;

  // MDG 13 l.674 ; #6877
  const source = { libelle: t('wreck.title') };
  const opening: EntreeDuJournal[] = sombrerAvecLeNavire(get, set);
  if (vessel) opening.push(...perdreLeNavireDeCampagne(get, set, vessel, source));
  const enNage = new Set(stake ? swimmerIds : []);
  opening.push(...coulerLesPossessions(get, set, get().party.filter((h) => isAboard(h) && !enNage.has(h.id)).map((h) => h.id)));
  set({ party, travelPlan: null, travelRecap: null, worldMapOpen: false });
  get().ecrireAuJournal([entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }), ...opening, ...noyades]);

  const naufrage: NaufrageEnCours = { navire, inconscients, rivage: shore };
  if (!swimmerIds.length) { emitShipwreckLines(get, finishShipwreck(get, set, naufrage, [], diff)); return; }

  const swimmers = swimmerIds.map((id) => get().party.find((h) => h.id === id)!);

  // Repli AUCUN pilote humain à bord (IA/rafale/cadence auto) : résolution inline VISIBLE (patron
  // `corruptionFlow` — un pilote humain remonte en modale, sinon on résout et on journalise).
  if (!stake) {
    const lines: EntreeDuJournal[] = [];
    const nages: Nage[] = [];
    for (const h of swimmers) {
      // Aucune rangée nulle part sur ce chemin (repli sans pilote humain, aucune cascade démarrée) —
      // le journal est la SEULE surface.
      const value = testValue(h, SUJET_NATATION, undefined, cat);
      lines.push(...rollSansPilote(get, h, NATATION, value, diff, battleRng(), (tr) => {
        const suite: Applique = [{
          sorte: 'jet', camp: campDuJet(nomDe(h), { teste: NATATION, difficulte: diff }, tr), reussi: tr.success,
          contexte: { id: 'naufrage' },
        }];
        nages.push({ id: h.id, roll: tr.roll, target: tr.target, sl: tr.sl, success: tr.success });
        if (tr.success) rentrerDansLaRencontre(h); else fateSaveOrDie(h, { genre: 'noyade' }, null, false, suite, cat);
        return suite;
      }));
    }
    set({ party: [...get().party] });
    emitShipwreckLines(get, [...lines, ...finishShipwreck(get, set, naufrage, nages, diff)]);
    return;
  }

  // Cascade influençable : une étape de Natation par nageur conscient ; le socle tire celle du héros qu'aucun siège ne
  // pilote (`cascade.tirageSansSiege`). La clôture (dernière étape validée) exécute `finishShipwreck` —
  // `purpose:'test'` : aucun crochet dédié requis dans le store (générique, `dispatchCascadeDone`
  // n'a rien à router).
  const meta = { ...(shore ? { lieu: shore.id } : {}), navire: navire.nom, inconscients };
  const steps: CascadeStep[] = swimmers.map((h) => ({
    id: `shipwreck-${h.id}`, kind: 'naufrageNatation', actorId: h.id, icon: 'nautique/natation',
    label: t('step.natation'), rollLabel: refLabel('skills', SUJET_NATATION.skill, undefined, cat), difficulty: diff, teste: structuredClone(NATATION), // #2097
    ...rollStep({ actor: h, test: SUJET_NATATION, difficulty: diff }, cat),
    stake,
    result: null,
    meta,
  }));
  startCascade(get, set, { title: t('wreck.title'), icon: 'nautique/natation', purpose: 'test', steps });
}

/** Journalise (réellement, `get().ecrireAuJournal`) une liste de lignes accumulées AVANT qu'elles n'existent dans
 *  le journal (chemin inline/sans-nageur — le pilote CASCADE les fait vivre via le retour d'applier,
 *  poussées par `commitStep`). Petite brique pour ne pas dupliquer la boucle aux deux sites inline. */
function emitShipwreckLines(get: Get, lines: EntreeDuJournal[]): void {
  for (const l of lines) get().ecrireAuJournal(l);
}

/** Clôture commune (inline ET cascade) : rescapés = les nageurs dont le Test de Natation a réussi, échouage au
 *  rivage le plus proche (`arriverAuLieu`), document du naufrage (`DocumentDeNaufrage`, l'issue de chaque héros dans
 *  l'ordre du groupe), puis `checkPartyWiped`. Renvoie les lignes à journaliser par l'appelant (dans le BON ordre —
 *  cascade : via le retour d'applier ; inline : via `emitShipwreckLines`). */
function finishShipwreck(get: Get, set: Set, naufrage: NaufrageEnCours, nages: Nage[], difficulty: Difficulty): EntreeDuJournal[] {
  const shore = naufrage.rivage;
  const heros = get().party.flatMap((h): DocumentDeNaufrage['heros'] => {
    const nage = nages.find((n) => n.id === h.id);
    if (nage) return [{ id: h.id, nom: nomDe(h), issue: nage.success ? 'nage' : 'emporte', test: { roll: nage.roll, target: nage.target, sl: nage.sl, difficulty } }];
    return naufrage.inconscients.includes(h.id) ? [{ id: h.id, nom: nomDe(h), issue: 'inconscient' }] : [];
  });
  const rescapes = heros.filter((h) => h.issue === 'nage').map(({ id, nom }) => ({ id, nom }));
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
    // LDB 18 l.344-346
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
