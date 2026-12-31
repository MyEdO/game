/**
 * LE RECRUTEMENT POUR LA ROUTE (MyEdO/game#5602) : au lieu à auberge, on trouve pour un poste les mêmes candidats toute la
 * semaine ; une affiche en amène chaque jour, sept jours chacun, et vieillit ; la compagnie de l'IA à qui manque un poste
 * de son profil engage, ou pose une affiche qu'elle attend un tour ; le joueur y passe par la fenêtre du départ.
 * Carte, compagnies et profils DÉCLARÉS par la suite ; le poste et ses métiers se lisent au catalogue.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  travelActivitySpec,
  type ActivityDef,
  testsDeLActivite,
} from '../engine/activities';
import { activitesDeVoyage } from '../engine/postesDEtape';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { dayIndex, joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { fromBrass, toBrass } from '../engine/money';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type JeuOuvert } from '../hote/partie';
import { resoudreLeTour } from '../bancDeLExpedition.testkit';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie, porteurDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import type { IdDeCompagnie } from './designations';
import type { PosteARecruter } from './besoinsDeCompagnie';
import { affichesLues } from './compagnieRejointe';
import type { Jeu } from './etat';
import { lieuEnVue } from './lieuEnVue';
import { lancementDuProjet } from './lancementDeScenario';
import { snapshotSave } from './persistance/save';
import {
  afficheDe,
  candidatEnVue,
  candidatsAuPoste,
  engagerLeCandidat,
  gagesOffertsAuPoste,
  lieuDeRecrutement,
  metiersDuPoste,
  poserLAffiche,
  sonderLeLieu,
  suivreLesAffiches,
} from './recrutement';
import { A, B, C, carte, CONQUERANTS, ENTREES, enVilleSur, JEU_D_UN_JOUR, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { profilDeVoyageDeLaRoute, type WorldMap } from './worldMap';

/** L'objet d'une livraison. */
const BALLOT = 'marchandises';
/** Une valeur qu'aucun candidat n'atteint, et une que beaucoup passent, un soldat non. */
const HORS_DE_PORTEE = 999;
const A_SA_PORTEE = 34;
const HEBERGEMENT = garanti(collectionDuCatalogue('lieuxServices', catalogueDuBanc()).find((x) => x.hebergement), 'hebergement', 'service d’hébergement').id;
/** La chaîne du tour, une auberge au premier lieu. */
const CARTE: WorldMap = { ...carte(), places: carte().places.map((p) => (p.id === A ? { ...p, services: [{ id: etablissementDeTest('auberge'), label: 'Auberge', kind: { id: HEBERGEMENT } }] } : p)) } as never;

/** Le premier poste de la première route qu'un métier tient. */
const posteDeFixture = (cat: Catalogue): ActivityDef => garanti(activitesDeVoyage([profilDeVoyageDeLaRoute(CARTE, CARTE.routes[0].id, cat)], cat)
  .find((d) => gagesOffertsAuPoste({ activite: d.id }, cat).length > 0), 'poste', 'poste à métier');

