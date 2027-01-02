/**
 * Banc du GROUPE en marche hors des routes, sous la règle `voyage-en-pleine-nature` : le départ de Hilda et de Karl, et le jour qu'ils
 * jouent, dés posés, jusqu'au camp du soir. DSLF 108 l.5 ; DSLF 116 l.5-13
 */
import { emptyScene } from './monde/sceneNeuve';
import { stacks } from '../engine/pionsDEtat';
import { expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { livreDeLaBete } from './betesDeFixture.testkit';
import { avanceEtapeCascade, poseSansEffet, type PoseDe } from './cascade.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { applyOps } from '../engine/ops';
import { campaignStart } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { StagePosting } from '../engine/postesDEtape';
import type { Combatant, QualityInstance, SkillInstance } from '../engine/types';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { carteEcrite, type MapRoute } from './worldMap';

export let banc: Banc;
export const get = () => banc.getState();
export const plan = () => garanti(get().travelPlan, 'travelPlan', 'voyage en cours');

/** Les postes de Hilda et de Karl ; d'office sans eux. */
export type Postes = Partial<Record<'h' | 'k', string | StagePosting>>;
export type Objet = { trappingId: string; spec?: string; qualities?: QualityInstance[] };
/** Hilda et Karl, chacun les `objets` au sac et le Savoir `savoir`, les Compétences `avancees` et les `talents` acquis, partent sur 120 km de `milieu` en pays du Moot, à cinq jours de marche, sous la pleine nature ou non (`actif`) et les `regles` de plus. */
export function partir(postes: Postes = {}, { actif = true, objets = [], savoir, avancees = [], talents = [], milieu = 'colline', regles = {}, ...route }: Partial<MapRoute> & { actif?: boolean; objets?: readonly Objet[]; savoir?: string; avancees?: readonly SkillInstance[]; talents?: readonly string[]; milieu?: string; regles?: Record<string, boolean> } = {}): void {
  const skills = [...avancees, ...(savoir ? [{ id: 'savoir', spec: savoir, characteristic: 'intelligence', advances: 1 } as SkillInstance] : [])];
  banc = ouvrirLeBanc({ catalogue: catalogueAvec(livreDeLaBete(), { regles: { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true, ...regles } }), desFixes: true });
  banc.setState({ party: ['h', 'k'].map((id) => combattantDeTest({ id, camp: 'groupe', label: id.toUpperCase(), skills, talents: talents.map((talentId) => ({ id: talentId, times: 1 })), items: objets.map((objet, i) => ({ ...itemFromTrappingById(objet.trappingId, idsDeTest)!, ...objet, uid: `objet-${id}-${i}` })) })), gameTime: campaignStart() });
  get().chargerLeProjet({
    scenes: [
      ...['scene-pa', 'scene-pb'].map((id) => ({ ...emptyScene(id, 24, 16), id, label: id })),
      { ...emptyScene('plateau', 24, 16), id: 'plateau', label: 'plateau', entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] } as never,
    ], entryId: 'scene-pa', projet: null,
    worldMap: carteEcrite({
      id: 'c', label: 'c', places: ['pa', 'pb'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id: `scene-${id}` } })),
      routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 120, modes: ['pied'], horsPiste: true, region: { id: 'pays-du-moot' }, ...route }],
      regions: [{ id: 'pays-du-moot', label: 'Pays du Moot', savoir: 'le-moot' }],
      decor: { poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: { maison: 'Banc de la pleine nature.' } },
    } as never),
  });
  banc.setState({ gameTime: campaignStart() });
  for (const [id, poste] of Object.entries(postes)) get().affecterAuRoleDeMarche(id as never, (typeof poste === 'string' ? { activityId: poste } : poste) as never);
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
}

