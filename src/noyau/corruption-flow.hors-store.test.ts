/**
 * Corruption — flux du noyau (LDB 19) : exposition par modale (Effet d'éditeur),
 * gain → seuil → mutation → limites (damné), Sombre Pacte (relance à +1 Corruption).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { crochetsDeCorruption, gainCorruption, corruptionTarget } from './corruptionFlow';
import { draineCascade, avanceEtapeCascade, TESTE_DE_TEST } from './cascade.testkit';
import type { RevealEntry } from './pendings';
import type { Jeu } from './etat';
import type { Combatant } from '../engine/types';
import { testDeRegle } from '../engine/reglesChiffrees';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { catalogueDeCorruption, LIVRE_DE_CORRUPTION } from './corruption.testkit';
import { fenetreDeCorruption } from './fenetreDeCorruption';
import { jetsEnVue } from './jetsEnVue';
import { FLOWS } from './rollFlowSpecs';
import { faitsDe } from '../engine/faits';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { nomDe } from '../engine/nom';
import { entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { corruptionThreshold } from '../engine/corruption';
import type { ActiveEffect } from '../engine/types';
import type { ExposureLevel } from '../engine/corruption';
import type { EntreeDuJournal } from '../engine/journal';
import { actorIn } from './monde/combatants';

const REGLES_DE_CORRUPTION = LIVRE_DE_CORRUPTION['regles.json'].map((r) => r.id === 'influences-corruptrices'
  ? { ...r, tests: r.tests?.map((test) => test.id === 'spirituelle' ? { ...test, label: 'Test du catalogue de la partie' } : test) }
  : r);
const COMPETENCES_DE_CORRUPTION = LIVRE_DE_CORRUPTION['skills.json'].map((skill) =>
  skill.id === 'calme' ? { ...skill, label: 'Calme du banc', characteristic: 'intelligence' as const } : skill);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function party2() {
  const a = combattantDeTest({ id: 'a', label: 'Sigmund', kind: 'heros', species: 'humains-reiklander' });
  const b = combattantDeTest({ id: 'b', label: 'Adèle', kind: 'heros', species: 'humains-reiklander' });
  return { a, b, party: [a, b] };
}

beforeEach(() => {
  banc.setState({ catalogue: catalogueDeCorruption(), battle: null, party: [], journal: [], pendingCorruption: null, pendingTest: null, pendingRenounce: null, corruptionQueue: [] });
  banc.getState().ensemencerLeTirage(13);
});

describe('Effet corruptionExposure → modale → jetValider@corruption', () => {
  it('ouvre pendingCorruption sur le héros visé ; le gain suit corruptionGain (niveau + DR)', () => {
    const { a, party } = party2();
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId: a.id }]);
    const pc = banc.getState().pendingCorruption;
    expect(pc).toBeTruthy();
    expect(pc!.heroId).toBe(a.id);
    banc.getState().jetLancer('corruption');
    const rolled = banc.getState().pendingCorruption!;
    expect(rolled.roll).not.toBeNull();
    // On force l'échec pour un résultat déterministe (mineure + échec → +1).
    banc.setState({ pendingCorruption: { ...rolled, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    expect(banc.getState().pendingCorruption).toBeNull();
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption).toBe(1);
    expect(faitsDe(banc.getState().journal)).toContainEqual(expect.objectContaining({ genre: 'corruption', cible: a.id, valeur: 1, total: 1 }));
  });

  it('les Points que la source ajoute à l’échec voyagent jusqu’au gain (Salzenmund 24 l.28)', () => {
    const { a, party } = party2();
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', ops: [{ op: 'corruptionExposure', level: 'moderee', surEchec: 1 }], on: 'heros', heroId: a.id } as never]);
    expect(banc.getState().pendingCorruption).toMatchObject({ level: 'moderee', surEchec: 1 });
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption).toBe(3);
  });

  it('nature IMPOSÉE par la source → figée, réglage corruption.nature sans effet', () => {
    const { a, party } = party2();
    banc.setState({ party, catalogue: catalogueDeCorruption({ 'regles.json': REGLES_DE_CORRUPTION }) });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'mineure', nature: 'spirituelle', heroId: a.id }]);
    expect(banc.getState().pendingCorruption).toMatchObject({
      nature: 'spirituelle', natureFixee: true, test: { label: 'Test du catalogue de la partie' },
    });
    banc.getState().jetRegler('corruption', 'nature', 'physique'); // figée → ignoré
    expect(banc.getState().pendingCorruption!.nature).toBe('spirituelle');
  });

  it('nature INDÉTERMINÉE (absente) → première nature, choix joueur autorisé', () => {
    const { a, party } = party2();
    a.characteristics.intelligence = 70;
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'mineure', heroId: a.id }]);
    expect(banc.getState().pendingCorruption!.nature).toBe('physique'); // défaut affiché
    expect(banc.getState().pendingCorruption!.natureFixee).toBeFalsy();
    banc.setState({ catalogue: catalogueDeCorruption({ 'regles.json': REGLES_DE_CORRUPTION, 'skills.json': COMPETENCES_DE_CORRUPTION }) });
    expect(fenetreDeCorruption(banc.getState())?.nature?.options.find((o) => o.valeur === 'spirituelle'))
      .toMatchObject({ libelle: 'Test du catalogue de la partie', competence: 'Calme du banc', cible: 70 });
    banc.getState().jetRegler('corruption', 'nature', 'spirituelle'); // le joueur tranche
    expect(banc.getState().pendingCorruption).toMatchObject({ nature: 'spirituelle', test: { label: 'Test du catalogue de la partie' } });
    const s = banc.getState();
    expect(FLOWS.corruption.picker?.(s.pendingCorruption, a, s)?.cible.valeur).toBe(70);
    expect(jetsEnVue(s).find((jet) => jet.flux === 'corruption')?.lignes[0])
      .toMatchObject({ test: 'Calme du banc', cible: 70 });
    // Après le jet, plus de changement possible.
    banc.getState().jetLancer('corruption');
    expect(banc.getState().pendingCorruption?.target).toBe(70);
    banc.getState().jetRegler('corruption', 'nature', 'physique');
    expect(banc.getState().pendingCorruption!.nature).toBe('spirituelle');
  });

  it('l’exposition sans siège jette sur la caractéristique du catalogue de la partie', () => {
    const npc = combattantDeTest({ kind: 'ennemi', followsCharacterRules: true, characteristics: { intelligence: 70 } });
    banc.setState({ catalogue: catalogueDeCorruption({ 'skills.json': COMPETENCES_DE_CORRUPTION }) });
    const { onCorruptionExposure } = crochetsDeCorruption(banc.getState, banc.setState);

    const lignes = onCorruptionExposure(npc, { niveau: 'mineure', auteurId: null }, 'spirituelle');
    expect(lignes[0]).toMatchObject({ sorte: 'jet', camp: { cible: 70 } });
    expect(banc.getState().pendingCorruption).toBeNull();
  });

  it('seuil (LDB 19 l.70) : le Test de `corrompu`, sans nature à choisir', () => {
    const { a, party } = party2();
    a.corruption = 99; // au-delà du seuil BFM+BE
    banc.setState({ party });
    gainCorruption(banc.getState, banc.setState, a, 1);
    const pc = banc.getState().pendingCorruption;
    expect(pc?.kind).toBe('seuil');
    expect(pc?.test).toEqual(testDeRegle('corrompu', 'contenir', banc.getState().catalogue));
    expect(pc?.nature).toBeUndefined();
    const avant = pc!.test;
    banc.getState().jetRegler('corruption', 'nature', 'spirituelle'); // seuil → ignoré
    expect(banc.getState().pendingCorruption!.test).toEqual(avant);
  });

  /** Un Test de SEUIL affiché (LDB 19 l.70) garde sa fenêtre quand une Exposition arrive : la porte du slot. #1282 */
  it('Exposition ouverte PENDANT un Test de SEUIL affiché : le seuil SURVIT, l’Exposition prend rang', () => {
    const { a, b, party } = party2();
    a.corruption = 99; // au-delà du seuil (BFM+BE) : le prochain gain fait déborder
    banc.setState({ party });
    gainCorruption(banc.getState, banc.setState, a, 1);
    const seuil = banc.getState().pendingCorruption!;
    expect(seuil.kind, 'la fenêtre en place est le Test de seuil de a').toBe('seuil');

    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'majeure', nature: 'physique', heroId: b.id }]);

    expect(banc.getState().pendingCorruption, 'le seuil n’a pas été écrasé').toEqual(seuil);
    expect(banc.getState().corruptionQueue.map((q) => q.heroId), 'l’Exposition prend RANG').toEqual([b.id]);

    // Le seuil acquitté (réussite : Corruption contenue), la fenêtre passe à l'Exposition en file.
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 1, target: 40, sl: drFixe(4), success: verdictFixe(true) } });
    banc.getState().jetValider('corruption');
    expect(banc.getState().pendingCorruption?.heroId, 'les deux fenêtres se succèdent').toBe(b.id);
    expect(banc.getState().pendingCorruption?.level).toBe('majeure');
    expect(banc.getState().corruptionQueue).toEqual([]);
  });

  it('exposition repoussée (DR suffisant) → aucun Point', () => {
    const { a, party } = party2();
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'moderee', nature: 'spirituelle', heroId: a.id }]);
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 5, target: 45, sl: drFixe(4), success: verdictFixe(true) } });
    banc.getState().jetValider('corruption');
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption ?? 0).toBe(0);
  });
});

