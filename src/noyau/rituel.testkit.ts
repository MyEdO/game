/** Les gestes et les scènes communs aux essais de Rituel (`noyau/rituelFlow.ts`). VDM 12 l.3-35 */
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';
import { poserLEtat } from '../engine/poseDesEtats';
import { COND } from '../engine/etatsNommes';
import { expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet, naitreDOffice } from './cascade.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { buildEncounter } from './monde/encounterAuthoring';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { refusDuRituel } from './rituelFlow';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import type { CascadeStep } from './pendings/cascade';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

export const RITUEL = 'impregner-un-baton';
export const ACTIVITE = 'accomplir-un-rituel';
export const REGLE = 'magie-vdm-incantation';
export const NI_PLEIN = 35;
export const NI_ACTIVITE = 18;
/** Un d100 réussi, sans double, et le DR qu'il donne à la Focalisation du lanceur. */
export const REUSSI = 5;
export const DR = 7;
/** Les Rounds de Focalisation qui atteignent chaque NI. */
export const ROUNDS_ACTIVITE = Math.ceil(NI_ACTIVITE / DR);
export const ROUNDS_PLEINS = Math.ceil(NI_PLEIN / DR);
export const MANQUE = 97;

/** Un pré, le départ du groupe et une rencontre de trois mutants. */
const lePre = () => {
  const { encounter, entities } = buildEncounter({ id: 'enc-mutants', enemies: [[16, 11], [18, 12], [17, 13]].map(([x, y]) => ({ creature: { id: 'mutant' }, pos: { x: x!, y: y! } })) });
  return { ...emptyScene('test-fixture', 22, 16), entities: [{ id: 'start', kind: 'heroStart' as const, pos: { x: 6, y: 10 } }, ...entities], encounters: [encounter] };
};

/** Un sorcier des Domaines `domaines`, le Rituel appris et son composant porté, au groupe d'un banc aux dés posés. */
export function ouvrir(o: { vdm?: boolean; interlude?: boolean; domaines?: string[]; sorts?: string[]; objets?: string[] } = {}): { banc: Banc; id: string } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  h.characteristics = { ...h.characteristics, intelligence: 60, 'force-mentale': 60 };
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'),
    ...(o.domaines ?? ['feu']).map((spec) => ({ id: 'focalisation', spec, characteristic: 'force-mentale' as const, advances: 35 })),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 },
  ];
  h.talents = [...h.talents, ...(o.domaines ?? ['feu']).map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 }))];
  h.spells = o.sorts ?? [RITUEL];
  poserLInventaire(h, [...h.items ?? [], ...(o.objets ?? ['baton-de-combat']).map((x) => ({ ...garanti(itemFromTrappingById(x, idsDeTest), x, 'objet'), ...(x === 'grimoire' ? { sortsEcrits: [RITUEL] } : {}) }))]);
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [h] } });
  reglerLaPartie(REGLE, o.vdm === true);
  banc.actions.lancerLaScene(lePre());
  naitreDOffice(banc.getState);
  if (o.interlude !== false) {
    banc.actions.ouvrirLInterlude(3);
    draineCascade(banc.getState, 200, poseSansEffet);
  }
  banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, fortune: 2, resolve: 1 })) }));
  return { banc, id: h.id };
}

export const heros = (b: Banc) => b.getState().party[0]!;
export const objets = (b: Banc, id: string) => heros(b).items!.filter((i) => i.trappingId === id);
export const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
export const activites = (b: Banc) => b.getState().interlude!.perHero[heros(b).id]!.left;
export const rituelAuJournal = (b: Banc) => b.getState().journal.filter((e) => e.sorte === 'incantation' && e.issue.genre === 'rituelEchoue').length;

/** Joue l'étape courante : `choix` si elle est à choix, le d100 `de` si elle est un jet. */
export const jouer = (b: Banc, choix?: string, de = REUSSI) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? de : undefined), () => choix);
export const surLeTour = (b: Banc) => expect(etape(b)?.kind).toBe('tourDuRituel');

