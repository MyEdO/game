/**
 * LES ÉVÉNEMENTS DE LA PLEINE NATURE AU TOUR DE CAMPAGNE (MyEdO/game#5701) : chaque tranche de marche hors des routes d'une
 * compagnie qu'un joueur tient ouvre le dé de son profil ; le jour perdu allonge son trajet, la bande qui l'attaque se bat
 * sur sa route puis quitte la partie. DSLF 113 l.5, l.18, l.27
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { DESTRIER, X, XY, Y, avecLesMouvements, carteDuChemin, lancerSur, parXY, poserLaBibliothequeDuTour } from '../tourDeCampagneAuBanc.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { apresLEmbuscade, partieDeLaRencontre, rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import type { RencontreDuTour } from './tourDeCampagne/etat';
import { JEU_D_UN_JOUR, faitsDuTour, ordonnerAuSiege, poser } from './tourDeCampagne.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { initialNet } from './etat';
import { partFaite } from '../engine/travel';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { WorldMap } from './worldMap';

poserLaBibliothequeDuTour();

const VIDE = catalogueDeTest({});
const table = (id: string) => idDeFixtureSousCatalogue('table', id, undefined, VIDE);
const profil = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);
const [BETES, RETARD] = [table('betes-de-fixture'), table('retard-de-fixture')];
const [AUX_BETES, AU_RETARD] = [profil('profil-aux-betes'), profil('profil-au-retard')];
const source = { book: 'deft-steps-light-fingers', page: 116 };
const maison = { maison: 'Banc de la pleine nature au tour.' };
const surLeGroupe = (op: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [op] } });

beforeAll(() => {
  const biblio = bibliothequeDeLHote();
  remplacerLaBibliotheque({
    ...biblio,
    'tables.json': [...BIBLIOTHEQUE['tables.json'] as readonly unknown[], ...([
      [BETES, { op: 'embuscadeDeRoute', surpris: false, bande: [{ id: DESTRIER, count: 1 }, { id: DESTRIER, count: 1, gabarits: [{ id: 'bete-territoriale' }] }] }], [RETARD, { op: 'jourDeRetard' }],
    ] as const).map(([id, op]) => ({
      type: 'tables', kind: 'tiree', id, label: id, source, die: { n: 1, sides: 10 }, nature: 'rencontre', stake: { key: { dataset: 'voyage', kind: 'rencontre-du-jour' } },
      entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 10, ops: [], consequence: surLeGroupe(op) }],
    }))],
    'profils-de-voyage.json': [...BIBLIOTHEQUE['profils-de-voyage.json'] as readonly unknown[], ...([[AUX_BETES, BETES], [AU_RETARD, RETARD]] as const).map(([id, t]) => ({
      type: 'profils-de-voyage', id, label: id, source, saisons: ['printemps'], modificateurs: [], kmParEtape: { rule: 'voyage-etapes-km-par-etape' }, etapesMax: 4,
      agresseurs: { id: 'agresseurs-des-routes' }, milieuxDesRoutes: ['route'], enPleineNature: { cadence: { die: { n: 1, sides: 10 }, seuil: 1 }, tables: [t] },
    }))],
  } as never);
});

/** Une compagnie de la Guilde, et une `seconde` à sa suite, tenues par un joueur ou par l'IA, elle seule à `'ia'`, en marche de X à Y à 4 km/h sur 40 km de lande sous le profil `p`. */
function enMarche(p: string, { horsPiste = true, pilotee = false, actif = true, seconde = false }: { horsPiste?: boolean; pilotee?: boolean; actif?: boolean; seconde?: boolean | 'ia' } = {}): { r: PartieAuGroupe; id: string } {
  const chemin = carteDuChemin(40);
  const carte = {
    ...chemin, regions: [{ id: 'lande', label: 'Lande', profilDeVoyage: { id: p }, provenanceDuProfilDeVoyage: maison }],
    routes: chemin.routes.map((x) => ({ ...x, region: { id: 'lande' }, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif });
  const id = poser(o, 'Guilde', 'ga', X, GUILDE, pilotee);
  const ids = [id, ...(seconde ? [poser(o, 'Guilde 2', 'gb', X, GUILDE, pilotee || seconde === 'ia')] : [])];
  const r = avecLesMouvements(o, { ga: 4, gb: 4 }, {}, seconde ? ['ga', 'gb'] : ['ga'], JEU_D_UN_JOUR);
  if (!pilotee) for (const c of seconde === 'ia' ? [id] : ids) expect(ordonnerAuSiege(r, c, parXY(Y)).issue).toBe('appliquee');
  return { r: seconde === 'ia' ? rouverteChangee(r, (data) => ({ ...data, tourDeCampagne: { ...data.tourDeCampagne!, ordres: { ...data.tourDeCampagne!.ordres, [ids[1]]: parXY(Y) } } }), JEU_D_UN_JOUR) : r, id };
}
/** Chaque compagnie d'`ids` au siège d'un joueur présent, du premier au dernier. */
function aLaTable(r: PartieAuGroupe, ids: readonly string[]): void {
  const sieges = ids.map((_, i) => `${i + 1}`);
  r.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: null, seatNames: { 0: 'Hôte', ...tableTotale(sieges, (i) => `Joueur ${i}`) }, presence: tableTotale(sieges, () => 'present' as const) });
  ids.forEach((id, i) => r.partie.etat().affecterLaCompagnieAuSiege(id, i + 1));
}
const trajet = (r: PartieAuGroupe, id: string) => r.partie.etat().tourDeCampagne!.trajets[id]!;
/** L'arrivée du trajet, le tour joué jusqu'à sa clôture, et la part de route qu'il a faite alors. */
function apresLeTour(options: Parameters<typeof enMarche>[1]): [number, number] {
  const { r, id } = enMarche(AU_RETARD, options);
  try {
    resoudreAuSiege(r);
    draineLeTour(r);
    return [trajet(r, id).arrivee, Math.round(100 * partFaite(trajet(r, id), r.partie.etat().gameTime))];
  } finally { r.partie.fermer(); }
}