describe('au lieu et par l’affiche', () => {
  let banc: Banc;
  let poste: PosteARecruter;
  let qui: IdDeCompagnie;
  let semaine: number;
  const s = () => banc.getState();
  const candidats = (compagnie = qui) => candidatsAuPoste(s(), compagnie, A, poste);
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE });
    poste = { activite: posteDeFixture(s().catalogue).id };
    semaine = joursParSemaine(s().catalogue);
    s().creerLaCompagnie('Voyageurs');
    qui = s().compagnies[s().compagnies.length - 1].id;
    s().recruterLeHeros(engage('v1'), qui);
    banc.setState({ compagnies: avecLaCompagnie(s().compagnies, qui, (c) => ({ ...c, position: { lieu: A } })) });
  });
  /** Avance d'un jour, les affiches lues. */
  const unJour = () => {
    banc.setState({ gameTime: s().gameTime + MINUTES_PER_DAY });
    suivreLesAffiches(banc.getState, banc.setState, dayIndex(s().gameTime));
  };

  it('les métiers d’un poste vont du moindre gage au plus haut', () => {
    const gages = metiersDuPoste(s().catalogue)(posteDeFixture(s().catalogue)).map((m) => m.gages);
    expect(gages).toEqual([...gages].sort((a, b) => a - b));
  });

  it('on recrute à l’auberge de son lieu ou de sa ville ; à l’auberge, les mêmes toute la semaine, partis la suivante', () => {
    const ville = enVilleSur(CARTE, [A, B]);
    const enVille: WorldMap = { ...ville, regions: ville.regions!.map((r) => ({ ...r, plan: { pos: { x: 5, y: 0 } } })) };
    expect([lieuDeRecrutement(s(), A), lieuDeRecrutement(s(), B), lieuDeRecrutement({ ...s(), worldMap: enVille }, B), lieuDeRecrutement({ ...s(), worldMap: enVille }, C)]).toEqual([A, undefined, A, undefined]);
    const trouves = Array.from({ length: 12 }, () => {
      sonderLeLieu(banc.getState, banc.setState, A, poste);
      const presents = candidats();
      sonderLeLieu(banc.getState, banc.setState, A, poste);
      expect(candidats()).toEqual(presents);
      for (let j = 0; j < semaine; j++) unJour();
      expect(candidats()).toEqual([]);
      return presents.length;
    });
    expect([Math.max(...trouves) > 0, Math.min(...trouves) < 2], 'certaines semaines, et pas toutes pleines').toEqual([true, true]);
  });

  it('l’affiche amène des candidats à sa seule compagnie, trois à la fois au plus, puis s’efface après quatre semaines', () => {
    poserLAffiche(banc.setState, { compagnie: qui, lieu: A, poste, vers: C, gages: gagesOffertsAuPoste(poste, s().catalogue)[0] });
    let vus = 0;
    for (let j = 1; j < 4 * semaine; j++) {
      unJour();
      vus = Math.max(vus, candidats().length);
      expect(candidats().length).toBeLessThanOrEqual(3);
      expect(candidats(s().compagnieDuGroupe)).toEqual([]);
    }
    expect(vus).toBeGreaterThan(0);
    expect(afficheDe(s(), qui, A, poste)).toBeDefined();
    unJour();
    expect(afficheDe(s(), qui, A, poste)).toBeUndefined();
  });

  it('l’engagé rejoint la compagnie à gages, sa première semaine payée, et l’affiche tombe ; sans de quoi payer, il refuse', () => {
    poserLAffiche(banc.setState, { compagnie: qui, lieu: A, poste, vers: C, gages: gagesOffertsAuPoste(poste, s().catalogue)[0] });
    while (!candidats().length) unJour();
    const [c] = candidats();
    const bourse = (brass: number) => banc.setState({ compagnies: avecLaCompagnie(s().compagnies, qui, (x) => ({ ...x, reserve: x.reserve.map((m) => ({ ...m, heros: withBourseMoney(m.heros, fromBrass(brass), idsDeTest) })) })) });
    bourse(0);
    expect(candidatEnVue(s(), qui, c).refus).not.toBeNull();
    bourse(10_000);
    const vue = candidatEnVue(s(), qui, c);
    expect(vue.refus).toBeNull();
    expect(engagerLeCandidat(banc.getState, banc.setState, c.id, qui)).toBe(true);
    const [v1, engage_] = effectifDeLaCompagnie(s(), qui);
    expect([toBrass(bourseOf(v1)), engage_.label, engage_.gages !== undefined]).toEqual([10_000 - toBrass(vue.gages), vue.heros.label, true]);
    expect([candidats().some((x) => x.id === c.id), afficheDe(s(), qui, A, poste)]).toEqual([false, undefined]);
  });
});

