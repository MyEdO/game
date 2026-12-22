/**
 * L'Ambition en étapes que le jeu constate (MyEdO/game#7019) : l'Effet `poserAmbition` pose toutes les étapes d'une
 * Ambition personnelle du narratif au héros désigné, chacune un objectif de la pile porté par lui (`{ heros }`), soldé
 * quand son `quand`, jugé sur lui seul, devient vrai, échoué s'il meurt ; la fin de séance lit ses cases d'Ambition
 * personnelle au solde (`casesConstatees`) au lieu de la coche. CRB 017 l.23, l.25. Une Ambition de groupe va au porteur
 * du Flow du héros désigné, la partie pour le groupe, et la fin de séance lit sa case du groupe à son solde, selon son
 * terme et le modèle (MyEdO/game#7020). LDB 05 l.816, l.837, l.841 ; CRB 017 l.68, l.70
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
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
import { entreeDePiste } from '../engine/journal';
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

/** L'Ambition de groupe `huatl`, à court terme : l'étape `carte`, au drapeau `carte` de son porteur. */
const HUATL: Ambition = {
  id: 'huatl', desc: 'Trouver une carte de Huatl.', groupe: 'ambitionCourte',
  etapes: [{ id: 'carte', desc: 'Tenir la carte.', quand: { kind: 'flag', expr: 'carte' } }],
};
/** L'Ambition de groupe `tlaxtlan`, à long terme : l'étape `monuments`, au drapeau `monuments` de son porteur. */
const TLAXTLAN: Ambition = {
  id: 'tlaxtlan', desc: 'Abattre les monuments.', groupe: 'ambitionLongue',
  etapes: [{ id: 'monuments', desc: 'Abattre les monuments.', quand: { kind: 'flag', expr: 'monuments' } }],
};

/** Le banc au Bourg, le paquet portant `VENGEANCE`, `HUATL` et `TLAXTLAN` : les héros 5e `a1` et `a2`, chacun à 100 sous
 *  de cuivre. */
function ouvrir(): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [VENGEANCE, HUATL, TLAXTLAN] }, projet: null });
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
    expect([reglage('a1').courant, (reglage('a1').valeurs ?? []).map((v) => v.refus)]).toEqual([true, [{ motif: 'caseConstateeParLeScenario' }, { motif: 'caseConstateeParLeScenario' }]]);
    expect([reglage('a2').courant, (reglage('a2').valeurs ?? []).map((v) => v.refus)]).toEqual([false, [null, null]]);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleProgres', true, 'a2');
    banc.getState().fenetreValider('finDeSeance');
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
  });
});

/** La compagnie `Bande` de la réserve, son membre `m1`, sur le banc `banc`. */
function bande(banc: Banc): string {
  banc.getState().creerLaCompagnie('Bande');
  const { compagnies } = banc.getState();
  const id = compagnies[compagnies.length - 1]!.id;
  banc.getState().recruterLeHeros(engage('m1'), id);
  return id;
}
const porteurDe = (o: Objective) => (o.porteur === undefined ? 'partie' : 'compagnie' in o.porteur ? o.porteur.compagnie : o.porteur.heros);
const posees = (banc: Banc) => banc.getState().objectives.map((o) => [porteurDe(o), o.id]);
const poserAuFlowDe = (banc: Banc, ambitionId: string, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId }], undefined, undefined, { heroId });

describe('une Ambition de groupe va au porteur du Flow (MyEdO/game#7020)', () => {
  it('au Flow d’un membre de réserve, sa compagnie ; d’un héros du groupe, la partie ; la personnelle reste au héros', () => {
    const banc = ouvrir();
    const b = bande(banc);
    poserAuFlowDe(banc, 'huatl', 'm1');
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    poserAuFlowDe(banc, 'vengeance', 'm1');
    expect(posees(banc)).toEqual([[b, 'carte'], ['partie', 'monuments'], ['m1', 'second'], ['m1', 'premier']]);
  });

  it('la piste de pose désigne la compagnie porteuse', () => {
    const banc = ouvrir();
    const b = bande(banc);
    const entrees = capterLesEntrees(banc);
    poserAuFlowDe(banc, 'huatl', 'm1');
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    expect(entrees.filter((e) => e.sorte === 'piste')).toEqual([
      entreeDePiste({ genre: 'objectif', issue: 'pose', objectif: { id: 'carte', nom: 'Tenir la carte.' }, porteur: { id: b, nom: 'Bande' } }),
      entreeDePiste({ genre: 'objectif', issue: 'pose', objectif: { id: 'monuments', nom: 'Abattre les monuments.' } }),
    ]);
  });
});

/** Le Destin de chaque héros de `ids`. */
const destins = (banc: Banc, ids: readonly string[]) => ids.map((id) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.fate);
/** Les héros `a1` et `a2` rendus au modèle 4e, celui d'un héros sans `progression`. */
const au4e = (banc: Banc) => banc.setState((s) => ecrireActeur(s, ['a1', 'a2'], ({ progression: _progression, ...h }) => h));

describe('la fin de séance constate la case du groupe d’une Ambition de groupe de la partie (LDB 05 l.837, l.841 ; CRB 017 l.68, l.70)', () => {
  it('5e : l’Ambition à court terme accomplie remplit la case longue, constatée, que personne ne coche ; +1 Destin chacun, son solde consommé, l’objectif libre gardé', () => {
    const banc = ouvrir();
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'libre', titre: 'Un objectif libre.', desc: 'Un objectif libre.', quand: { kind: 'flag', expr: 'carte' } }]);
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'carte' }]);
    relire(banc);
    banc.setState({ net: { ...initialNet(), gmSeat: 0 } });
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    const reglage = reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', 'ambitionLongue');
    expect([reglage.courant, (reglage.valeurs ?? []).map((v) => v.refus)]).toEqual([true, [{ motif: 'caseConstateeParLeScenario' }, { motif: 'caseConstateeParLeScenario' }]]);
    const avant = destins(banc, ['a1', 'a2']);
    banc.getState().fenetreValider('finDeSeance');
    expect(destins(banc, ['a1', 'a2'])).toEqual(avant.map((d) => (d ?? 0) + 1));
    expect(archive(banc)).toEqual([['autre', 'libre', 'atteint']]);
  });

  it('4e : la courte remplit la case courte, la longue la case longue, à chaque héros', () => {
    const banc = ouvrir();
    au4e(banc);
    poserAuFlowDe(banc, 'huatl', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'carte' }]);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2')]).toEqual([50, 50]);
    poserAuFlowDe(banc, 'tlaxtlan', 'a1');
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'monuments' }]);
    relire(banc);
    finDeSeance(banc);
    expect([px(banc, 'a1'), px(banc, 'a2'), archive(banc)]).toEqual([550, 550, []]);
  });
});
