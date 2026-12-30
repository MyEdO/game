/**
 * Malepierre (`LDB 46 l.176`) — CÂBLAGE PROD : le doublement de DR (RÈGLE INCONDITIONNELLE du Livre de
 * base, `engine/magic.ts` `malepierreDR`) et le décrément de la réserve FINIE (`VDM 10 l.165`,
 * `consumeMalepierre`) sur le VRAI chemin de résolution (`incanterLeSort`→`jetLancer('incantation')`→`jetValider('incantation')`) —
 * pas la fonction pure isolée (`vdm-incantation-deltas.test.ts` couvre déjà `malepierreDR`/
 * `malepierreCharge`/`malepierreReserveOf` en isolation).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { castNearCorruption } from './combat/contagionsDeFin';
import { FLOWS } from './rollFlowSpecs';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { withCastTestDRMods } from '../engine/testDeMagie';
import { findSpellById } from '../data/index';
import { corruptionDue } from './corruptionDue.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const RULE = 'magie-vdm-incantation';
const spellId = 'armure-aethyrique';

/** Sorcier quasi certain de réussir son Test d'Incantation (DR élevé) — isole le doublement du bruit
 *  du d100, comme les autres câblages de ce fichier (`sea-magic-state.hors-store.test.ts`). */
function sorcier(): Combatant {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  w.spells = [spellId];
  w.characteristics = { ...w.characteristics, intelligence: 95 };
  const sk = w.skills.find((s) => s.id === 'langue');
  if (sk) sk.advances = Math.max(sk.advances, 40);
  else w.skills.push({ id: 'langue', spec: 'magick', advances: 40 } as never);
  return w;
}

beforeEach(() => {
  banc.getState().ensemencerLeTirage(11);
});

