/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES, AU TOUR DE CAMPAGNE (MyEdO/game#8014) : la compagnie qu'un joueur tient joue
 * les mêmes bandes de navigation et leurs facteurs, la même hâte, le même événement dû, les mêmes vivres, cartes et Activités de
 * front que le groupe, son trajet allongé ou raccourci d'autant. Le camp du soir y est le même. DSLF 108 l.5 ; DSLF 113 l.5 ;
 * DSLF 116 l.5-13 ; DSLF 118 l.7-57 ; DSLF 119 l.29-55
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { espionnerLesEtapes, type EtapeRelevee } from '../bancDeLExpedition.testkit';
import { garanti } from '../lib/garanti';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { stacks } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import { prixListeDeLObjet, unitesDuTrapping } from '../engine/items/inventaire';
import { eauAssureeParmi } from '../engine/provisions';
import type { StagePosting } from '../engine/activities';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { X, XY, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour, rouvertAvec, sachant } from '../tourDeCampagneAuBanc.testkit';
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
const CARTO = 'cartographier-en-pleine-nature';
type Poste = string | StagePosting;
type Objet = { trappingId: string; spec?: string; qualities?: QualityInstance[] };
/** Ce que porte la compagnie après une étape : l'Exténué de chacun, l'eau, ses rations, sa carte, les DR de ses Activités. */
type Releve = { extenues: number[]; eau: boolean; rations: number; carte?: ItemInstance; drs: [string, string, number][] };
type Compagnie = { r: PartieAuGroupe; id: string; jouees: EtapeRelevee<Releve>[] };
/** La compagnie de Ga et de Gb, à la table d'un joueur, chacun à son poste, ses étapes relevées si `ecoute`, les `objets` au sac et le Savoir `savoir` acquis, en marche de X à Y sur `km` km de `milieu` en pays du Moot, hors des routes ou non. */
function enMarche([ga, gb]: readonly [Poste?, Poste?], { horsPiste = true, actif = true, ecoute = false, km = 160, milieu = 'colline', objets = [] as readonly Objet[], savoir = '' } = {}): Compagnie {
  const chemin = carteDuChemin(km);
  const carte = {
    ...chemin, decor: { poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: { maison: 'Banc de la pleine nature au tour.' } },
    regions: [{ id: 'pays-du-moot', label: 'Pays du Moot', savoir: 'le-moot', provenanceDuSavoir: { maison: 'Banc de la pleine nature au tour.' } }],
    routes: chemin.routes.map((x) => ({ ...x, region: { id: 'pays-du-moot' }, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true });
  const id = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, undefined);
  const equiper = (h: Combatant): Combatant => ({ ...(savoir ? sachant('savoir', savoir, 1)(h) : h), items: [...h.items ?? [], ...objets.map((objet, i) => ({ ...itemFromTrappingById(objet.trappingId, idsDeTest)!, ...objet, uid: `objet-${h.id}-${i}` }))] });
  const r = rouvertAvec(avecLesMouvements(o, { ga: 4, gb: 4 }, {}, ['ga', 'gb'], JEU_D_UN_JOUR), equiper, JEU_D_UN_JOUR);
  const s = r.partie.etat();
  for (const [h, poste] of [['ga', ga], ['gb', gb]] as const) if (poste) s.affecterAuRoleDeMarche(h as never, (typeof poste === 'string' ? { activityId: poste } : poste) as never);
  expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
  s.poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', 1: 'Anna' }, presence: { 1: 'present' } });
  s.affecterLaCompagnieAuSiege(id, 1);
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
const trajet = ({ r, id }: Compagnie) => r.partie.etat().tourDeCampagne!.trajets[id]!;
/** Ce que porte la compagnie au bilan de son Étape. */
const auBilan = ({ jouees }: Compagnie) => garanti(jouees.find((j) => j.kind === 'etapeBilan'), 'etapeBilan', 'bilan de l’Étape').releve;
const membres = ({ r, id }: Compagnie) => effectifDeLaCompagnie(r.partie.etat() as Jeu, id);
type AuPoste<T> = Partial<Record<string, T>>;
/** Une étape du tour : son id, son genre, l'option par défaut, les Difficultés de ses rangées. */
type Jouee = { id: string; kind: string; defaut?: string; difficultes?: unknown[]; porteurs?: string[] };
/** Le DR de l'Activité `activite` au bilan de l'Étape. */
const drDe = (c: Compagnie, activite: string) => auBilan(c).drs.find((d) => d[1] === activite)?.[2];
/** Résout un tour d'un jour, le d100 de Ga et de Gb au poste, tout autre Test à 1, sous le temps au dé `ciel` (la pluie), le dé du terrain à `duJour`,
 *  puis leur camp : l'Activité de chacun, celle par défaut sans lui, ses dés au poste, au prix de la double journée, à l'éveil ; le défaut du camp. */
function jouerLeTour({ r }: Compagnie, des: AuPoste<number>, { duJour = 1, ciel = 45, camp = {}, auCamp = {}, prix = {}, eveil = {}, defautDuCamp = 1 }: { duJour?: number; ciel?: number; camp?: AuPoste<string>; auCamp?: AuPoste<number>; prix?: AuPoste<number>; eveil?: AuPoste<number>; defautDuCamp?: number } = {}): Jouee[] {
  const jouees = new Map<string, Jouee>();
  const noter = (e: CascadeStep) => jouees.set(e.id, { id: e.id, kind: e.kind, defaut: e.defaultChoice, difficultes: e.participants?.map((x) => x.difficulty) ?? [e.difficulty], porteurs: e.participants?.map((x) => x.id) });
  const poser: PoseDe = (etape, rangee) => {
    noter(etape);
    const table = etape.table?.tableId;
    const siens = etape.id.startsWith('stage-postes-camp') ? auCamp : etape.kind === 'etapePosteEnBande' ? des : etape.kind === 'etapeCampPrix' ? prix : etape.kind === 'etapeCampEpreuve' ? eveil : undefined;
    if (siens) return siens[rangee!.id] ?? 10;
    if (rangee || etape.target != null) return 1;
    if (etape.kind === 'etape-meteo') return ciel;
    if (table === 'defauts-du-camp') return defautDuCamp;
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
    expect(tirages()).toEqual([]);
    const lue = lireSave(JSON.stringify(snapshotSave(c.r.partie.etat(), '2026-12-30T00:00:00.000Z')), null, c.r.partie.etat().catalogue);
    expect(typeof lue === 'object' && lue?.data.tourDeCampagne?.trajets[c.id]).toMatchObject({ evenementDu: true, etapesDeMarche: 5 });
    jouerLeTour(c, {}, { duJour });
    expect([tirages(), trajet(c).evenementDu]).toEqual([['etape-evenement-du-etape-2', ...duTerrain], undefined]);
  });

  it.each([
    ['le dé du terrain est le seul tirage de rencontre du jour', true, ['route-peripetie-0-table']],
    ['une route tracée tire toujours celle de l’Étape', false, ['etape-rencontre']],
  ])('%s', (_, horsPiste, tirages) => {
    const c = enMarche(horsPiste ? ['naviguer', A_L_EAU] : [], { ecoute: true, horsPiste });
    jouerLeTour(c, { ga: 90, gb: 90 });
    expect(c.jouees.flatMap((e) => (e.meta.tirageDeRencontre === undefined ? [] : [e.meta.tirageDeRencontre]))).toEqual(tirages);
  });

  const CARTE = { trappingId: 'carte', spec: XY };
  it.each<[string, NonNullable<Parameters<typeof enMarche>[1]> & { ciel?: number }, number]>([
    ['la carte du trajet', { objets: [CARTE] }, 1], ['la carte de qualité', { objets: [CARTE, { ...CARTE, qualities: [{ id: 'raffine' }] }] }, 3],
    ['la carte trompeuse', { objets: [{ ...CARTE, qualities: [{ id: 'bacle' }] }] }, -1], ['l’habitué du pays', { savoir: 'le-moot' }, 3],
    ['le beau temps', { ciel: 15 }, 1], ['la forêt sous le beau temps', { ciel: 15, milieu: 'foret' }, -2], ['la pluie sans rien', {}, 0],
  ])('%s pèse sur la navigation', (_, { ciel, ...depart }, dr) => {
    const c = enMarche(['naviguer', A_L_EAU], { ...depart, ecoute: true });
    jouerLeTour(c, { ga: 30 }, { ciel });
    expect(drDe(c, 'naviguer')).toBe(dr);
  });

  it.each([
    ['cueillir-en-pleine-nature', 30, 0, 0], ['cueillir-en-pleine-nature', 20, 1, 1], ['cueillir-en-pleine-nature', 1, 3, 3],
    ['chasser-en-pleine-nature', 30, 0, 0], ['chasser-en-pleine-nature', 20, 1, 2], ['chasser-en-pleine-nature', 1, 3, 6],
  ])('%s, au dé %i, %i DR : %i personnes nourries', (activite, de, dr, nourries) => {
    const c = enMarche(['naviguer', activite], { ecoute: true, milieu: activite.startsWith('cueillir') ? 'prairie' : 'colline', objets: [{ trappingId: 'canne-a-peche' }] });
    jouerLeTour(c, { gb: de });
    const avant = garanti(c.jouees.find((j) => j.kind === 'etapePosteEnBande'), 'postes', 'bande des postes').releve.rations;
    expect([drDe(c, activite), auBilan(c).rations - avant]).toEqual([dr, nourries]);
  });

  it.each([['à 1 DR au moins', 1, 144, ['raffine']], ['de justesse', 30, 72, []]] as const)('la carte tracée %s couvre sa route et vaut son prix', (_, de, prix, qualites) => {
    const c = enMarche(['naviguer', CARTO], { ecoute: true, km: 64 });
    jouerLeTour(c, { ga: 20, gb: 1 });
    jouerLeTour(c, { ga: 20, gb: de });
    const carte = garanti(c.jouees.map((j) => j.releve.carte).find((x) => x), 'carte', 'carte tracée');
    expect([carte.spec, prixListeDeLObjet(carte, undefined, c.r.partie.etat().catalogue), carte.qualities.map((q) => q.id)]).toEqual([XY, prix, qualites]);
  });

  const GUIDE = { activityId: 'naviguer', jumeau: { activityId: CARTO } };
  it.each<[string, Poste, [string, number][]]>([
    ['naviguer seul', 'naviguer', [['naviguer', 2]]], ['cartographier seul', CARTO, [[CARTO, 2]]],
    ['de front, chacune à −1 DR', GUIDE, [['naviguer', 1], [CARTO, 1]]],
  ])('%s', (_, poste, drs) => {
    const c = enMarche([poste, 'naviguer'], { ecoute: true });
    jouerLeTour(c, { ga: 10 });
    expect(auBilan(c).drs.filter((d) => d[0] === 'ga').map((d) => d.slice(1))).toEqual(drs);
  });

  it('une paire incompatible se refuse, le rôle inchangé', () => {
    const c = enMarche(['naviguer', A_L_EAU]);
    c.r.partie.etat().affecterAuRoleDeMarche('ga' as never, { activityId: 'naviguer', jumeau: { activityId: A_L_EAU } } as never);
    expect([c.r.partie.etat().refus?.raison, membres(c)[0].travelRole]).toEqual([{ motif: 'posteNonTenu', poste: { id: 'naviguer' } }, { activityId: 'naviguer' }]);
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
    const camp = jouerLeTour(enMarche(['naviguer', A_L_EAU], { objets: tente ? [{ trappingId: 'tente' }] : [] }), {}, { camp: { ga: 'renoncer', gb: CAMPER } }).find((j) => j.id.startsWith('stage-postes-camp'));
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
