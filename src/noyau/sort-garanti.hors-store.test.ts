/**
 * Effet d'auteur `castSpell` `mode:'forcerLaReussite'` (#98) : le Flow du Sort se joue par le walker
 * d'acteur (`lancerLeSortGaranti`), à DR = NI, choix, paliers et durée compris.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { resolveFormula } from '../engine/formule';
import { ciblePsy } from '../engine/psych/ciblage';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';

const garanti = (casterId: string, spellId: string, targetId: string) =>
  ({ kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: casterId } }, spell: { id: spellId }, target: { kind: 'entite', entityId: { id: targetId } }, mode: 'forcerLaReussite' } }) as unknown as Flow;
const bfm = (lanceur: Combatant) => resolveFormula({ bonusOf: 'force-mentale' }, lanceur);

describe('castSpell forcerLaReussite : le Flow du Sort, à DR = NI', () => {
  it('Colérique (VDM 63 l.75-83) : un seul palier, envers la personne désignée, avec sa durée', () => {
    const [w, s, p] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat', 'pretre']);
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s, p] } });
    const maintenant = banc.getState().gameTime;
    jouerFlowEntier(runFlow(banc.getState, banc.setState, garanti(w.id, 'colerique', s.id)));
    const vues = draineEtapes(banc.getState, 20, (e) => (e.kind === 'testDeclenche' ? 100 : undefined),
      (e) => (e.kind === 'personneChoisie' ? e.options?.find((o) => o.label === p.label)?.key : undefined));
    expect(vues.map((v) => v.kind), 'NI 2 : aucun palier à trancher').toEqual(['personneChoisie', 'testDeclenche']);
    const cible = banc.getState().party.find((c) => c.id === s.id)!;
    expect((cible.psychTraits ?? []).filter((t) => t.src?.id === 'colerique')).toEqual([
      { type: 'prejuge', cible: ciblePsy.individu(p.id), src: { kind: 'sort', id: 'colerique', lancer: { parId: w.id, dr: 2 } } },
    ]);
    expect(cible.activeEffects?.filter((e) => e.grantedPsychTrait).map((e) => e.duration))
      .toEqual([{ scale: 'clock', until: maintenant + bfm(w) * 60 }]);
  });

  it('un Sort à durée en Rounds : l’effet dure (BFM) Rounds et porte son identité dissipable (LDB 46 l.161)', () => {
    const [w, s] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat']);
    const banc = ouvrirLeBanc({ graine: 7, etat: { party: [w, s] } });
    jouerFlowEntier(runFlow(banc.getState, banc.setState, garanti(w.id, 'ecorce', s.id)));
    const effets = banc.getState().party.find((c) => c.id === s.id)!.activeEffects ?? [];
    expect(effets.map((e) => ({ pose: e.passive ?? [e.characteristic, e.bonus], duree: e.duration, sort: e.spell?.spellId, id: e.sourceSpellId }))).toEqual(
      [[expect.objectContaining({ op: 'bonusMod', characteristic: 'endurance', amount: 2 })], ['agilite', -10], ['dexterite', -10]].map((pose) => ({
        pose, duree: { scale: 'rounds', left: bfm(w) }, sort: 'ecorce', id: 'ecorce',
      })),
    );
  });
});