/** Paie le sacrifice en Chance : la boucle s'ouvre. */
export const payer = (b: Banc, choix = 'chance') => { expect(etape(b)?.kind).toBe('choixDeclenche'); jouer(b, choix); };
/** Focalise un Round au d100 `de`, jusqu'au tour suivant. */
export const focaliser = (b: Banc, de = REUSSI) => { surLeTour(b); jouer(b, 'focaliser'); expect(etape(b)?.kind).toBe('focalisation'); jouer(b, undefined, de); };
export const focaliserN = (b: Banc, rounds: number) => { for (let i = 0; i < rounds; i++) focaliser(b); };
/** Incante au d100 `de`, le dé du lieu tombé d'abord s'il en attend un, puis draine ce que l'Incantation ouvre. VDM 87 l.63 */
export const incanter = (b: Banc, de = REUSSI, sort = RITUEL) => {
  surLeTour(b);
  jouer(b, 'incanter');
  if (etape(b)?.kind === 'deDuLieuAuLancement') avanceEtapeCascade(b.getState);
  expect(incantationEnCours(b.getState())?.spellId).toBe(sort);
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
};

/** Ce qui met le lanceur hors d'état, et le motif dont l'interlude lui refuse alors l'Activité. */
export const HORS_D_ETAT: [string, (b: Banc) => void, string][] = [
  ['Inconscient', (b) => { poserLEtat(heros(b), COND.inconscient, 1, b.getState().catalogue, { auteur: null }); }, 'unableToAct'],
  ['mort', (b) => { heros(b).dead = true; }, 'choixFerme'],
];

/** Focalise un Round en Critique, l'Incantation Imparfaite de ce Round tirée à « Propos ésotériques » : l'Incantation est
 *  bloquée 1d10 Rounds. LDB 46 l.56-57, l.139 */
export const focaliserEnPerdantLesMots = (b: Banc, mineure: number, majeure: number) => {
  focaliser(b, 11);
  const tables: string[] = [];
  while (etape(b) && etape(b)!.kind !== 'tourDuRituel') {
    const { kind } = etape(b)!;
    const de = kind !== 'tableDIncantationImparfaite' ? undefined : tables.includes(kind) ? majeure : mineure;
    tables.push(kind);
    avanceEtapeCascade(b.getState, () => de);
  }
  surLeTour(b);
  return tables;
};
export const offre = (b: Banc, cle: string) => etape(b)!.options!.find((x) => x.key === cle)!;

export const PIERRE = 'creer-une-pierre-de-pouvoir';
export const JONCTION = { phenomena: [{ id: 'jonction-tellurique' }] };
export const sortDe = (b: Banc, id: string) => garanti(entreeDe('spells', id, b.getState().catalogue), id, 'Rituel');
/** Le groupe reçoit `n` membres doués de Seconde vue. */
export const avecApprentis = (b: Banc, n: number) => b.setState((s) => ({ party: [...s.party, ...Array.from({ length: n }, (_, i) => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `Apprenti ${i}`, seed: 2 + i });
  return { ...h, talents: [...h.talents, { talentId: 'seconde-vue', times: 1 }] };
})] }));
export const relire = (b: Banc): Banc => {
  const lue = lireSave(exporterLaSauvegarde(snapshotSave(b.getState(), '2026-12-22T00:00:00Z')), null, b.getState().catalogue);
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return ouvrirLeBanc({ graine: 13, desFixes: true, etat: chargerLaSave(lue, b.getState().catalogue).etat });
};

