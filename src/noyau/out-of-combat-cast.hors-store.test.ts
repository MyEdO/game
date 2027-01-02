import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationCourante, incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';
import type { CascadeStep } from './pendings/cascade';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { t } from '../i18n';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Incantation HORS COMBAT (couture D, LDB 21/Magie) — RÉUTILISE le flux d'incantation existant
 * (pas de duplication) : l'étape d'incantation, ses gestes sur le flux `cascade` et applyCast, rendus optionnels au
 * combat (acteurs résolus dans `battle?.combatants ?? party` ; sortie vers `journal` hors combat).
 * Les Projectiles magiques (offensifs) restent réservés au combat.
 */

function casterParty() {
  const [priest, ally] = groupeDeScenario(idsDeTest, ['pretre', 'soldat']);
  // Garantit que le Prêtre peut tenter la Prière (Compétence avancée ≥ 1 avance, LDB 09).
  const priere = priest.skills.find((s) => s.id === 'priere');
  if (priere) priere.advances = Math.max(priere.advances, 5);
  else priest.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 5 });
  return { priest, ally, party: [priest, ally] as Combatant[] };
}

/** Force la réussite de l'incantation en attente (neutralise le d100 — usage légitime : Résilience). */
function forceCast(casterId: string) {
  const h = banc.getState().party.find((c) => c.id === casterId)!;
  if (!incantationEnCours(banc.getState())!.result!.cast) {
    h.resilience = (h.resilience ?? 0) + 1;
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
  }
}

