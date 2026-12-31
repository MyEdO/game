/** Un geste du champ (#5142) ou d'une fenêtre (#4887) attend celle que l'arbitre montre (`modaleActive`), et le refus se dit. */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { beforeEach, describe, expect, it } from 'vitest';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';
import { etatDeLaBarre } from './actionRegistry';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroDuDuel, ouvrirLeDuel } from './combatDeTest.testkit';
import { combatantClickActs } from './combatOrParty';
import type { Jeu } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { idDeLAttaque } from './attaque.testkit';

let banc: Banc;
let E: Combatant;
const g = () => banc.getState();
const attaquer = () => g().cliquerLaCase({ ...E.pos! }, E.id, { confirm: true });
beforeEach(() => {
  banc = ouvrirLeBanc({ graine: 7 });
  const duel = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel()] }, 'enc-mutants');
  E = duel.E;
  duel.poser(E, { x: duel.H.pos!.x + 1, y: duel.H.pos!.y });
});

const FENETRES = {
  destin: { pendingFateSave: { heroId: 'inconnu', source: 'hit' } },
  designationHeros: { pendingDesignationHeros: { candidats: [] } },
  cibleDeMonture: { pendingMountTarget: { mountId: 'm' } },
  repos: { pendingRest: { perHero: {} } },
  butin: { pendingLoot: { title: 'Butin', money: { gold: 0, silver: 1, brass: 0 } } },
  relacheATerre: { pendingShoreLeave: {} },
  document: { document: { genre: 'auteur', title: 'Lettre', text: '…', remise: 1 } },
} as unknown as Record<string, Partial<Jeu>>;

describe('le clic du champ et la barre lisent la même main (MyEdO/game#5142)', () => {
  it('témoin : sans fenêtre, la barre est ouverte et le clic attaque', () => {
    expect([etatDeLaBarre(g()).forme, combatantClickActs(g, E)]).toEqual(['ouverte', true]);
    attaquer();
    expect(g().pendingCascade).not.toBeNull();
  });

  it.each(Object.keys(FENETRES))('sous %s, la barre est tenue, le clic se refuse et ne commet rien', (cle) => {
    banc.setState(FENETRES[cle]);
    expect([etatDeLaBarre(g()).forme, combatantClickActs(g, E)]).toEqual(['tenue', false]);
    attaquer();
    g().cliquerLaCase({ x: 0, y: 0 });
    expect(g().refus?.raison).toEqual({ motif: 'mainTenue' });
    expect([g().pendingCascade, g().battle!.acted, g().battle!.movementUsed]).toEqual([null, false, 0]);
  });
});

describe('un geste ne joue que la fenêtre montrée (MyEdO/game#4887)', () => {
  const jouer = (type: string, args: unknown[]) => {
    let refus: RaisonDuRefus | null = null;
    appliquerLIntentionDUnSiege(g, 0, type, args, (r) => { refus = r; });
    return refus;
  };

  it('un jet sous le Destin se refuse, à chaque verbe de sa fenêtre ; le Destin tranché, il se joue', () => {
    attaquer();
    const id = idDeLAttaque(g());
    banc.setState(FENETRES.destin);
    for (const [type, ...args] of [['jetLancer', 'cascade', id], ['jetValider', 'cascade'], ['jetRegler', 'cascade', 'choix', 'x', id], ['fenetreFermer', 'cascade']] as const) {
      expect(jouer(type, args), type).toEqual({ motif: 'mainTenue' });
    }
    expect(g().pendingCascade!.participants[0].meta!.coup, 'aucun dé jeté').not.toHaveProperty('result.attackerRoll');
    banc.setState({ pendingFateSave: null });
    expect(jouer('jetLancer', ['cascade', id])).toBeNull();
    expect(g().pendingCascade!.participants[0].meta!.coup).toHaveProperty('result.attackerRoll');
  });
});
