/**
 * La cloche de plongée, sans code qui la nomme : qui la met à l'eau, qui y descend, sa réserve qui se casse à l'heure, le bord qui
 * suffoque quand elle ne fonctionne plus, sa coque sous la pression, et le navire qui la porte en bataille. MDG 21 l.31-39 ; #7491
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { etatDeLaJauge } from '../engine/jauges';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { PossessionInput } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { bord } from '../hote/bord';
import { garanti } from '../lib/garanti';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './verbesDeLaBarre';
import type { VehiculePossede } from './attelage';
import { planEnMer } from './aubeDeVoyage.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { type Scene } from './monde/scene';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { ajouterLaPossession } from './possessionsFlow';
import { dossierDuBien } from './possessionsEnVue';
import { propulsionEnJeu } from './conseilDeBord';
import type { MapRoute, WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const CLOCHE = 'cloche-de-plongee';
const CAT = catalogueDuBanc(SANS_DEROUTE);
const FICHE = garanti(entreeDe('vehicles', CLOCHE, CAT), CLOCHE, 'véhicule livré');
const SURE = garanti(FICHE.profondeurSure, CLOCHE, 'profondeur sûre');
const INDICE = garanti(entreeDe('jauges', FICHE.reserve!.id, CAT), CLOCHE, 'réserve livrée');
const DEPART = 480;
const MER: MapRoute = { a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, perilDie: 0, id: 'mer', modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' };
const CARTE: WorldMap = {
  id: 'm', label: 'Eaux', routes: [MER],
  places: [{ id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } }, { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } }],
};

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const heros = (): Combatant[] => get().party;
const cloche = (): VehiculePossede => garanti(get().possessions.find((p): p is VehiculePossede => p.nature === 'vehicule' && p.vehicleId === CLOCHE), CLOCHE, 'possession');
const aLEau = (): Combatant => garanti(get().travelPlan?.aLEau, CLOCHE, 'coque à l’eau');
const reserve = (): number => etatDeLaJauge(cloche().jauges, INDICE).score;
const heure = (): number => get().gameTime - DEPART;
const perdues = (): number[] => heros().map((h) => h.wounds.max - h.wounds.current);

/** Deux héros, l'un ingénieur, en mer sur une cogue, la cloche avec eux. */
function appareiller(score = INDICE.base): void {
  banc = ouvrirLeBanc({ catalogue: CAT });
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h, i) => (i ? h : { ...h, skills: [...h.skills, { id: 'metier', spec: 'ingenieur', characteristic: 'dexterite' as const, advances: 20 }] })),
    worldMap: CARTE, gameTime: DEPART, lastUpkeepDay: 0, lastNightDay: 0, vessel: { uid: 'cogue-1', vehicleId: 'cogue', jauges: moralDeTest() },
  });
  set(avecLaPosition(get(), { lieu: lieuDeTest('A') }));
  ajouterLaPossession(get, banc.setState, { ownerId: heros()[0].id, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: CLOCHE, jauges: { [INDICE.id]: { score } } } as PossessionInput);
  set({ travelPlan: { ...garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), MER.id, 'traversée'), interrupted: true } });
}
/** Joue `choix` à chaque fenêtre de plongée, dans l'ordre, les Tests à `d100`. */
const plonger = (choix: string[], d100 = 1): void => lesDesA(5, d100, () => { get().plongerEnMer(); poursuivre(choix); });
const poursuivre = (choix: string[]): void => {
  const reste = [...choix];
  draineCascade(get, 400, undefined, (e) => (e.kind === 'plongeeEnMer' ? reste.shift() ?? 'remonter' : e.kind === 'choixDeRemonter' ? 'rester' : undefined));
};
const fois = (n: number): string[] => Array.from({ length: n }, () => 'rester');

beforeEach(() => appareiller());

