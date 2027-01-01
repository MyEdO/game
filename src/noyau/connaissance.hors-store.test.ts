/**
 * LA CONNAISSANCE D'UNE COMPAGNIE (MyEdO/game#7023) : chaque compagnie a son brouillard (`visiblePlaces` sous son
 * contexte, `conditionCtxDe`), que les cartes portées par son effectif ouvrent, lecture des sacs ; ses routes connues
 * (`routesConnues`) sont la seule porte de l'IA, du départ du groupe et de la vue ; les tirages d'un lieu (rumeur de
 * marché, autre port) ne tirent que dans le brouillard ; une carte née en route porte le jour de sa naissance, relu
 * après sauvegarde. EDOC 053 l.35, l.37 ; MSRC 40 l.176 ; MDG 79 l.177.
 *
 * Cartes CONSTRUITES ; la carte de fixture (`LIVRE_DE_LA_CARTE`) posée au catalogue du banc ; factions de fixture
 * (`factionsDeTest.testkit.ts`) posées par la bibliothèque de l'hôte pour l'IA.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { CARTE_DE_FIXTURE, LIVRE_DE_LA_CARTE } from '../engine/profilsDeVoyageDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { type ContexteDeNaissanceDObjet } from '../engine/items/naissance';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { auxDes, desDuTest } from '../engine/dice.testkit';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { conditionCtxDe } from './bourseFlow';
import { avecLaPosition, effectifDeLaCompagnie } from './compagnies';
import { routesCliquables, routesConnues, visiblePlaces } from './routesDuPlan';
import { type MapPlace, type WorldMap } from './worldMap';
import { refusDeDepart } from './travelFlow';
import { type TravelPlan } from './devisDeTrajet';
import { entendreUneRumeurDePrix } from './rumeursDeCommerce';
import { draineCascade } from './cascade.testkit';
import { autrePortAuHasard } from './portFlow';
import { rumeursDePrix } from './rumeurs';
import { applyOpsDeLActivite } from './activityIssue';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { C, D, E, ENTREES, JEU, carte, poser, sceneDu } from './tourDeCampagne.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const [ICI, CONNU, CACHE] = ['ici', 'connu', 'cache'].map((id) => lieuDeTest(`connaissance-${id}`));
const [VERS_CONNU, DU_CONNU_AU_CACHE, VERS_LE_CACHE] = ['vers-connu', 'du-connu-au-cache', 'vers-le-cache'];
/** Les drapeaux qui font connaître le lieu connu et le lieu caché (`MapPlace.when`). */
const [CONNAIT_CONNU, CONNAIT_CACHE] = ['connait-connu', 'connait-cache'];
const RIVALE = 'compagnie-rivale';

/** Un lieu de marché et de port, connu par le drapeau `drapeau` s'il est donné. */
const lieu = (id: MapPlace['id'], drapeau?: string): MapPlace => ({
  id, label: id, pos: { x: 0, y: 0 }, scene: { id }, port: { taille: 1, richesse: 1, production: [] }, market: { produits: [] },
  ...(drapeau ? { when: { kind: 'flag', expr: drapeau } } : {}),
});
/** Ici, toujours connu ; le lieu connu par son drapeau ; le lieu caché, par le sien ; chacun relié aux deux autres. */
const CARTE: WorldMap = {
  id: 'carte-de-la-connaissance', label: 'Carte de la connaissance',
  places: [lieu(ICI), lieu(CONNU, CONNAIT_CONNU), lieu(CACHE, CONNAIT_CACHE)],
  routes: [
    { id: VERS_CONNU, a: { id: ICI }, b: { id: CONNU }, km: 4, modes: ['pied'] },
    { id: DU_CONNU_AU_CACHE, a: { id: CONNU }, b: { id: CACHE }, km: 4, modes: ['pied'] },
    { id: VERS_LE_CACHE, a: { id: ICI }, b: { id: CACHE }, km: 4, modes: ['pied'] },
  ],
};

/** La carte de fixture née sur la route `route` au jour `jour` (`sujetALaNaissance`), sous le catalogue `banc`. */
const carteDe = (banc: Banc, route: string, jour = 0): ItemInstance =>
  itemFromTrappingById(CARTE_DE_FIXTURE, idsDeTest, undefined, { trajet: { route, jour } }, banc.getState().catalogue)!;

/** Le banc, la carte de fixture au catalogue : le héros `h1` au groupe, qui connaît le lieu connu ; la rivale, de
 *  membre `r1`, sans drapeau ; toutes deux ici. */