/** Ce qu'un jour a joué : chaque étape, son id, sa table, le tirage de rencontre qu'elle est. */
export type Jouee = { id: string; kind: string; table?: string; tirage?: unknown; defaut?: string; difficultes?: unknown[]; porteurs?: string[]; options?: string[]; detail?: string };
export type AuPoste<T> = Partial<Record<'h' | 'k', T>>;
/** L'Activité de camp de chacun, celle par défaut sans lui, choisie pour chacun (`pourChacun`) dès qu'un la dit, et ses dés : au poste, au prix de la double journée, à l'éveil ; le défaut du camp ; la table de la cuisine. */
export type Soir = { camp?: AuPoste<string>; auCamp?: AuPoste<number>; prix?: AuPoste<number>; eveil?: AuPoste<number>; defautDuCamp?: number; cuisine?: number; pourChacun?: boolean };
/** Joue le jour courant : le d100 de chacun au poste (`postes`), tout autre Test à `d100`, sous le temps au dé `ciel` (la pluie), le dé du terrain à `duJour`, puis son camp. */
export function jouerLeJour(postes: AuPoste<number>, { d100 = 1, duJour = 1, ciel = 45, camp = {}, auCamp = {}, prix = {}, eveil = {}, defautDuCamp = 1, cuisine = 4, pourChacun = Object.keys(camp).length > 0 }: { d100?: number; duJour?: number; ciel?: number } & Soir = {}): Jouee[] {
  const jouees: Jouee[] = [];
  const poser: PoseDe = (etape, rangee) => {
    const table = etape.table?.tableId;
    const des = etape.id.startsWith('stage-postes-camp') ? auCamp : etape.kind === 'etapePosteEnBande' ? postes : etape.kind === 'etapeCampPrix' ? prix : etape.kind === 'etapeCampEpreuve' ? eveil : undefined;
    if (des) return des[rangee!.id as 'h' | 'k'] ?? 10;
    if (rangee || etape.target != null) return d100;
    if (etape.kind === 'etape-meteo') return ciel;
    if (table === 'defauts-du-camp') return defautDuCamp;
    if (table === 'echecs-critiques-en-cuisine') return cuisine;
    if (table?.startsWith('rencontre-en-pleine-nature')) return duJour;
    return table === 'rencontres-en-pays-decouvert' ? 8 : poseSansEffet(etape);
  };
  const index = (plan().stage?.index ?? -1) + 1;
  const enRoute = () => get().travelPlan !== null;
  for (let i = 0; i < 80 && (get().pendingCascade || (enRoute() && plan().stage?.index !== index)); i++) {
    const p = get().pendingCascade;
    const e = p?.participants[p.cursor];
    if (e) jouees.push({ id: e.id, kind: e.kind, table: e.table?.tableId, tirage: e.meta?.tirageDeRencontre, defaut: e.defaultChoice, difficultes: e.participants?.map((r) => r.difficulty), porteurs: e.participants?.map((r) => r.id), options: e.options?.flatMap((c) => (c.refus ? [] : [c.key])), detail: e.options?.[0].detail });
    if (p) avanceEtapeCascade(get, poser, (x) => (x.kind === 'choixDActiviteSupplementaire' ? camp[x.actorId as 'h' | 'k'] : x.kind === 'etapeCampConvenu' && pourChacun ? 'chacun' : undefined));
    else if (get().pendingRest) get().fenetreValider('repos');
    else banc.reprendreTout();
  }
  if (enRoute()) expect(plan().stage?.index, 'prémisse : l’Étape jouée').toBe(index);
  return jouees;
}
/** Qui est égaré, de Hilda et de Karl. */
export const egares = () => get().party.map((h) => JSON.stringify(h.activeEffects ?? []).includes('egare-hors-des-routes'));
export const resultat = (heros: string) => garanti(plan().stage?.results.find((r) => r.actorId === heros), heros, 'résultat du poste');

/** L'Activité de qui ne navigue pas. */
export const A_L_EAU = 'chercher-de-l-eau-en-pleine-nature';
export const [CAMPER, VEILLER, RECUPERER, CARTO] = ['camper', 'veiller', 'recuperer', 'cartographier'].map((id) => `${id}-en-pleine-nature`);
/** Nul ne fait rien au camp. */
export const RIEN = { h: 'renoncer', k: 'renoncer' };
/** Rend chacun des `heros` Exténué trois fois, de nuits hantées qui ne le délassent qu'au jour de repos. DSLF 113 l.45 */
export const hanter = (heros: readonly Combatant[], jeu: Pick<ReturnType<typeof get>, 'forgerUnId' | 'catalogue'>) => heros.forEach((h) => applyOps(h, [
  { op: 'condition', id: { id: 'extenue' }, value: 3 },
  { op: 'effetDurable', effet: 'nuits-hantees', sansEcheance: true, passive: [{ op: 'etatTenace', etat: { id: 'extenue' }, jusquAuJourDeRepos: true }] },
], { idNeuf: jeu.forgerUnId, auteurId: null, catalogue: jeu.catalogue, source: { kind: 'regleOptionnelle', id: 'voyage-en-pleine-nature' } }));
export const extenues = () => get().party.map((h) => stacks(h, 'extenue'));
/** Hilda navigue et cartographie de front. */
export const GUIDE = { activityId: 'naviguer', jumeau: { activityId: CARTO } };
/** Qui est égaré. */
export const [AUCUN, UN_CHACUN] = [[false, false], [true, true]];
