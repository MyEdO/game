/**
 * LA COMPAGNIE JOUÉE (MyEdO/game#5474, L3f) : l'écran du lieu joue une autre compagnie (`fenetreChoisir('ecranDuLieu',
 * 'jouer', …)`), le groupe engagé rendu à la réserve de la compagnie qu'il quitte et les membres de celle-ci engagés d'office
 * (MyEdO/game#5558), sans que personne change de lieu ; une
 * compagnie se forme au lieu du groupe, jamais en route ; un héros ne passe d'une compagnie à une autre qu'entre deux
 * compagnies au même lieu, la compagnie du groupe hors de la route (`refusDeChangerDeCompagnie`).
 *
 * Carte, scènes et héros DÉCLARÉS par la suite.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc, refusAuSiegeDuMonde, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import type { TravelPlan } from './devisDeTrajet';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { IdDeCompagnie } from './designations';
import { compagnieParId, placeDuHeros, positionDuGroupe, reserveDuHeros } from './compagnies';
import { reglageDuChoixDeFenetre, refusDuChoix } from './choixDeFenetre';
import { lieuEnVue } from './lieuEnVue';
import { initialNet } from './etat';
import { siegeDe } from './sieges';
import { creerPartie } from './partie';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { pushReveal } from './effets/journal';
import { suspendActiveCascade } from './cascade';
import { fenetreDuJeu } from './combatAuto';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const SORTE = 'sorte-de-test';
const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Sorte de test' }] });
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const AUBERGE = etablissementDeTest('auberge');

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [
    {
      id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
      services: [{ id: AUBERGE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’auberge' }],
    },
    { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' } },
  ],
});

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

const EN_ROUTE: TravelPlan = { routeId: 'route', fromPlaceId: X, toPlaceId: Y, mode: 'pied', departAt: 0, hoursPerDay: 6, km: 10, kmDone: 1, diseasesAtStart: [], interrupted: false };

let banc: Banc;
const g = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => g().refus?.raison;

/** Crée la compagnie `label` au lieu où se tient le groupe ; rend son id. */
function creer(label: string): IdDeCompagnie {
  g().creerLaCompagnie(label);
  return g().compagnies[g().compagnies.length - 1].id;
}

/** Pose la compagnie `id` au lieu `position`. */
const poser = (id: IdDeCompagnie, position: RefDeLieu | null) =>
  banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, position } : c)) }));

/** Le groupe engagé `a1`, `a2` à l'écran du Bourg, sa compagnie `A`, la compagnie
 *  `B` formée au Bourg avec `b1` en réserve, la compagnie `C` au Hameau avec `c1`. */
function ouvrir() {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  g().chargerLeProjet({ scenes: [scene('scene-bourg'), scene('scene-hameau')], entryId: 'scene-bourg', worldMap: carte(), projet: null });
  g().recruterLeHeros(engage('a1'));
  g().recruterLeHeros(engage('a2'));
  g().ouvrirLeLieu();
  const A = g().compagnieDuGroupe;
  const B = creer('Bande du bourg');
  const C = creer('Bande du hameau');
  poser(C, { lieu: Y });
  g().recruterLeHeros(engage('b1'), B);
  g().recruterLeHeros(engage('c1'), C);
  return { A, B, C };
}

