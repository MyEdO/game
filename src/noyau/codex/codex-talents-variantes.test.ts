/**
 * Variantes réglées de `talents.json` (#563/#564), provenance 2 : l'affichage Codex (le registre RÉEL
 * `registry.ts`, sur l'entrée effective du catalogue) suit la règle qui gate la variante. Les autres provenances :
 * `src/engine/combatFeatures/variants-lot4.test.ts`.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { setRule, resetRule } from '../../engine/policy';
import { findTalentById } from '../../data';
import { PORTEURS_DE_VARIANTE_REGLEE, ruleOf, talentEffectif } from '../../engine/combatFeatures/variantesDeTalent.testkit';
import { CODEX } from './registry';

afterEach(() => { for (const id of PORTEURS_DE_VARIANTE_REGLEE) resetRule(ruleOf(id)); });

/** Fiche Codex RÉELLE d'un talent, re-projetée après un changement de règle optionnelle. */
function codexTalent(id: string) {
  return CODEX.find((c) => c.key === 'talents')!.items.find((i) => i.id === id)!;
}
const metaOf = (id: string, label: string) => codexTalent(id).meta?.find((f) => f.label === label)?.value;

describe('provenance 2 — affichage CODEX (le registre RÉEL noyau/codex/registry.ts, sur l’entrée effective)', () => {
  it('la desc de chaque talent à variante bascule base ↔ variante avec SA règle, et la fiche Codex suit', () => {
    for (const id of PORTEURS_DE_VARIANTE_REGLEE) {
      const t = findTalentById(id)!;
      expect(talentEffectif(id).desc).toBe(t.desc); // mode de base : aucune variante active
      expect(codexTalent(id).desc).toBe(t.desc);
      setRule(ruleOf(id), true);
      const v = talentEffectif(id);
      expect(v.desc).toBeTruthy();
      expect(v.desc !== t.desc, `${id} : la forme change de texte quand sa variante le republie`).toBe(t.variants!.some((x) => x.when.rule === ruleOf(id) && x.when.coeur === undefined && x.desc !== undefined));
      expect(codexTalent(id).desc).toBe(v.desc);
      expect(codexTalent(id).source?.page).toBe(v.source.page);
      resetRule(ruleOf(id));
    }
  });

  it('Fuite ! (#564) : la ligne « Tests » republiée par AA est CONSOMMÉE — la fiche Codex l’affiche', () => {
    expect(metaOf('fuite', 'Test')).toBe('Athlétisme quand vous Fuyez');
    setRule('combat-aa-avantage-groupe', true);
    expect(metaOf('fuite', 'Test')).toBe("Athlétisme quand vous Fuyez ou quand vous êtes la Cible d'une Poursuite");
  });
});
