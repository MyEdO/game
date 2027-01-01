/** Jouer une campagne livrée comme un joueur : les gestes que partagent les suites de ses chapitres. */
import { expect, vi } from 'vitest';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { gelerLaConstante } from '../lib/gelerProfond';
import { memoParIdentite } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { campsPresents } from './blocs';
import { partyMoneyTotal } from './bourseFlow';
import { poserLaCampagne, poserLaCampagneLivree } from './campagne.testkit';
import type { BuiltinCampaign } from './campagneLivree';
import { campagneDuJeu } from './campagneLivree.testkit';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from './cascade.testkit';
import { MELEE } from './combatDeTest.testkit';
import { frapper } from './coupHorsBataille.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { reponsesDuNoeud } from './dialogue';
import { poserLeGroupe } from './marcheDuGroupe';
import { createHero, idsDeTest } from './moteur.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { finishCombatEnd } from './combat/victoire';
import { poserLesBlessures } from '../engine/characteristics';

let campagne: BuiltinCampaign;
/** Nomme la campagne que `lancer` ouvre, avant tout autre geste de la suite. */
export const jouerLaCampagne = (livree: BuiltinCampaign): void => { campagne = livree; };
export let banc: Banc;
export const get = () => banc.getState();

/** Un héros sans Sixième Sens, qui devance les filatures. */
export const heros = (label: string, seed: number, careerId: string, speciesId = 'humains-reiklander') => {
  const h = createHero({ idNeuf: idsDeTest, speciesId, careerId, label, seed });
  return { ...h, id: `h-${seed}`, talents: h.talents.filter((t) => t.talentId !== 'sixieme-sens') };
};
export const duo = (carriere = 'voleur') => [heros('Un', 1, carriere), heros('Deux', 2, 'soldat')];

/** La campagne lancée par une scène vide, `entree` restant sa première scène : une partie déjà avancée ne la rejoue pas. */
const parLeVestibule = memoParIdentite((livree: BuiltinCampaign) => {
  const vestibule = { ...emptyScene('vestibule', 2, 2), label: 'Vestibule' };
  const lancee = campagneDuJeu(livree);
  return { entree: lancee.startSceneId, lancee: gelerLaConstante({ ...lancee, scenes: [vestibule, ...lancee.scenes], startSceneId: vestibule.id }) };
});

/** La campagne lancée avec `membres`, puis, si l'une est dite, la scène `scene` et les drapeaux `flags` d'une partie déjà avancée. */
export function lancer(membres = duo(), scene?: string, flags: Record<string, boolean> = {}): void {
  banc = ouvrirLeBanc({ desFixes: false });
  get().fixerLeGroupe(membres);
  if (scene) {
    const { entree, lancee } = parLeVestibule(campagne);
    expect(poserLaCampagne(banc.getState, lancee)).toBeNull();
    get().poserLeDepart(entree);
  } else expect(poserLaCampagneLivree(banc.getState, campagne)).toBeNull();
  get().fenetreValider('ouverture');
  banc.setState({ flags: { ...get().flags, ...flags } });
  if (scene) get().quitterLaScene(scene);
  draineCascade(banc.getState);
}

export const aller = (x: number, y: number, z?: number) => {
  expect(poserLeGroupe(banc.getState, banc.setState, { x, y, z }), `case ${x},${y}`).toBe(true);
};
export const dialogue = () => get().dialogue?.dialogue.id;
export const offertes = () => reponsesDuNoeud(get()).map((r) => r.id as string);
/** Chaque Test en attente reçoit le dé suivant de `des`, le dernier valant pour la suite. */
export function jouerLesTests(...des: number[]): void {
  for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => des[Math.min(i, des.length - 1)] ?? 1);
}
/** Choisit la réponse `id` ; chaque Test qu'elle ouvre reçoit le dé suivant de `des`, le dernier valant pour la suite. */
export function repondre(id: string, ...des: number[]): void {
  expect(offertes(), `« ${dialogue()} › ${get().dialogue?.nodeId} »`).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
  jouerLesTests(...des);
  for (let i = 0; i < 3 && get().pendingLoot; i++) get().fenetreFermer('butin');
}
export const suivre = (...ids: string[]) => ids.forEach((id) => repondre(id));
export const parler = (id: string) => { get().interagirAvecLEntite(id); expect(get().dialogue, id).toBeTruthy(); };
export const agir = (id: string, action: string) => { const refus = get().refus; get().jouerAction(id, action); expect(get().refus, `${id} › ${action}`).toBe(refus); };

export const entite = (id: string) => get().scene!.entities.find((e) => e.id === id);
export const cachee = (id: string) => !!entite(id)?.combat?.hiddenUntilCombat;
export const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
export const objectifs = () => get().objectives.map((o) => o.id);
export const px = () => get().party.map((h) => h.xp ?? 0);
export const gagnes = (avant: number[]) => px().map((n, i) => n - avant[i]);
export const sous = () => toBrass(partyMoneyTotal(banc.getState));
/** Combien le groupe porte de `id`. */
export const portes = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
export const heureDuJour = () => Math.floor((get().gameTime / 60) % 24);

