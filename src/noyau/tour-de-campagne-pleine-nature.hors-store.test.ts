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
import { apresLEmbuscade, partieDeLaRencontre, rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import type { RencontreDuTour } from './tourDeCampagne/etat';
import { JEU_D_UN_JOUR, faitsDuTour, ordonnerAuSiege, poser } from './tourDeCampagne.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { initialNet } from './etat';
import { partFaite } from '../engine/travel';
import { toBrass } from '../engine/money';
import { bourseDeLaCompagnie } from './bourseFlow';
import { inscrireLaPossession } from './possessionsFlow';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { WorldMap } from './worldMap';

poserLaBibliothequeDuTour();

const VIDE = catalogueDeTest({});
const table = (id: string) => idDeFixtureSousCatalogue('table', id, undefined, VIDE);
const profil = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);
const [BETES, RETARD, BUTIN] = [table('betes-de-fixture'), table('retard-de-fixture'), table('butin-de-fixture')];
const [PORTE, EPREUVE, FAIM] = [table('porte-de-fixture'), table('epreuve-de-fixture'), table('faim-de-fixture')];
const [GUET, AU_GUET] = [table('guet-de-fixture'), profil('profil-au-guet')];
const [A_LA_PORTE, A_L_EPREUVE, A_LA_FAIM] = [profil('profil-a-la-porte'), profil('profil-a-l-epreuve'), profil('profil-a-la-faim')];
const [AUX_BETES, AU_RETARD, AU_BUTIN] = [profil('profil-aux-betes'), profil('profil-au-retard'), profil('profil-au-butin')];
const source = { book: 'deft-steps-light-fingers', page: 116 };
const maison = { maison: 'Banc de la pleine nature au tour.' };
const surLeGroupe = (op: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [op] } });
const assaut = { op: 'embuscadeDeRoute', surpris: false, bande: [{ id: DESTRIER, count: 1 }] };
const gain = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 100000 } }] } };
const auVainqueur = { op: 'aLaVictoireEnRoute', flow: gain };
const epreuve = { op: 'testEtenduEnRoute', par: 'groupe', characteristic: 'force', difficulty: 'tresFacile', label: 'Épreuve', drCible: 1, stake: { key: { dataset: 'flux', kind: 'test-etendu' } }, reussite: gain };

beforeAll(() => {
  const biblio = bibliothequeDeLHote();
  remplacerLaBibliotheque({
    ...biblio,
    'tables.json': [...BIBLIOTHEQUE['tables.json'] as readonly unknown[], ...([
      [BETES, { op: 'embuscadeDeRoute', surpris: false, bande: [{ id: DESTRIER, count: 1 }, { id: DESTRIER, count: 1, gabarits: [{ id: 'bete-territoriale' }] }] }], [RETARD, { op: 'jourDeRetard' }], [BUTIN, assaut, assaut, auVainqueur, auVainqueur],
      [PORTE, { op: 'enfoncerEnRoute', label: 'Porte', doorBE: 0, doorB: 1, reussite: gain }],
      [EPREUVE, epreuve], [GUET, assaut, { op: 'aLaVictoireEnRoute', flow: surLeGroupe(epreuve) }],
      [FAIM, { op: 'cederUneBete', taille: 'moyenne', sinon: { kind: 'sequence', etapes: [assaut, auVainqueur].map(surLeGroupe) } }, { op: 'jourDeRetard' }],
    ] as const).map(([id, ...ops]) => ({
      type: 'tables', kind: 'tiree', id, label: id, source, die: { n: 1, sides: 10 }, nature: 'rencontre', stake: { key: { dataset: 'voyage', kind: 'rencontre-du-jour' } },
      entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 10, ops: [], consequence: { kind: 'sequence', etapes: ops.map(surLeGroupe) } }],
    }))],
    'profils-de-voyage.json': [...BIBLIOTHEQUE['profils-de-voyage.json'] as readonly unknown[], ...([[AUX_BETES, BETES], [AU_RETARD, RETARD], [AU_BUTIN, BUTIN], [A_LA_PORTE, PORTE], [A_L_EPREUVE, EPREUVE], [A_LA_FAIM, FAIM], [AU_GUET, GUET]] as const).map(([id, t]) => ({
      type: 'profils-de-voyage', id, label: id, source, saisons: ['printemps'], modificateurs: [], kmParEtape: { rule: 'voyage-etapes-km-par-etape' }, etapesMax: 4,
      agresseurs: { id: 'agresseurs-des-routes' }, milieuxDesRoutes: ['route'], enPleineNature: { cadence: { die: { n: 1, sides: 10 }, seuil: 1 }, tables: [t] },
    }))],
  } as never);
});

