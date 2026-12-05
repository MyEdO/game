import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc, partieDuBanc } from './banc.testkit';
import { isFrenzied, PSY } from '../engine/psychology';
import { resetRule } from '../engine/policy';
import { jouerUnReglage } from '../hote/reglages';
import { jetsEnVue } from './jetsEnVue';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { seedBattleRng } from './battleRng';
import { applyOps } from '../engine/ops';
import { opPsy } from '../engine/psych/opsPsy';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { entiteDAction } from './combatLog';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('Entrée en Frénésie du héros — modale (Test de FM)', () => {
  beforeEach(() => {
    banc.setState({ pendingFrenzy: null, battle: null });
  });
  afterEach(() => resetRule('frenesie-difficulte'));

  it('entrerEnFrenesie ouvre pendingFrenzy (héros capable, pas déjà frenzied, pas acted)', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    banc.getState().entrerEnFrenesie();
    const pf = banc.getState().pendingFrenzy;
    expect(pf).toBeTruthy();
    expect(pf!.combatantId).toBe(H.id);
    expect(pf!.result).toBeNull();
  });

  it.each([
    { difficulte: 'intermediaire', geste: 'jetLancer', cible: 55 },
    { difficulte: 'difficile', geste: 'jetLancer', cible: 35 },
    { difficulte: 'difficile', geste: 'jetForcerLaReussite', cible: 35 },
  ] as const)('Frénésie $difficulte : $geste utilise la cible annoncée', ({ difficulte, geste, cible }) => {
    const regler = (valeur: string) => jouerUnReglage(null, {}, { type: 'regle', args: ['frenesie-difficulte', valeur] }, partieDuBanc(banc));
    if (difficulte !== 'intermediaire') regler(difficulte);
    expect(() => regler('Difficile')).toThrow();

    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.characteristics['force-mentale'] = 55;
    H.resilience = 1;
    banc.getState().entrerEnFrenesie();
    const ligne = jetsEnVue(banc.getState()).find((jet) => jet.flux === 'frenesie')?.lignes[0];
    expect(ligne).toMatchObject({ genre: 'test', cible });
    banc.getState()[geste]('frenesie');
    expect(banc.getState().pendingFrenzy?.result?.target).toBe(cible);
  });

  it('héros NON capable → entrerEnFrenesie n’ouvre rien', () => {
    heroFaceAUnEnnemi(banc, testScene()); // pas de trait/talent « Frénésie »
    banc.getState().entrerEnFrenesie();
    expect(banc.getState().pendingFrenzy).toBeNull();
  });

  it('héros déjà frenzied → entrerEnFrenesie n’ouvre rien', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    (H.psychState ??= []).push({ type: 'frenesie' });
    banc.getState().entrerEnFrenesie();
    expect(banc.getState().pendingFrenzy).toBeNull();
  });

  it('jetLancer@frenesie lance le Test de FM ; jetForcerLaReussite@frenesie + jetValider@frenesie → frenzied + Action consommée', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.resilience = 1; // Résilience pour forcer le succès
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('frenesie');
    const r = banc.getState().pendingFrenzy!.result!;
    expect(typeof r.success).toBe('boolean');
    expect(typeof r.roll).toBe('number');
    banc.getState().jetForcerLaReussite('frenesie'); // garantit le succès (Résilience)
    banc.getState().jetValider('frenesie');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(isFrenzied(h)).toBe(true);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().pendingFrenzy).toBeNull();
  });

  it('jetValider@frenesie avant le jet : la clôture est fermée (`jetNonLance`), rien ne bouge', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    banc.getState().entrerEnFrenesie();
    banc.getState().jetValider('frenesie');
    expect(banc.getState().pendingFrenzy, 'la fenêtre reste ouverte').toBeTruthy();
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('jetValider@frenesie sur échec → pas frenzied mais Action consommée', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.characteristics['force-mentale'] = 1; // Test de FM raté quasi sûr
    banc.getState().ensemencerLeTirage(3);
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('frenesie');
    const r = banc.getState().pendingFrenzy!.result!;
    banc.getState().jetValider('frenesie');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(isFrenzied(h)).toBe(r.success); // suit le résultat (FM 1 → échec attendu)
    expect(banc.getState().battle!.acted).toBe(true);
  });
});

describe('Entrée en Frénésie — la pose est celle de l’op, un échec ne journalise rien (LDB 21 l.31)', () => {
  function entrer(fm: number) {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.characteristics['force-mentale'] = fm;
    banc.setState({ battle: { ...banc.getState().battle! } });
    banc.getState().ensemencerLeTirage(1);
    seedBattleRng(1);
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('frenesie');
    const reussi = banc.getState().pendingFrenzy!.result!.success;
    const clone = structuredClone(banc.getState().battle!.combatants.find((c) => c.id === H.id)!);
    const pose = { lignes: applyOps(clone, [opPsy.pose(PSY.frenesie)], { idNeuf: idsDeTest, rng: desDuTest, auteurId: null, catalogue: banc.getState().catalogue, source: entiteDAction('frenesie') }), psych: clone.psychState };
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetValider('frenesie');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    return { reussi, h, pose, lignes: banc.getState().battle!.log.slice(l0).filter((e) => e.actorId === H.id) };
  }

  it('réussite : exactement la ligne de pose de l’op, et l’état qu’elle pose', () => {
    const { reussi, h, pose, lignes } = entrer(95);
    expect(reussi, 'jet réussi attendu').toBe(true);
    expect(pose.lignes).toHaveLength(1);
    expect(lignes.map((e) => e.entree)).toEqual(pose.lignes);
    expect(lignes[0].kind).toBe('frenesie');
    expect(h.psychState).toEqual(pose.psych);
  });

  it('échec : aucune ligne, aucun état posé', () => {
    const { reussi, h, lignes } = entrer(1);
    expect(reussi, 'jet raté attendu').toBe(false);
    expect(lignes).toEqual([]);
    expect(isFrenzied(h)).toBe(false);
  });
});