describe('le navire la met à l’eau, le groupe y descend', () => {
  it('l’écran la nomme, et la fenêtre met à l’eau ceux du groupe qui sont en état', () => {
    expect(bord(get(), false, 1)[0].elements.find((e) => e.id === 'plongee')).toMatchObject({ refus: null });
    get().plongerEnMer();
    expect([aLEau().crewIds, aLEau().id]).toEqual([heros().map((h) => h.id), cloche().uid]);
    expect(get().pendingCascade).toBeTruthy();
  });

  it('le joueur choisit qui descend ; personne à bord, elle ne descend pas', () => {
    const [un, deux] = heros().map((h) => `membre/${h.id}`);
    get().plongerEnMer();
    const offertes = (): string[] => avanceJusquAuGenre(get, 'plongeeEnMer').options!.map((o) => o.key);
    expect(offertes()).toEqual(['plonger', un, deux, 'remonter']);
    avanceEtapeCascade(get, undefined, () => un);
    expect([aLEau().crewIds, offertes()]).toEqual([[heros()[1].id], ['plonger', un, deux, 'remonter']]);
    avanceEtapeCascade(get, undefined, () => deux);
    expect(offertes()).toEqual([un, deux, 'remonter']);
    avanceEtapeCascade(get, undefined, () => 'remonter');
    draineCascade(get);
    expect([get().travelPlan?.aLEau, heure()]).toEqual([undefined, 0]);
  });

  it('dix minutes au fond ne font pas avancer le navire ; hissée, elle est rendue au groupe', () => {
    const depart = get().travelPlan!.kmDone;
    plonger(['plonger', 'rester']);
    expect([heure(), get().travelPlan!.kmDone - depart, get().travelPlan?.aLEau, reserve(), ...perdues()]).toEqual([20, 0, undefined, INDICE.base, 0, 0]);
  });

  it('relue au fond, la plongée reprend où elle en était', () => {
    get().plongerEnMer();
    avanceEtapeCascade(get, undefined, () => 'plonger');
    avanceJusquAuGenre(get, 'plongeeEnMer');
    const relu = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    relu.setState({ catalogue: CAT });
    const suites = [banc, relu].map((b) => { banc = b; const { altitude, crewIds } = aLEau(); poursuivre(['rester', 'remonter']); return [altitude, crewIds?.length, heure(), get().travelPlan?.aLEau]; });
    expect(suites).toEqual([[-SURE, 2, 20, undefined], [-SURE, 2, 20, undefined]]);
  });
});

describe('Expérimental 5 : le Test de l’heure (MDG 21 l.39)', () => {
  it('un double raté casse un cran, un simple échec et une réussite rien', () => {
    for (const [d100, attendu] of [[99, INDICE.base - 1], [98, INDICE.base], [1, INDICE.base]]) {
      appareiller();
      plonger(['plonger', ...fois(5)], d100);
      expect([d100, heure(), reserve()]).toEqual([d100, 60, attendu]);
    }
  });

  it('l’heure à la surface ne l’use pas', () => {
    lesDesA(5, 99, () => { get().laisserPasserLeTemps(180); draineCascade(get); });
    expect(reserve()).toBe(INDICE.base);
  });

  it('le Test se jette par celui des plongeurs qui sait, resté sur le navire il ne le jette plus', () => {
    const jeteurs = (choix: string[]): (string | undefined)[] => {
      appareiller();
      const vus: (string | undefined)[] = [], reste = [...choix];
      lesDesA(5, 98, () => {
        get().plongerEnMer();
        draineCascade(get, 400, (e) => { if (e.kind === 'testDeclenche') vus.push(e.actorId); return undefined; },
          (e) => (e.kind === 'plongeeEnMer' ? reste.shift() ?? 'remonter' : undefined));
      });
      return [...new Set(vus)];
    };
    const [un, deux] = heros().map((h) => h.id);
    expect(jeteurs(['plonger', ...fois(5)])).toEqual([un]);
    expect(jeteurs([`membre/${un}`, 'plonger', ...fois(5)])).toEqual([deux]);
  });

  it('au dernier cran, elle cesse de fonctionner : ceux du fond suffoquent, pas ceux du navire', () => {
    appareiller(1);
    const [, deux] = heros().map((h) => `membre/${h.id}`);
    plonger([deux, 'plonger', ...fois(8)], 99);
    expect(reserve()).toBe(0);
    const [auFond, surLeNavire] = perdues();
    expect([auFond > 0, surLeNavire]).toEqual([true, 0]);
  });
});