describe('le Test de Corruption dû s’annonce par le jalon `corruption` (#7074)', () => {
  const jalonDExposition = (h: Combatant, niveau: ExposureLevel): EntreeDuJournal =>
    ({ sorte: 'jalon', jalon: { flux: 'corruption', moment: 'ouverture', porteur: { id: h.id, nom: nomDe(h) }, test: 'exposition', niveau } });

  // LDB 19 l.29
  it('le crochet, porteur tenu : la fenêtre s’ouvre et le jalon `exposition` l’annonce', () => {
    const { a, party } = party2();
    banc.setState({ party });
    expect(crochetsDeCorruption(banc.getState, banc.setState).onCorruptionExposure(a, { niveau: 'mineure', auteurId: null }, 'physique')).toEqual([jalonDExposition(a, 'mineure')]);
    expect(banc.getState().pendingCorruption).toMatchObject({ heroId: a.id, level: 'mineure' });
  });

  // LDB 19 l.70
  it('le seuil franchi, porteur tenu : le fait du gain, puis le jalon `seuil` qui désigne le Test de `corrompu`', () => {
    const { a, party } = party2();
    const cat = banc.getState().catalogue;
    const seuil = corruptionThreshold(a, cat);
    a.corruption = seuil;
    banc.setState({ party });
    const test = testDeRegle('corrompu', 'contenir', cat);
    expect(gainCorruption(banc.getState, banc.setState, a, 1)).toEqual([
      entreeDeFait(a, { genre: 'corruption', cible: a.id, camp: campOf(a), valeur: 1, total: seuil + 1 }),
      { sorte: 'jalon', jalon: { flux: 'corruption', moment: 'ouverture', porteur: { id: a.id, nom: nomDe(a) }, test: 'seuil', sujet: { teste: { skill: test.skill }, difficulte: test.difficulty, precision: { entite: { kind: 'regle', id: 'corrompu' } } } } },
    ]);
  });

  describe('l’Effet de scène `corruptionExposure` passe par la porte de l’op', () => {
    const jouer = (heroId: string, level: ExposureLevel): EntreeDuJournal[] => {
      const avant = banc.getState().journal;
      applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level, nature: 'physique', heroId }]);
      return banc.getState().journal.slice(avant.length);
    };
    const ABRI: ActiveEffect[] = [{ label: 'abri', bonus: 0, duration: { scale: 'permanent' }, corruptionEase: 2 }];

    it('porteur tenu, sans abri : la fenêtre, annoncée par le jalon (LDB 19 l.29)', () => {
      const { a, party } = party2();
      banc.setState({ party });
      expect(jouer(a.id, 'mineure')).toEqual([jalonDExposition(a, 'mineure')]);
      expect(banc.getState().pendingCorruption).toMatchObject({ heroId: a.id, level: 'mineure' });
    });

    it('sans héros désigné, elle vise le porteur du Flow, sinon le premier du groupe ; un héros désigné prime (MyEdO/game#7431)', () => {
      const { a, b, party } = party2();
      const vise = (heroId: string | undefined, porteur?: string) => {
        banc.setState({ party, pendingCorruption: null });
        applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId }], undefined, undefined, porteur === undefined ? undefined : { heroId: porteur });
        return banc.getState().pendingCorruption?.heroId;
      };
      expect([vise(undefined, b.id), vise('', b.id), vise(undefined), vise(a.id, b.id)]).toEqual([b.id, b.id, a.id, a.id]);
    });

    it('sous un abri de deux crans, une Majeure s’ouvre en Mineure (VDM 05 l.269)', () => {
      const { a, party } = party2();
      a.activeEffects = ABRI;
      banc.setState({ party });
      expect(jouer(a.id, 'majeure')).toEqual([jalonDExposition(a, 'mineure')]);
      expect(banc.getState().pendingCorruption).toMatchObject({ level: 'mineure' });
    });

    it('sous un abri de deux crans, une Modérée est écartée par la protection (VDM 05 l.269)', () => {
      const { a, party } = party2();
      a.activeEffects = ABRI;
      banc.setState({ party });
      expect(jouer(a.id, 'moderee')).toEqual([entreeDeFait(a, { genre: 'corruption', cible: a.id, camp: campOf(a), valeur: 0, contre: 'protection' })]);
      expect(banc.getState().pendingCorruption).toBeNull();
    });

    it('porteur que personne ne tient : le Test se joue sans fenêtre, comme par le crochet', () => {
      const ennemi = () => combattantDeTest({ id: 'e', label: 'Kurt', kind: 'ennemi', followsCharacterRules: true });
      const surLaBataille = (b: Banc, e: Combatant) => {
        b.setState({ battle: { combatants: [e], log: [] } as never });
        b.getState().ensemencerLeTirage(21);
      };
      surLaBataille(banc, ennemi());
      const tranche = jouer('e', 'mineure');
      expect(banc.getState().pendingCorruption).toBeNull();
      expect(tranche.length, 'l’oracle n’est pas vide').toBeGreaterThan(0);

      const jumeau = ouvrirLeBanc();
      jumeau.setState({ catalogue: banc.getState().catalogue, party: [], journal: [], pendingCorruption: null, pendingTest: null, pendingRenounce: null, corruptionQueue: [] });
      const e = ennemi();
      surLaBataille(jumeau, e);
      expect(tranche).toEqual(crochetsDeCorruption(jumeau.getState, jumeau.setState).onCorruptionExposure(e, { niveau: 'mineure', auteurId: null }, 'physique'));
      expect(actorIn(banc.getState(), 'e')!.corruption ?? 0).toEqual(actorIn(jumeau.getState(), 'e')!.corruption ?? 0);
    });
  });
});