describe('jouer une autre compagnie depuis l’écran du lieu', () => {
  let A: IdDeCompagnie, B: IdDeCompagnie, C: IdDeCompagnie;
  beforeEach(() => ({ A, B, C } = ouvrir()));

  it('le groupe engagé passe à la réserve de sa compagnie, sans logement ; la compagnie jouée devient celle du groupe, ses membres engagés, hors de la scène, l’écran sur son lieu', () => {
    expect([g().party.map((h) => h.id), Object.keys(g().net.rangs).sort(), g().enSceneDepuis !== null, lieuEnVue(g())?.nom]).toEqual([['a1', 'a2'], ['a1', 'a2'], true, 'Bourg']);
    g().fenetreChoisir('ecranDuLieu', 'jouer', C);
    const s = g();
    expect(compagnieParId(s, A)?.reserve).toEqual([{ heros: expect.objectContaining({ id: 'a1' }), lieu: null }, { heros: expect.objectContaining({ id: 'a2' }), lieu: null }]);
    expect([s.party.map((h) => h.id), s.compagnieDuGroupe, s.net.rangs, s.enSceneDepuis, s.lieuOuvert, lieuEnVue(s)?.nom]).toEqual([['c1'], C, { c1: 0 }, null, true, 'Hameau']);
    expect([compagnieParId(s, A)?.position, positionDuGroupe(s)]).toEqual([{ lieu: X }, { lieu: Y }]);
  });

  it('« Explorer » entre dans la scène du lieu de la compagnie jouée, ses membres en groupe, et l’y tient depuis l’entrée', () => {
    g().fenetreChoisir('ecranDuLieu', 'jouer', C);
    g().fenetreFermer('ecranDuLieu');
    expect([g().scene?.id, g().party.map((h) => h.id), g().lieuOuvert, g().enSceneDepuis, g().pendingCascade]).toEqual(['scene-hameau', ['c1'], false, g().gameTime, null]);
  });

  it('un membre logé au lieu ne s’engage pas d’office ; la taille du groupe borne les autres, et qui part revient le premier (MyEdO/game#5558)', () => {
    g().recruterLeHeros(engage('b2'), B);
    g().recruterLeHeros(engage('b3'), B);
    const loge = { noeud: { lieu: X }, depuis: g().gameTime };
    banc.setState((s) => ({ tailleDuGroupe: 1, compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'b1' ? { ...m, lieu: loge } : m)) })) }));
    g().fenetreChoisir('ecranDuLieu', 'jouer', B);
    expect([g().party.map((h) => h.id), compagnieParId(g(), B)?.reserve.map((m) => m.heros.id)]).toEqual([['b2'], ['b1', 'b3']]);
    banc.setState({ tailleDuGroupe: 2 });
    g().fenetreChoisir('ecranDuLieu', 'jouer', A);
    expect(g().party.map((h) => h.id)).toEqual(['a1', 'a2']);
    g().fenetreChoisir('ecranDuLieu', 'jouer', B);
    expect(g().party.map((h) => h.id)).toEqual(['b2', 'b3']);
  });

  it.each([
    ['un navire que le groupe mène', { vessel: { uid: 'nef', vehicleId: 'cogue' } }, { motif: 'navireArme' }],
    ['un site qu’il visite', { site: { lieu: X } }, { motif: 'siteDejaOuvert' }],
  ] as const)('refuse %s : il ne suit pas une autre compagnie (MyEdO/game#5558)', (_cas, etat, refus) => {
    banc.setState(etat as never);
    g().fenetreChoisir('ecranDuLieu', 'jouer', C);
    expect([g().compagnieDuGroupe, dernier()]).toEqual([A, refus]);
  });

  it('offre EXACTEMENT les compagnies autres que celle du groupe, celle hors des lieux refusée', () => {
    poser(B, null);
    expect(reglageDuChoixDeFenetre(g(), 'ecranDuLieu', 'jouer').valeurs?.map((v) => [v.valeur, v.refus])).toEqual([
      [B, { motif: 'compagnieHorsDesLieux', compagnie: 'Bande du bourg' }],
      [C, null],
    ]);
    g().fenetreChoisir('ecranDuLieu', 'jouer', B);
    expect([g().compagnieDuGroupe, dernier()]).toEqual([A, { motif: 'compagnieHorsDesLieux', compagnie: 'Bande du bourg' }]);
    expect(refusDuChoix(g(), 'ecranDuLieu', 'jouer', A)).toEqual({ motif: 'choixFerme' });
  });

  it.each([
    ['en combat', () => banc.setState({ mode: 'battle' })],
    ['en route', () => banc.setState({ travelPlan: EN_ROUTE })],
    ['dans la scène, l’écran du lieu fermé', () => g().fenetreFermer('ecranDuLieu')],
  ] as const)('refuse %s : l’écran du lieu ne tient pas la main', (_cas, poserLeCas) => {
    poserLeCas();
    expect(refusDuChoix(g(), 'ecranDuLieu', 'jouer', C)).toEqual({ motif: 'fenetreFermee' });
  });

  it('refuse tant que l’entretien quotidien attend, l’écran du lieu tenant la main', () => {
    pushReveal(banc.getState, banc.setState, { kind: 'round', title: fixtureText('Entretien quotidien'), lines: [] }, { purpose: 'upkeep' });
    suspendActiveCascade(g, banc.setState);
    expect([fenetreDuJeu(g())?.cle, refusDuChoix(g(), 'ecranDuLieu', 'jouer', C)]).toEqual(['ecranDuLieu', { motif: 'jetFerme', fermeture: 'etapesDues' }]);
  });

  it('refuse au siège qui ne tient pas le monde', () => {
    banc.setState({ net: { ...initialNet(), mode: 'invite', mySeat: 0, gmSeat: 1, seatNames: { 0: 'Invité', 1: 'Meneuse' }, roomCode: 'ABCDEF' } });
    expect(refusDuChoix(g(), 'ecranDuLieu', 'jouer', C)).toEqual(refusAuSiegeDuMonde(g()));
  });

  it('refuse une compagnie tenue par un autre siège que celui du monde, le siège de ses membres inchangé (MyEdO/game#5221)', () => {
    banc.setState({ net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna' } } });
    g().affecterLaCompagnieAuSiege(C, 1);
    const refus = { motif: 'compagnieDUnSiege', compagnie: 'Bande du hameau', siege: 'Anna' };
    expect(reglageDuChoixDeFenetre(g(), 'ecranDuLieu', 'jouer').valeurs?.map((v) => [v.valeur, v.refus])).toEqual([[B, null], [C, refus]]);
    g().fenetreChoisir('ecranDuLieu', 'jouer', C);
    expect([g().compagnieDuGroupe, dernier(), siegeDe(g(), 'c1')]).toEqual([A, refus, 1]);
  });

  it('la sauvegarde garde la compagnie jouée et les positions', () => {
    g().fenetreChoisir('ecranDuLieu', 'jouer', C);
    const lue = lireSave(JSON.stringify(snapshotSave(g(), '2026-12-02T00:00:00Z')), null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue, CATALOGUE);
    expect([etat.compagnieDuGroupe, etat.compagnies.map((c) => [c.id, c.position])]).toEqual([C, [[A, { lieu: X }], [B, { lieu: X }], [C, { lieu: Y }]]]);
  });
});

