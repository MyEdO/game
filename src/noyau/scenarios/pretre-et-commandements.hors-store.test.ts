/** Scénario `pretre-et-commandements` (#7680) joué par les verbes du noyau : en trois Rounds, une Action par prêtre, de
 *  l'avertissement au Péché, du Péché à l'absolution, et de la Colère à la huitième Bénédiction. LDB 40 l.25-36, l.50 ;
 *  LDB 32 l.23-26 ; LDB 31 l.36-39 ; LDB 41 l.76 ; ADE3 53 l.13-15 */
import { beforeEach, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { seedBattleRng } from '../battleRng';
import { activeCombatant } from '../combat/arme';
import { ADVERSAIRES, HEROS, idDe, RENCONTRE, scenario } from '../../scenes/test-scenarios/pretre-et-commandements';
import { defenseEnCours } from '../combat/oppositionDuCoup';
import { jouerLaDefense } from '../defenseReactive.testkit';
import { attaqueEnCours } from '../combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from '../attaque.testkit';

const CAT = catalogueDuBanc();
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const g = () => banc.getState();
const vif = (id: string) => (g().battle?.combatants ?? g().party).find((c) => c.id === id)!;
const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
const peches = () => Object.fromEntries(Object.entries(HEROS).map(([dieu, id]) => [dieu, vif(id).sinPoints ?? 0]));

/** Mène ce qui est ouvert jusqu'à une question posée au joueur, ou jusqu'au bout : les coups des héros au dé 5. */
function mener(): void {
  banc.avancer(1);
  for (let i = 0; i < 80; i++) {
    const s = g();
    if (etape()?.kind === 'infraction' || etape()?.kind === 'choixDeclenche') return;
    if (attaqueEnCours(s)) { if (!attaqueEnCours(s)!.result) { lancerLAttaque(s); s.jetImposerLeResultat('cascade', 5, idDeLAttaque(s)); } s.jetValider('cascade'); }
    else if (defenseEnCours(s)) jouerLaDefense(g);
    else if (s.pendingCascade) avanceEtapeCascade(g, (e) => (e.kind === 'departageDAgilite' ? undefined : 30));
    else if (s.pendingRoundStart) s.fenetreValider('debutDuRound');
    else return;
    banc.avancer(1);
  }
}
/** Répond `cle` à l'avertissement ouvert, puis mène le geste ; rend le prix annoncé. */
function repondre(cle: 'renoncer' | 'persister'): string | undefined {
  expect(etape()?.kind).toBe('infraction');
  const { id, options } = etape()!;
  g().jetRegler('cascade', 'choix', cle, id);
  g().jetValider('cascade');
  mener();
  return options!.find((o) => o.key === 'persister')!.detail;
}
const frapper = (qui: keyof typeof ADVERSAIRES) => g().cliquerLeCombattant(idDe(qui), { confirm: true });
function marcher(x: number, y: number): void {
  g().cliquerLaCase({ x, y }, undefined, { confirm: true });
  banc.avancer(2000);
}
function prier(lanceur: string, sort: string, cible: string, de: number): void {
  g().incanterLeSort(lanceur, sort);
  g().cliquerLeCombattant(cible, { confirm: true });
  g().jetLancer('incantation');
  g().jetImposerLeResultat('incantation', de);
  g().jetValider('incantation');
}
/** Joue chaque Round selon `plan`, la main rendue à chaque héros une fois ; rend le Round atteint. */
function jouer(plan: Record<string, ((round: number) => void) | undefined>): number {
  for (let i = 0; i < 400 && g().battle && !g().battle!.over; i++) {

    const actif = activeCombatant(g().battle!);
    if (actif?.kind === 'heros' && !g().pendingCascade) {
      plan[actif.id]?.(g().battle!.round);
      mener();
      g().terminerLeTour();
      if (activeCombatant(g().battle!)?.id === actif.id) g().terminerLeTour();
    }
    banc.jusquALaProchaine();
    mener();
  }
  return g().battle!.round;
}
function ouvrir(): void {
  const { party, scene } = scenario.construire(idsDeTest, CAT);
  banc.setState({ party });
  g().lancerLaScene(scene);
  g().lancerLeCombat(RENCONTRE);
  g().fenetreValider('debutDuRound');
}

it('en trois Rounds, une Action par prêtre : chaque avertissement, son Péché, l’absolution, la Colère, puis la huitième Bénédiction', () => {
  seedBattleRng(1);
  ouvrir();
  const dits: (string | undefined)[] = [];
  const passage: Record<string, unknown> = {};
  const fin = jouer({
    [HEROS.sigmar]: (round) => {
      if (round === 1) {
        frapper('nain');
        repondre('renoncer');
        passage.renonce = [vif(HEROS.sigmar).sinPoints ?? 0, g().battle!.acted];
        frapper('nain');
        dits.push(repondre('persister'));
        passage.persiste = peches().sigmar;
      } else if (round === 2) {
        frapper('chaos');
        mener();
        expect(etape()).toMatchObject({ kind: 'choixDeclenche', actorId: HEROS.sigmar });
        expect(etape()!.options!.map((o) => o.detail)).toEqual([
          'Test de Prière Accessible (+20). Réussi : Si la marge est au moins 4 DR, perd 2 points de Péché ; sinon perd 1 point de Péché. Raté : rien. Avec 2 Points de Péché, un dé des unités à 2 ou moins appelle la Colère des dieux. Réussi ou raté, la pénitence de la semaine est dépensée.',
          'La pénitence de la semaine n’est pas dépensée.',
        ]);
        avanceEtapeCascade(g, undefined, () => 'oui');
        avanceEtapeCascade(g, () => 1);
        passage.absous = peches().sigmar;
      }
    },
    [HEROS.shallya]: (round) => {
      if (round === 1) {
        prier(HEROS.shallya, 'benediction-de-conscience', idDe('brigand'), 15);
        mener();
        passage.conscience = vif(idDe('brigand')).activeEffects?.map((e) => e.gardeDesCommandements?.dieu);
      } else if (round === 2) {
        expect(vif(idDe('gisant')).conditions.map((c) => c.id)).toContain('inconscient');
        const { loadouts, activeLoadoutId } = vif(HEROS.shallya);
        g().prendreLaPanoplie(HEROS.shallya, loadouts!.find((lo) => lo.id !== activeLoadoutId)!.id);
        dits.push(repondre('persister'));
        marcher(3, 6);
        frapper('gisant');
        dits.push(repondre('persister'));
      }
    },
    [HEROS.vieilleFoi]: (round) => {
      if (round !== 2) return;
      marcher(3, 7);
      frapper('bete');
      dits.push(repondre('persister'));
    },
    [HEROS.morr]: (round) => {
      if (round !== 1) return;
      prier(HEROS.morr, 'benediction-de-chance', HEROS.morr, 42);
      passage.colere = [etape()?.kind, etape()?.label];
    },
  });
  expect(passage).toEqual({ renonce: [0, false], persiste: 2, absous: 0, conscience: ['shallya'], colere: ['tableDIncantationImparfaite', 'Colère des dieux'] });
  expect(new Set(dits)).toEqual(new Set([
    'Infraction (Sigmar) : S’en prendre à un Nain. 2 Points de Péché à l’acte accompli.',
    'Infraction (Shallya) : Prendre une arme autre qu’un bâton. 2 Points de Péché à l’acte accompli.',
    'Infraction (Shallya) : Frapper une victime sans défense. 3 Points de Péché à l’acte accompli.',
    'Infraction (Vieille Foi) : Blesser une bête hors légitime défense. 2 Points de Péché à l’acte accompli.',
  ]));
  expect([fin, g().battle!.over, peches()]).toEqual([4, 'victoire', { sigmar: 0, shallya: 5, vieilleFoi: 2, morr: 2 }]);

  g().fenetreFermer('victoire');
  mener();
  const { spells, xp } = vif(HEROS.vieilleFoi);
  g().acheterLeSort(HEROS.vieilleFoi, 'benediction-de-sagesse');
  expect([vif(HEROS.vieilleFoi).spells, vif(HEROS.vieilleFoi).xp]).toEqual([[...spells!, 'benediction-de-sagesse'], xp! - 100]);
});
