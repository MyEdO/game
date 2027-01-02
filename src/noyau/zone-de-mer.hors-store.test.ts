import { beforeEach, describe, expect, it } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import type { CascadeStep } from './pendings/cascade';

/** Les Îles changeantes : un navire les passe, s'y arrête, s'y égare ou en est rejeté. SWC 02 l.35-67 */

const MILLES = 210;
const BRISE = { label: 'Brise fraîche', jusqua: 30 * 24 * 60, meteo: { precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: 'degage' }, vent: { id: 'brise-fraiche' } } } as const;
let banc: Banc;
const get = () => banc.getState();
const mer = () => get().travelPlan!.sea!;

/** Le navigateur seul en état, Orientation 68, avec `plus`, sur la route d'un port à Tor Koruali ou en `retour`. */
function appareiller({ plus = {}, retour = false, fast = false, port = 'tor-koruali' }: { plus?: Partial<Combatant>; retour?: boolean; fast?: boolean; port?: 'tor-koruali' | 'erengrad' } = {}): void {
  const [navigateur] = tousLesHerosDeScenario(idsDeTest);
  const [a, b] = carteDeMer.places;
  banc.setState({
    party: [{
      ...navigateur, shipRole: 'navigateur', talents: [], items: [],
      ...plus,
      skills: [{ id: 'orientation', characteristic: 'intelligence', advances: 40 }, ...(plus.skills ?? [])],
    }],
    worldMap: { ...carteDeMer, places: [a, { ...b, port: { ...b.port!, navalPort: { id: port } } }], routes: [{ ...carteDeMer.routes[0], km: MILLES }] },
    ...avecLaPosition(get(), { lieu: retour ? b.id : a.id }),
    gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: {}, crew: [{ role: 'mousse', count: 15 }], meteosImposees: [BRISE] },
  });
  seedBattleRng(1);
  get().partirEnVoyage(carteDeMer.routes[0].id, 'mer', { cadence: 'jourParJour', ...(fast ? { fast: true } : {}) });
}

const courante = (): CascadeStep | undefined => { const p = get().pendingCascade; return p?.participants[p.cursor]; };

/** Joue le jour jusqu'à l'étape `kind`, sans la jouer. */
function jusqua(kind: string): CascadeStep {
  for (let i = 0; i < 60 && get().pendingCascade && courante()?.kind !== kind; i++) avanceEtapeCascade(get, () => 30);
  const etape = courante();
  expect(etape?.kind).toBe(kind);
  return etape!;
}
const auTest = () => jusqua('equipage-zone-de-mer');
const jouer = (de: number) => avanceEtapeCascade(get, () => de);

/** Joue le reste du jour ; rend les genres d'étape joués. */
function finirLeJour(): string[] {
  const joues: string[] = [];
  for (let i = 0; i < 60 && get().pendingCascade; i++) { const kind = avanceEtapeCascade(get, () => 30); if (kind) joues.push(kind); }
  return joues;
}

const reperes = () => get().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'zoneDeMer' ? [[e.detail.dr, e.detail.repere]] : []));
const modificateurs = (etape: CascadeStep) => etape.meta?.aggregateDRMods?.map((m) => [m.label, m.dr]) ?? [];
const objet = (id: string) => itemFromTrappingById(id, idsDeTest)!;
const talent = (talentId: string) => ({ id: talentId, times: 1 });

beforeEach(() => { banc = ouvrirLeBanc(); });