const MASSUE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };
/** `id` n'a plus que `current` Blessures. */
export const resteDeBlessures = (id: string, current: number) => poserLesBlessures(combattant(id), { ...combattant(id).wounds, current });
/** Les héros entrés dans la bataille : un duel n'en prend qu'un. */
const engages = () => get().party.filter((h) => get().battle!.combatants.some((c) => c.id === h.id));
/** Un coup décisif sur chacun de `ids`, renforts compris dès qu'ils entrent, et sur ce qui naît d'eux, puis les Rounds passent jusqu'à l'écran de la victoire. NDS 07 l.28 */
export function vaincre(...ids: string[]): void {
  naitreDOffice(banc.getState);
  lancerLeRoundDu(banc);
  const debout = new Set(ids);
  const presents = () => get().battle!.combatants.map((c) => c.id);
  const coupDecisif = (id: string) => { frapper(banc, combattant(engages().slice(-1)[0].id), combattant(id), [1, 99], MASSUE); draineCascade(banc.getState); vi.restoreAllMocks(); debout.delete(id); };
  const frapperLesEntres = () => {
    const avant = new Set(presents());
    [...debout].filter((id) => avant.has(id)).forEach(coupDecisif);
    presents().filter((id) => !avant.has(id)).forEach(coupDecisif);
  };
  frapperLesEntres();
  for (let round = 0; round < 15 && !get().battle!.over; round++) { franchirLeRound(banc, []); lancerLeRoundDu(banc); frapperLesEntres(); }
  expect([...debout], 'jamais entrés au combat').toEqual([]);
  expect(get().battle!.over?.groupe).toBe('victoire');
}
export const abattre = (...ids: string[]) => { vaincre(...ids); get().fenetreFermer('victoire'); };
/** Tous ceux que le groupe combat tombent, `dabord` les premiers. */
export const gagner = (...dabord: string[]) => abattre(...dabord, ...get().battle!.combatants.filter((c) => c.camp !== 'groupe' && !dabord.includes(c.id)).map((c) => c.id));
/** Le groupe tombe jusqu'au dernier, et l'écran de sa défaite se ferme. */
export function tomber(): void {
  naitreDOffice(banc.getState);
  for (const h of engages()) resteDeBlessures(h.id, 0);
  finishCombatEnd(banc.getState, banc.setState, { ...tableTotale(campsPresents(get().battle!), () => 'victoire' as const), groupe: 'defaite' });
  get().fenetreFermer('defaite');
  draineCascade(banc.getState);
}

/** Un pas sur place : ce qui attend l'arrivée du groupe s'ouvre. */
export const unPas = () => aller(get().partyPos.x, get().partyPos.y, get().partyPos.z);
/** Ferme la page ouverte, et celles que sa fin ouvre. */
export const ferme = () => { for (let i = 0; i < 6 && get().dialogue; i++) repondre('fin'); };
/** La dernière réponse de la page ouverte. */
export const derniere = () => repondre(offertes().slice(-1)[0]);
/** Les pages ouvertes se referment, chacune par sa dernière réponse. */
export const lire = () => { for (let i = 0; i < 16 && get().dialogue; i++) derniere(); };
/** Le groupe contre `id`, sur la première case libre qui le touche ; les pages que le chemin ouvre se referment. */
export function contre(id: string): void {
  const { pos: { x, y }, z } = garanti(entite(id), id, 'entité'), autour = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [-2, 0], [2, 0], [0, 2]];
  expect(autour.some(([dx, dy]) => poserLeGroupe(banc.getState, banc.setState, { x: x + dx, y: y + dy, z })), `contre ${id}`).toBe(true);
  draineCascade(banc.getState);
  ferme();
}
export const voir = (id: string) => { contre(id); parler(id); };
export const toucher = (id: string, action: string) => { contre(id); agir(id, action); };
/** Apprend au premier héros la Compétence `id` (`spec`), et le voilà à son Test. */
export const apprend = (id: string, spec?: string) => banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, { id, ...(spec ? { spec } : {}), characteristic: 'intelligence' as const, advances: 30 }] })) }));
export const passer = (heures: number) => { get().laisserPasserLeTemps(heures * 60); draineCascade(banc.getState); };
/** Le lendemain, à l'heure `heure`. */
export function sonner(heure: number): void {
  banc.setState({ gameTime: (Math.floor(get().gameTime / 1440) + 1) * 1440 + heure * 60 - 1 });
  passer(1 / 60);
}

export const passerLaNuit = () => { get().fenetreValider('repos'); draineCascade(banc.getState); };
/** Le groupe posé au lieu `lieu` de la carte. */
export const depuis = (lieu: string) => banc.setState(avecLaPosition(get(), { lieu: lieuDeTest(lieu) }));
/** Le trajet au fil de l'eau jusqu'à `lieu`, puis « Explorer » ; rend ses heures, ce qu'il a coûté et le couchage de chaque nuit. */
export function naviguer(route: string, lieu: string): { heures: number; sous: number; nuits: string[] } {
  const avant = { temps: get().gameTime, sous: sous() }, nuits: string[] = [];
  get().partirEnVoyage(route, 'barge-fluviale', { classeId: 'pont' });
  for (let i = 0; i < 12 && get().travelPlan; i++) {
    draineCascade(banc.getState);
    const nuit = get().pendingRest;
    if (!nuit) continue;
    nuits.push(nuit.perHero[get().party[0].id].lodging);
    get().fenetreValider('repos');
  }
  draineCascade(banc.getState);
  expect(positionDuGroupe(get())?.lieu, `arrivée à ${lieu}`).toBe(lieu);
  const r = { heures: Math.round((get().gameTime - avant.temps) / 60), sous: avant.sous - sous(), nuits };
  get().fenetreFermer('recitDeVoyage');
  get().fenetreFermer('ecranDuLieu');
  draineCascade(banc.getState);
  return r;
}