describe('le dé de la pleine nature au tour', () => {
  it('à la fin d’une tranche de marche hors des routes, le jour perdu recule l’arrivée d’un jour, sans rendre le chemin fait', () => {
    const [arrivee, part] = apresLeTour({ actif: false });
    expect(part).toBe(40);
    expect(apresLeTour({})).toEqual([arrivee + 1440, part]);
  });

  it('deux compagnies dont la tranche finit à la même minute ont chacune leur dé, à sa fenêtre', () => {
    const { r, id } = enMarche(AU_RETARD, { seconde: true });
    try {
      const [un, deux] = Object.keys(r.partie.etat().tourDeCampagne!.ordres);
      expect([un, deux]).toContain(id);
      aLaTable(r, [un, deux]);
      resoudreAuSiege(r);
      draineLeTour(r);
      const [arrivee] = apresLeTour({});
      expect([un, deux].map((c) => trajet(r, c).arrivee)).toEqual([arrivee, arrivee]);
    } finally { r.partie.fermer(); }
  });

  it.each([['sur une route tracée', { horsPiste: false }], ['pour une compagnie que l’IA pilote', { pilotee: true }]])('ne tombe pas %s', (_, options) => {
    expect(apresLeTour(options)).toEqual(apresLeTour({ ...options, actif: false }));
  });
});

