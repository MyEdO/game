/**
 * UNE BANDE ANNULABLE EN LIGNE (`CascadeStep.annulable`) : ses porteurs sont à plusieurs sièges, son annulation et ses réglages à
 * celui qui l'a déclarée. MDG 14 l.13 ; CRB 024 l.146
 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { ouvrirLeTestEtenduDuGroupe } from './effets/testEtendu';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';

const CARACS = {
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
};
const heros = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', characteristics: CARACS, wounds: blessuresDeBase(10), pos: { x: 5, y: 5 }, ...over });

/** Trois sièges : le 0 tient le déclarant, le 1 un autre porteur, le 2 personne. */
const troisSieges = (ownership: Record<string, number>) =>
  ({ ...initialNet(), mode: 'hote' as const, mySeat: 0, ownership, slots: [0, 1, 0, 0], seatNames: { 0: 'A', 1: 'B', 2: 'C' } });

const courante = (banc: Banc) => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
const geste = (banc: Banc, siege: number, verbe: 'jetAnnuler' | 'jetRegler', args: unknown[]) =>
  appliquerLIntentionDUnSiege(banc.getState, siege, verbe, args as never, () => {});

describe('la bande annulable, à plusieurs sièges', () => {
  it('la manœuvre de deux marins ne s’annule qu’au siège qui l’a déclarée', () => {
    const banc = ouvrirLeBanc();
    const marin = (id: string, shipRole: Combatant['shipRole'], skills: Combatant['skills']) => heros(id, { shipRole, skills });
    const coque = combattantDeTest({ id: 'ship', label: 'Barge', camp: 'groupe', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['m1', 'm2'], pos: { x: 5, y: 5 } });
    banc.setState({
      party: [], facing: { ship: 'N' }, net: troisSieges({ ship: 0, m1: 0, m2: 1 }),
      battle: {
        combatants: [coque, marin('m1', 'timonier', [{ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }]), marin('m2', 'mousse', [{ id: 'escalade', characteristic: 'force', advances: 40 }])],
        order: ['ship'], turn: 0, acted: false, log: [],
      },
    } as never);
    banc.getState().manoeuvrerLeNavire('ship');
    const bande = courante(banc);
    expect(bande?.participants?.map((r) => r.id)).toEqual(['m1', 'm2']);
    for (const siege of [2, 1]) {
      geste(banc, siege, 'jetAnnuler', ['cascade']);
      expect(courante(banc)?.id, `siège ${siege}`).toBe(bande!.id);
    }
    geste(banc, 0, 'jetAnnuler', ['cascade']);
    expect(courante(banc)).toBeUndefined();
  });

  it('le Test étendu aidé se règle et s’annule au siège de son meneur', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    banc.setState({ battle: null, party: [heros('brokk', { characteristics: { ...CARACS, force: 53 } }), heros('salundra')], net: troisSieges({ brokk: 0, salundra: 1 }) });
    ouvrirLeTestEtenduDuGroupe(banc.getState, { type: 'extendedTest', characteristic: 'force', difficulty: 'intermediaire', label: 'Forcer', drCible: 10 });
    const porteurs = () => courante(banc)?.participants?.map((r) => r.id);
    const ouverts = porteurs()!, id = courante(banc)!.id;
    expect(ouverts).toContain('brokk');
    geste(banc, 1, 'jetRegler', ['cascade', 'participants', ['salundra'], id]);
    expect(porteurs()).toEqual(ouverts);
    for (const siege of [2, 1]) {
      geste(banc, siege, 'jetAnnuler', ['cascade']);
      expect(porteurs(), `siège ${siege}`).toEqual(ouverts);
    }
    geste(banc, 0, 'jetAnnuler', ['cascade']);
    expect(courante(banc)).toBeUndefined();
  });
});
