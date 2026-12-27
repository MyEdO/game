import { issueDeTest } from '../engine/issueDeTest';
import { ECHEC_SANS_JET } from '../engine/tests';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { findSpellById, spells, type SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { setDataset } from '../data/overrides';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { castZoneSpell } from './combat/incantation';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { naitreDOffice } from './cascade.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

/**
 * ORDRE de la chaîne d'incantation (`jetValider('incantation')`, puis `jetValider('opposition')`) : Test opposé de la
 * cible, puis application ; le Contre-sort s'est joué avant, à la cession de l'hôte (`contre-sort-en-etapes.hors-store.test.ts`).
 * LDB 46 l.156
 */
describe('Chaîne d’incantation — l’opposition de cible avant l’application', () => {
  /** Sorcier + une cible Démoniaque vivante (gate `onlyGroups` de Fauche-démon, Sort `opposed`). */
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W',
      careerTalent: { id: 'magie-mineure' }, seed: 707,
    });
    hero.spells = ['fauche-demon'];
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    E.groups = ['demon'];
    E.characteristics['force-mentale'] = 20;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 12, y: 10 };
    banc.setState({ battle: { ...b } });
    return { H, E };
  }

  /** Incantation RÉUSSIE figée d'un Sort `opposed`, prête à confirmer. */
  function frozenCast(H: Combatant, E: Combatant) {
    banc.setState({
      pendingCast: {
        casterId: H.id, targetId: E.id, spellId: 'fauche-demon', missile: false,
        result: { cast: true, roll: 30, target: 70, sl: drFixe(6), isCritical: false, isFumble: false },
      },
    });
  }

  it('opposition résolue → « Valider » APPLIQUE (Fauche-démon annihile)', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, E } = setup();
    frozenCast(H, E);
    const pc = banc.getState().pendingCast!;
    banc.setState({ pendingCast: { ...pc, opposedOutcome: { [E.id]: issueDeTest(ECHEC_SANS_JET, { gagne: false, net: 6 }, banc.getState().catalogue) } } });
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCastOpposition).toBeNull();
    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.dead).toBe(true);
  });

  it('CHAÎNE COMPLÈTE par les vraies coutures : « Valider » → opposition → confirm → annihilation', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, E } = setup();
    frozenCast(H, E);
    expect(banc.getState().pendingCastOpposition, 'la chaîne n’avance pas dans le dos du lanceur').toBeNull();
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCastOpposition, 'l’opposition de cible s’ouvre au « Valider » du lanceur').toBeTruthy();
    expect(banc.getState().pendingCast, 'rien n’est appliqué tant que l’opposition est due').toBeTruthy();
    const part = banc.getState().pendingCastOpposition!.participants.find((p) => p.id === E.id)!;
    expect(part.interactive).toBe(false); // cible IA = rangée témoin, jet roulé à l'ouverture
    expect(part.result!.resisted).toBe(false); // FM 20 vs incantation à +6 DR
    banc.getState().jetValider('opposition');
    expect(banc.getState().pendingCastOpposition).toBeNull();
    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.dead).toBe(true);
  });

  it('ZdE non posée : `jetValider(\'incantation\')` passe en pose sans ouvrir l’opposition', () => {
    const sortDeZone: EntreeVivante<SpellData> = {
      ...findSpellById('fauche-demon')!,
      id: 'epreuve-zone-avec-opposition',
      label: 'Zone avec opposition',
      cn: 0,
      range: { kind: 'distance', value: 12, unite: 'm' },
      target: { kind: 'area', span: 'diameter', metres: 8 },
    };
    const originaux = [...spells];
    onTestFinished(() => setDataset('spells', originaux));
    setDataset('spells', [...originaux, sortDeZone]);
    banc.recomposerSurLaBase();
    const zdeNonPosee = () => {
      const { H } = setup();
      const jeu = banc.getState;
      H.spells = [sortDeZone.id];
      H.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }];
      expect(castZoneSpell(jeu, banc.setState, H, sortDeZone.id, null)).toBe(true);
      jeu().jetLancer('incantation');
      jeu().jetImposerLeResultat('incantation', 3);
      expect(jeu().pendingCast).toMatchObject({ spellId: sortDeZone.id, zone: { center: null }, result: { cast: true, roll: 3 } });
    };
    zdeNonPosee();
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCastOpposition, 'une ZdE non posée n’ouvre pas l’opposition : sa pose passe d’abord').toBeNull();
    expect(banc.getState().pendingCast?.zone?.placing, 'la confirmation EST le passage en pose').toBe(true);
  });
});
