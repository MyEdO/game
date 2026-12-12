/** #6819 — Une fin d'effet déclenche deux Tests de traversée en ligne pendant le passage de Tour. */
import { describe, expect, it } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { ligneDeFinDEffet } from '../engine/conditions';
import { ligneDeTexte } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { ouvrirLeBanc } from './banc.testkit';
import { advanceTurn, etatDeTourNeuf } from './combatFlow';
import { emptyScene } from './monde/scene';

const ARRIVEE = { x: 7, y: 5 };
const EFFET = 'Rafale de la fixture';

function franchir(fin: 'round' | 'tour sauté') {
  const { getState, setState } = ouvrirLeBanc();
  const scene = emptyScene('traversee-de-test');
  scene.metresPerTile = 2;
  const h = combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 2, y: 2 } });
  const suivant = combattantDeTest({ id: 'suivant', kind: 'heros', pos: { x: 3, y: 2 } });
  const absent = combattantDeTest({
    id: 'absent', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, pos: { x: 8, y: 8 },
    ...(fin === 'round' ? { summon: { byId: 'e', expiresAtRound: 2 } } : { dead: true }),
  });
  const e = combattantDeTest({
    id: 'e', label: 'Poussé', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, pos: { x: 5, y: 5 },
    activeEffects: [{
      label: EFFET, bonus: 0,
      duration: fin === 'round' ? { scale: 'rounds', left: 1 } : { scale: 'tours', par: absent.id, left: 1 },
      flowAtExpiry: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'push', meters: 4, direction: 'E' }] } },
    }],
  });
  const order = fin === 'round' ? [suivant.id, e.id, absent.id, h.id] : [h.id, absent.id, suivant.id, e.id];
  setState({
    mode: 'battle', scene, party: [h, suivant],
    battle: {
      ...etatDeTourNeuf(), combatants: [h, suivant, e, absent], order, baseOrder: [...order], turn: order.indexOf(h.id),
      round: 1, log: [], over: null,
      zones: [
        { label: 'Seuil', tiles: [{ x: 6, y: 5 }], rounds: 3, casterId: h.id, crossTest: { characteristic: 'agilite', difficulty: 'intermediaire' } },
        { label: 'Fossé', tiles: [ARRIVEE], rounds: 3, casterId: h.id, crossTest: { characteristic: 'force', difficulty: 'intermediaire' } },
      ],
    },
  });
  advanceTurn(getState, setState);
  const bataille = getState().battle!;
  const cible = bataille.combatants.find((c) => c.id === e.id)!;
  expect(cible.pos).toEqual(ARRIVEE);
  expect(cible.activeEffects).toEqual([]);
  const lignes = bataille.log.filter((l) => l.actorId === e.id);
  expect(lignes.filter((l) => l.kind === 'deplacement').map((l) => l.entree)).toEqual(
    ['Seuil', 'Fossé'].map((zone) => ligneDeTexte(t('cf.traverseeDeZone', { name: nomDe(cible), zone }))),
  );
  expect(lignes.filter((l) => l.entree.sorte === 'jet')).toMatchObject([
    { kind: 'detail', entree: { camp: { sujet: { teste: { characteristic: 'agilite' } } } } },
    { kind: 'detail', entree: { camp: { sujet: { teste: { characteristic: 'force' } } } } },
  ]);
  const etats = lignes.filter((l) => l.kind === 'etat').map((l) => l.entree);
  expect(etats).toEqual([
    ligneDeFinDEffet(cible, EFFET),
    ligneDeTexte(t('cf.pousse', { name: nomDe(cible), m: 4 })),
  ]);
  expect(getState().pendingLogQueue).toEqual([]);
  return bataille;
}

describe('Le journal de la bataille courante à la fin du Tour (#6819)', () => {
  it('garde les deux jets de traversée et la purge ultérieure de l’invocation à la fin du Round', () => {
    const b = franchir('round');
    expect(b.round).toBe(2);
    expect(b.combatants.map((c) => c.id)).not.toContain('absent');
    expect(b.order).not.toContain('absent');
    expect(b.baseOrder).not.toContain('absent');
  });

  it('garde les deux jets du Tour sauté à l’ouverture du Tour suivant dans le même Round', () => {
    const b = franchir('tour sauté');
    expect([b.round, b.order[b.turn]]).toEqual([1, 'suivant']);
  });
});