/** Un lanceur de `sort`, ses Domaines et Compétences ouverts, dans une scène hors interlude. */
export const lanceurDe = (sort: string, competences: [string, string][] = [], items: string[] = []) => {
  const ouvert = ouvrir({ sorts: [sort], interlude: false, objets: items });
  const domaine = sortDe(ouvert.banc, sort).ritual!.domains![0] ?? 'feu';
  heros(ouvert.banc).talents.push({ talentId: 'magie-des-arcanes', spec: domaine, times: 1 });
  heros(ouvert.banc).skills.push({ id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 35 }, ...competences.map(([id, spec]) => ({ id, spec, characteristic: 'intelligence' as const, advances: 30 })));
  return ouvert;
};
export const refus = (b: Banc, sort: string) => refusDuRituel(b.getState(), heros(b), sortDe(b, sort))?.motif;

/** Une scène où se tiennent les créatures `presentes`, à la distance dite. */
export const avecPresents = (b: Banc, ...presentes: [string, number][]) => {
  const scene = lePre();
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!, { x, y } = depart.pos;
  b.actions.lancerLaScene({ ...scene, entities: [depart, ...presentes.map(([id, d], i) => ({ id: `${id}-${i}`, kind: 'personnage', creature: { id }, label: id, pos: { x: x + d, y } }))] } as never);
  draineCascade(b.getState);
};

/** Un tombeau à l'est du groupe, derrière un mur percé d'une porte ouverte devant lui et d'une autre au nord-est, où se tiennent `presentes`, chacune à
 *  sa case. */
export const devantLeTombeau = (b: Banc, ...presentes: [string, number, number][]) => leTombeau(b, false, presentes);
/** Le même tombeau, ses deux portes fermées. */
export const devantLeTombeauClos = (b: Banc, ...presentes: [string, number, number][]) => leTombeau(b, true, presentes);

const leTombeau = (b: Banc, closed: boolean, presentes: [string, number, number][]) => {
  const scene = lePre(), { w, h } = scene.dimensions;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!;
  const piece = (id: string, x: number, largeur: number) => ({ id, label: id, presentation: 'interior', area: { kind: 'rect', x, y: 0, w: largeur, h } });
  b.actions.lancerLaScene({
    ...scene, encounters: [], effectZones: [piece('salle', 0, 8), piece('tombeau', 8, w - 8)],
    walls: Array.from({ length: h }, (_, y) => ({ x: 7, y, side: 'E', ...(y === 10 || y === 8 ? { door: true, closed } : {}) })),
    entities: [depart, ...presentes.map(([id, x, y], i) => ({ id: `${id}-${i}`, kind: 'personnage', creature: { id }, label: id, pos: { x, y } }))],
  } as never);
  draineCascade(b.getState);
};

export const invoquees = (b: Banc) => [...(b.getState().battle?.combatants ?? []).filter((c) => c.summon), ...b.getState().fichesDesPnj.map((f) => f.fiche).filter((c) => c.summon && !b.getState().battle?.combatants.some((x) => x.id === c.id))];
/** Mène le Rituel ouvert jusqu'à l'Incantation, au d100 `resiste` de chaque épreuve du Round. */
export const mener = (b: Banc, resiste = REUSSI) => {
  for (let n = 0; n < 60 && etape(b); n++) {
    const e = etape(b)!;
    if (e.kind !== 'tourDuRituel') { jouer(b, undefined, e.kind === 'focalisation' ? REUSSI : resiste); continue; }
    if (!e.options!.find((x) => x.key === 'incanter')?.refus && (heros(b).focus?.dr ?? 0) >= niDuTour(b)) return;
    jouer(b, 'focaliser');
  }
};
export const quitterLeCombat = (b: Banc) => { b.actions.fenetreFermer('victoire'); draineCascade(b.getState); };
export const niDuTour = (b: Banc) => Number(/NI (?:de )?(\d+)/.exec(String(etape(b)!.label))![1]);
/** Draine, le Test opposé de contrôle au d100 `invocateur` contre `creature`. */
export const drainer = (b: Banc, invocateur: number, creature: number) => draineCascade(b.getState, 60, (e) => (e.target == null ? undefined : e.actorId === heros(b).id ? invocateur : creature));