describe('gainCorruption rend son fait de Corruption (#4574)', () => {
  it('un gain appliqué : une entrée de fait, sa valeur et le total', () => {
    const { a, party } = party2();
    banc.setState({ party });
    expect(gainCorruption(banc.getState, banc.setState, a, 1).map((e) => (e.sorte === 'fait' ? e.fait : e)))
      .toEqual([{ genre: 'corruption', cible: a.id, camp: 'groupe', valeur: 1, total: 1 }]);
  });

  // LDB 48 l.393
  it('dans la Protection de Phâ : le gain est écarté, son fait le dit et rien n’est appliqué', () => {
    const { a, party } = party2();
    a.pos = { x: 5, y: 5 };
    banc.setState({ party, battle: { combatants: party, zones: [{ label: 'Protection de Phâ', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 3 }, noCorruption: true }] } as unknown as Jeu['battle'] });
    expect(gainCorruption(banc.getState, banc.setState, a, 2).map((e) => (e.sorte === 'fait' ? e.fait : e)))
      .toEqual([{ genre: 'corruption', cible: a.id, camp: 'groupe', valeur: 0, contre: 'protection' }]);
    expect(a.corruption ?? 0).toBe(0);
  });
});

describe('gainCorruption : seuil → mutation → limites (l.80-95)', () => {
  it('sous le seuil : aucun Test, juste le compteur', () => {
    const { a, party } = party2();
    banc.setState({ party });
    const lines = gainCorruption(banc.getState, banc.setState, a, 1);
    expect(a.corruption).toBe(1);
    expect(a.mutations ?? []).toHaveLength(0);
    expect(faitsDe(lines)).toEqual([{ genre: 'corruption', cible: a.id, camp: 'groupe', valeur: 1, total: 1 }]);
  });

  it('au-delà du seuil → MODALE de Test de Résistance (kind seuil) ; échec acquitté → mutation + révélation 🧬', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 10; // BE 1
    a.characteristics['force-mentale'] = 30; // BFM 3
    a.corruption = 4; // seuil = BFM(3) + BE(1) = 4 → dépassé au prochain gain
    a.resilience = 0; // sans Résilience, pas de « Je te renie ! » (LDB 17 l.67) → mutation directe
    banc.setState({ party });
    // L'Endurance abaissée déplace le maximum des Blessures : l'écriture a copié le héros, il se relit par son id.
    gainCorruption(banc.getState, banc.setState, banc.getState().party.find((h) => h.id === a.id)!, 1);
    // « Un jet = une modale » : le Test du seuil est DIFFÉRÉ — visible, avec Chance/Pacte.
    const pc = banc.getState().pendingCorruption;
    expect(pc).toBeTruthy();
    expect(pc!.kind).toBe('seuil');
    expect(pc!.heroId).toBe(a.id);
    expect(a.mutations ?? []).toHaveLength(0); // rien n'est appliqué avant la résolution
    banc.getState().jetLancer('corruption');
    // Échec forcé (déterministe) puis acquittement → mutation (−BFM) + révélation témoin.
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    // Les dés de la mutation sont des étapes : elle tombe en les jouant, et la RÉVÉLATION est une
    // étape d'AFFICHAGE de la MÊME séquence — on la cueille au passage, avant la clôture.
    let reveal: RevealEntry | undefined;
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) {
      reveal ??= banc.getState().pendingCascade!.participants.find((s) => s.kind === 'mutation')?.reveal;
      avanceEtapeCascade(banc.getState);
    }
    const after = banc.getState().party.find((h) => h.id === a.id)!;
    expect(after.mutations?.length).toBe(1);
    expect(after.corruption).toBe(Math.max(0, 5 - 3)); // −BFM après mutation
    expect(reveal).toBeTruthy();
    expect(reveal!.subjectId).toBe(a.id);
  });

  it('une exposition à mutation imposée : le seuil manqué donne cette mutation, sans dé (SYL 35 l.97)', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 10;
    a.characteristics['force-mentale'] = 30;
    a.corruption = 4;
    a.resilience = 0;
    banc.setState({ party });
    const echouer = () => {
      banc.getState().jetLancer('corruption');
      banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
      banc.getState().jetValider('corruption');
    };
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: a.id, ops: [{ op: 'corruptionExposure', level: 'moderee', mutation: { id: 'visions-torturees' } }] } as never]);
    echouer();
    expect(banc.getState().pendingCorruption).toMatchObject({ kind: 'seuil', mutation: 'visions-torturees' });
    echouer();
    expect(banc.getState().pendingCascade?.participants.some((s) => s.table) ?? false).toBe(false);
    draineCascade(banc.getState);
    const apres = banc.getState().party.find((h) => h.id === a.id)!;
    expect(apres.mutations?.map((m) => m.id)).toEqual(['visions-torturees']);
    expect(apres.corruption).toBe(4 + 2 - 3);
  });

  it('la mutation subie débite la Corruption de son BFM : un fait au journal, avant la mutation ; BFM 0, aucun fait (LDB 19 l.76)', () => {
    for (const [fm, debit] of [[30, 3], [5, 0]] as const) {
      banc.setState({ journal: [], pendingCascade: null });
      const { a, party } = party2();
      a.characteristics['force-mentale'] = fm;
      a.corruption = 5;
      a.resilience = 1;
      banc.setState({ party, pendingRenounce: { heroId: a.id, testRoll: 99, testTarget: 30 } });
      const entrees = capterLesEntrees(banc);
      banc.getState().fenetreChoisir('renier', 'renier', false);
      draineCascade(banc.getState);
      const genres = entrees.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte));
      const corruption = faitsDe(entrees).filter((f) => f.genre === 'corruption');
      expect(corruption, `BFM ${debit}`).toEqual(debit ? [{ genre: 'corruption', cible: a.id, camp: 'groupe', valeur: -debit, total: 5 - debit }] : []);
      if (debit) expect(genres.indexOf('corruption'), 'le débit précède la mutation').toBeLessThan(genres.indexOf('mutation'));
      expect(banc.getState().party.find((h) => h.id === a.id)?.mutations ?? []).toHaveLength(1);
    }
  });

  it('align de la SOURCE → la mutation est tirée sur la table EDOC alignée (l\'éditeur de niveau le pose)', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 10; // BE 1
    a.characteristics['force-mentale'] = 30; // BFM 3
    a.corruption = 4; // seuil dépassé au prochain gain
    a.resilience = 0; // mutation directe
    banc.setState({ party });
    gainCorruption(banc.getState, banc.setState, a, 1, { align: 'nurgle' }); // source alignée Nurgle
    const pc = banc.getState().pendingCorruption!;
    expect(pc.kind).toBe('seuil');
    expect(pc.align).toBe('nurgle'); // l'alignement voyage source → modale
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    draineCascade(banc.getState);
    const after = banc.getState().party.find((h) => h.id === a.id)!;
    expect(after.mutations?.length).toBe(1);
    // La mutation obtenue est atteignable depuis une table EDOC « nurgle » (phys/mental/sous-table).
    const nurgleRefs = new Set<string>(
      LIVRE_DE_CORRUPTION['mutationTables.json']
        .filter((t) => t.id.includes('nurgle')).flatMap((t) => t.entries.map((r) => r.id)),
    );
    expect(nurgleRefs.has(after.mutations![0].id)).toBe(true);
  });

  it('seuil RÉUSSI (acquitté) : Corruption contenue, aucune mutation', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 1; // BE 0 → seuil = BFM seul
    a.characteristics['force-mentale'] = 30;
    a.corruption = 4;
    banc.setState({ party });
    gainCorruption(banc.getState, banc.setState, a, 1);
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 3, target: 30, sl: drFixe(2), success: verdictFixe(true) } });
    const entrees = capterLesEntrees(banc);
    banc.getState().jetValider('corruption');
    expect(banc.getState().party.find((h) => h.id === a.id)!.mutations ?? []).toHaveLength(0);
    expect([entrees, banc.getState().pendingRenounce], 'la rangée de la fenêtre a dit le verdict ; contenue, rien ne suit').toEqual([[], null]);
  });

  it('limites dépassées : damné, il quitte le groupe vivant, dit par son fait (LDB 19 l.87-89)', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 1; // BE 0 → 1 mutation physique suffit
    a.characteristics['force-mentale'] = 1; // BFM 0 → 1 mutation mentale suffit ; perte de Corruption = 0
    a.corruption = 5; // seuil = 0 → dépassé
    a.resilience = 1; // AVEC Résilience : la mutation est suspendue (« Je te renie ! ») → on choisit de SUBIR
    banc.setState({ party });
    gainCorruption(banc.getState, banc.setState, a, 1);
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 5, sl: drFixe(-9), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    expect(banc.getState().pendingRenounce).toBeTruthy();
    banc.getState().fenetreChoisir('renier', 'renier', false); // subir la mutation
    draineCascade(banc.getState);
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual(party.slice(1).map((h) => h.id));
    expect(faitsDe(s.journal).filter((f) => f.genre === 'mutation' || f.genre === 'presence' || f.genre === 'mort').map((f) => [f.genre, f.cible, 'raison' in f && f.raison]))
      .toEqual([['mutation', a.id, false], ['presence', a.id, 'damnation']]);
    expect(s.partyWiped).toBe(false);
  });

  it('PNJ (pas de modale) : seuil auto-résolu — la mutation tombe sans pendingCorruption', () => {
    const { a, party } = party2();
    const npc = { ...a, id: 'npc-1', kind: 'ennemi', followsCharacterRules: true, characteristics: { ...a.characteristics, endurance: 1, 'force-mentale': 1 }, corruption: 5, resilience: 0, mutations: [] } as unknown as Combatant;
    banc.setState({ party, battle: { combatants: [npc], log: [] } as never });
    gainCorruption(banc.getState, banc.setState, npc, 1);
    expect(banc.getState().pendingCorruption).toBeNull();
    draineCascade(banc.getState);
    const [lui] = banc.getState().battle!.combatants;
    expect([lui.mutations?.length, lui.damned, lui.outOfRencontre], 'sans place au groupe, il mute sans quitter la rencontre (LDB 19 l.87-89)').toEqual([1, undefined, undefined]);
  });
});

