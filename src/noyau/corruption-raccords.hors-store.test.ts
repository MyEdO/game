import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { followsCharacterRules } from '../engine/relations';
import { setDesFixes } from '../engine/fixedDie';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { creatures, mutationNature, regles, type CreatureData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { setDataset } from '../data/overrides';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { ctxRepris, porterOpsCtx } from './effets/ops';
import { tableStepDef } from './tableDEtape';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { emptyNarratif } from './monde/campaignNarratif';
import { testScene } from '../scenes/scene.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { corruptionDue, corruptionsDues, draineJusquALaCorruption } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.getState().ensemencerLeTirage(13);
});

describe('Corruption personnelle au combat (#4096)', () => {
  function commencerUneRencontre(membre: AuthoredEnemy, campaignNarratif: NarratifBlock | null = null) {
    const a = combattantDeTest({ id: 'joueur', label: 'Héros du groupe', camp: 'groupe', species: 'humains-reiklander' });
    const decor = testScene();
    const scene = avecRencontres({ ...decor, entities: [decor.entities[0]] }, [{
      id: 'corruption-personnelle',
      enemies: [membre, { statblock: { type: 'statblock', char: {}, label: 'Adversaire' }, pos: { x: 7, y: 10 } }],
    }]);
    const [encounter] = scene.encounters;
    banc.setState({ party: [a] });
    banc.getState().lancerLaScene(scene, campaignNarratif ?? undefined);
    banc.getState().lancerLeCombat(encounter.id, undefined, { noSurprise: true });
    const acteurs = banc.getState().battle!.combatants;
    return { membre: acteurs.find((c) => c.id === encounter.members![0].entityId.id)!, heros: acteurs.find((c) => c.id === a.id)! };
  }

  function reprendreLaCorruption(c: Combatant) {
    const contexte = porterOpsCtx({ auteurId: null, idNeuf: idsDeTest });
    const repris = ctxRepris(banc.getState, banc.setState, structuredClone(contexte))!;
    return applyOps(c, [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }, { op: 'corruption', amount: 1 }], repris);
  }

  it.each(['bestiaire', 'campagne'])('une exclusion maison suit le profil de %s, malgré un changement d’espèce et de camp', (origine) => {
    const fiche: CreatureData = {
      id: 'marta-gerbenshreiber', type: 'creatures', label: 'Fiche exclue', titre: null, folder: null,
      char: { endurance: 30, 'force-mentale': 30 }, traits: [{ id: 'corruption', arg: 'mineure' }],
      skills: [], talents: [], optionals: [], trappings: [], spells: [],
      appearance: { species: 'nain' }, followsCharacterRules: true,
      source: { book: 'livre-de-base', page: 334 },
    };
    const originales = [...creatures];
    setDataset('creatures', [...originales.filter((c) => c.id !== fiche.id), fiche]);
    onTestFinished(() => setDataset('creatures', originales));
    const reglesOriginales = [...regles];
    setDataset('regles', reglesOriginales.map((r) => r.id === 'corrompu'
      ? { ...r, exclusDeCorruption: [fiche.id], motifExclusionDeCorruption: 'Arbitrage de la fixture' }
      : r));
    onTestFinished(() => setDataset('regles', reglesOriginales));
    banc.recomposerSurLaBase();

    const pos = { x: 7, y: 11 };
    const presetId = 'pnj-fixture-exclu';
    const { membre, heros } = origine === 'campagne'
      ? commencerUneRencontre({ pos, camp: 'groupe', presetId }, {
        ...emptyNarratif(),
        presetsPnj: [{ id: presetId, base: { id: fiche.id }, appearance: { species: 'humain' } }],
      })
      : commencerUneRencontre({ pos, camp: 'groupe', creature: { id: fiche.id }, appearance: { species: 'humain' } });
    expect(membre).toMatchObject({ camp: 'groupe', species: 'humain', creatureId: fiche.id });
    expect(followsCharacterRules(membre)).toBe(true);
    expect(membre.traits?.map((t) => t.id)).toContain('corruption');
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: membre.id }]);
    expect(reprendreLaCorruption(membre).map((e) => texteRedige(e))).toEqual([]);
    expect(applyOps(membre, [{ op: 'corruption', amount: 1 }], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
    expect(corruptionDue(banc.getState())).toBeNull();
    expect(corruptionsDues(banc.getState()).slice(1)).toEqual([]);
    expect(banc.getState().pendingCascade?.participants.some((p) => p.kind === 'mutationNature') ?? false).toBe(false);
    expect(membre.corruption ?? 0).toBe(0);
    expect(heros.corruption ?? 0).toBe(0);
  });

  it('la reprise sur une créature devenue alliée ne déclenche pas la Corruption de Personnage', () => {
    const { membre } = commencerUneRencontre({
      statblock: { type: 'statblock', char: { endurance: 20, 'force-mentale': 20 }, label: 'Créature alliée' },
      appearance: { species: 'cheval' }, pos: { x: 7, y: 11 }, camp: 'groupe',
    });
    expect(membre).toMatchObject({ camp: 'groupe', species: 'cheval' });
    expect(reprendreLaCorruption(membre).map((e) => texteRedige(e))).toEqual([]);
    expect(corruptionDue(banc.getState())).toBeNull();
    expect(membre.corruption ?? 0).toBe(0);
  });
  it('un PNJ éligible joue le document et le dé de sa propre race', () => {
    const table = {
      id: 'nature-nain-de-fixture', type: 'mutation-nature', label: 'Nature de test', race: { id: 'nain' }, die: { n: 1, sides: 10 },
      entries: [{ id: 'mentale', min: 1, max: 10 }], source: { book: 'livre-de-base', page: 183 },
    } satisfies EntreeVivante<(typeof mutationNature)[number]>;
    const originales = [...mutationNature];
    setDataset('mutationNature', [table]);
    onTestFinished(() => setDataset('mutationNature', originales));
    banc.recomposerSurLaBase();

    const { membre } = commencerUneRencontre({
      statblock: { type: 'statblock', char: { endurance: 20, 'force-mentale': 20 }, label: 'PNJ nain', followsCharacterRules: true },
      appearance: { species: 'nain' }, pos: { x: 7, y: 11 }, camp: 'groupe',
    });
    membre.corruption = 4;
    setDesFixes(true);
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: membre.id }]);
    draineJusquALaCorruption(banc.getState);
    for (const kind of ['exposition', 'seuil']) {
      const pending = corruptionDue(banc.getState());
      expect(pending?.heroId).toBe(membre.id);
      expect(pending?.kind).toBe(kind);
      banc.getState().jetLancer('cascadeEnBande', membre.id);
      banc.getState().jetImposerLeResultat('cascadeEnBande', 100, membre.id);
      banc.getState().jetValider('cascade');
    }

    const nature = banc.getState().pendingCascade?.participants.find((p) => p.kind === 'mutationNature');
    expect(nature).toMatchObject({ actorId: membre.id, table: { tableId: table.id } });
    expect(tableStepDef(table.id, banc.getState().catalogue)?.die).toEqual(table.die);
  });

});