function monter(): Banc {
  const fond = ouvrirLeBanc().getState().catalogue;
  const cat = catalogueDeTest({ ...bibliothequeDe(fond), 'trappings.json': [...fond['trappings.json'], LIVRE_DE_LA_CARTE.carte] });
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [combattantDeTest({ id: 'h1', label: 'H1', camp: 'groupe' })] } });
  banc.setState((s) => {
    const avecRivale = [...s.compagnies, { id: RIVALE, label: 'Rivale', reserve: [{ heros: combattantDeTest({ id: 'r1', label: 'R1', camp: 'groupe' }), lieu: null }], position: { lieu: ICI } }];
    return { worldMap: CARTE, flags: { [CONNAIT_CONNU]: true }, ...avecLaPosition({ ...s, compagnies: avecRivale }, { lieu: ICI }) };
  });
  return banc;
}

/** Les lieux du brouillard de la compagnie `compagnie` (défaut : celle du groupe). */
const brouillard = (banc: Banc, compagnie?: string) => visiblePlaces(CARTE, conditionCtxDe(banc.getState(), compagnie)).map((p) => p.id);
/** Donne l'objet `objet` au héros `heros`, du groupe ou de la réserve de la rivale, et le retire de tout autre sac. */
function donner(banc: Banc, heros: string, objet: ItemInstance): void {
  const sac = (h: Combatant): Combatant => ({ ...h, items: [...(h.items ?? []).filter((i) => i.uid !== objet.uid), ...(h.id === heros ? [objet] : [])] });
  banc.setState((s) => ({ party: s.party.map(sac), compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: sac(m.heros) })) })) }));
}

describe('le brouillard de chaque compagnie (MyEdO/game#7023)', () => {
  it('deux compagnies, deux brouillards : chacune lit ses drapeaux', () => {
    const banc = monter();
    expect([brouillard(banc), brouillard(banc, RIVALE)]).toEqual([[ICI, CONNU], [ICI]]);
  });

  it('la carte d’une route révèle ses deux bouts à la compagnie qui la porte, suit son porteur et quitte la première', () => {
    const banc = monter();
    const k = carteDe(banc, DU_CONNU_AU_CACHE);
    donner(banc, 'r1', k);
    expect([brouillard(banc), brouillard(banc, RIVALE)], 'portée par la rivale').toEqual([[ICI, CONNU], [ICI, CONNU, CACHE]]);
    donner(banc, 'h1', k);
    expect([brouillard(banc), brouillard(banc, RIVALE)], 'donnée au groupe').toEqual([[ICI, CONNU, CACHE], [ICI]]);
  });

  it('un départ caché se quitte vers un lieu connu ; une route au bout caché n’est ni connue ni tracée', () => {
    const banc = monter();
    const ctx = conditionCtxDe(banc.getState(), RIVALE);
    const ids = (routes: readonly { id: string }[]) => routes.map((r) => r.id);
    expect([ids(routesConnues(CARTE, CONNU, ctx)), ids(routesCliquables(CARTE, CONNU, ctx).map((e) => e.route))], 'du lieu connu, que la rivale ne connaît pas').toEqual([[VERS_CONNU], [VERS_CONNU]]);
    expect(ids(routesConnues(CARTE, ICI, ctx)), 'd’ici, ni le lieu connu du groupe ni le lieu caché').toEqual([]);
    expect(ids(routesConnues(CARTE, ICI, conditionCtxDe(banc.getState()))), 'le groupe, d’ici').toEqual([VERS_CONNU]);
  });

  it('le départ du groupe refuse la route dont le bout lui est caché ; la carte portée la lui ouvre', () => {
    const banc = monter();
    const refus = () => refusDeDepart(banc.getState(), VERS_LE_CACHE, 'pied');
    expect(refus()).toEqual({ motif: 'destinationInconnue' });
    donner(banc, 'h1', carteDe(banc, VERS_LE_CACHE));
    expect(refus()).not.toEqual({ motif: 'destinationInconnue' });
  });

  it('les tirages d’un lieu, rumeur de marché et autre port, ne tirent que dans le brouillard du groupe', () => {
    const tirages = (connaitLeCache: boolean) => {
      const banc = monter();
      banc.setState({ flags: { [CONNAIT_CACHE]: connaitLeCache }, vessel: { uid: 'navire-1', vehicleId: 'coque', escale: ICI, jauges: moralDeTest(), cargo: [] } as never });
      const { party: [auteur], compagnieDuGroupe: porteur } = banc.getState();
      entendreUneRumeurDePrix(banc.getState, banc.setState, { auteur, porteur }, ICI);
      draineCascade(banc.getState);
      return [rumeursDePrix(banc.getState()).map((r) => [r.placeId, r.porteur]), autrePortAuHasard(banc.getState(), auxDes(desDuTest))?.id ?? null];
    };
    expect(tirages(false), 'le lieu caché : ni rumeur ni port').toEqual([[], null]);
    expect(tirages(true), 'connu : la rumeur, portée par la compagnie du groupe, et le port').toEqual([[[CACHE, monter().getState().compagnieDuGroupe]], CACHE]);
  });
});