describe('le groupe lit l’affiche d’une compagnie qui recrute', () => {
  /** Le groupe `g1` et les Voyageurs, qui affichent à l'auberge du lieu A pour un poste à Compétence avancée ; ils se
   *  tiennent au lieu `ou`. */
  function lecture(ou: IdDeLieu) {
    const banc = ouvrirLeBanc();
    const s = () => banc.getState();
    banc.setState({ worldMap: CARTE });
    s().recruterLeHeros(engage('g1'));
    const def = garanti(activitesDeVoyage([profilDeVoyageDeLaRoute(CARTE, CARTE.routes[0].id, s().catalogue)], s().catalogue)
      .find((d) => gagesOffertsAuPoste({ activite: d.id }, s().catalogue).length > 0 && travelActivitySpec(s().party[0], d, {}, s().catalogue)?.refus), 'poste', 'poste à Compétence avancée');
    const poste = { activite: def.id };
    const gages = 10 * garanti(gagesOffertsAuPoste(poste, s().catalogue).pop(), def.id, 'gages du poste');
    s().creerLaCompagnie('Voyageurs');
    const voyageurs = s().compagnies[s().compagnies.length - 1].id;
    s().recruterLeHeros(engage('v1'), voyageurs);
    const poser = (id: IdDeCompagnie, lieu: IdDeLieu) => banc.setState({ compagnies: avecLaCompagnie(s().compagnies, id, (c) => ({ ...c, position: { lieu } })) });
    poser(s().compagnieDuGroupe, A);
    poser(voyageurs, ou);
    poserLAffiche(banc.setState, { compagnie: voyageurs, lieu: A, poste, vers: C, gages });
    banc.setState({ lieuOuvert: true });
    const affiche = () => affichesLues(s())[0];
    return { banc, s, voyageurs, gages, affiche, tenir: () => banc.setState((x: Jeu) => ({ party: x.party.map((h) => ({ ...h, skills: [...h.skills, ...testsDeLActivite(def).flatMap(({ skill }) => (skill ? [{ ...skill, characteristic: 'intelligence' as const, advances: 10 }] : []))] })) }) as never) };
  }

  it('au mur de l’auberge, avec sa raison quand personne ne tient le poste ou que la compagnie est ailleurs', () => {
    const ici = lecture(A);
    expect(ici.affiche().refus).toEqual({ motif: 'personneAuPoste' });
    ici.tenir();
    expect(ici.affiche().refus).toBeNull();
    const [geste, ...autres] = garanti(lieuEnVue(ici.s()), A, 'écran du lieu').services.flatMap((x) => x.gestes).filter((g) => g.affiche);
    expect(autres).toEqual([]);
    expect([geste.affiche?.contact, geste.geste, geste.refus]).toEqual(['Héros v1', { verbe: 'fenetreChoisir', args: ['ecranDuLieu', 'engager', ici.affiche().id] }, null]);
    const loin = lecture(B);
    loin.tenir();
    expect(loin.affiche().refus).toMatchObject({ motif: 'compagnieAilleurs' });
  });

  it('y répondre, c’est partir avec elle, aux gages promis pour qui tient le poste, et l’affiche tombe', () => {
    const { s, voyageurs, gages, affiche, tenir } = lecture(A);
    tenir();
    s().fenetreChoisir('ecranDuLieu', 'engager', affiche().id);
    expect(s().affiches).toEqual([]);
    expect(effectifDeLaCompagnie(s(), voyageurs).find((h) => h.id === 'g1')?.gages).toMatchObject({ detacheDe: s().compagnieDuGroupe, promis: gages });
  });
});