/** Une compagnie de la Guilde, et une `seconde` à sa suite, tenue par un joueur ou par l'IA, en marche de X à Y à 4 km/h sur 40 km de lande sous le profil `p`. */
function enMarche(p: string, { horsPiste = true, pilotee = false, actif = true, seconde = false } = {}): { r: PartieAuGroupe; id: string } {
  const chemin = carteDuChemin(40);
  const carte = {
    ...chemin, regions: [{ id: 'lande', label: 'Lande', profilDeVoyage: { id: p }, provenanceDuProfilDeVoyage: maison }],
    routes: chemin.routes.map((x) => ({ ...x, region: { id: 'lande' }, ...(horsPiste ? { horsPiste: true } : {}) })),
  } as never as WorldMap;
  const o = lancerSur(carte, JEU_D_UN_JOUR, { 'voyage-en-pleine-nature': actif });
  const id = poser(o, 'Guilde', 'ga', X, GUILDE, pilotee);
  const ids = [id, ...(seconde ? [poser(o, 'Guilde 2', 'gb', X, GUILDE, pilotee)] : [])];
  const r = avecLesMouvements(o, { ga: 4, gb: 4 }, {}, seconde ? ['ga', 'gb'] : ['ga'], JEU_D_UN_JOUR);
  if (!pilotee) for (const c of ids) expect(ordonnerAuSiege(r, c, parXY(Y)).issue).toBe('appliquee');
  return { r, id };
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
      expect(faitsDuTour(r)).toEqual(expect.arrayContaining([expect.objectContaining({ genre: 'rencontre', idDeRoute: XY, camps: [[expect.objectContaining({ id })], [expect.anything()]] }), expect.objectContaining({ genre: 'issue' })]));
      expect([s.compagnies.filter((c) => c.garde), s.tourDeCampagne!.rencontres]).toEqual([[], []]);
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

  it.each([['victoire', 200000], ['fuite', 0]] as const)('ce que sa défaite vaut à la compagnie tombe à la victoire seule : %s', (issue, du) => {
    const { r, id } = enMarche(AU_BUTIN);
    try {
      aLaTable(r, [id]);
      resoudreAuSiege(r);
      draineLeTour(r);
      const s = r.partie.etat();
      const bourse = () => toBrass(bourseDeLaCompagnie(r.partie.etat(), id));
      const [rencontre] = s.tourDeCampagne!.rencontres;
      expect(s.compagnies.find((c) => c.garde)?.effectif, 'deux assauts, une bande').toBeDefined();
      expect('victoire' in rencontre && !!rencontre.victoire).toBe(true);
      expect(typeof lireSave(JSON.stringify(snapshotSave(s, '2026-12-03T00:00:00.000Z')), null, s.catalogue), 'la sauvegarde se relit').toBe('object');
      const avant = bourse();
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(s, issue))).issue).toBe('appliquee');
      expect(Math.round((bourse() - avant) / 100000) * 100000).toBe(du);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([]);
    } finally { r.partie.fermer(); }
  });

  it('deux compagnies attaquées à la minute où la seconde arrive : ce que gagne la première se joue, puis la seconde se bat avant d’arriver', () => {
    const { r } = enMarche(AU_GUET, { seconde: true });
    try {
      const ids = Object.keys(r.partie.etat().tourDeCampagne!.ordres);
      aLaTable(r, ids);
      resoudreAuSiege(r);
      draineLeTour(r);
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const attaquees = () => get().tourDeCampagne!.rencontres.flatMap((x) => ('camps' in x ? [x.camps[0][0]] : []));
      expect([...attaquees()].sort(), 'prémisse : deux rencontres en attente').toEqual([...ids].sort());
      const [, seconde] = attaquees();
      set((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, trajets: { ...s.tourDeCampagne!.trajets, [seconde]: { ...trajet(r, seconde), arrivee: s.gameTime } } } }));
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(get(), 'victoire'))).issue).toBe('appliquee');
      expect(get().pendingCascade, 'prémisse : la victoire ouvre un Test').not.toBeNull();
      draineLeTour(r);
      expect([attaquees(), !!get().tourDeCampagne!.trajets[seconde]]).toEqual([[seconde], true]);
    } finally { r.partie.fermer(); }
  });

  it.each([['enfonce une porte', A_LA_PORTE], ['mène un Test étendu', A_L_EPREUVE]] as const)('la compagnie en marche %s et en joue la réussite', (_, p) => {
    const { r, id } = enMarche(p);
    try {
      aLaTable(r, [id]);
      const bourse = () => toBrass(bourseDeLaCompagnie(r.partie.etat(), id));
      const avant = bourse();
      resoudreAuSiege(r);
      draineLeTour(r);
      expect(Math.round((bourse() - avant) / 100000)).toBe(1);
    } finally { r.partie.fermer(); }
  });

  /** La compagnie en marche au profil de la faim, un destrier à sa suite, tenue par un joueur ou non ; son tour joué, chaque
   *  choix de bête à la clé que rend `choisir` ; ce que son trajet a pris de retard après chacun. */
  function devantLaFaim(tenue: boolean, choisir: (cles: string[]) => string) {
    const { r, id } = enMarche(A_LA_FAIM);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const [{ heros }] = garanti(get().compagnies.find((c) => c.id === id), id, 'compagnie').reserve;
    inscrireLaPossession(get, set, { ownerId: heros.id, nature: 'bete', ref: { id: DESTRIER }, location: { kind: 'avec-son-proprietaire' }, items: [] });
    if (tenue) aLaTable(r, [id]);
    const arrivees: number[] = [];
    resoudreAuSiege(r);
    draineLeTour(r, undefined, undefined, (etape) => {
      if (etape.kind !== 'cederUneBete') return undefined;
      arrivees.push(trajet(r, id).arrivee);
      return choisir(etape.options!.map((o) => o.key));
    });
    return { r, retards: arrivees.map((a) => trajet(r, id).arrivee - a), cedee: !!r.partie.etat().possessions.find((p) => p.ownerId === heros.id && p.nature === 'bete')!.destroyed };
  }

  it('à la table, le joueur cède une bête et nul ne l’attaque ; la suite attend sa réponse', () => {
    const { r, retards, cedee } = devantLaFaim(true, ([bete]) => bete);
    try {
      expect({ retards, cedee }).toEqual({ retards: [1440], cedee: true });
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([]);
    } finally { r.partie.fermer(); }
  });

  it('à la table, le joueur n’en cède aucune et la bande l’attaque, son butin à la victoire', () => {
    const { r, retards, cedee } = devantLaFaim(true, (cles) => cles[cles.length - 1]);
    try {
      expect({ retards, cedee }).toEqual({ retards: [1440], cedee: false });
      const [rencontre] = r.partie.etat().tourDeCampagne!.rencontres;
      expect('victoire' in rencontre && !!rencontre.victoire).toBe(true);
    } finally { r.partie.fermer(); }
  });

  it('sans joueur à l’écran, elle n’en cède aucune et se bat', () => {
    const { r, retards, cedee } = devantLaFaim(false, ([bete]) => bete);
    try {
      expect({ retards, cedee }).toEqual({ retards: [], cedee: false });
      expect(faitsDuTour(r)).toEqual(expect.arrayContaining([expect.objectContaining({ genre: 'rencontre' })]));
    } finally { r.partie.fermer(); }
  });
});
