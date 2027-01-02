/**
 * Banc d'une COMPAGNIE du tour en marche hors des routes, sous la règle `voyage-en-pleine-nature` : le départ de Ga et de Gb, à la table
 * d'un joueur, et le tour d'un jour qu'ils jouent, dés posés, jusqu'au camp du soir. DSLF 108 l.5 ; DSLF 116 l.5-13
 */
import { stacks } from './engine/pionsDEtat';
import { expect, onTestFinished } from 'vitest';
import { espionnerLesEtapes, type EtapeRelevee } from './bancDeLExpedition.testkit';
import { garanti } from './lib/garanti';
import { unitesDuTrapping } from './engine/items/inventaire';
import { eauAssureeParmi } from './engine/provisions';
import type { StagePosting } from './engine/postesDEtape';
import type { Combatant, ItemInstance, QualityInstance, SkillInstance } from './engine/types';
import { GUILDE } from './engine/factionsDeTest.testkit';
import { rouverteChangee } from './hote/sauvegardes.testkit';
import { X, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, rouvertAvec, sachant } from './tourDeCampagneAuBanc.testkit';
import { draineLeTour, resoudreAuSiege } from './tourAuSiege.testkit';
import type { PartieAuGroupe } from './hote/partie';
import { idsDeTest } from './engine/idsDeTest.testkit';
import { itemFromTrappingById } from './engine/items/gabarit';
import type { CascadeStep } from './noyau/pendings/cascade';
import { poseSansEffet, type PoseDe } from './noyau/cascade.testkit';
import { effectifDeLaCompagnie } from './noyau/compagnies';
import { initialNet, type Jeu } from './noyau/etat';
import { JEU_D_UN_JOUR, ordonnerAuSiege, poserSous } from './noyau/tourDeCampagne.testkit';
import type { WorldMap } from './noyau/worldMap';

export const A_L_EAU = 'chercher-de-l-eau-en-pleine-nature';
export const CARTO = 'cartographier-en-pleine-nature';
export type Poste = string | StagePosting;
export type Objet = { trappingId: string; spec?: string; qualities?: QualityInstance[] };
/** Ce que porte la compagnie après une étape : l'Exténué de chacun, l'eau, ses rations, sa carte, les DR de ses Activités. */
export type Releve = { extenues: number[]; eau: boolean; rations: number; carte?: ItemInstance; drs: [string, string, number][] };
export type Compagnie = { r: PartieAuGroupe; id: string; jouees: EtapeRelevee<Releve>[] };
/** La compagnie de Ga et de Gb, à la table d'un joueur ou menée par l'IA (`pilotee`), chacun à son poste, ses étapes relevées si `ecoute`, sans ses rations de départ faute de `vivres`, les `objets` au sac et le Savoir `savoir`, les Compétences `avancees` et les `talents` acquis, en marche de X à Y sur `km` km de `milieu` en pays du Moot, hors des routes ou non. */
export function enMarche([ga, gb]: readonly [Poste?, Poste?], { horsPiste = true, actif = true, ecoute = false, vivres = true, km = 160, milieu = 'colline', objets = [] as readonly Objet[], savoir = '', avancees = [] as readonly SkillInstance[], talents = [] as readonly string[], pilotee = false } = {}): Compagnie {
  const chemin = carteDuChemin(km);
  const carte = {
    ...chemin, decor: { poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: { maison: 'Banc de la pleine nature au tour.' } },
    regions: [{ id: 'pays-du-moot', label: 'Pays du Moot', savoir: 'le-moot', provenanceDuSavoir: { maison: 'Banc de la pleine nature au tour.' } }],
    routes: chemin.routes.map((x) => ({ ...x, region: { id: 'pays-du-moot' }, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true });
  const id = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, undefined);
  const appris = (h: Combatant): Combatant => ({ ...h, skills: [...h.skills, ...avancees], talents: [...h.talents, ...talents.map((talentId) => ({ id: talentId, times: 1 }))] });
  const equiper = (h: Combatant): Combatant => ({ ...appris(savoir ? sachant('savoir', savoir, 1)(h) : h), items: [...(h.items ?? []).filter((i) => vivres || i.trappingId !== 'ration'), ...objets.map((objet, i) => ({ ...itemFromTrappingById(objet.trappingId, idsDeTest)!, ...objet, uid: `objet-${h.id}-${i}` }))] });
  const lancee = rouvertAvec(avecLesMouvements(o, { ga: 4, gb: 4 }, {}, ['ga', 'gb'], JEU_D_UN_JOUR), equiper, JEU_D_UN_JOUR);
  const s = lancee.partie.etat();
  for (const [h, poste] of [['ga', ga], ['gb', gb]] as const) if (poste) s.affecterAuRoleDeMarche(h as never, (typeof poste === 'string' ? { activityId: poste } : poste) as never);
  expect(ordonnerAuSiege(lancee, id, parXY(Y)).issue).toBe('appliquee');
  s.poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, presence: { 1: 'present' } });
  s.affecterLaCompagnieAuSiege(id, pilotee ? null : 1);
  const r = pilotee ? rouverteChangee(lancee, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === id ? { ...c, pilotage: { profil: 'conquerants', dernierTour: 0 } } : c)) }), JEU_D_UN_JOUR) : lancee;
  if (!ecoute) onTestFinished(() => r.partie.fermer());
  const releve = (jeu: Jeu): Releve => {
    const marcheurs = effectifDeLaCompagnie(jeu, id);
    return {
      extenues: marcheurs.map((h) => stacks(h, 'extenue')), eau: eauAssureeParmi(marcheurs), rations: unitesDuTrapping(marcheurs, 'ration'),
      carte: marcheurs.flatMap((h) => h.items ?? []).find((i) => i.trappingId === 'carte'),
      drs: (jeu.tourDeCampagne?.trajets[id]?.stage?.results ?? []).map((x) => [x.actorId, x.activityId, x.sl]),
    };
  };
  const jouees = ecoute ? espionnerLesEtapes(r, releve) : [];
  return { r, id, jouees };
}
export const trajet = ({ r, id }: Compagnie) => r.partie.etat().tourDeCampagne!.trajets[id]!;
/** Ce que porte la compagnie au bilan de son Étape. */
export const auBilan = ({ jouees }: Compagnie) => garanti(jouees.find((j) => j.kind === 'etapeBilan'), 'etapeBilan', 'bilan de l’Étape').releve;
export const membres = ({ r, id }: Compagnie) => effectifDeLaCompagnie(r.partie.etat() as Jeu, id);
export type AuPoste<T> = Partial<Record<string, T>>;
/** Une étape du tour : son id, son genre, l'option par défaut, les Difficultés de ses rangées, leurs porteurs, les options qu'elle offre, sa table. */
export type Jouee = { id: string; kind: string; defaut?: string; difficultes?: unknown[]; porteurs?: string[]; options?: string[]; detail?: string; table?: string };
/** Le DR de l'Activité `activite` au bilan de l'Étape. */
export const drDe = (c: Compagnie, activite: string) => auBilan(c).drs.find((d) => d[1] === activite)?.[2];
/** Résout un tour d'un jour, le d100 de Ga et de Gb au poste, tout autre Test à `d100`, sous le temps au dé `ciel` (la pluie), le dé du terrain à `duJour`,
 *  puis leur camp : l'Activité de chacun, celle par défaut sans lui, choisie pour chacun (`pourChacun`) dès qu'un la dit, ses dés au poste, au prix de la double journée, à l'éveil ; le défaut du camp ; la table de la cuisine. */