describe('elle se répare', () => {
  /** L'ingénieur a ses outils ; le choix `option` se prend, son Test à `d100`, le dé des Blessures à 5. */
  const reparer = (option: string, d100 = 1): void => {
    lesDesA(5, d100, () => { get().reparerEnRoute(cloche().uid); avanceEtapeCascade(get, undefined, () => option); draineCascade(get, 20, undefined, () => 'terminer'); });
  };
  const offertes = (): string[] => (dossierDuBien(get(), heros()[0].id, cloche().uid)?.reparer?.gestes ?? []).filter((x) => !x.refus).map((x) => x.cle);
  const outiller = (): void => set({ party: heros().map((h, i) => (i ? h : { ...h, items: [...(h.items ?? []), garanti(itemFromTrappingById('outils-professionnels-ingenieur', idsDeTest), 'outils', 'objet')] })) });
  const CRAN = `avarie/${INDICE.id}/0`;

  it('une heure et un Test rendent un cran, jusqu’à l’Indice ; manqué, l’heure passe et rien n’est rendu ; sans outils, nul ne s’y met', () => {
    appareiller(INDICE.base - 1);
    expect(offertes()).toEqual([]);
    outiller();
    reparer(CRAN, 95);
    expect([reserve(), heure()]).toEqual([INDICE.base - 1, 60]);
    reparer(CRAN);
    expect([reserve(), heure(), offertes()]).toEqual([INDICE.base, 120, []]);
  });

  it('sa coque se rafistole', () => {
    outiller();
    const max = garanti(FICHE.hull, CLOCHE, 'coque').char.B;
    set({ possessions: get().possessions.map((p) => (p.uid === cloche().uid ? { ...p, wounds: { current: max - 20, max } } as VehiculePossede : p)) });
    reparer('fortune');
    expect(cloche().wounds!.current).toBeGreaterThan(max - 20);
    expect(cloche().blessuresRafistolees).toBe(cloche().wounds!.current - (max - 20));
  });
});

describe('en bataille, au bout du câble', () => {
  const scene = (): Scene => ({
    ...emptyScene('s', 30, 30, CAT), metresPerTile: 4, layers: [{ z: 0, tiles: Array.from({ length: 900 }, () => 'eau') }],
    entities: [
      { id: 'navire', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 8, y: 10 }, facing: 'E' },
      { id: 'cloche', kind: 'personnage', vehicule: { id: CLOCHE }, pos: { x: 13, y: 10 }, facing: 'E', equipage: personnagesDeScene('plongeur') },
      { id: 'plongeur', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 13, y: 10 } },
      { id: 'corsaire', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 28, y: 28 } },
    ],
    encounters: [{ id: 'enc', members: [
      { entityId: { id: 'navire' }, camp: 'groupe', navireDeCampagne: true }, { entityId: { id: 'cloche' }, camp: 'groupe' }, { entityId: { id: 'plongeur' }, camp: 'groupe' }, { entityId: { id: 'corsaire' }, camp: 'ennemis' },
    ] }],
  });
  const lu = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  const offertes = (): string[] => {
    const s = get();
    return offresDeLActif({ scene: s.scene, active: lu('navire'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.gate.ok).map((o) => o.actionId).filter((id) => id === 'plongee' || id === 'remontee');
  };
  const tour = (): void => donnerUnTourNeuf(banc, 'navire', { movedPreAction: false });
  const combattre = (contre = true): void => {
    get().lancerLaScene(scene());
    set({ battle: null, travelPlan: null });
    get().lancerLeCombat('enc', undefined, { noSurprise: true });
    lancerLeRoundDu(banc);
    const n = lu('navire'), c = lu('cloche'), empreinte = garanti(entreeDe('vehicles', 'cogue', CAT)?.hull?.footprint, 'cogue', 'empreinte');
    c.pos = { ...c.pos!, x: n.pos!.x + empreinte + (contre ? 0 : 4), y: n.pos!.y };
    tour();
  };

  it('la barre du navire qu’elle touche la fait descendre et remonter ; elle ne bouge pas d’elle-même', () => {
    combattre();
    expect([offertes(), propulsionEnJeu(get, lu('cloche')).m]).toEqual([['plongee'], 0]);
    get().plonger();
    franchirLeRound(banc, ['navire']); lancerLeRoundDu(banc); tour();
    expect([lu('cloche').altitude, lu('plongeur').altitude, lu('navire').altitude, offertes()]).toEqual([-SURE, -SURE, undefined, ['plongee', 'remontee']]);
    get().remonter();
    franchirLeRound(banc, ['navire']); lancerLeRoundDu(banc); tour();
    expect(lu('cloche').altitude).toBeUndefined();
  });

  it('loin de tout navire, nul ne la fait descendre', () => {
    combattre(false);
    expect(offertes()).toEqual([]);
  });
});