// « Vous pouvez décider de recevoir volontairement un Point de Corruption pour pouvoir relancer un
// Test, même si un deuxième jet a déjà été effectué » (LDB 19 l.17).
describe('Sombre Pacte (LDB 19 l.17)', () => {
  it('Test de compétence raté : jetPactiser@test relance SANS Chance, +1 Corruption, même déjà relancé', () => {
    const { a, party } = party2();
    a.fortune = 0; // aucune Chance — le Pacte marche quand même
    banc.setState({
      party,
      pendingTest: {
        sujet: TESTE_DE_TEST, actorId: a.id, label: 'Test important', skillValue: 40,
        difficulty: 'intermediaire', requireSL: 0, target: 40,
        roll: 95, sl: -6, success: false, isDouble: false, rerolled: true, onSuccess: [], onFailure: [],
      } as never,
    });
    banc.getState().ensemencerLeTirage(1); // reseed JUSTE avant la relance → d100 déterministe (indépendant du setup)
    banc.getState().jetPactiser('test');
    const pt = banc.getState().pendingTest as { roll?: number } | null;
    expect(pt?.roll).not.toBe(95); // relancé (seed fixe → valeur stable ≠ 95)
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption).toBe(1);
  });

  it('Test RÉUSSI : le Pacte relance quand même (le texte ne qualifie aucun échec) et coûte 1 Point', () => {
    const { a, party } = party2();
    a.fortune = 0;
    banc.setState({
      party,
      pendingTest: {
        sujet: TESTE_DE_TEST, actorId: a.id, label: 'Test', skillValue: 40,
        difficulty: 'intermediaire', requireSL: 0, target: 40,
        roll: 12, sl: 2, success: true, isDouble: false, onSuccess: [], onFailure: [],
      } as never,
    });
    banc.getState().ensemencerLeTirage(1); // reseed JUSTE avant la relance → d100 déterministe
    banc.getState().jetPactiser('test');
    expect((banc.getState().pendingTest as { roll?: number }).roll, 'le Test réussi a été relancé').not.toBe(12);
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption).toBe(1);
  });

  it('RÉPÉTABLE après une relance de Chance déjà faite (« même si un deuxième jet a déjà été effectué ») : 2 Pactes = 2 Points', () => {
    const { a, party } = party2();
    a.fortune = 0;
    banc.setState({
      party,
      pendingTest: {
        sujet: TESTE_DE_TEST, actorId: a.id, label: 'Test', skillValue: 40,
        difficulty: 'intermediaire', requireSL: 0, target: 40,
        roll: 95, sl: -6, success: false, isDouble: false, rerolled: true, onSuccess: [], onFailure: [],
      } as never,
    });
    banc.getState().ensemencerLeTirage(1);
    banc.getState().jetPactiser('test');
    const apres1 = (banc.getState().pendingTest as { roll?: number }).roll;
    banc.getState().jetPactiser('test');
    const apres2 = (banc.getState().pendingTest as { roll?: number }).roll;
    expect(apres2, 'le 2ᵉ Pacte a re-jeté').not.toBe(apres1);
    expect(banc.getState().party.find((h) => h.id === a.id)!.corruption, 'chaque usage corrompt').toBe(2);
  });
});