describe('la bande qui attaque au tour', () => {
  it('sans joueur à l’écran, l’escarmouche se résume et les assaillants quittent la partie', () => {
    const { r, id } = enMarche(AUX_BETES);
    try {
      resoudreAuSiege(r);
      const s = r.partie.etat();
      expect(faitsDuTour(r)).toEqual(expect.arrayContaining([expect.objectContaining({ genre: 'rencontre', idDeRoute: XY, camps: [[expect.anything()], [expect.objectContaining({ id })]] }), expect.objectContaining({ genre: 'issue' })]));
      expect([s.compagnies.filter((c) => c.garde), s.tourDeCampagne!.rencontres]).toEqual([[], []]);
    } finally { r.partie.fermer(); }
  });

  it.each([['de l’IA, sans bande à elle, la défend', 'ia', (un: string, deux: string) => [[[un, deux], [expect.any(String)]]]],
    ['que sa propre bande attaque s’en défend seule', true, (un: string, deux: string) => [[[un], [expect.any(String)]], [[expect.any(String)], [deux]]]]] as const)('une compagnie de la faction de sa proie, au même pas, %s (MyEdO/game#5210)', (_cas, seconde, camps) => {
    const { r, id } = enMarche(AUX_BETES, { seconde });
    try {
      const deux = Object.keys(r.partie.etat().tourDeCampagne!.ordres).find((c) => c !== id)!;
      aLaTable(r, [id]);
      resoudreAuSiege(r);
      draineLeTour(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres.map((x) => ('camps' in x ? x.camps : []))).toEqual(camps(id, deux));
    } finally { r.partie.fermer(); }
  });

  it('battue la première, elle reste nommée par sa rencontre que d’autres camps se disputent, et la sauvegarde se relit (MyEdO/game#5210)', () => {
    const { r, id } = enMarche(AUX_BETES, { seconde: 'ia' });
    try {
      aLaTable(r, [id]);
      resoudreAuSiege(r);
      draineLeTour(r);
      const s = r.partie.etat();
      const [rencontre] = s.tourDeCampagne!.rencontres;
      const [[un, deux], bande] = garanti('camps' in rencontre ? rencontre.camps : undefined, id, 'camps');
      const relue = (reste: object) => typeof lireSave(JSON.stringify(snapshotSave({ ...s, tourDeCampagne: { ...s.tourDeCampagne!, rencontres: [{ ...rencontre, camps: [[un], [deux]], ...reste } as never] } }, '2026-12-30T00:00:00.000Z')), null, s.catalogue);
      expect([relue({ vaincus: [bande], auxPrises: true }), relue({})]).toEqual(['object', 'string']);
    } finally { r.partie.fermer(); }
  });

  it('devant le joueur qui tient la compagnie, elle attend le combat sur sa route, se sauve et se relit, puis quitte la partie', () => {
    const { r, id } = enMarche(AUX_BETES);
    try {
      aLaTable(r, [id]);
      resoudreAuSiege(r);
      draineLeTour(r);
      const s = r.partie.etat();
      const [assaillants] = s.compagnies.filter((c) => c.garde);
      expect([assaillants.position, assaillants.reserve.map(({ heros }) => [heros.creatureId, !!heros.traits?.some((x) => x.id === 'territorial')])]).toEqual([null, [[DESTRIER, true], [DESTRIER, false]]]);
      expect(s.tourDeCampagne!.rencontres).toEqual([expect.objectContaining({ route: XY, camps: [[id], [assaillants.id]] })]);
      const save = snapshotSave(s, '2026-12-03T00:00:00.000Z');
      expect(typeof lireSave(JSON.stringify(save), null, s.catalogue), 'la sauvegarde se relit').toBe('object');
      expect(partieDeLaRencontre(save).tirage).toBeDefined();
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(s, 'victoire'))).issue).toBe('appliquee');
      expect(r.partie.etat().compagnies.filter((c) => c.garde)).toEqual([]);
      expect(r.partie.etat().compagnies.map((c) => c.id)).toContain(id);
    } finally { r.partie.fermer(); }
  });

  it.each(['victoire', 'defaite'] as const)('sans lieu à tenir ni bourse à prendre, elle ne laisse aucune embuscade derrière elle, à la %s', (issue) => {
    const { r, id } = enMarche(AUX_BETES);
    try {
      aLaTable(r, [id]);
      resoudreAuSiege(r);
      draineLeTour(r);
      r.partie.etat().poserLeReseau(initialNet());
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const suivi = () => { const { compagnies, journal, possessions } = get(); return { compagnies, journal, possessions }; };
      const avant = suivi();
      const { route, camps: [nous, eux] } = get().tourDeCampagne!.rencontres[0] as Extract<RencontreDuTour, { camps: unknown }> & { route: string };
      apresLEmbuscade(get, set, route, issue === 'victoire' ? { vainqueurs: nous, vaincus: eux } : { vainqueurs: eux, vaincus: nous });
      expect(suivi()).toEqual(avant);
    } finally { r.partie.fermer(); }
  });
});
