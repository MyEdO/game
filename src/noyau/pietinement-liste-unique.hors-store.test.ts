/**
 * Le Piétinement est UNE manœuvre (`maneuvers.json` `pietinement`), ouverte par l'écart de Taille à tout
 * combattant, porteur du trait Taille ou non, héros compris ; une seule liste de gratuites
 * (`attaquesNaturelles`) alimente la barre d'attaques, la porte d'action et la file de l'IA.
 * LDB 85 l.387 ; LDB 85 l.344 ; LDB 85 l.350-351 ; LDB 85 l.314 — #1765.
 */
import { projeterLesEtats } from '../engine/conditions';
import { elanDe, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { availableAttacks } from './effetsDeManoeuvre';
import { ACTION_GATES } from './gestesOfferts';
import { createHero } from '../engine/character';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import type { TraitList } from '../engine/statEntry';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();
const PIETINEMENT = entreeDe('maneuvers', 'pietinement', catalogueDuProcessus())!;

/** Héros au contact d'un ennemi ; le tour est donné à `tourDe`. */
function engage(tourDe: 'heros' | 'creature', o: { tailleE: SizeCategory; tailleH: SizeCategory; traitsE?: TraitList; traitsH?: TraitList; movementUsed?: number; advantageE?: number }): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  g().ensemencerLeTirage(2);
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
  E.size = o.tailleE; E.traits = o.traitsE ?? [];
  H.size = o.tailleH; H.traits = o.traitsH ?? [];
  E.characteristics['capacite-de-combat'] = 85; poserLElan(E, o.advantageE ?? 6);
  poserLElan(H, 6);
  poserLesBlessures(H, blessuresDeBase(200, 200, H));
  projeterLesEtats(H, [{ id: 'surpris', value: 1 }] as never);
  const porteur = tourDe === 'heros' ? H : E;
  banc.setState({ battle: { ...b, turn: b.order.indexOf(porteur.id), action: null, movementUsed: o.movementUsed ?? 0, acted: false } });
  return { H, E };
}

const optionDe = (c: Combatant) => availableAttacks(banc.getState().scene, c, g().battle!).find((o) => o.id === PIETINEMENT.id);
const porteOuverte = (c: Combatant) => ACTION_GATES['pietinement-gratuit']({ scene: banc.getState().scene, active: c, battle: g().battle!, gameTime: g().gameTime }).ok;

/** L'IA de `E` joue ses gratuites ; rend le nombre de Piétinements déclarés, les Blessures infligées et le
 *  solde d'Avantage de `E` (payé moins gagné). */
function fileIA(H: Combatant, E: Combatant): { compteur: number; blessures: number; avantagePaye: number } {
  const avant = H.wounds.current;
  const avantageAvant = elanDe(E);
  aiCreatureFreeAttacks(g, E);
  const [h, e] = [H, E].map((c) => g().battle!.combatants.find((x) => x.id === c.id)!);
  return { compteur: e.freeAttacksThisTurn?.pietinement ?? 0, blessures: avant - h.wounds.current, avantagePaye: avantageAvant - elanDe(e) };
}