describe('Incantation hors combat (couture D)', () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(7);
  });

  it('Prêtre lance « Bénédiction de Guérison » sur un allié blessé hors combat → +1 PB, journalisé, sans combat', () => {
    const { priest, ally, party } = casterParty();
    poserLesBlessures(ally, { ...ally.wounds, current: ally.wounds.max - 3 });
    banc.setState({ party });

    banc.getState().incanterLeSort(priest.id, 'benediction-de-guerison', ally.id);
    const pc = incantationEnCours(banc.getState());
    expect(pc).toBeTruthy();
    expect(pc!.missile).toBe(false);
    expect(pc!.casterId).toBe(priest.id);
    expect(pc!.targetId).toBe(ally.id);

    jeterLIncantation(banc.getState());
    forceCast(priest.id);
    const before = banc.getState().party.find((h) => h.id === ally.id)!.wounds.current;
    banc.getState().jetValider('cascade');

    const after = banc.getState().party.find((h) => h.id === ally.id)!.wounds.current;
    expect(after).toBe(before + 1); // +1 PB (effet modélisé : parseHeal)
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle).toBeNull(); // resté hors combat
    expect(banc.getState().journal.some((l) => /Bénédiction de Guérison|Blessure/.test(texteRedige(l)))).toBe(true);
  });

  it('un Projectile magique (« Fléchette ») est refusé hors combat (offensif → combat-only)', () => {
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [wiz] });
    banc.getState().incanterLeSort(wiz.id, 'flechette', wiz.id);
    expect(incantationEnCours(banc.getState())).toBeNull(); // aucune modale ouverte
  });

  it('incanterLeSort est un no-op EN combat (l\'incantation passe par l\'action de combat)', () => {
    const { priest, party } = casterParty();
    banc.setState({ party, battle: { combatants: [], over: false, log: [], round: 1, turn: 0, order: [], acted: false } } as never);
    banc.getState().incanterLeSort(priest.id, 'benediction-de-guerison', priest.id);
    expect(incantationEnCours(banc.getState())).toBeNull();
  });

  it('Focalisation hors combat (sort d\'Arcane) : focaliserLeSort ouvre l\'étape de la cascade ; sa validation accumule caster.focus, journalisé, sans combat', () => {
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    wiz.spells = ['arme-aethyrique', ...(wiz.spells ?? [])];
    const foc = wiz.skills.find((s) => s.id === 'focalisation');
    if (foc) foc.advances = Math.max(foc.advances, 5);
    else wiz.skills.push({ id: 'focalisation', characteristic: 'force-mentale', advances: 5 });
    banc.setState({ party: [wiz], battle: null });
    banc.getState().ensemencerLeTirage(3);

    banc.getState().focaliserLeSort(wiz.id, 'arme-aethyrique');
    expect(etapeDuGenre(banc.getState, 'focalisation')).toMatchObject({ actorId: wiz.id, result: null });

    expect(avanceEtapeCascade(banc.getState)).toBe('focalisation');

    const after = banc.getState().party.find((h) => h.id === wiz.id)!;
    expect(after.focus?.spell).toBe('arme-aethyrique'); // accumulation enregistrée sur le héros (id stable)
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle).toBeNull();
    expect(banc.getState().journal.some((l) => /Focalis/i.test(texteRedige(l)))).toBe(true);
  });

  /** MUTATION : la branche des gardes ôtée de `cloreLIncantation` (`combat/fenetres.ts`), ou celle de l'incantation de `manqueePar`
   *  (`gardesDuTest.ts`) : rouge. */
  it.each([['sorcier', 'lumiere', 11, 5, true], ['sorcier', 'lumiere', 11, 97, false], ['pretre', 'benediction-de-guerison', 11, 5, true], ['pretre', 'benediction-de-guerison', 11, 97, false]] as const)(
    '%s aux Vapeurs, %s au double %i, Calme au dé %i : parti %s, sans contrecoup au raté (VDM 75 l.211)', (qui, sort, de, calme, parti) => {
      const h = herosDeScenario(idsDeTest, qui);
      for (const id of ['priere', 'langue']) for (const s of h.skills.filter((x) => x.id === id)) s.advances = 60;
      h.spells = [...new Set([...(h.spells ?? []), sort])];
      poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - 3 });
      applyOps(h, [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
      banc.setState({ party: [h], battle: null });
      banc.getState().incanterLeSort(h.id, sort, h.id);
      jeterLIncantation(banc.getState());
      banc.getState().jetImposerLeResultat('cascade', de, idDeLIncantation(banc.getState()));
      expect(incantationEnCours(banc.getState())!.result, 'prémisse : le Sort serait lancé').toMatchObject({ cast: true, isCritical: true });
      if (sort === 'lumiere') {
        banc.getState().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
        banc.getState().jetRegler('cascade', 'effetAuChoix', 'torche', idDeLIncantation(banc.getState()));
      }
      const montrees: string[][] = [];
      const jouees: CascadeStep[] = [];
      for (let i = 0; i < 20 && banc.getState().pendingCascade; i++) {
        const etat = banc.getState();
        if (incantationCourante(etat)) montrees.push(zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'].map((e) => ('texte' in e ? String(e.texte) : e.type)));
        jouees.push(...draineEtapes(banc.getState, 1, (e) => (e.teste?.skill?.id === 'calme' ? calme : 1), (e) => (e.meta?.incantation ? undefined : e.options?.[0].key)));
      }
      const genres = jouees.map((e) => e.teste?.skill?.id ?? e.kind);
      expect(genres.filter((g) => g === 'calme')).toHaveLength(1);
      const apres = banc.getState().party[0];
      expect(sort === 'lumiere' ? !!apres.activeEffects?.some((e) => e.sourceSpellId === sort || e.light) : apres.wounds.current === h.wounds.max - 2).toBe(parti);
      expect(montrees[montrees.length - 1]!.includes(t('incantation.issue.retenue')), 'la fenêtre dit le Sort retenu').toBe(!parti);
      expect(montrees[montrees.length - 1]!.includes('jet'), 'elle ne montre plus son jet').toBe(parti);
      if (!parti) expect(genres.slice(genres.indexOf('calme'))).toEqual(['calme', 'incantation']);
      expect(banc.getState().pendingCascade).toBeNull();
    });
});