describe('la carte porte le jour de sa naissance (MyEdO/game#7023)', () => {
  it('née en route par une Activité, la carte prend pour sujet la route et pour date le jour de l’horloge, relus après sauvegarde', () => {
    const banc = monter();
    const jour = 12;
    banc.setState({ gameTime: jour * MINUTES_PER_DAY + 600, travelPlan: { routeId: DU_CONNU_AU_CACHE } as TravelPlan });
    const def = { id: 'etablir-une-carte-de-fixture', label: 'Établir une carte' } as ActivityDef;
    applyOpsDeLActivite(banc.getState, banc.setState, banc.getState().party[0], def, [{ op: 'giveTrapping', objet: { id: CARTE_DE_FIXTURE } }], undefined);
    const carteDuSac = (s: Pick<Banc, 'getState'>) => effectifDeLaCompagnie(s.getState(), s.getState().compagnieDuGroupe).flatMap((h) => h.items ?? []).find((i) => i.trappingId === CARTE_DE_FIXTURE);
    expect([carteDuSac(banc)?.spec, carteDuSac(banc)?.jourDuSujet], 'à la naissance').toEqual([DU_CONNU_AU_CACHE, dayIndex(banc.getState().gameTime)]);
    const save = snapshotSave({ ...banc.getState(), travelPlan: null }, '2026-12-16');
    const lue = lireSave(JSON.stringify(save), null, banc.getState().catalogue);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    relu.setState(chargerLaSave(lue, banc.getState().catalogue).etat);
    expect([carteDuSac(relu)?.spec, carteDuSac(relu)?.jourDuSujet], 'relue').toEqual([DU_CONNU_AU_CACHE, jour]);
    const sansSujet = { ...save, data: { ...save.data, party: save.data.party.map((h) => ({ ...h, items: (h.items ?? []).map(({ spec: _spec, ...i }) => i) })) } };
    expect(typeof lireSave(JSON.stringify(sansSujet), null, banc.getState().catalogue), 'un jour sans sujet est refusé').toBe('string');
  });

  it('un trajet sans jour ne compile pas', () => {
    // @ts-expect-error -- MyEdO/game#7023
    const sansJour: ContexteDeNaissanceDObjet = { trajet: { route: VERS_CONNU } };
    expect(sansJour.trajet?.route).toBe(VERS_CONNU);
  });
});

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': LIVRE_DES_FACTIONS['factions.json'], 'trappings.json': [...(BIBLIOTHEQUE['trappings.json'] as unknown[]), LIVRE_DE_LA_CARTE.carte] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** La chaîne A-B-C-D-E du tour, D caché à qui n'en a pas le drapeau. */
const CHAINE: WorldMap = { ...carte(), places: carte().places.map((p) => (p.id === D ? { ...p, when: { kind: 'flag', expr: 'connait-d' } } : p)) };

/** La partie lancée sur la chaîne, le groupe vide. */
function lancer(): PartieAuGroupe {
  const scenes = [...CHAINE.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: CHAINE, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
}

/** La partie `o` rouverte par sa sauvegarde, le membre `membre` portant l'objet `objet` ; `o` fermée. */
function rouverteAvec(o: PartieAuGroupe, membre: string, objet: ItemInstance): PartieAuGroupe {
  const porter = (h: Combatant): Combatant => (h.id === membre ? { ...h, items: [...h.items ?? [], objet] } : h);
  return rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: porter(m.heros) })) })) }), JEU);
}

describe('l’IA ne choisit que dans son brouillard (MyEdO/game#7023)', () => {
  it('de D caché, elle part conquérir E ; de C, D caché lui ferme E ; la carte de la route C-D portée par son membre le lui ouvre, avec son jour', () => {
    let o = lancer();
    try {
      const depuisD = poser(o, 'Depuis D', 'g1', D, GUILDE);
      const depuisC = poser(o, 'Depuis C', 'g2', C, GUILDE);
      const vers = (lieu: string) => ({ ordre: { verbe: 'deplacer', vers: { lieu } }, motif: { but: 'conquerir', cible: { lieu: E } } });
      expect(ordreDeLIA(o.partie.etat(), depuisD), 'le départ caché se quitte').toMatchObject(vers(E));
      expect(ordreDeLIA(o.partie.etat(), depuisC), 'D caché n’est ni visé ni traversé').toEqual({ ordre: { verbe: 'tenir' } });
      const jour = dayIndex(o.partie.etat().gameTime);
      o = rouverteAvec(o, 'g2', itemFromTrappingById(CARTE_DE_FIXTURE, idsDeTest, undefined, { trajet: { route: 'route-2', jour } }, o.partie.etat().catalogue)!);
      expect(ordreDeLIA(o.partie.etat(), depuisC), 'la carte portée ouvre D').toMatchObject(vers(D));
      expect(effectifDeLaCompagnie(o.partie.etat(), depuisC).flatMap((h) => h.items ?? []).find((i) => i.trappingId === CARTE_DE_FIXTURE)?.jourDuSujet, 'sa date relue').toBe(jour);
    } finally {
      o.partie.fermer();
    }
  }, 60_000);
});
