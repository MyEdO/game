/** Les chances d'un coup avant son dé (`chancesDuCoup.ts`), contre la fréquence que rendent tous ses dés. MyEdO/game#5215 */
import { describe, expect, it } from 'vitest';
import { bestDefenseMode } from '../combatManeuvers';
import { chancesDeLAttaque, chancesDEviter, reponseAttendue } from './chancesDuCoup';
import { ligneDeDefense, previewAttack } from './apercu';
import { defaultParryWeapon, resolveMelee, rollMeleeAttacker } from '../../engine/combat';
import { desDe, desEnSuite } from '../../engine/dice.testkit';
import type { Combatant } from '../../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e } from '../banc.testkit';
import { draineCascade } from '../cascade.testkit';
import { auContact, heroDuDuel } from '../combatDeTest.testkit';
import { creerPartie, etatInitialDuJeu } from '../index';
import type { DefenseDue } from '../pendings/defense';
import { coeurDeLaPartie } from '../../data/schemas/catalogue/catalogue';
import { testScene } from '../../scenes/test-fixture';

const CENT = Array.from({ length: 100 }, (_, i) => i + 1);
/** Mille paires de dés : dix par couple de dizaines, chaque unité y sortant une fois à chaque dé. */
const PAIRES = Array.from({ length: 100 }, (_, dizaines) => Array.from({ length: 10 }, (_, u) =>
  [Math.floor(dizaines / 10) * 10 + u + 1, (dizaines % 10) * 10 + ((u * 3 + dizaines) % 10) + 1] as const)).flat();

/** Le duel ouvert du catalogue `catalogue`, au contact. */
function duel(catalogue: ReturnType<typeof catalogueDuBanc>) {
  const partie = creerPartie(etatInitialDuJeu(), { graine: 7, catalogue, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  partie.lancer({ party: [{ ...heroDuDuel(), ...(coeurDeLaPartie(catalogue) === '5e' ? { progression: '5e' as const } : {}) }], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  draineCascade(partie.etat);
  const { H, E } = auContact(partie.etat());
  return { partie, s: partie.etat(), H, E, arme: H.weapons.find((w) => w.type === 'melee')! };
}
const forte = (c: Combatant, cc: number): Combatant => Object.assign(c, { characteristics: { ...c.characteristics, 'capacite-de-combat': cc, agilite: cc } });

describe.each([['4e', catalogueDuBanc], ['5e', catalogueDuJeu5e]] as const)('les chances d’un coup, au cœur %s', (_coeur, catalogue) => {
  it.each([20, 75])('toucher un adversaire de Capacité de Combat %i : la part des coups résolus qui touchent', (cc) => {
    const { partie, s, H, E, arme } = duel(catalogue());
    try {
      forte(E, cc);
      const p = previewAttack(() => s, H, E, undefined, { weapon: arme }), reponse = reponseAttendue(s, H, E, arme)!;
      const mode = bestDefenseMode(E, s.catalogue);
      const touches = PAIRES.filter(([a, d]) => resolveMelee(H, E, arme, desDe(desEnSuite([a, d], { ensuite: 5 })), { defense: mode, defenseEnv: reponse.ctx.defenseEnv }, s.catalogue).hit).length;
      expect(Math.abs(chancesDeLAttaque(s, H, E, p, reponse)! - touches / 10)).toBeLessThanOrEqual(1);
    } finally {
      partie.fermer();
    }
  });

  it('éviter un coup : ce que l’attaque ne touche pas, à ses cent dés tant que le sien est caché, à lui seul une fois montré', () => {
    const { partie, s, H, E, arme } = duel(catalogue());
    try {
      const cat = s.catalogue, parryWeapon = defaultParryWeapon(E, cat), defenseEnv = reponseAttendue(s, H, E, arme)!.ctx.defenseEnv!;
      const touche = (a: number, d: number) => resolveMelee(H, E, arme, desDe(desEnSuite([a, d], { ensuite: 5 })), { defense: 'parade', defenseEnv }, cat).hit;
      const eviteContre = (a: number) => CENT.filter((d) => !touche(a, d)).length;
      const due = (a: number) => ({ attackerId: H.id, defenderId: E.id, weapon: arme, location: null, atk: rollMeleeAttacker(H, E, arme, desDe(desEnSuite([a])).attaque, undefined, undefined, undefined, cat), mode: 'parade', defenseEnv }) as unknown as DefenseDue;
      const ligne = ligneDeDefense(E, { mode: 'parade', parryWeapon, vsWeapon: arme, defenseEnv }, cat);
      const eviter = (a: number, revele: boolean) => chancesDEviter(s, H, E, E, due(a), { mode: 'parade', parryWeapon, sub: undefined, ligne, revele });
      expect(Math.abs(eviter(12, false) - PAIRES.filter(([a, d]) => !touche(a, d)).length / 10)).toBeLessThanOrEqual(1);
      expect(eviter(88, false), 'le dé caché ne se devine pas').toBe(eviter(12, false));
      expect([12, 88].map((a) => eviter(a, true))).toEqual([12, 88].map(eviteContre));
      expect(chancesDEviter(s, H, E, E, { ...due(12), atk: { ...due(12).atk, forcee: true } }, { mode: 'parade', parryWeapon, sub: undefined, ligne, revele: true }), 'LDB 17 l.68').toBe(0);
    } finally {
      partie.fermer();
    }
  });
});