describe('une compagnie se forme au lieu où se tient le groupe', () => {
  it('au Bourg, elle y naît', () => {
    const { B } = ouvrir();
    expect(compagnieParId(g(), B)?.position).toEqual({ lieu: X });
  });

  it('hors de tout lieu, à aucun', () => {
    banc = ouvrirLeBanc();
    const id = creer('Sans lieu');
    expect(compagnieParId(g(), id)?.position).toBeNull();
  });

  it('en route, elle ne se forme pas', () => {
    ouvrir();
    banc.setState({ travelPlan: EN_ROUTE });
    const avant = g().compagnies;
    g().creerLaCompagnie('Perdue');
    expect([g().compagnies, dernier()]).toEqual([avant, { motif: 'enRoute' }]);
  });
});

describe('un héros passe d’une compagnie à une autre au même lieu seulement', () => {
  let A: IdDeCompagnie, B: IdDeCompagnie, C: IdDeCompagnie;
  beforeEach(() => ({ A, B, C } = ouvrir()));

  it('entre deux lieux : refusé, rien ne bouge', () => {
    const avant = g().compagnies;
    g().changerDeCompagnie('b1', C);
    expect([g().compagnies, dernier()]).toEqual([avant, { motif: 'compagnieAilleurs', qui: 'Bande du hameau' }]);
  });

  it('au même lieu, un établissement du lieu compris : il passe', () => {
    poser(B, { lieu: X, etablissement: AUBERGE });
    poser(C, { lieu: X });
    g().changerDeCompagnie('b1', C);
    expect(placeDuHeros(g(), 'b1')).toMatchObject({ ou: 'reserve', compagnie: C });
  });

  it('entre deux compagnies hors de la carte : il passe', () => {
    poser(B, null);
    poser(C, null);
    g().changerDeCompagnie('b1', C);
    expect(placeDuHeros(g(), 'b1')).toMatchObject({ ou: 'reserve', compagnie: C });
  });

  it('le groupe en route : refusé depuis ou vers la compagnie du groupe, ouvert entre deux autres au même lieu', () => {
    g().fenetreFermer('ecranDuLieu');
    g().mettreEnReserve('a1');
    banc.setState({ travelPlan: EN_ROUTE });
    poser(A, null);
    poser(C, null);
    const avant = g().compagnies;
    g().changerDeCompagnie('a1', C);
    expect([g().compagnies, dernier()]).toEqual([avant, { motif: 'enRoute' }]);
    poser(C, { lieu: X });
    g().changerDeCompagnie('b1', C);
    expect(placeDuHeros(g(), 'b1')).toMatchObject({ ou: 'reserve', compagnie: C });
  });

  it('sur place (`transfererLeReservisteSurPlace`) : refusé entre deux lieux, le logement gardé au même lieu', () => {
    g().fenetreFermer('ecranDuLieu');
    g().mettreEnReserve('a1');
    g().installerLeMembre('a1', { lieu: X });
    const partie = creerPartie(g(), { ...ENTREES_DU_BANC, catalogue: CATALOGUE });
    try {
      expect(partie.transfererLeReservisteSurPlace('a1', C)).toMatchObject({ issue: 'refusee', refus: { motif: 'compagnieAilleurs', qui: 'Bande du hameau' } });
      expect(partie.transfererLeReservisteSurPlace('a1', B).issue).toBe('appliquee');
      expect(reserveDuHeros(partie.etat(), 'a1')).toEqual({ compagnie: B, membre: { heros: expect.objectContaining({ id: 'a1' }), lieu: { noeud: { lieu: X }, depuis: expect.any(Number) } } });
    } finally {
      partie.fermer();
    }
  });
});