export function jouerLeTour({ r }: Compagnie, des: AuPoste<number>, { d100 = 1, duJour = 1, ciel = 45, camp = {}, auCamp = {}, prix = {}, eveil = {}, defautDuCamp = 1, cuisine = 4, pourChacun = Object.keys(camp).length > 0 }: { d100?: number; duJour?: number; ciel?: number; camp?: AuPoste<string>; auCamp?: AuPoste<number>; prix?: AuPoste<number>; eveil?: AuPoste<number>; defautDuCamp?: number; cuisine?: number; pourChacun?: boolean } = {}): Jouee[] {
  const jouees = new Map<string, Jouee>();
  const noter = (e: CascadeStep) => jouees.set(e.id, { id: e.id, kind: e.kind, defaut: e.defaultChoice, difficultes: e.participants?.map((x) => x.difficulty) ?? [e.difficulty], porteurs: e.participants?.map((x) => x.id), options: e.options?.flatMap((x) => (x.refus ? [] : [x.key])), detail: e.options?.[0].detail, table: e.table?.tableId });
  const poser: PoseDe = (etape, rangee) => {
    noter(etape);
    const table = etape.table?.tableId;
    const siens = etape.id.startsWith('stage-postes-camp') ? auCamp : etape.kind === 'etapePosteEnBande' ? des : etape.kind === 'etapeCampPrix' ? prix : etape.kind === 'etapeCampEpreuve' ? eveil : undefined;
    if (siens) return siens[rangee!.id] ?? 10;
    if (rangee || etape.target != null) return d100;
    if (etape.kind === 'etape-meteo') return ciel;
    if (table === 'defauts-du-camp') return defautDuCamp;
    if (table === 'echecs-critiques-en-cuisine') return cuisine;
    if (table?.startsWith('rencontre-en-pleine-nature')) return duJour;
    return poseSansEffet(etape);
  };
  resoudreAuSiege(r);
  draineLeTour(r, 200, poser, (etape) => {
    if (etape.kind !== 'choixDActiviteSupplementaire' && etape.kind !== 'etapeCampConvenu') return undefined;
    noter(etape);
    if (etape.kind === 'etapeCampConvenu') return pourChacun ? 'chacun' : undefined;
    return camp[etape.actorId!];
  });
  return [...jouees.values()];
}
/** Nul ne fait rien au camp. */
export const RIEN = { ga: 'renoncer', gb: 'renoncer' };
export const egares = (c: Compagnie) => membres(c).map((h) => JSON.stringify(h.activeEffects ?? []).includes('egare-hors-des-routes'));