describe('Piétinement : une manœuvre, une liste de gratuites', () => {
  it('porteur de Taille plus grand : UN Piétinement par tour, les Blessures d’UN coup', () => {
    const sansTrait = engage('creature', { tailleE: 'enorme', tailleH: 'moyenne' });
    const temoin = fileIA(sansTrait.H, sansTrait.E);
    const { H, E } = engage('creature', { tailleE: 'enorme', tailleH: 'moyenne', traitsE: [{ id: 'taille', arg: 'Énorme' }] });
    const porteur = fileIA(H, E);
    expect(porteur.compteur, 'un seul Piétinement déclaré').toBe(1);
    expect(temoin.blessures, 'précondition : le coup témoin porte').toBeGreaterThan(0);
    expect(porteur.blessures, 'les Blessures d’un coup, comme sans le trait').toBe(temoin.blessures);
    expect(porteur.avantagePaye, 'le solde d’Avantage d’un coup, comme sans le trait').toBe(temoin.avantagePaye);
  });

  it.each([
    { cas: 'face à plus grand', tailleE: 'moyenne', tailleH: 'grande' },
    { cas: 'face à même Taille', tailleE: 'moyenne', tailleH: 'moyenne' },
  ] as const)('porteur de Taille $cas : ni option, ni porte, ni Piétinement de l’IA', ({ tailleE, tailleH }) => {
    const { H, E } = engage('creature', { tailleE, tailleH, traitsE: [{ id: 'taille', arg: 'Moyenne' }] });
    expect(optionDe(E), 'aucune option').toBeUndefined();
    expect(porteOuverte(E), 'porte fermée').toBe(false);
    expect(fileIA(H, E).compteur).toBe(0);
  });

  it('créature plus grande SANS trait : l’option existe, au coût de la manœuvre', () => {
    const { E } = engage('creature', { tailleE: 'enorme', tailleH: 'moyenne' });
    expect(optionDe(E)?.cost.advantage).toBe(PIETINEMENT.coutEnAvantage);
    expect(porteOuverte(E)).toBe(true);
  });

  it('héros Grand face à plus petit : l’option existe, au coût de la manœuvre, nommée par elle', () => {
    const { H } = engage('heros', { tailleE: 'moyenne', tailleH: 'grande' });
    const option = optionDe(H);
    expect(option?.cost.advantage).toBe(PIETINEMENT.coutEnAvantage);
    expect(option?.label).toBe(PIETINEMENT.label);
    expect(porteOuverte(H)).toBe(true);
  });

  it('un héros que son Talent Massif fait Grand a le Piétinement, sans le Trait Taille (#6044)', () => {
    const ogre = createHero({ idNeuf: idsDeTest, speciesId: 'ogres', careerId: 'ratier', label: 'O', seed: 3 });
    expect(ogre.talents.map((t) => t.talentId)).toContain('massif');
    expect(ogre.traits?.some((t) => t.id === 'taille')).toBe(false);
    const { H } = engage('heros', { tailleE: 'moyenne', tailleH: ogre.size!, traitsH: ogre.traits });
    expect(optionDe(H)?.cost).toEqual({ action: false, advantage: 1 });
  });

  it('Se cabrer, Mouvement inutilisé : le Piétinement coûte l’Action de Mouvement', () => {
    const { H } = engage('heros', { tailleE: 'moyenne', tailleH: 'grande', traitsH: [{ id: 'se-cabrer' }] });
    expect(optionDe(H)?.cost).toEqual({ action: false, advantage: 0, movement: true });
  });

  it('Se cabrer, file de l’IA : Mouvement entier payé en Mouvement, Mouvement entamé payé 1 Avantage', () => {
    const entier = engage('creature', { tailleE: 'grande', tailleH: 'moyenne', traitsE: [{ id: 'se-cabrer' }], advantageE: 0 });
    expect(optionDe(entier.E)?.cost).toEqual({ action: false, advantage: 0, movement: true });
    const parMouvement = fileIA(entier.H, entier.E);
    expect(parMouvement.compteur).toBe(1);
    expect(g().battle!.movementUsed, 'le Mouvement est consommé').toBeGreaterThan(0);

    const entame = engage('creature', { tailleE: 'grande', tailleH: 'moyenne', traitsE: [{ id: 'se-cabrer' }], advantageE: 3, movementUsed: 4 });
    expect(optionDe(entame.E)?.cost).toEqual({ action: false, advantage: 1 });
    const parAvantage = fileIA(entame.H, entame.E);
    expect(parAvantage.compteur).toBe(1);
    expect(parAvantage.avantagePaye - parMouvement.avantagePaye, 'la voie ordinaire paie 1 Avantage de plus').toBe(1);
  });

  it('Se cabrer face à même Taille : ni option, ni Piétinement de l’IA', () => {
    const { H, E } = engage('creature', { tailleE: 'moyenne', tailleH: 'moyenne', traitsE: [{ id: 'se-cabrer' }] });
    expect(optionDe(E)).toBeUndefined();
    expect(fileIA(H, E).compteur).toBe(0);
  });
});
