/**
 * « How Did That Miss? » (CRB 025 l.25) : au cœur 5e, la touche d'une attaque sur un Personnage qui a du Destin attend son
 * choix AVANT les Dégâts (CRB 076 l.71) ; niée, elle compte comme manquée (lecture #6166 du 2026-12-14) ; à la mort, seul
 * « Not Today! » s'offre (CRB 025 l.26). Au cœur 4e, rien ne change (LDB 17 l.31-32). #6166
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { catalogueDuDestin, DESTIN_GARDE } from './destin.testkit';
import { donnerUnTourNeuf, heroFaceAUnEnnemi, MELEE } from './combatDeTest.testkit';
import { activeCombatant } from './combat/arme';
import { maybeRunEnemyTurn } from './combat/passageDuTour';
import { imposerLesD100 } from './battleRng.testkit';
import { frapper } from './coupHorsBataille.testkit';
import { testScene } from '../scenes/scene.testkit';
import { elanDe } from '../engine/elan';
import { coupAApplique, toucheNonIgnoree } from '../engine/toucheResolue';
import { type AttackResult, naitreLaTouche } from '../engine/modeDeCombat';
import { t } from '../i18n';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { OUVERTS_DU_CHOIX } from './choixDeFenetre';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { poserLesBlessures } from '../engine/characteristics';

/** Le héros à 12 Blessures et 1 Destin face à E, au cœur `coeur`. */
function duel(coeur: Coeur) {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuDestin(coeur) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  poserLesBlessures(H, { ...H.wounds, current: 12 });
  H.fate = 1;
  return { banc, H, E };
}

/** Les d100 d'une touche de E sur H sans Critique : attaque 21, défense 95, puis la Localisation. */
const TOUCHE = [21, 95, 34, 34, 34];

const vivant = (banc: ReturnType<typeof ouvrirLeBanc>, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const issuesOuvertes = (banc: ReturnType<typeof ouvrirLeBanc>) =>
  OUVERTS_DU_CHOIX.destin.issue(banc.getState(), undefined, banc.getState().catalogue).valeurs?.map((v) => v.valeur);

describe('« How Did That Miss? » avant les Dégâts : CRB 025 l.25 ; CRB 076 l.71', () => {
  it('cœur 5e, nier : Blessures intactes, Destin −1, aucun Momentum à l’attaquant, la dépense puis l’attaque manquée au journal', () => {
    const { banc, H, E } = duel('5e');
    const elan = elanDe(E);
    const l0 = banc.getState().battle!.log.length;
    const res = frapper(banc, E, H, TOUCHE, MELEE);
    expect(res.hit, 'chemin : la touche').toBe(true);
    expect(banc.getState().pendingFateSave, 'la fenêtre s’ouvre avant les Dégâts').toMatchObject({ heroId: H.id, source: 'avantLesDegats' });
    expect(issuesOuvertes(banc)).toEqual(['eviter', 'accepter']);
    expect(OUVERTS_DU_CHOIX.destin.issue(banc.getState(), undefined, banc.getState().catalogue).courant, 'rien ne se dépense sans le dire').toBe('accepter');
    expect(H.wounds.current, 'rien d’écrit avant le choix').toBe(12);
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const h = vivant(banc, H.id);
    expect([h.wounds.current, h.fate, h.criticalWounds ?? 0]).toEqual([12, 0, 0]);
    expect(elanDe(vivant(banc, E.id)), 'aucun Momentum gagné au titre de la touche').toBe(elan);
    const lignes = banc.getState().battle!.log.slice(l0).map((e) => e.entree);
    expect(lignes[0]).toMatchObject({ sorte: 'fait', fait: { genre: 'reserve', cible: H.id, champ: 'fate', valeur: -1 }, source: { libelle: t('journal.destin.eviter') } });
    expect(lignes[1], 'la réserve de Chance d’un héros au modèle 4e suit son Destin (LDB 17 l.7)').toMatchObject({ sorte: 'fait', fait: { genre: 'reserve', cible: H.id, champ: 'fortune', valeur: -1 } });
    expect(lignes[2]).toMatchObject({ sorte: 'coup', issue: { genre: 'manque' } });
    expect(banc.getState().pendingFateSave).toBeNull();
  });

  it('cœur 5e, garder : les Dégâts du coup appliqués, le Destin intact', () => {
    const { banc, H, E } = duel('5e');
    const elan = elanDe(E);
    const res = frapper(banc, E, H, TOUCHE, MELEE);
    expect(banc.getState().pendingFateSave).toMatchObject({ source: 'avantLesDegats' });
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    const h = vivant(banc, H.id);
    expect(res.woundsLost, 'chemin : un coup qui ne tue pas').toBeLessThan(12);
    expect([h.wounds.current, h.fate]).toEqual([12 - res.woundsLost!, 1]);
    expect(elanDe(vivant(banc, E.id)), 'l’attaquant gagne au titre de la touche').toBeGreaterThan(elan);
  });

  it('cœur 5e, le seul Destin que le jeu garde au chef n’évite aucun coup, et lui revient quand il le sauve de la mort', () => {
    const { banc, H, E } = duel('5e');
    banc.setState({ reglageDuTour: DESTIN_GARDE });
    const res = frapper(banc, E, H, TOUCHE, MELEE);
    expect([banc.getState().pendingFateSave, vivant(banc, H.id).wounds.current], 'le coup porte, sans question').toEqual([null, 12 - res.woundsLost!]);
    vivant(banc, H.id).fate = 0;
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => ({ ...c })) } }));
    expect(vivant(banc, H.id).fate).toBe(1);
  });

  it('cœur 4e : aucune fenêtre avant les Dégâts', () => {
    const { banc, H, E } = duel('4e');
    const res = frapper(banc, E, H, TOUCHE, MELEE);
    expect(banc.getState().pendingFateSave).toBeNull();
    expect(vivant(banc, H.id).wounds.current).toBe(12 - res.woundsLost!);
  });

  it('cœur 5e, sous un coup mortel : « Not Today! » seul ; cœur 4e : les deux', () => {
    for (const [coeur, offertes] of [['5e', ['survivre', 'accepter']], ['4e', ['eviter', 'survivre', 'accepter']]] as const) {
      const { banc, H } = duel(coeur);
      banc.setState({ pendingFateSave: { heroId: H.id, source: 'hit', avantLeCoup: structuredClone(H), cause: { genre: 'coup' } } });
      expect(issuesOuvertes(banc), coeur).toEqual(offertes);
    }
  });
});

