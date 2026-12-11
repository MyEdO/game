import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc, partieDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isFrenzied, PSY } from '../engine/psychology';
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
import { estJete } from '../engine/tests';

/** Le trait de fixture qui permet d'entrer en Frénésie. */
const FRENETIQUE = 'frenetique-de-la-fixture';
const avecLeFrenetique = (cat: Catalogue): Catalogue => {
  const base = livreDe(cat);
  return catalogueDeTest({ ...base, 'traits.json': [...(base['traits.json'] ?? []), { id: FRENETIQUE, type: 'traits', label: 'Frénétique de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, capabilities: { frenzyCapable: true } }] as never });
};
const CAT = avecLeFrenetique(catalogueDuBanc());

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

/** L'étape du Test d'entrée en Frénésie de la cascade ouverte (`etapeDeFrenesie`). */
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'frenesie');
/** Le jet de cette étape, lancé. */
const jet = () => { const r = etape()?.result; return estJete(r) ? r : undefined; };

describe('Entrée en Frénésie du héros — étape de la cascade (Test de FM, LDB 21 l.31)', () => {
  beforeEach(() => {
    banc.setState({ pendingCascade: null, battle: null });
  });

  it('entrerEnFrenesie ouvre l’étape du héros (capable, pas déjà frenzied, pas acted), à jeter', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    banc.getState().entrerEnFrenesie();
    expect(etape()).toMatchObject({ actorId: H.id, result: null, teste: { characteristic: 'force-mentale' } });
  });

  it.each([
    { difficulte: 'intermediaire', geste: 'jetLancer', cible: 55 },
    { difficulte: 'difficile', geste: 'jetLancer', cible: 35 },
    { difficulte: 'difficile', geste: 'jetForcerLaReussite', cible: 35 },
  ] as const)('Frénésie $difficulte : $geste utilise la cible annoncée', ({ difficulte, geste, cible }) => {
    // La règle posée à la composition du catalogue de la partie : recomposer par le réglage repartirait de la base vivante,
    // sans le trait de fixture (`changerUneRegle`, `hote/reglesMaison.ts`).
    banc = ouvrirLeBanc({ catalogue: avecLeFrenetique(catalogueDuBanc({ 'frenesie-difficulte': difficulte })) });
    expect(() => jouerUnReglage(null, {}, { type: 'regle', args: ['frenesie-difficulte', 'Difficile'] }, partieDuBanc(banc))).toThrow();

    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    H.characteristics['force-mentale'] = 55;
    H.resilience = 1;
    banc.getState().entrerEnFrenesie();
    const ligne = jetsEnVue(banc.getState()).find((j) => j.flux === 'cascade')?.lignes[0];
    expect(ligne).toMatchObject({ genre: 'test', cible });
    banc.getState()[geste]('cascade', etape()!.id);
    expect(jet()?.target).toBe(cible);
  });

  it('héros NON capable → entrerEnFrenesie n’ouvre rien', () => {
    heroFaceAUnEnnemi(banc, testScene()); // pas de trait/talent « Frénésie »
    banc.getState().entrerEnFrenesie();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('héros déjà frenzied → entrerEnFrenesie n’ouvre rien', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    (H.psychState ??= []).push({ type: 'frenesie' });
    banc.getState().entrerEnFrenesie();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('jetLancer lance le Test de FM ; jetForcerLaReussite + jetValider → frenzied + Action consommée', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    H.resilience = 1; // Résilience pour forcer le succès
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('cascade', etape()!.id);
    expect(typeof jet()?.roll).toBe('number');
    banc.getState().jetForcerLaReussite('cascade', etape()!.id); // LDB 17 l.68
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(isFrenzied(h)).toBe(true);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('jetValider avant le jet : rien ne bouge, l’étape reste à jeter', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    banc.getState().entrerEnFrenesie();
    banc.getState().jetValider('cascade');
    expect(etape()?.result, 'l’étape reste ouverte').toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('jetValider sur échec → pas frenzied mais Action consommée', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    H.characteristics['force-mentale'] = 1; // Test de FM raté quasi sûr
    banc.getState().ensemencerLeTirage(3);
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('cascade', etape()!.id);
    const reussi = jet()!.success;
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(isFrenzied(h)).toBe(reussi);
    expect(banc.getState().battle!.acted).toBe(true);
  });
});

describe('Entrée en Frénésie — la pose est celle de l’op, un échec ne journalise rien (LDB 21 l.31)', () => {
  function entrer(fm: number) {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: FRENETIQUE }];
    H.characteristics['force-mentale'] = fm;
    banc.setState({ battle: { ...banc.getState().battle! } });
    banc.getState().ensemencerLeTirage(1);
    seedBattleRng(1);
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('cascade', etape()!.id);
    const reussi = jet()!.success;
    const clone = structuredClone(banc.getState().battle!.combatants.find((c) => c.id === H.id)!);
    const pose = { lignes: applyOps(clone, [opPsy.pose(PSY.frenesie)], { idNeuf: idsDeTest, rng: desDuTest, auteurId: null, catalogue: banc.getState().catalogue, source: entiteDAction('frenesie') }), psych: clone.psychState };
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    return { reussi, h, pose, lignes: banc.getState().battle!.log.slice(l0).filter((e) => e.actorId === H.id) };
  }

  it('réussite : exactement la ligne de pose de l’op, et l’état qu’elle pose', () => {
    const { reussi, h, pose, lignes } = entrer(95);
    expect(reussi, 'jet réussi attendu').toBe(true);
    expect(pose.lignes).toHaveLength(1);
    expect(lignes.map((e) => e.entree)).toEqual(pose.lignes);
    expect(h.psychState).toEqual(pose.psych);
  });

  it('échec : aucune ligne, aucun état posé', () => {
    const { reussi, h, lignes } = entrer(1);
    expect(reussi, 'jet raté attendu').toBe(false);
    expect(lignes).toEqual([]);
    expect(isFrenzied(h)).toBe(false);
  });
});