describe('la compagnie de l’IA à qui manque un poste de son profil', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  /** Le tour d'une compagnie riche dont le profil veut le poste à la valeur `valeur`, sous la graine `graine`. */
  function jouer(valeur: number, graine: number, tours: number): { s: Jeu; id: IdDeCompagnie; poste: PosteARecruter } {
    const poste = posteDeFixture(catalogueDuBanc()).id;
    const voyageurs = { ...CONQUERANTS, ordres: { buts: { conquerir: 1 }, portee: 10, postes: [{ poste, valeur }] } };
    const o = ouvrirLeLancement({ ...ENTREES, graine } as unknown as typeof ENTREES, { ...JEU_D_UN_JOUR, profilsDeCompagnie: { conquerants: CONQUERANTS, voyageurs } } as JeuOuvert,
      () => lancementDuProjet({ scenes: [...CARTE.places.map((p) => p.id), 'route'].map((l) => sceneDu(l)), worldMap: CARTE }, [], `scene-${A}`, null), () => {});
    try {
      const id = poserSous(o, 'Voyageurs', ['v1'], A, GUILDE, 'voyageurs');
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: 24_000 } } as GameOp] } } });
      for (let i = 0; i < tours; i++) resoudreLeTour(o);
      return { s: o.partie.etat(), id, poste: { activite: poste } };
    } finally { o.partie.fermer(); }
  }

  it('que nul ne tient à sa valeur, elle affiche et attend un tour, puis part', () => {
    const un = jouer(HORS_DE_PORTEE, 1, 1);
    expect([afficheDe(un.s, un.id, A, un.poste) !== undefined, compagnieParId(un.s, un.id)?.position?.lieu]).toEqual([true, A]);
    const deux = jouer(HORS_DE_PORTEE, 1, 2);
    expect(compagnieParId(deux.s, deux.id)?.position?.lieu).not.toBe(A);
  }, 120_000);

  it('engage qui le tient quand il est au lieu, et part à ce tour ; sinon affiche et reste', () => {
    const issues = Array.from({ length: 8 }, (_, i) => {
      const { s, id, poste } = jouer(A_SA_PORTEE, i + 1, 1);
      const engages = effectifDeLaCompagnie(s, id).filter((h) => h.gages).length;
      expect([afficheDe(s, id, A, poste) === undefined, compagnieParId(s, id)?.position?.lieu !== A], `graine ${i + 1}`).toEqual([engages > 0, engages > 0]);
      return engages;
    });
    expect(Math.max(...issues), 'au moins un engagé').toBeGreaterThan(0);
  }, 240_000);

  /** Qui reste d'une compagnie d'un chef et de deux gens à gages, l'effectif de son profil à un, après un tour qu'elle commence au lieu `lieu` ; `h2` porte `charge` à livrer. */
  function restes(lieu: IdDeLieu, charge = 0): string[] {
    const voyageurs = { ...CONQUERANTS, ordres: { buts: { conquerir: 1 }, portee: 10 } };
    const jeuDuBanc = { ...JEU_D_UN_JOUR, profilsDeCompagnie: { conquerants: CONQUERANTS, voyageurs } } as JeuOuvert;
    const o = ouvrirLeLancement({ ...ENTREES } as unknown as typeof ENTREES, jeuDuBanc,
      () => lancementDuProjet({ scenes: [...CARTE.places.map((p) => p.id), 'route'].map((l) => sceneDu(l)), worldMap: CARTE }, [], `scene-${A}`, null), () => {});
    const id = poserSous(o, 'Voyageurs', ['v1'], lieu, GUILDE, 'voyageurs') as IdDeCompagnie;
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: 24_000 } } as GameOp] } } });
    for (const h of ['h1', 'h2']) o.partie.etat().recruterLeHeros(engage(h), id, { aGages: true });
    const save = snapshotSave(o.partie.etat(), '2026-12-24T00:00:00.000Z');
    const porteur = porteurDeLaCompagnie(o.partie.etat(), id);
    o.partie.fermer();
    const ballots = Array.from({ length: charge }, (_, i) => ({ ...garanti(itemFromTrappingById(BALLOT, idsDeTest), BALLOT, 'ballot'), uid: `ballot-${i}` }));
    const when = { kind: 'all', of: [{ kind: 'hasItem', objet: { id: BALLOT }, count: charge }, { kind: 'position', lieu: { lieu: { id: C } } }] };
    const p = rouvrirLaSauvegarde({ ...save, data: {
      ...save.data,
      compagnies: save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'h2' ? { ...m, heros: { ...m.heros, items: [...(m.heros.items ?? []), ...ballots] } } : m)) })),
      objectives: charge ? [...save.data.objectives, { id: 'livraison', titre: 'Livrer.', texte: 'Livrer.', when, porteur } as never] : save.data.objectives,
    } }, jeuDuBanc, () => {});
    try {
      resoudreLeTour(p);
      return effectifDeLaCompagnie(p.partie.etat(), id).map((h) => h.id);
    } finally { p.partie.fermer(); }
  }

  it('plus nombreuse que son profil, elle se sépare de ses gens à gages où l’on recrute, jamais en chemin ni de qui porte sa cargaison (MyEdO/game#7625)', () => {
    expect(restes(A), 'à l’auberge').toEqual(['v1']);
    expect(restes(B), 'où nul ne recrute').toEqual(['v1', 'h1', 'h2']);
    expect(restes(A, 1), 'la cargaison à livrer').toEqual(['v1', 'h2']);
  }, 120_000);
});