describe('la touche suspendue au tour de l’IA reprend une fois : #6166', () => {
  for (const issue of ['eviter', 'accepter'] as const) {
    it(`« ${issue} » : l’attaque s’applique une fois, puis le tour passe au héros dans le même Round`, () => {
      const { banc, H, E } = duel('5e');
      const g = banc.getState;
      donnerUnTourNeuf(banc, E.id, { order: [E.id, H.id], turn: 0 }); // E agit avant H, quel que soit le d10 d'Initiative (CRB 033 l.29)
      const { round } = g().battle!;
      const l0 = g().battle!.log.length;
      imposerLesD100(...Array(40).fill(21));
      maybeRunEnemyTurn(g, banc.setState);
      banc.jusquA((s) => !!defenseEnCours(s), 50);
      g().jetLancer('cascade', idDeLaDefense(g()));
      g().jetImposerLeResultat('cascade', 96, idDeLaDefense(g()));
      g().jetValider('cascade');
      expect(g().pendingFateSave, 'chemin : la touche de E suspendue au Destin').toMatchObject({ heroId: H.id, source: 'avantLesDegats' });
      g().fenetreChoisir('destin', 'issue', issue);
      banc.jusquA((s) => activeCombatant(s.battle!)?.id === H.id, 100);
      expect([activeCombatant(g().battle!)?.id, g().battle!.round]).toEqual([H.id, round]);
      expect(g().battle!.log.slice(l0).filter((e) => e.entree.sorte === 'coup'), 'un seul coup appliqué').toHaveLength(1);
    });
  }
});

describe('l’IA tranche « How Did That Miss? » sans siège : #6166', () => {
  for (const [cas, pb, issue] of [['un coup qui met à 0 Blessure est nié', 1, 'eviter'], ['un coup léger garde le Destin', 12, 'accepter']] as const) {
    it(`Auto-combat, ${cas}`, () => {
      const { banc, H, E } = duel('5e');
      setCadence('auto');
      try {
        poserLesBlessures(H, { ...H.wounds, current: pb });
        const res = frapper(banc, E, H, TOUCHE, MELEE);
        expect(banc.getState().pendingFateSave, 'chemin : la fenêtre ouverte').toMatchObject({ source: 'avantLesDegats' });
        banc.getState().reprendreLaCadence();
        banc.jusquA((s) => s.pendingFateSave?.source !== 'avantLesDegats');
        const h = vivant(banc, H.id);
        expect([h.fate, h.wounds.current]).toEqual(issue === 'eviter' ? [0, pb] : [1, pb - res.woundsLost!]);
      } finally { resetCadence(); }
    });
  }
});

describe('une touche sans prise n’empoigne pas : LDB 14 l.157 ; LDB 85 l.98 ; CRB 025 l.25', () => {
  const TOUCHE_SANS_PRISE = (sansPrise: AttackResult['sansPrise']): AttackResult => (naitreLaTouche({
    attackerRoll: 21, netSL: 2, critical: false, advantageTo: null, defenderDefeated: false, woundsLost: 0, damage: 0, sansPrise,
    issue: MANQUE_DE_TEST,
  }, 'gardee'));
  it.each(['sauvegarde', 'destin'] as const)('l’Empoignade déclarée garde la touche %s ignorée', (sansPrise) => {
    const res = coupAApplique(TOUCHE_SANS_PRISE(sansPrise), true, { bodyShape: undefined, inert: undefined });
    expect([res.sansPrise, toucheNonIgnoree(res)]).toEqual([sansPrise, false]);
  });
});
