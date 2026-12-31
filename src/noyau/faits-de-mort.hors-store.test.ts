/** Le fait de mort (`constaterDeces`), EXACTEMENT un par chemin de combat : LDB 18 l.34 ; LDB 16 l.113 ; LDB 17 l.29. #4574 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { finalizeHeroDeath, instantaneAvantLeCoup } from './combat/critique';
import { faitsDuJournal } from './combatLog.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { catalogueDeCibleInconsciente, frapper } from './coupHorsBataille.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { faitsDe, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import type { CauseDuDeces, Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const mortDe = (c: Combatant, cause: CauseDuDeces['genre']) => ({ genre: 'mort', cible: c.id, camp: campOf(c), cause, valeur: -1 });

describe('coup létal (`finalizeHeroDeath`, Critique mortel et mort-auto)', () => {
  it('sans Destin : EXACTEMENT la mort par le coup, dans l’application du coup', () => {
    const banc = ouvrirLeBanc();
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    E.fate = 0;
    const a: Applique = [];
    finalizeHeroDeath(banc.getState, banc.setState, E, instantaneAvantLeCoup(E), a, H);
    expect(faitsDe(a)).toEqual([mortDe(E, 'coup')]);
    expect(E.deces).toEqual({ genre: 'coup', assaillantId: H.id });
  });

  it('avec Destin : la mort suspendue, aucun fait', () => {
    const banc = ouvrirLeBanc();
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.fate = 1;
    const a: Applique = [];
    finalizeHeroDeath(banc.getState, banc.setState, H, instantaneAvantLeCoup(H), a, E);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: H.id, source: 'hit', cause: { genre: 'coup', assaillantId: E.id } });
    expect(a).toEqual([]);
  });

  it('mort-auto d’un Inconscient sans Destin (LDB 16 l.113) : EXACTEMENT une mort, kind mort', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDeCibleInconsciente('mort-auto') });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.fate = 0;
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [30]);
    expect(faitsDuJournal(banc.getState().battle!.log, 'mort')).toEqual([{ kind: 'mort', fait: mortDe(H, 'coup') }]);
  });

  it('Critique mortel par le flux réel : EXACTEMENT la mort par le coup, au journal du combat', () => {
    const livre = livreDe(catalogueDuBanc({ 'combat-deviation-critique': false }));
    const mortelles = catalogueDeTest({ ...livre, 'criticals.json': (livre['criticals.json'] ?? []).map((d) => ({ ...d, entries: d.entries.map((e) => ({ ...e, lethal: true })) })) });
    const banc = ouvrirLeBanc({ catalogue: mortelles });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    Object.assign(H, { fate: 0, resilience: 0, resolve: 0, conditions: [] });
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    frapper(banc, E, H, [11, 95, 50, 50, 50, 50, 50, 50]);
    draineCascade(banc.getState);
    expect(faitsDuJournal(banc.getState().battle!.log, 'mort').map((m) => m.fait)).toEqual([mortDe(H, 'coup')]);
  });
});

describe('le sort accepté (fenêtre du Destin, `accepter`)', () => {
  it('EXACTEMENT la mort de la cause suspendue, kind mort', () => {
    const banc = ouvrirLeBanc();
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.fate = 1;
    finalizeHeroDeath(banc.getState, banc.setState, H, instantaneAvantLeCoup(H), [], E);
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(faitsDuJournal(banc.getState().battle!.log, 'mort')).toEqual([{ kind: 'mort', fait: mortDe(H, 'coup') }]);
  });
});
