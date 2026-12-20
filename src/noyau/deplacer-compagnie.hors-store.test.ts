/**
 * #5474 — l'op du monde `deplacerCompagnie`, jouée depuis un Flow de scène dans une branche `test` par l'exécuteur unique
 * (`runFlow`) : elle pose la position de la compagnie du groupe seule (`avecLaPosition`), ferme l'écran du lieu hors des
 * lieux, se joue sans référent, et son refus pur (en route, nœud absent) passe par le refus de l'Effet `ops` qui la porte
 * (`refusDOuvrirLeFlow`). La Condition `position` d'un Flow joué lit la position de l'état (`conditionCtxDe`).
 *
 * Carte FABRIQUÉE ; la seconde compagnie est créée par la partie (`deuxCompagnies`), le trajet par `partirEnVoyage`.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusDOuvrirLeFlow, runFlow } from './combatEffects';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import type { GameOp } from '../engine/ops';
import type { Condition } from '../data/schemas/grammaire/mecanique';
import type { RefDeLieuEcrite } from '../data/schemas/grammaire/lieu';
import type { WorldMap } from './worldMap';
import { humanizeRefus } from './codex/humanize';
import { avecLaPosition, compagnieParId, positionDuGroupe } from './compagnies';
import { deuxCompagnies } from './compagnies.testkit';

const BOURG = lieuDeTest('bourg');
const HAMEAU = lieuDeTest('hameau');
const AUBERGE = etablissementDeTest('auberge');

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte',
  places: [
    { id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 3, services: [{ id: AUBERGE, kind: { id: 'auberge' }, label: 'L’auberge' }] },
    { id: HAMEAU, label: 'Hameau', pos: { x: 50, y: 0 }, scene: { id: 'hameau' } },
  ],
  routes: [{ id: 'r1', a: { id: BOURG }, b: { id: HAMEAU }, km: 30, modes: ['pied'], perilDie: 0 }],
});

let banc: Banc;
const g = () => banc.getState();
const deplacer = (vers: RefDeLieuEcrite | null): GameOp => ({ op: 'deplacerCompagnie', vers });

/** Joue `ops` dans une branche `test`, Test lancé puis validé. */
function jouer(...ops: GameOp[]): void {
  const branche: Flow = { kind: 'effet', effet: { type: 'ops', ops } };
  runFlow(g, banc.setState, { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: branche, echec: branche });
  g().jetLancer('test');
  g().jetValider('test');
}

/** Le refus de l'Effet `ops` qui porte `ops`. */
const refusDe = (...ops: GameOp[]) => refusDOuvrirLeFlow(g(), { kind: 'effet', effet: { type: 'ops', ops } });

beforeEach(() => {
  banc = ouvrirLeBanc();
  const h = combattantDeTest({ id: 'h-1', label: 'H', kind: 'heros' });
  banc.setState({
    screen: 'campaign', battle: null, mode: 'exploration', party: [h], partyPos: { x: 0, y: 0 },
    flags: {}, journal: [], pendingTest: null, pendingCascade: null,
    worldMap: carte(), ...avecLaPosition(banc.getState(), { lieu: BOURG }),
  });
  g().ensemencerLeTirage(7);
});

describe('#5474 — `deplacerCompagnie`', () => {
  it('entre dans un lieu : la compagnie du groupe seule, l’écran du lieu fermé, la scène intacte', () => {
    const { candidats } = deuxCompagnies(g);
    const { scene, enSceneDepuis } = g();
    jouer(deplacer({ lieu: { id: HAMEAU } }));
    expect(positionDuGroupe(g())).toEqual({ lieu: HAMEAU });
    expect(compagnieParId(g(), candidats)?.position).toEqual({ lieu: BOURG });
    expect(g().lieuOuvert).toBe(false);
    expect(g().scene).toBe(scene);
    expect(g().enSceneDepuis).toBe(enSceneDepuis);
  });

  it('entre dans un établissement : la ref du nœud', () => {
    jouer(deplacer({ lieu: { id: BOURG }, etablissement: { id: AUBERGE } }));
    expect(positionDuGroupe(g())).toEqual({ lieu: BOURG, etablissement: AUBERGE });
  });

  it('sort des lieux (`vers: null`) : hors carte, l’écran du lieu fermé', () => {
    banc.setState({ lieuOuvert: true });
    jouer(deplacer(null));
    expect(positionDuGroupe(g())).toBeNull();
    expect(g().lieuOuvert).toBe(false);
  });

  it('refuse un lieu absent de la carte, un établissement absent du lieu', () => {
    expect(refusDe(deplacer({ lieu: { id: lieuDeTest('ailleurs') } }))).toBe(humanizeRefus({ motif: 'lieuInconnu', id: 'ailleurs' }));
    expect(refusDe(deplacer({ lieu: { id: BOURG }, etablissement: { id: etablissementDeTest('forge') } }))).toBe(humanizeRefus({ motif: 'lieuInconnu', id: 'forge' }));
    expect(refusDe(deplacer({ lieu: { id: HAMEAU } }))).toBeNull();
    expect(refusDe(deplacer(null))).toBeNull();
  });

  it('refuse le groupe en route ; jouée quand même, elle laisse la position intacte', () => {
    g().partirEnVoyage('r1', 'pied');
    expect(g().travelPlan).not.toBeNull();
    expect(refusDe(deplacer({ lieu: { id: HAMEAU } }))).toBe(humanizeRefus({ motif: 'enRoute' }));
    expect(refusDe(deplacer(null))).toBe(humanizeRefus({ motif: 'enRoute' }));
    const avant = positionDuGroupe(g());
    runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [deplacer({ lieu: { id: HAMEAU } })] } });
    expect(positionDuGroupe(g())).toEqual(avant);
  });

  it('se joue sans référent : un groupe sans héros la joue, et son refus passe avant le référent', () => {
    banc.setState({ party: [] });
    expect(refusDe(deplacer({ lieu: { id: HAMEAU } }))).toBeNull();
    expect(refusDe(deplacer({ lieu: { id: lieuDeTest('ailleurs') } }))).toBe(humanizeRefus({ motif: 'lieuInconnu', id: 'ailleurs' }));
    runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [deplacer({ lieu: { id: HAMEAU } })] } });
    expect(positionDuGroupe(g())).toEqual({ lieu: HAMEAU });
  });
});

