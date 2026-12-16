/**
 * L'Ambition personnelle en étapes que le jeu constate (MyEdO/game#7019) : l'Effet `poserAmbition` pose toutes les étapes
 * d'une Ambition du narratif au héros désigné, chacune un objectif de la pile porté par lui (`{ heros }`), soldé quand son
 * `quand`, jugé sur lui seul, devient vrai, échoué s'il meurt ; la fin de séance lit ses cases d'Ambition personnelle au
 * solde (`casesConstatees`) au lieu de la coche. CRB 017 l.23, l.25
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyEffects, relireLesConditionsDEtat } from './combatEffects';
import { premierTour } from './tourDeCampagne';
import { lireSave, snapshotSave } from './persistance/save';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { initialNet, type Objective } from './etat';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { WorldMap } from './worldMap';

const BOURG = lieuDeTest('bourg');
const CARTE = { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' } }] } as WorldMap;

/** L'Ambition `vengeance` : l'étape `premier`, une bourse d'au moins 150 sous de cuivre, puis l'étape `second`, au
 *  drapeau `second`. */
const VENGEANCE: Ambition = {
  id: 'vengeance', desc: 'Venger les siens.',
  etapes: [
    { id: 'premier', desc: 'Réunir la prime.', quand: { kind: 'money', atLeast: { brass: 150 } } },
    { id: 'second', desc: 'Abattre le dernier.', quand: { kind: 'flag', expr: 'second' } },
  ],
};

/** Le banc au Bourg, le paquet portant `VENGEANCE` : les héros 5e `a1` et `a2`, chacun à 100 sous de cuivre. */
function ouvrir(): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [VENGEANCE] }, projet: null });
  g().recruterLeHeros(engage('a1'));
  g().recruterLeHeros(engage('a2'));
  banc.setState((s) => ecrireActeur(s, ['a1', 'a2'], (h) => ({ ...withBourseMoney(h, fromBrass(100), idsDeTest), progression: '5e' as const, xp: 0 })));
  return banc;
}

const poser = (banc: Banc, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId: 'vengeance', heroId }]);
const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const vue = (o: Objective & { issue?: 'echoue' }) => [o.porteur && 'heros' in o.porteur ? o.porteur.heros : 'autre', o.id, o.issue ?? 'atteint'];
const pile = (banc: Banc) => banc.getState().objectives.map(vue);
const archive = (banc: Banc) => banc.getState().objectifsSoldes.map(vue);
const enBourse = (banc: Banc, id: string, brass: number) => banc.setState((s) => ecrireActeur(s, id, (h) => withBourseMoney(h, fromBrass(brass), idsDeTest)));
const px = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.xp ?? 0;
/** La fin de séance ouverte par le scénario (`sessionEnd`), puis terminée. */
const finDeSeance = (banc: Banc) => {
  applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
  banc.getState().fenetreValider('finDeSeance');
};

describe('la clé (porteur, id) distingue deux héros à la même étape', () => {
  it('deux entrées ; chacun la solde à son tour ; les deux soldes lus à la fin de séance', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    poser(banc, 'a2');
    expect(pile(banc)).toEqual([['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint'], ['a2', 'second', 'atteint'], ['a2', 'premier', 'atteint']]);
    enBourse(banc, 'a1', 200);
    relire(banc);
    expect(archive(banc)).toEqual([['a1', 'premier', 'atteint']]);
    enBourse(banc, 'a2', 200);
    relire(banc);
    expect(archive(banc)).toEqual([['a1', 'premier', 'atteint'], ['a2', 'premier', 'atteint']]);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
  });

  it('`clearObjective { id }` d’un Flow de scène ne touche pas une étape de héros', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'clearObjective', id: 'premier' }]);
    expect([pile(banc), archive(banc)]).toEqual([[['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']], []]);
  });
});

describe('le `quand` d’une étape se juge au héros seul ; l’étape échoue à sa mort', () => {
  it('seuil 150, héros à 100, groupe à 200 : non atteinte, et l’étape d’un héros vivant reste', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    relire(banc);
    expect([pile(banc), archive(banc)]).toEqual([[['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']], []]);
  });

  it('héros mort : ses étapes échouent, le fait du tour le nomme', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => ({ ...h, dead: true })));
    relire(banc);
    expect([pile(banc), archive(banc)]).toEqual([[], [['a1', 'second', 'echoue'], ['a1', 'premier', 'echoue']]]);
    expect(banc.getState().faitsDuTour.map((f) => f.fait)).toEqual([
      { genre: 'objectif-echoue', numero: 1, porteur: { id: 'a1', nom: 'Héros a1' }, objectif: { id: 'second', nom: 'Abattre le dernier.' } },
      { genre: 'objectif-echoue', numero: 1, porteur: { id: 'a1', nom: 'Héros a1' }, objectif: { id: 'premier', nom: 'Réunir la prime.' } },
    ]);
  });
});

describe('la frontière de sauvegarde', () => {
  it('une partie avec une étape de héros se relit ; un héros inconnu porteur la fait refuser', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    const ecrite = JSON.parse(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')));
    const lue = lireSave(JSON.stringify(ecrite), null);
    expect(typeof lue === 'string' ? lue : lue.data.objectives.map(vue)).toEqual([['a1', 'second', 'atteint'], ['a1', 'premier', 'atteint']]);
    ecrite.data.objectives[0].porteur = { heros: 'inconnu' };
    expect(lireSave(JSON.stringify(ecrite), null)).toBe('sceneInvalide');
  });
});

describe('la fin de séance constate les cases d’un héros à étapes (CRB 017 l.23, l.25)', () => {
  it('une étape soldée : progrès réel, 50 PX une fois ; la dernière : accomplie, 50 + 250 ; la suivante sans solde : rien', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), archive(banc)]).toEqual([50, []]);
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'second' }]);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), pile(banc), archive(banc)]).toEqual([350, [], []]);
    finDeSeance(banc);
    expect(px(banc, 'a1')).toBe(350);
  });

  it('un héros à étapes ne coche pas : la case vaut le constat ; un héros sans étape coche toujours', () => {
    const banc = ouvrir();
    poser(banc, 'a1');
    enBourse(banc, 'a1', 200);
    relire(banc);
    banc.setState({ net: { ...initialNet(), gmSeat: 0 } });
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    const reglage = (pid: string) => reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', 'ambitionPersonnelleProgres', pid);
    expect([reglage('a1').courant, (reglage('a1').valeurs ?? []).map((v) => v.refus)]).toEqual([true, [t('finDeSeance.refus.sansMJ'), t('finDeSeance.refus.sansMJ')]]);
    expect([reglage('a2').courant, (reglage('a2').valeurs ?? []).map((v) => v.refus)]).toEqual([false, [null, null]]);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleProgres', true, 'a2');
    banc.getState().fenetreValider('finDeSeance');
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
  });
});
