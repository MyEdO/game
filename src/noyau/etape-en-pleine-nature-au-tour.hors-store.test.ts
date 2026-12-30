/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES, AU TOUR DE CAMPAGNE (MyEdO/game#8014) : la compagnie qu'un joueur tient joue
 * les mêmes bandes de navigation et leurs facteurs, la même hâte, le même événement dû, les mêmes vivres, cartes et Activités de
 * front que le groupe, son trajet allongé ou raccourci d'autant. DSLF 108 l.5 ; DSLF 113 l.5 ; DSLF 116 l.13 ; DSLF 118 l.7-57
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { espionnerLesEtapes, type EtapeRelevee } from '../bancDeLExpedition.testkit';
import { garanti } from '../lib/garanti';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { setCadence } from '../engine/cadence';
import { stacks } from '../engine/conditions';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { prixListeDeLObjet, unitesDuTrapping } from '../engine/items/inventaire';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { eauAssureeParmi } from '../engine/provisions';
import type { StagePosting } from '../engine/activities';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { X, XY, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour, rouvertAvec, sachant } from '../tourDeCampagneAuBanc.testkit';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { PartieAuGroupe } from '../hote/partie';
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
/** Le DR de l'Activité `activite` au bilan de l'Étape. */
const drDe = (c: Compagnie, activite: string) => auBilan(c).drs.find((d) => d[1] === activite)?.[2];
/** Résout un tour d'un jour, le d100 de Ga et de Gb au poste, tout autre Test à 1, sous le temps au dé `ciel` (la pluie), le dé du terrain à `duJour`. */
function jouerLeTour({ r }: Compagnie, des: Partial<Record<string, number>>, duJour = 1, ciel = 45): void {
  const poser: PoseDe = (etape, rangee) => {
    const table = etape.table?.tableId;
    if (etape.kind === 'etapePosteEnBande') return des[rangee!.id] ?? 10;
    if (rangee || etape.target != null) return 1;
    if (etape.kind === 'etape-meteo') return ciel;
    if (table?.startsWith('rencontre-en-pleine-nature')) return duJour;
    return poseSansEffet(etape);
  };
  resoudreAuSiege(r);
  draineLeTour(r, 200, poser);
}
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

  it('nul à la boussole vaut le pire', () => {
    const c = enMarche([A_L_EAU, A_L_EAU]);
    jouerLeTour(c, {});
    expect([trajet(c).etapes, trajet(c).evenementDu, egares(c)]).toEqual([6, true, [true, true]]);
  });

  it.each([[1, []], [8, ['route-peripetie-0-table']]])('l’événement dû se relit et se tire le lendemain, en plus du dé du jour à %i', (duJour, duTerrain) => {
    const c = enMarche(['naviguer', A_L_EAU], { ecoute: true });
    const tirages = () => c.jouees.splice(0).flatMap((e) => (e.kind === 'rencontreDeVoyage' ? [e.meta.tirageDeRencontre] : []));
    jouerLeTour(c, { ga: 35 });
    expect(tirages()).toEqual([]);
    const lue = lireSave(JSON.stringify(snapshotSave(c.r.partie.etat(), '2026-12-30T00:00:00.000Z')), null, c.r.partie.etat().catalogue);
    expect(typeof lue === 'object' && lue?.data.tourDeCampagne?.trajets[c.id]).toMatchObject({ evenementDu: true, etapesDeMarche: 5 });
    jouerLeTour(c, {}, duJour);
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
    setCadence('manuel');
    jouerLeTour(c, { ga: 30 }, 1, ciel);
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

  it('la hâte de tous gagne une Étape', () => {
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

  it('sur une route tracée, la règle ne change rien à son trajet', () => {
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