describe('#5753 — `deplacerCompagnie` désigne une compagnie de la partie (`compagnie`)', () => {
  const deplacerLa = (compagnie: string, vers: RefDeLieuEcrite | null): GameOp => ({ op: 'deplacerCompagnie', compagnie: { id: compagnie }, vers });

  it('pose la position de la compagnie désignée seule ; celle du groupe et l’écran du lieu intacts', () => {
    const { candidats } = deuxCompagnies(g);
    banc.setState({ lieuOuvert: true });
    jouer(deplacerLa(candidats, { lieu: { id: HAMEAU } }));
    expect(compagnieParId(g(), candidats)?.position).toEqual({ lieu: HAMEAU });
    expect(positionDuGroupe(g())).toEqual({ lieu: BOURG });
    jouer(deplacerLa(candidats, null));
    expect(compagnieParId(g(), candidats)?.position).toBeNull();
    expect(positionDuGroupe(g())).toEqual({ lieu: BOURG });
    expect(g().lieuOuvert).toBe(true);
  });

  it('le trajet du groupe ne la retient pas', () => {
    const { candidats } = deuxCompagnies(g);
    g().partirEnVoyage('r1', 'pied');
    expect(refusDe(deplacerLa(candidats, { lieu: { id: HAMEAU } }))).toBeNull();
    jouer(deplacerLa(candidats, { lieu: { id: HAMEAU } }));
    expect(compagnieParId(g(), candidats)?.position).toEqual({ lieu: HAMEAU });
  });

  it('refuse une compagnie que la partie n’a pas ; jouée quand même, elle laisse les compagnies intactes', () => {
    deuxCompagnies(g);
    const op = deplacerLa('fantome', { lieu: { id: HAMEAU } });
    expect(refusDe(op)).toBe(humanizeRefus({ motif: 'compagnieInconnue', id: 'fantome' }));
    const { compagnies, lieuOuvert } = g();
    runFlow(g, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [op] } });
    expect(g().compagnies).toEqual(compagnies);
    expect(g().lieuOuvert).toBe(lieuOuvert);
  });
});

describe('#5474 — un Flow joué lit la position de l’état (`position`, `conditionCtxDe`)', () => {
  /** Joue `si condition alors drapeau` et rend le drapeau. */
  const vraie = (condition: Condition): boolean => {
    banc.setState({ flags: {} });
    runFlow(g, banc.setState, { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'setFlag', flag: 'vu' } } });
    return !!g().flags.vu;
  };
  const au = (lieu: RefDeLieuEcrite): Condition => ({ kind: 'position', lieu });
  const BOURG_SEUL: RefDeLieuEcrite = { lieu: { id: BOURG } };
  const L_AUBERGE: RefDeLieuEcrite = { lieu: { id: BOURG }, etablissement: { id: AUBERGE } };

  it('au lieu seul : vraie au bourg et dans son auberge, fausse au hameau', () => {
    expect(vraie(au(BOURG_SEUL))).toBe(true);
    jouer(deplacer(L_AUBERGE));
    expect(vraie(au(BOURG_SEUL))).toBe(true);
    jouer(deplacer({ lieu: { id: HAMEAU } }));
    expect(vraie(au(BOURG_SEUL))).toBe(false);
    expect(vraie(au({ lieu: { id: HAMEAU } }))).toBe(true);
  });

  it('à l’établissement : vraie dans l’auberge, fausse au bourg sans établissement', () => {
    expect(vraie(au(L_AUBERGE))).toBe(false);
    jouer(deplacer(L_AUBERGE));
    expect(vraie(au(L_AUBERGE))).toBe(true);
  });

  it('fausse hors carte', () => {
    jouer(deplacer(null));
    expect(vraie(au(BOURG_SEUL))).toBe(false);
  });
});