describe('Effet ops { op: corruption } (gain direct via ops generiques)', () => {
  it('cible le heros designe et applique le compteur via l\'Effet ops', () => {
    const { b, party } = party2();
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: b.id, ops: [{ op: 'corruption', amount: 2, align: 'nurgle' }] }]);
    expect(banc.getState().party.find((h) => h.id === b.id)!.corruption).toBe(2);
  });

  it('align voyage jusqu\'a gainCorruption : seuil declenche la table EDOC nurgle', () => {
    const { a, party } = party2();
    a.characteristics.endurance = 10; // BE 1
    a.characteristics['force-mentale'] = 30; // BFM 3
    a.corruption = 4; // seuil depasse au prochain gain
    a.resilience = 0; // mutation directe
    banc.setState({ party });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: a.id, ops: [{ op: 'corruption', amount: 1, align: 'nurgle' }] }]);
    const pc = banc.getState().pendingCorruption!;
    expect(pc.kind).toBe('seuil');
    expect(pc.align).toBe('nurgle'); // l\'alignement voyage source -> modale
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    draineCascade(banc.getState);
    const after = banc.getState().party.find((h) => h.id === a.id)!;
    expect(after.mutations?.length).toBe(1);
    const nurgleRefs = new Set<string>(
      LIVRE_DE_CORRUPTION['mutationTables.json']
        .filter((t) => t.id.includes('nurgle')).flatMap((t) => t.entries.map((r) => r.id)),
    );
    expect(nurgleRefs.has(after.mutations![0].id)).toBe(true);
  });
});