describe('le Test du jour dans les Îles changeantes, une issue par bande de DR (SWC 02 l.63-67)', () => {
  it('remplace l’Orientation du jour, à −2 DR sans Seconde vue', () => {
    appareiller();
    const etape = auTest();
    expect(mer().zone).toMatchObject({ de: MILLES - 200, a: MILLES });
    expect(modificateurs(etape)).toEqual([['Sans Seconde vue', -2]]);
    jouer(40);
    expect(finirLeJour()).not.toContain('equipage-orientation');
  });

  it('+4 et plus : le trajet restant est divisé par sept, et le navire est sorti d’affaire', () => {
    appareiller();
    auTest();
    const milles = mer().milesToday;
    jouer(1);
    expect(reperes()).toEqual([[10, 'Un vent mystérieux se lève']]);
    expect(MILLES - mer().milesToday).toBe(Math.round((MILLES - milles) / 7));
    expect(mer().zone).toBeUndefined();
  });

  it('0 à +3 : le navire tient sa route', () => {
    appareiller();
    auTest();
    const milles = mer().milesToday;
    jouer(40);
    expect(reperes()).toEqual([[2, 'Le passage est tenu']]);
    finirLeJour();
    expect(get().travelPlan!.kmDone).toBe(milles);
    expect(mer().zone).toBeDefined();
  });

  it('−1 : 2d10 heures d’attente ôtées à la Progression du jour, puis un nouveau Test', () => {
    appareiller({ plus: { items: [objet('eclat-de-voie')] } });
    expect(modificateurs(auTest())).toEqual([['Sans Seconde vue', -2], ['Éclat de voie', 1]]);
    const milles = mer().milesToday;
    jouer(65);
    expect(reperes()).toEqual([[-1, 'Le navire est immobilisé']]);
    const { heures } = mer().zone!.jour!;
    expect(heures).toBeGreaterThanOrEqual(2);
    expect(heures).toBeLessThanOrEqual(20);
    expect(mer().milesToday).toBe(Math.round(milles * (1 - heures / 24)));
    auTest();
    jouer(40);
    expect(reperes()).toHaveLength(2);
    finirLeJour();
    expect(mer().zone!.jour).toBeUndefined();
  });

  it('−2 à −4 : le navire s’égare, 1d100+100 milles plus loin, ressorti au large', () => {
    appareiller();
    auTest();
    jouer(65);
    expect(reperes()).toEqual([[-2, 'Le navire ressort de la zone, égaré']]);
    const ecart = get().travelPlan!.km - MILLES;
    expect(ecart).toBeGreaterThanOrEqual(101);
    expect(ecart).toBeLessThanOrEqual(200);
    expect(mer().zone).toMatchObject({ de: MILLES - 200 + ecart, a: MILLES + ecart });
    finirLeJour();
    expect(get().travelPlan!.kmDone).toBe(MILLES - 200);
  });

  it('−5 et moins : le navire ressort par où il est entré, à l’aller comme au départ d’Ulthuan', () => {
    for (const retour of [false, true]) {
      banc = ouvrirLeBanc();
      appareiller({ retour });
      auTest();
      jouer(95);
      expect(reperes()).toEqual([[-8, 'Le navire ressort par où il est entré']]);
      finirLeJour();
      expect(get().travelPlan).toMatchObject({ kmDone: retour ? 0 : MILLES - 200, km: MILLES });
    }
  });
});

describe('ce que le navigateur apporte (SWC 02 l.43, l.53-55)', () => {
  it('la Seconde vue lève le malus', () => {
    appareiller({ plus: { talents: [talent('seconde-vue')] } });
    expect(modificateurs(auTest())).toEqual([]);
  });

  it.each([[10, [['Carte marine magique', 2]]], [95, []]])('la carte marine magique se lit d’un Test combiné : au dé %i, %j', (de, attendus) => {
    appareiller({ plus: {
      talents: [talent('seconde-vue'), talent('lire-ecrire')], items: [objet('carte-marine-magique')],
      skills: [{ id: 'langue', spec: 'eltharin', characteristic: 'intelligence', advances: 5 }, { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 40 }],
    } });
    const prealable = jusqua('mer-zone-prealable');
    expect(prealable).toMatchObject({ difficulty: 'complexe', second: { teste: { skill: { id: 'orientation' } }, difficulty: 'complexe' } });
    jouer(de);
    expect(modificateurs(auTest())).toEqual(attendus);
  });
});

describe('où la zone se pose (SWC 02 l.37-43)', () => {
  it('une traversée rapide qui la passe se joue jour par jour', () => {
    appareiller({ fast: true });
    auTest();
  });

  it('une route entre deux ports hors d’Ulthuan n’en a pas', () => {
    appareiller({ port: 'erengrad' });
    expect(mer().zone).toBeUndefined();
    jusqua('equipage-orientation');
  });
});
