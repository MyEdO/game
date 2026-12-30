/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES, AU TOUR DE CAMPAGNE (MyEdO/game#8014) : la compagnie qu'un joueur tient joue
 * les mêmes bandes de navigation, la même hâte et le même événement dû que le groupe, son trajet allongé ou raccourci d'autant.
 * DSLF 108 l.5 ; DSLF 118 l.11, l.23, l.46-50
 */
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { espionnerLesEtapes, type EtapeRelevee } from '../bancDeLExpedition.testkit';
import { garanti } from '../lib/garanti';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { stacks } from '../engine/conditions';
import { eauAssureeParmi } from '../engine/provisions';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { X, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour } from '../tourDeCampagneAuBanc.testkit';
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
type Compagnie = { r: PartieAuGroupe; id: string; jouees: EtapeRelevee<{ extenues: number[]; eau: boolean }>[] };
/** La compagnie de Ga et de Gb, à la table d'un joueur, chacun à son poste, ses étapes relevées si `ecoute`, en marche de X à Y sur 160 km de collines hors des routes ou non. */
function enMarche([ga, gb]: readonly [string?, string?], { horsPiste = true, actif = true, ecoute = false } = {}): Compagnie {
  const chemin = carteDuChemin(160);
  const carte = {
    ...chemin, decor: { poses: [], traces: [], zones: [], milieu: { id: 'colline' }, provenanceDuMilieu: { maison: 'Banc de la pleine nature au tour.' } },
    routes: chemin.routes.map((x) => ({ ...x, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif, 'voyage-etapes': true });
  const id = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, undefined);
  const r = avecLesMouvements(o, { ga: 4, gb: 4 }, {}, ['ga', 'gb'], JEU_D_UN_JOUR);
  const s = r.partie.etat();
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
/** Résout un tour d'un jour, le d100 de Ga et de Gb au poste, tout autre Test à 1; le dé du terrain à `duJour`. */
function jouerLeTour({ r }: Compagnie, des: Partial<Record<string, number>>, duJour = 1): void {
  const poser: PoseDe = (etape, rangee) => {
    const table = etape.table?.tableId;
    if (etape.kind === 'etapePosteEnBande') return des[rangee!.id] ?? 10;
    if (rangee || etape.target != null) return 1;
    if (etape.kind === 'etape-meteo') return 15;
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
    expect(tirages()).toEqual(['etape-rencontre']);
    const lue = lireSave(JSON.stringify(snapshotSave(c.r.partie.etat(), '2026-12-30T00:00:00.000Z')), null, c.r.partie.etat().catalogue);
    expect(typeof lue === 'object' && lue?.data.tourDeCampagne?.trajets[c.id]).toMatchObject({ evenementDu: true, etapesDeMarche: 5 });
    jouerLeTour(c, {}, duJour);
    expect([tirages(), trajet(c).evenementDu]).toEqual([['etape-evenement-du-etape-2', ...duTerrain], undefined]);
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
