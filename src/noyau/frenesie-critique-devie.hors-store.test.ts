import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import { applyEffects } from './effets/effets';
import { nePeutPasDifferer } from './effets/marche';
import { etatDeTourNeuf } from './combat/tour';
import { opPsy } from '../engine/psych/opsPsy';
import { makeRNG } from '../engine/dice';
import { openAttackCascade } from './combat/attaque';
import { avanceEtapeCascade, tirerLesLocalisations, draineEtapes } from './cascade.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { fixtureText } from '../i18n/fixtureText';

// LDB 21 l.33 — la Frénésie avec un Coup Critique dévié au jet 1, puis le balayage (Frappe mortelle).
const H = 'soldat-de-test';
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();
const relu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;

/** Seed dont le premier d100 est un double bas (11) : Coup Critique au jet 1 (`previewRoll`, lecture pure). */
const seedDuCritique = (): number => {
  for (let s = 1; s < 100_000; s++) if (makeRNG(s).int(1, 100) === 11) return s;
  throw new Error('aucun seed à 11');
};

/** La défense de `id`, tenue par le siège MJ, se joue et échoue (97). */
const defenseEchoue = (id: string) => {
  expect(defenseEnCours(g())?.defenderId).toBe(id);
  g().jetLancer('cascade', idDeLaDefense(g()));
  g().jetImposerLeResultat('cascade', 97, idDeLaDefense(g()));
  g().jetValider('cascade');
};

function monte() {
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((sc) => sc.id === 'entrainement')!, idsDeTest, banc.getState().catalogue));
  draineEtapes(banc.getState);
  reglerLaPartie('combat-frappe-mortelle', true);
  reglerLaPartie('combat-deviation-critique', true);
  g().lancerLeCombat('enc-entrainement');
  draineEtapes(g);
  expect(g().battle).toBeTruthy();
  if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
  nePeutPasDifferer(applyEffects(g, banc.setState, [{ type: 'ops', on: 'heros', heroId: H, ops: [opPsy.pose('frenesie')] }]), 'frenesie-critique-devie');
  banc.setState({ battle: { ...g().battle!, ...etatDeTourNeuf(), turn: g().battle!.order.indexOf(H) } });
  const foes = g().battle!.combatants.filter((c) => c.camp !== 'groupe');
  const gob = foes.find((f) => f.id === 'enemy-enc-entrainement-3')!;
  const man = foes.find((f) => f.id === 'enemy-enc-entrainement-0')!;
  const hero = relu(H);
  hero.pos = { x: gob.pos!.x - 1, y: gob.pos!.y };
  man.pos = { x: gob.pos!.x - 1, y: gob.pos!.y + 1 };
  poserLesBlessures(gob, { ...gob.wounds, current: 1 }); // dépassement ≥ BE : pas de −20 (LDB 18 l.17 ; #1595 c.6222318751)
  gob.important = true; // LDB 18 l.44 : hors Mort subite
  gob.armour = { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 };
  for (const o of foes) if (o !== gob && o !== man && o.pos && Math.abs(o.pos.x - hero.pos.x) <= 1 && Math.abs(o.pos.y - hero.pos.y) <= 1) o.pos = { x: o.pos.x + 6, y: o.pos.y };
  // Un siège MJ tient les ennemis : la Déviation se tranche à l'étape (#1426), elle suspend le coup.
  banc.setState({ battle: { ...g().battle! }, net: { ...g().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
  expect(g().battle!.acted).toBe(false);

  g().ensemencerLeTirage(seedDuCritique());
  openAttackCascade(g, banc.setState, { attackerId: H, targetId: gob.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  expect(attaqueEnCours(g())?.result?.critical, 'le jet 1 doit être un Coup Critique').toBe(true);
  g().jetValider('cascade');
  defenseEchoue(gob.id);

  // L'étape critique : la Localisation, la sévérité tirée, puis « Dévier ».
  tirerLesLocalisations(g);
  const etape = g().pendingCascade?.participants.find((s) => s.kind === 'deviation');
  expect(etape, 'l’étape de Déviation doit s’ouvrir pour le porteur tenu').toBeTruthy();
  const pc = g().pendingCascade!;
  expect(pc.participants[pc.cursor].kind, 'le kit joue l’étape AU CURSEUR : ce doit être la Déviation').toBe('deviation');
  avanceEtapeCascade(g, undefined, () => 'devier');
  // LDB 18 l.17, l.53 : le coup dépasse les Blessures restantes — 2ᵉ fenêtre, même Localisation ; subie à 100, elle tue.
  const pc2 = g().pendingCascade!;
  expect(pc2.participants[pc2.cursor].kind, 'la 2ᵉ Blessure critique, le dépassement').toBe('deviation');
  avanceEtapeCascade(g, () => 100, () => 'subir');
  return { gob, man };
}

describe('Frénésie + Coup Critique dévié + balayage (LDB 21 l.33)', () => {

  it('la restitution traverse l’étape critique, puis le maillon suivant rend `acted:false`', () => {
    const { man } = monte();
    expect(g().pendingCleave?.restitution).toEqual({ prevActed: false });
    g().frapperEnBalayage(man.id);
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', 21, idDeLAttaque(g())); // LDB 13 l.183
    expect(attaqueEnCours(g())?.result?.critical, 'le 2ᵉ coup touche sans Coup Critique').toBe(false);
    g().jetValider('cascade');
    defenseEchoue(man.id);
    expect(g().pendingCleave ?? null).toBeNull();
    expect(g().battle!.acted).toBe(false);
  });

  it('la restitution traverse l’étape critique, puis la sortie du balayage rend `acted:false`', () => {
    monte();
    expect(g().pendingCleave?.restitution).toEqual({ prevActed: false });
    g().fenetreFermer('frappeMortelle');
    expect(g().battle!.acted).toBe(false);
  });
});
