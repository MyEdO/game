import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { recruterLEquipage, renvoyerLEquipage } from './portFlow';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { fromBrass, toBrass } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { ensureBourse, bourseInstanceOf } from '../engine/bourse';
import type { EntreeDuJournal } from '../engine/journal';
import type { CampaignVessel } from './etat';
import type { Get, Set } from './flowTypes';
import { initialNet } from './etat';
import { avecLaPosition } from './compagnies';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

/**
 * RECRUTEMENT à quai (#228, escale-hub) — embauche/débarquement salariés (MDG 77 l.11-20).
 * Le moteur NE DÉBITE PAS à l'embauche (aucune avance dans le modèle #216 : la solde se prélève à
 * l'entretien hebdomadaire) — la bourse ne bouge donc jamais ici ; seule la solde hebdomadaire recalcule.
 */
function mkStore(vessel: CampaignVessel | null) {
  const hero = ensureBourse(combattantDeTest({ id: 'h1', label: 'h1', items: [] }), idsDeTest);
  bourseInstanceOf(hero)!.money = fromBrass(100000);
  const worldMap = { id: 'm', label: 'Mer', places: [{ id: 'A', label: 'Port', pos: { x: 0, y: 0 } }], routes: [] };
  const initial = etatInitialDuJeu();
  let state = {
    vessel, party: [hero], possessions: [], journal: [] as EntreeDuJournal[], net: initialNet(), compagnieDuGroupe: initial.compagnieDuGroupe,
    ...avecLaPosition(initial, { lieu: lieuDeTest('A') }), worldMap,
  };
  const log = (msg: EntreeDuJournal | EntreeDuJournal[]) => {
    state = { ...state, journal: [...state.journal.slice(-40), ...[msg].flat()] };
  };
  const catalogue = catalogueDuBanc();
  const get = (() => ({ ...state, catalogue, ecrireAuJournal: log })) as unknown as Get;
  const set = ((patch: Partial<typeof state>) => { state = { ...state, ...patch }; }) as unknown as Set;
  return { get, set, read: () => state };
}

const baseVessel = (crew?: CampaignVessel['crew']): CampaignVessel => ({
  uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), escale: lieuDeTest('A'), ...(crew ? { crew } : {}),
});

describe('recruterLEquipage / renvoyerLEquipage (#228)', () => {
  it('embauche → crew+1, solde hebdomadaire recalculée, bourse INTACTE (aucune avance)', () => {
    const { get, set, read } = mkStore(baseVessel());
    const before = toBrass(partyMoneyTotal(get));
    recruterLEquipage(get, set, 'timonier', 1);
    const v = read().vessel!;
    expect(v.crew).toEqual([{ role: 'timonier', count: 1 }]);
    // Timonier : 3 CO 12 PA/semaine = 3×240 + 12×12 = 864 sous de cuivre (crew-roles.json).
    expect(weeklyCrewWageBrass(v.crew)).toBe(864);
    expect(toBrass(partyMoneyTotal(get))).toBe(before); // le moteur ne débite qu'à la paie
    expect(read().journal.length).toBeGreaterThan(0);
  });

  it('deux embauches du même rôle → FUSION du compte', () => {
    const { get, set, read } = mkStore(baseVessel());
    recruterLEquipage(get, set, 'mousse', 2);
    recruterLEquipage(get, set, 'mousse', 1);
    expect(read().vessel!.crew).toEqual([{ role: 'mousse', count: 3 }]);
  });

  it('rôles distincts → entrées distinctes ; solde = somme des barèmes', () => {
    const { get, set, read } = mkStore(baseVessel());
    recruterLEquipage(get, set, 'timonier', 1);
    recruterLEquipage(get, set, 'mousse', 1);
    const v = read().vessel!;
    expect(v.crew).toEqual([{ role: 'timonier', count: 1 }, { role: 'mousse', count: 1 }]);
    // Mousse : 1 CO 4 PA = 240 + 48 = 288 ; total 864 + 288 = 1152.
    expect(weeklyCrewWageBrass(v.crew)).toBe(1152);
  });

  it('l’embauche s’arrête à la borne : les places d’Équipage libres, puis la cale jusqu’à son plafond dur en gens de Taille Moyenne (MDG 54 l.21-37, l.73-76 ; MDG 77 l.11-20)', () => {
    // Cogue (Équipage 15, Contenance 300, plafond dur 450) : 1 héros et 13 inscrits laissent 1 place ; 438 Enc de cale en
    // laissent 12 sous le plafond, soit 2.
    const { get, set, read } = mkStore({
      ...baseVessel([{ role: 'mousse', count: 12 }]),
      recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
      cargo: [{ uid: 'lot-1', cargoId: 'sel', enc: 438, basePriceGold: 1 }],
    });
    recruterLEquipage(get, set, 'timonier', 5);
    expect(read().vessel).toMatchObject({
      crew: [{ role: 'mousse', count: 12 }, { role: 'timonier', count: 3 }],
      recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    });
    recruterLEquipage(get, set, 'timonier', 1);
    expect(read().vessel!.crew).toEqual([{ role: 'mousse', count: 12 }, { role: 'timonier', count: 3 }]);
    renvoyerLEquipage(get, set, 'timonier', 5);
    expect(read().vessel).toMatchObject({
      crew: [{ role: 'mousse', count: 12 }],
      recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    });
  });

  it('débarquement décrémente puis SUPPRIME le poste à 0', () => {
    const { get, set, read } = mkStore(baseVessel([{ role: 'timonier', count: 2 }]));
    renvoyerLEquipage(get, set, 'timonier', 1);
    expect(read().vessel!.crew).toEqual([{ role: 'timonier', count: 1 }]);
    renvoyerLEquipage(get, set, 'timonier', 1);
    expect(read().vessel!.crew).toEqual([]);
  });

  it('rôle inconnu / count ≤ 0 → no-op (aucune mutation)', () => {
    const { get, set, read } = mkStore(baseVessel());
    recruterLEquipage(get, set, 'role-fantome', 1);
    recruterLEquipage(get, set, 'timonier', 0);
    renvoyerLEquipage(get, set, 'timonier', 1); // rien à débarquer
    expect(read().vessel!.crew).toBeUndefined();
  });
});
