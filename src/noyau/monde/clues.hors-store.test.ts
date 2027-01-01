/**
 * Le CARNET D'INDICES dans le noyau (#670, #2415) : `revealClue`/`discreditClue` par `applyEffects`, survie à la
 * transition de scène, remise à zéro en nouvelle partie, nouveauté vue par siège, et la save du noyau. Le départ en
 * intention chez l'invité : `src/hote/coop/salon.hors-store.test.ts`.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { carnetEnVue } from '../campagne';
import { estNouveauPour } from './clues';
import { affichés, narratif, hero, fixtureScene } from './clues.fixture';
import { applyEffects } from '../effets/effets';
import { withActingSeat } from '../netOwnership';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { entreeDePiste } from '../../engine/journal';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { zonesDuCarnet } from '../../hote/ecran/carnet';
import { chargerSurLeBanc, sansLaCleDeJeu, sauverLeBanc } from '../persistance/save.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('clues — câblage noyau (#670)', () => {
  it('le carnet ne dévoile que les stades atteints et leurs pièces, les épingles et les lectures récentes en tête', () => {
    const dossier = structuredClone(narratif);
    dossier.documents.push({ id: 'pli', titre: 'Pli du soir', prose: 'Le rendez-vous est à minuit.' });
    dossier.indices[0].stades[1].documentId = 'pli';
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-a')], entryId: 'scene-a', narratif: dossier, projet: null });
    const vue = () => carnetEnVue(banc.getState()).affaires;
    expect(vue()).toEqual([]);
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    expect(vue()[0].indices.map((i) => i.lectures)).toEqual([[{ stade: 's1', texte: dossier.indices[0].stades[0].prose, document: null }]]);
    expect(vue()[0].lire).toEqual({ verbe: 'marquerLesIndices', args: [affichés(banc.getState().clues, ['ind-lettre'])] });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre', stade: 's2' }, { type: 'revealClue', indiceId: 'ind-mono' }]);
    banc.getState().epinglerLIndice('ind-mono', true);
    banc.getState().marquerLesIndices(affichés(banc.getState().clues, ['ind-lettre', 'ind-mono']));
    const [affaire] = vue();
    expect(affaire.lire).toBeNull();
    expect(affaire.indices.map((i) => i.id)).toEqual(['ind-mono', 'ind-lettre']);
    expect(affaire.indices[1].lectures.map((l) => l.stade)).toEqual(['s2', 's1']);
    expect(affaire.indices[1].lectures[0].document).toEqual({ id: 'pli', titre: 'Pli du soir', texte: dossier.documents[0].prose });
    expect(banc.getState().document).toBeNull();
  });

  it('l’indice qui envoie à un lieu de la carte le nomme ; les autres se taisent (#4277)', () => {
    const dossier = structuredClone(narratif);
    dossier.indices[0].mene = { id: lieuDeTest('moulin') };
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-a')], entryId: 'scene-a', narratif: dossier, projet: null, worldMap: {
      id: 'carte', label: 'Carte', places: [{ id: lieuDeTest('moulin'), label: 'Le moulin', pos: { x: 0, y: 0 }, scene: { id: 'scene-a' } }], routes: [],
    } });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }, { type: 'revealClue', indiceId: 'ind-mono' }]);
    expect(Object.fromEntries(carnetEnVue(banc.getState()).affaires[0].indices.map((i) => [i.id, i.mene]))).toEqual({ 'ind-lettre': { id: 'moulin', nom: 'Le moulin' }, 'ind-mono': null });
    const [affaire] = zonesDuCarnet(banc.getState())['carnet.affaires'];
    expect(affaire.elements.flatMap((e) => (e.type === 'entite' ? e.elements : [])).filter((e) => e.id === 'lieu')).toMatchObject([{ type: 'puce', valeur: 'Le moulin' }]);
  });

  /** MUTATION : `refute` et `before` permutés dans l'issue de `revealClue` (`noyau/effets/`) — rouge. */
  it('révéler, préciser, écarter puis révéler l’indice : chaque geste désigne la piste et son issue, une entrée chacun', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-a')], entryId: 'scene-a', narratif, projet: null });
    const indice = { id: 'ind-lettre', nom: 'La lettre scellée' };
    const piste = (issue: 'revele' | 'precise' | 'reactive' | 'ecarte') => [entreeDePiste({ genre: 'indice', issue, indice })];
    const capte = (effet: Effect) => {
      const entrees = capterLesEntrees(banc);
      applyEffects(banc.getState, banc.setState, [effet]);
      return [...entrees];
    };
    expect(capte({ type: 'revealClue', indiceId: 'ind-lettre' })).toEqual(piste('revele'));
    expect(banc.getState().clues['ind-lettre'].stadeCourant).toBe('s1');
    expect(capte({ type: 'revealClue', indiceId: 'ind-lettre', stade: 's2' })).toEqual(piste('precise'));
    expect(capte({ type: 'discreditClue', indiceId: 'ind-lettre' })).toEqual(piste('ecarte'));
    expect(banc.getState().clues['ind-lettre'].statut).toBe('refute');
    expect(capte({ type: 'revealClue', indiceId: 'ind-lettre', stade: 's2' })).toEqual(piste('reactive'));
  });

  it('state.clues SURVIT à une transition de scène (campagne-scopé, pas de reset scène)', () => {
    banc.setState({ party: [hero()] });
    const sceneA = fixtureScene('scene-a2');
    const sceneB = fixtureScene('scene-b2');
    banc.getState().chargerLeProjet({ scenes: [sceneA, sceneB], entryId: 'scene-a2', narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    expect(banc.getState().clues['ind-lettre']).toBeDefined();
    banc.getState().quitterLaScene('scene-b2');
    expect(banc.getState().scene?.id).toBe('scene-b2');
    expect(banc.getState().clues['ind-lettre'].stadeCourant).toBe('s1'); // assertion POSITIVE, survit
  });

  it('nouvelle partie (lancerLaScene) REMET le carnet à vide', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-c')], entryId: 'scene-c', narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    expect(Object.keys(banc.getState().clues)).toHaveLength(1);
    banc.getState().lancerLaScene(fixtureScene('scene-d'));
    expect(banc.getState().clues).toEqual({});
  });

  it('`marquerLesIndices` marque le siège LOCAL hors intent (#2415)', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-n')], entryId: 'scene-n', narratif: narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    expect(estNouveauPour(banc.getState().clues['ind-lettre'], 0)).toBe(true);
    banc.getState().marquerLesIndices(affichés(banc.getState().clues, ['ind-lettre']));
    expect(banc.getState().clues['ind-lettre'].vuParSiège).toEqual({ 0: true });
  });

  it('`marquerLesIndices` appliqué AU NOM du siège 1 ne marque que lui : le siège 0 voit encore la nouveauté (#2415)', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-p')], entryId: 'scene-p', narratif: narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    withActingSeat(1, () => banc.getState().marquerLesIndices(affichés(banc.getState().clues, ['ind-lettre'])));
    const c = banc.getState().clues['ind-lettre'];
    expect(c.vuParSiège).toEqual({ 1: true });
    expect(estNouveauPour(c, 0), 'le marquage d’un invité a levé la nouveauté de l’hôte').toBe(true);
  });

  it('COURSE : l’intent du siège 1 arrive APRÈS que l’hôte a avancé l’indice — s2 reste nouveau pour lui (#2415)', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-q')], entryId: 'scene-q', narratif: narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    const affiché = affichés(banc.getState().clues, ['ind-lettre']); // le Carnet du siège 1 affiche s1 et émet son intent
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre', stade: 's2' }]);
    withActingSeat(1, () => banc.getState().marquerLesIndices(affiché));
    const c = banc.getState().clues['ind-lettre'];
    expect(c.stadeCourant).toBe('s2');
    expect(estNouveauPour(c, 1), 's2 est marqué vu pour un siège qui n’a affiché que s1').toBe(true);
  });

  it('epinglerLIndice épingle/désépingle par l’action du noyau, à la valeur absolue demandée', () => {
    banc.setState({ party: [hero()] });
    banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-e')], entryId: 'scene-e', narratif, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
    banc.getState().epinglerLIndice('ind-lettre', true);
    expect(banc.getState().clues['ind-lettre'].épinglé).toBe(true);
    banc.getState().epinglerLIndice('ind-lettre', true);
    expect(banc.getState().clues['ind-lettre'].épinglé, 'rejouée, la valeur absolue ne bascule pas').toBe(true);
    banc.getState().epinglerLIndice('ind-lettre', false);
    expect(banc.getState().clues['ind-lettre'].épinglé).toBe(false);
    banc.getState().epinglerLIndice('ind-mono', true);
    expect(banc.getState().clues['ind-mono']).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'indiceInconnu', id: 'ind-mono' });
  });

  describe('save/load RÉEL (chargerLaSave, #670)', () => {
    it('un indice révélé+épinglé et un autre réfuté survivent à une vraie sauvegarde → chargement', () => {
      banc.setState({ party: [hero()] });
      banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-f')], entryId: 'scene-f', narratif, projet: null });
      applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
      banc.getState().epinglerLIndice('ind-lettre', true);
      applyEffects(banc.getState, banc.setState, [{ type: 'discreditClue', indiceId: 'ind-mono' }]);
      const before = banc.getState().clues;
      expect(before['ind-lettre'].épinglé).toBe(true);
      expect(before['ind-mono'].statut).toBe('refute');
      const texte = sauverLeBanc(banc);
      banc.setState({ clues: {} }); // « nouvelle partie » — état écrasé avant le chargement
      expect(banc.getState().clues).toEqual({});
      chargerSurLeBanc(banc, texte);
      expect(banc.getState().clues).toEqual(before);
    });

    it('tolérance PAR CONSTRUCTION : clé « clues » absente du snapshot → valeur initiale ({}) au chargement', () => {
      banc.setState({ party: [hero()] });
      banc.getState().chargerLeProjet({ scenes: [fixtureScene('scene-g')], entryId: 'scene-g', narratif, projet: null });
      applyEffects(banc.getState, banc.setState, [{ type: 'revealClue', indiceId: 'ind-lettre' }]);
      // La save est écrite à la version COURANTE, clé `clues` RETIRÉE : c'est le filet n°1 de la
      // politique de version (champ manquant → `initialFields`), pas une save d'une autre version.
      chargerSurLeBanc(banc, sansLaCleDeJeu(sauverLeBanc(banc), 'clues'));
      expect(banc.getState().clues).toEqual({});
    });
  });
});
