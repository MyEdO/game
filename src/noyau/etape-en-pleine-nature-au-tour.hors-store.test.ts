/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES, AU TOUR DE CAMPAGNE (MyEdO/game#8014) : la compagnie qu'un joueur tient joue
 * les mêmes bandes de navigation, la même hâte et le même événement dû que le groupe, son trajet allongé ou raccourci d'autant.
 * Le camp du soir y est le même. DSLF 108 l.5 ; DSLF 116 l.5-7 ; DSLF 118 l.11, l.23, l.46-50 ; DSLF 119 l.29-55
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { espionnerLesEtapes, type EtapeRelevee } from '../bancDeLExpedition.testkit';
import { garanti } from '../lib/garanti';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { stacks } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { eauAssureeParmi } from '../engine/provisions';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { X, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour } from '../tourDeCampagneAuBanc.testkit';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { CascadeStep } from './pendings/cascade';
import { poseSansEffet, type PoseDe } from './cascade.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { initialNet, type Jeu } from './etat';
import { lireSave, snapshotSave } from './persistance/save';
import { JEU_D_UN_JOUR, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';
import type { WorldMap } from './worldMap';

poserLaBibliothequeDuTour();
beforeEach(() => { setDesFixes(true); onTestFinished(resetDesFixes); });

const A_L_EAU = 'chercher-de-l-eau-en-pleine-nature';
type Compagnie = { r: PartieAuGroupe; id: string; jouees: EtapeRelevee<{ extenues: number[]; eau: boolean }>[] };
/** La compagnie de Ga et de Gb, à la table d'un joueur, chacun à son poste, ses étapes relevées si `ecoute`, en marche de X à Y sur 160 km de collines hors des routes ou non. */
function enMarche([ga, gb]: readonly [string?, string?], { horsPiste = true, actif = true, ecoute = false, tente = false } = {}): Compagnie {
  const chemin = carteDuChemin(160);
  const carte = {
    ...chemin, decor: { poses: [], traces: [], zones: [], milieu: { id: 'colline' }, provenanceDuMilieu: { maison: 'Banc de la pleine nature au tour.' } },
    routes: chemin.routes.map((x) => ({ ...x, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true });
  const id = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, undefined);
  const r = avecLesMouvements(o, { ga: 4, gb: 4 }, {}, ['ga', 'gb'], JEU_D_UN_JOUR);
  const s = r.partie.etat();
  if (tente) for (const h of effectifDeLaCompagnie(s, id)) h.items = [...(h.items ?? []), { ...itemFromTrappingById('tente', idsDeTest)!, uid: `tente-${h.id}` }];
  if (ga) s.affecterAuRoleDeMarche('ga' as never, { activityId: ga as never });
  if (gb) s.affecterAuRoleDeMarche('gb' as never, { activityId: gb as never });
  expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
  s.poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, presence: { 1: 'present' } });
  s.affecterLaCompagnieAuSiege(id, 1);
  if (!ecoute) onTestFinished(() => r.partie.fermer());
  const jouees = !ecoute ? [] : espionnerLesEtapes(r, (jeu) => { const marcheurs = effectifDeLaCompagnie(jeu, id); return { extenues: marcheurs.map((h) => stacks(h, 'extenue')), eau: eauAssureeParmi(marcheurs) }; });
  return { r, id, jouees };
}
const trajet = ({ r, id }: Compagnie) => r.partie.etat().tourDeCampagne!.trajets[id]!;
/** Ce que porte la compagnie au bilan de son Étape. */
const auBilan = ({ jouees }: Compagnie) => garanti(jouees.find((j) => j.kind === 'etapeBilan'), 'etapeBilan', 'bilan de l’Étape').releve;
const membres = ({ r, id }: Compagnie) => effectifDeLaCompagnie(r.partie.etat() as Jeu, id);
type AuPoste<T> = Partial<Record<string, T>>;
/** Une étape du tour : son id, son genre, l'option par défaut, les Difficultés de ses rangées. */
type Jouee = { id: string; kind: string; defaut?: string; difficultes?: unknown[]; porteurs?: string[] };
/** Résout un tour d'un jour, le d100 de Ga et de Gb au poste, tout autre Test à 1, le dé du terrain à `duJour`, puis leur camp : l'Activité de
 *  chacun, celle par défaut sans lui, ses dés au poste, au prix de la double journée, à l'éveil. */
function jouerLeTour({ r }: Compagnie, des: AuPoste<number>, { duJour = 1, camp = {}, auCamp = {}, prix = {}, eveil = {} }: { duJour?: number; camp?: AuPoste<string>; auCamp?: AuPoste<number>; prix?: AuPoste<number>; eveil?: AuPoste<number> } = {}): Jouee[] {
  const jouees = new Map<string, Jouee>();
  const noter = (e: CascadeStep) => jouees.set(e.id, { id: e.id, kind: e.kind, defaut: e.defaultChoice, difficultes: e.participants?.map((x) => x.difficulty) ?? [e.difficulty], porteurs: e.participants?.map((x) => x.id) });
  const poser: PoseDe = (etape, rangee) => {
    noter(etape);
    const table = etape.table?.tableId;
    const siens = etape.id.startsWith('stage-postes-camp') ? auCamp : etape.kind === 'etapePosteEnBande' ? des : etape.kind === 'etapeCampPrix' ? prix : etape.kind === 'etapeCampEpreuve' ? eveil : undefined;
    if (siens) return siens[rangee!.id] ?? 10;
    if (rangee || etape.target != null) return 1;
    if (etape.kind === 'etape-meteo') return 15;
    if (table?.startsWith('rencontre-en-pleine-nature')) return duJour;
    return poseSansEffet(etape);
  };
  resoudreAuSiege(r);
  draineLeTour(r, 200, poser, (etape) => {
    if (etape.kind !== 'choixDActiviteSupplementaire') return undefined;
    noter(etape);
    return camp[etape.actorId!];
  });
  return [...jouees.values()];
}
/** Nul ne fait rien au camp. */
const RIEN = { ga: 'renoncer', gb: 'renoncer' };
const egares = (c: Compagnie) => membres(c).map((h) => JSON.stringify(h.activeEffects ?? []).includes('egare-hors-des-routes'));

describe('la compagnie du tour navigue hors des routes', () => {
  it.each([
    ['+3', 1, -1, undefined, false], ['+2', 10, 0, undefined, false], ['−0', 35, 1, true, false], ['−3', 65, 1, true, true],
  ] as const)('%s DR change son trajet d’autant d’Étapes et de jours de marche', (_, de, ecart, evenement, egare) => {
    const c = enMarche(['naviguer', A_L_EAU]);
    jouerLeTour(c, { ga: de });
    const { etapes, etapesDeMarche, heures, evenementDu } = trajet(c);
    expect([etapesDeMarche, etapes, heures, evenementDu, egares(c)]).toEqual([5, 5 + ecart, 8 * (5 + ecart), evenement, [egare, egare]]);
  });

  it('de deux navigateurs, la meilleure issue vaut seule', () => {
    const c = enMarche(['naviguer', 'naviguer']);
    jouerLeTour(c, { ga: 65, gb: 1 });
    expect([trajet(c).etapes, trajet(c).evenementDu]).toEqual([4, undefined]);
  });

  it('nul à la boussole, en route ni au camp, vaut le pire, une fois', () => {
    const c = enMarche([A_L_EAU, A_L_EAU]);
    jouerLeTour(c, {}, { camp: RIEN });
    expect([trajet(c).etapes, trajet(c).evenementDu, egares(c)]).toEqual([6, true, [true, true]]);
  });

  it.each([[1, []], [8, ['route-peripetie-0-table']]])('l’événement dû se relit et se tire le lendemain, en plus du dé du jour à %i', (duJour, duTerrain) => {
    const c = enMarche(['naviguer', A_L_EAU], { ecoute: true });
    const tirages = () => c.jouees.splice(0).flatMap((e) => (e.kind === 'rencontreDeVoyage' ? [e.meta.tirageDeRencontre] : []));
    jouerLeTour(c, { ga: 35 });
    expect(tirages()).toEqual(['etape-rencontre']);
    const lue = lireSave(JSON.stringify(snapshotSave(c.r.partie.etat(), '2026-12-30T00:00:00.000Z')), null, c.r.partie.etat().catalogue);
    expect(typeof lue === 'object' && lue?.data.tourDeCampagne?.trajets[c.id]).toMatchObject({ evenementDu: true, etapesDeMarche: 5 });
    jouerLeTour(c, {}, { duJour });
    expect([tirages(), trajet(c).evenementDu]).toEqual([['etape-evenement-du-etape-2', ...duTerrain], undefined]);
  });

  it('la hâte de tous gagne une Étape, et l’un navigue le soir', () => {
    const c = enMarche(['hate', 'hate'], { ecoute: true });
    jouerLeTour(c, { ga: 1, gb: 1 });
    expect([trajet(c).etapes, trajet(c).evenementDu, auBilan(c).extenues]).toEqual([4, undefined, [0, 0]]);
  });

  it('la hâte d’un seul l’épuise sans rien gagner', () => {
    const c = enMarche(['hate', 'naviguer'], { ecoute: true });
    jouerLeTour(c, { ga: 90, gb: 10 });
    expect([trajet(c).etapes, auBilan(c).extenues]).toEqual([5, [1, 0]]);
  });

  it('l’eau trouvée abreuve la compagnie', () => {
    const c = enMarche(['naviguer', A_L_EAU], { ecoute: true });
    jouerLeTour(c, { gb: 1 });
    expect(auBilan(c).eau).toBe(true);
  });

  it('sur une route tracée, la règle ne change rien à son trajet, et nul ne campe', () => {
    const releves = [true, false].map((actif) => {
      const c = enMarche([], { horsPiste: false, actif });
      jouerLeTour(c, {});
      const { etapes, etapesDeMarche, heures, postes } = trajet(c);
      return { etapes, etapesDeMarche, heures, postes };
    });
    expect(releves[0]).toEqual(releves[1]);
    expect(releves[0].etapesDeMarche).toBeUndefined();
  });
});

/** Rend chacun des `heros` Exténué trois fois, de nuits hantées qui ne le délassent qu'au jour de repos. DSLF 113 l.45 */
const hanter = (heros: readonly Combatant[], jeu: ReturnType<PartieAuGroupe['partie']['etat']>) => heros.forEach((h) => applyOps(h, [
  { op: 'condition', id: { id: 'extenue' }, value: 3 },
  { op: 'effetDurable', effet: 'nuits-hantees', sansEcheance: true, passive: [{ op: 'etatTenace', etat: { id: 'extenue' }, jusquAuJourDeRepos: true }] },
], { idNeuf: jeu.forgerUnId, auteurId: null, catalogue: jeu.catalogue, source: { kind: 'regleOptionnelle', id: 'voyage-en-pleine-nature' } }));

describe('la compagnie du tour campe, DSLF 116 l.5-7 ; DSLF 119', () => {
  const [CAMPER, VEILLER, RECUPERER] = ['camper', 'veiller', 'recuperer'].map((id) => `${id}-en-pleine-nature`);

  it('le défaut navigue si nul ne l’a fait, et campe', () => {
    const defauts = (postes: [string, string]) => jouerLeTour(enMarche(postes), {}).filter((j) => j.kind === 'choixDActiviteSupplementaire').map((j) => j.defaut).sort();
    expect(defauts(['naviguer', A_L_EAU])).toEqual([CAMPER, 'renoncer'].sort());
    expect(defauts([A_L_EAU, A_L_EAU])).toEqual([CAMPER, 'naviguer'].sort());
  });

  it('hâtés et sans boussole au camp, ils se perdent', () => {
    const c = enMarche(['hate', 'hate']);
    jouerLeTour(c, { ga: 1, gb: 1 }, { camp: RIEN });
    expect([trajet(c).etapes, trajet(c).evenementDu, egares(c)]).toEqual([5, true, [true, true]]);
  });

  it('la double journée se paie, qui se repose ne paie rien', () => {
    const c = enMarche(['naviguer', A_L_EAU], { ecoute: true });
    const prix = jouerLeTour(c, {}, { camp: { ga: CAMPER, gb: 'renoncer' }, prix: { ga: 90 } }).filter((j) => j.kind === 'etapeCampPrix');
    expect(prix.map((j) => [j.porteurs, j.difficultes])).toEqual([[['ga'], ['difficile']]]);
    expect(garanti(c.jouees.find((j) => j.kind === 'etapeCampPrix'), 'etapeCampPrix', 'prix du camp').releve.extenues).toEqual([1, 0]);
  });

  it.each([[10, 'intermediaire'], [11, 'accessible'], [65, 'complexe'], [100, 'complexe']] as const)('un camp à %i se dort à la Difficulté %s', (de, difficulte) => {
    const c = enMarche(['naviguer', A_L_EAU]);
    for (const h of membres(c)) h.wounds = { ...h.wounds, current: h.wounds.current - 2 };
    const nuit = jouerLeTour(c, {}, { camp: { ga: 'renoncer', gb: CAMPER }, auCamp: { gb: de } }).filter((j) => j.kind === 'recuperation');
    expect(nuit.flatMap((j) => j.difficultes)).toEqual([difficulte, difficulte]);
  });

  it.each([[false, 'intermediaire'], [true, 'accessible']])('sous une tente ou non (%s), le camp se monte à la Difficulté %s', (tente, difficulte) => {
    const camp = jouerLeTour(enMarche(['naviguer', A_L_EAU], { tente }), {}, { camp: { ga: 'renoncer', gb: CAMPER } }).find((j) => j.id.startsWith('stage-postes-camp'));
    expect(camp?.difficultes).toEqual([difficulte]);
  });

  it('un guetteur Exténué passe un Test de Force Mentale ; manqué, il s’endort', () => {
    const c = enMarche(['naviguer', A_L_EAU]);
    const veille = (eveil: number) => {
      const jouees = jouerLeTour(c, {}, { camp: { ga: VEILLER, gb: 'renoncer' }, prix: { ga: 90 }, eveil: { ga: eveil } });
      return [jouees.find((j) => j.kind === 'etapeCampEpreuve')?.difficultes, trajet(c).stage?.results.find((x) => x.activityId === VEILLER)?.success ?? false];
    };
    expect([veille(90), veille(1)]).toEqual([[['accessible'], false], [['accessible'], true]]);
  });

  it('un jour de repos retarde l’arrivée d’un jour, une fois', () => {
    const jours = (camp: AuPoste<string>) => {
      const c = enMarche(['naviguer', A_L_EAU]);
      jouerLeTour(c, {}, { camp });
      return trajet(c).arrivee / 1440;
    };
    const sans = jours(RIEN);
    expect([jours({ ga: RECUPERER, gb: 'renoncer' }) - sans, jours({ ga: RECUPERER, gb: RECUPERER }) - sans]).toEqual([1, 1]);
  });

  it('le jour de repos passé, qui récupère se délasse, l’autre non', () => {
    const c = enMarche(['naviguer', A_L_EAU]);
    hanter(membres(c), c.r.partie.etat());
    jouerLeTour(c, {}, { camp: { ga: RECUPERER, gb: 'renoncer' }, prix: { ga: 1 } });
    jouerLeTour(c, {}, { camp: RIEN });
    const [ga, gb] = membres(c).map((h) => stacks(h, 'extenue'));
    expect([ga, gb > 0]).toEqual([0, true]);
  });

  it('naviguer en route et au camp : +1 DR, et le jet du camp compte seul', () => {
    const c = enMarche(['naviguer', A_L_EAU]);
    jouerLeTour(c, { ga: 1 }, { camp: { ga: 'naviguer', gb: 'renoncer' }, auCamp: { ga: 65 } });
    expect([trajet(c).stage!.results.filter((x) => x.activityId === 'naviguer').map((x) => x.sl), trajet(c).etapes, egares(c)]).toEqual([[3, -2], 6, [false, false]]);
  });
});