// #152 (suite #143) : `corruptionTarget` (utilisé par `resolveRenounce` / « Je te renie ! ») filtrait
// encore `kind === 'heros'` — reconditionné sur `followsCharacterRules` (engine/relations.ts), le MÊME
// prédicat que le reste de la boucle de fin de combat/Corruption (#143).
describe('corruptionTarget — #152 : reconditionné sur followsCharacterRules (pas kind===\'hero\')', () => {
  const e30 = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
  const npcPersonnage = (p: Partial<Combatant>): Combatant =>
    (blessuresSurLeProfil({
      id: 'npc', label: 'PNJ', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, followsCharacterRules: true,
      characteristics: e30,
      wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
      weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      ...p,
    }) as Combatant);

  it('trouve un PNJ ENNEMI flagué `followsCharacterRules` par id (pas seulement un héros)', () => {
    const npc = npcPersonnage({});
    banc.setState({ party: [], battle: { combatants: [npc], log: [] } as never });
    expect(corruptionTarget(banc.getState(), npc.id, banc.getState().catalogue)).toBe(npc);
  });

  it('une créature GÉNÉRIQUE (sans le flag) n’est jamais résolue par corruptionTarget, même par id', () => {
    const monster = { ...npcPersonnage({}), followsCharacterRules: undefined };
    banc.setState({ party: [], battle: { combatants: [monster], log: [] } as never });
    expect(corruptionTarget(banc.getState(), monster.id, banc.getState().catalogue)).toBeUndefined();
  });

  it('« Je te renie ! » (resolveRenounce) résout sur un PNJ ennemi flagué : la Résilience est bien décomptée', () => {
    const npc = npcPersonnage({ resilience: 1 });
    banc.setState({
      party: [],
      battle: { combatants: [npc], log: [] } as never,
      pendingRenounce: { heroId: npc.id, testRoll: 99, testTarget: 30 },
    });
    banc.getState().fenetreChoisir('renier', 'renier', true);
    expect(banc.getState().pendingRenounce).toBeNull();
    expect(npc.resilience).toBe(0); // trouvé via followsCharacterRules → « Je te renie ! » a pu s'appliquer
  });
});