describe('Malepierre — câblage PROD (Incantation, `incanterLeSort`/`jetLancer@cascade`/`jetValider(\'incantation\')`)', () => {
  function rollWithMalepierre(w: Combatant) {
    banc.setState({ party: [w] });
    banc.getState().incanterLeSort(w.id, spellId, w.id);
    jeterLIncantation(banc.getState());
    return incantationEnCours(banc.getState())!.result!;
  }

  it('OFF (Livre de base) : le doublement reste ACTIF — règle INCONDITIONNELLE (`LDB 46 l.176`) — mais la réserve ne bouge JAMAIS (la finitude est un apport VDM seul)', () => {
    const w = sorcier();
    const carried = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    poserLInventaire(w, [carried]);
    const res = rollWithMalepierre(w);
    expect(res.malepierreConsumed).toBeGreaterThan(0);
    banc.getState().jetValider('cascade');
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    const item = after.items!.find((i) => i.uid === carried.uid)!;
    expect(item.niReserve).toBeUndefined(); // jamais entamée sous le Livre de base seul
  });

  it('ON : le DR est doublé (bonus > 0) ET la réserve DÉCRÉMENTÉE au vrai confirm (`jetValider(\'incantation\')`)', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    const carried = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    poserLInventaire(w, [carried]);
    banc.setState({ party: [w] });
    banc.getState().incanterLeSort(w.id, spellId, w.id);
    jeterLIncantation(banc.getState());
    const pc = incantationEnCours(banc.getState())!;
    const consumed = pc.result!.malepierreConsumed;
    expect(consumed).toBeGreaterThan(0);
    // Réserve INTACTE avant confirm — l'écriture est déférée au site de résolution (`consumeMalepierre`).
    expect(w.items!.find((i) => i.uid === carried.uid)!.niReserve).toBeUndefined();
    banc.getState().jetValider('cascade');
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    const item = after.items!.find((i) => i.uid === carried.uid)!;
    expect(item.niReserve).toBe(20 - consumed!);
  });

  it('EXPLOIT corrigé : une relance de Chance « +1 DR » ne doit PAS effacer la consommation déjà figée — la réserve décroît APRÈS le relancer', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    w.fortune = 1; // requis par `opBonusSL` pour dépenser la Chance
    const carried = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    poserLInventaire(w, [carried]);
    banc.setState({ party: [w] });
    banc.getState().incanterLeSort(w.id, spellId, w.id);
    jeterLIncantation(banc.getState());
    const consumedBefore = incantationEnCours(banc.getState())!.result!.malepierreConsumed;
    expect(consumedBefore).toBeGreaterThan(0);
    FLOWS.cascade.ajouterUnDR(banc.getState, banc.setState, idDeLIncantation(banc.getState())); // Chance « +1 DR » (LDB 17 l.24)
    const consumedAfterBonus = incantationEnCours(banc.getState())!.result!.malepierreConsumed;
    expect(consumedAfterBonus).toBe(consumedBefore); // REPORTÉ (`rederiveCastSL`), jamais perdu ni redoublé
    banc.getState().jetValider('cascade');
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    const item = after.items!.find((i) => i.uid === carried.uid)!;
    expect(item.niReserve).toBe(20 - consumedBefore!); // décrémenté UNE seule fois, du montant D'ORIGINE
  });

  it('une SECONDE malepierre reste ATTEIGNABLE une fois la première épuisée (jamais masquée pour toujours)', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    const epuisee = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    epuisee.niReserve = 0;
    const intacte = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    poserLInventaire(w, [epuisee, intacte]);
    const res = rollWithMalepierre(w);
    expect(res.malepierreConsumed).toBeGreaterThan(0); // la SECONDE pierre est trouvée, pas ignorée en bloc
    banc.getState().jetValider('cascade');
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    expect(after.items!.find((i) => i.uid === epuisee.uid)!.niReserve).toBe(0); // inchangée
    expect(after.items!.find((i) => i.uid === intacte.uid)!.niReserve).toBeLessThan(20); // la SECONDE a été entamée
  });

  it('ÉPUISEMENT : réserve à 0 → plus de doublement, même option ON', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    const carried = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    carried.niReserve = 0;
    poserLInventaire(w, [carried]);
    const res = rollWithMalepierre(w);
    expect(res.malepierreConsumed ?? 0).toBe(0);
  });

  it('« Se trouver à proximité d\'une malepierre » (LDB 19 l.40) : porter l\'objet expose le porteur aux Influences malveillantes, MÊME option OFF', () => {
    const w = sorcier();
    poserLInventaire(w, [itemFromTrappingById('malepierre-brute', idsDeTest)!]);
    banc.setState({ party: [w] });
    expect(castNearCorruption(banc.getState, w)).toBe(true);
  });

  it('LDB 46 l.176 « … entraîne une influence corruptrice » : le Test d’Exposition Modérée (LDB 19 l.51) s’ouvre chez le lanceur', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    poserLInventaire(w, [itemFromTrappingById('malepierre-brute', idsDeTest)!]);
    banc.setState({ party: [w], journal: [] });
    banc.getState().incanterLeSort(w.id, spellId, w.id);
    jeterLIncantation(banc.getState());
    banc.getState().jetValider('cascade');
    // « être en contact » (LDB 19 l.51) — pas « à proximité » (l.40, mineure) ; Test de Résistance ou de Calme (LDB 19 l.29).
    expect(corruptionDue(banc.getState())).toMatchObject({ heroId: w.id, niveau: 'moderee', nature: 'physique', menace: 'corruption' });
  });

  it('dé CHOISI (Résilience `jetImposerLeResultat@cascade`) : le doublement porte sur le NOUVEAU DR, une seule consommation (pas le montant du jet d’origine, périmé)', () => {
    reglerLaPartie(RULE, true);
    const w = sorcier();
    w.resilience = 1; // requis pour ouvrir la Résilience (LDB 17 l.68)
    const carried = itemFromTrappingById('malepierre-brute', idsDeTest)!;
    poserLInventaire(w, [carried]);
    banc.setState({ party: [w] });
    banc.getState().incanterLeSort(w.id, spellId, w.id);
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState())); // au lieu du jet, ouvre `forcee` (LDB 17 l.68) — requis avant `jetImposerLeResultat('incantation')`
    const before = incantationEnCours(banc.getState())!.result!;
    expect(before.malepierreConsumed).toBeGreaterThan(0);
    banc.getState().jetImposerLeResultat('cascade', 1, idDeLIncantation(banc.getState()));
    const after = incantationEnCours(banc.getState())!.result!;
    const tr0 = evaluateTest(1, cibleDuTest(before.target));
    // Attendu calculé par la SOURCE UNIQUE des modificateurs (`withCastTestDRMods`), jamais par une copie
    // de sa formule : une pile qui divergerait ici ne serait pas vue.
    const sl0 = withCastTestDRMods(w, 'incantation', tr0, { spell: findSpellById(spellId)!, env: {} }).sl;
    expect(after.malepierreConsumed).toBe(sl0); // doublement PLEIN du dé CHOISI, pas le `before.malepierreConsumed` reporté
    expect(after.sl).toBe(sl0 * 2); // le DR final reflète le doublement du NOUVEAU jet
    banc.getState().jetValider('cascade');
    const heroAfter = banc.getState().party.find((h) => h.id === w.id)!;
    const item = heroAfter.items!.find((i) => i.uid === carried.uid)!;
    expect(item.niReserve).toBe(20 - after.malepierreConsumed!); // UNE seule consommation, du bon montant
  });
});
