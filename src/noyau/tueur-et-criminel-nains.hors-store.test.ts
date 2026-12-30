/** Le Serment du Tueur sur ses protections, le Talent Criminel et sa réserve chez les Nains, par la donnée du dépôt.
 *  DPG 20 l.53, l.231-237 ; LDB 10 l.285-298 */
import { describe, expect, it } from 'vitest';
import { poserLaCarriere } from '../engine/advancement';
import { createHero } from '../engine/character';
import { makeRNG, rollDice } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { rangerLesObjets } from '../engine/items/reception';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { actorStatus } from '../engine/social';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { prendreLeGain } from './gainDesRevenus';
import { gestesDeLObjet } from './gestesDeLObjet';
import { DEUX_JETS } from './etapesATable';
import { deDuGain, gainAuTotal, revenusAPrendre } from './verdictsDInterlude/revenus';

const cat = catalogueDuBanc();
const heros = (careerId: string, speciesId = 'nains'): Combatant => createHero({ idNeuf: idsDeTest, speciesId, careerId, label: 'H', seed: 5, id: 'h' }, cat);

describe('Le Tueur ne porte ni armure ni bouclier (DPG 20 l.231-237)', () => {
  /** Un soldat nain, plastron et bouclier au sac, passé Tueur puis `ensuite`. */
  const fiche = (regle: boolean, ...carrieres: string[]) => {
    const catalogue = catalogueDuBanc({ 'tueur-sans-protection': regle });
    const h = heros('soldat');
    rangerLesObjets(h, ['plastron', 'bouclier'].map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!), catalogue);
    for (const c of carrieres) poserLaCarriere(h, c, 1, catalogue);
    const banc = ouvrirLeBanc({ catalogue });
    banc.setState({ party: [h], battle: null });
    const uid = (id: string) => banc.getState().party[0].items!.find((i) => i.trappingId === id)!.uid;
    const gestes = (id: string) => gestesDeLObjet(banc.getState(), 'h', uid(id))!;
    return { banc, uid, gestes };
  };

  it('le refus se dit au port et à la prise en main, et suit le Tueur dans sa carrière suivante', () => {
    const refus = { motif: 'protectionInterdite', par: { category: 'careers', id: 'tueur' } };
    for (const parcours of [['tueur'], ['tueur', 'artisan']]) {
      const { banc, uid, gestes } = fiche(true, ...parcours);
      expect(gestes('plastron').porter?.refus).toMatchObject(refus);
      expect(gestes('bouclier').mains?.secondaire.refus).toMatchObject(refus);
      banc.actions.equiperLObjet(uid('plastron'), true);
      expect(banc.getState().party[0].items!.find((i) => i.uid === uid('plastron'))!.equipped).toBeFalsy();
    }
  });

  it('un soldat, ou un Tueur sans la règle, porte son plastron', () => {
    for (const f of [fiche(true), fiche(false, 'tueur')]) {
      f.banc.actions.equiperLObjet(f.uid('plastron'), true);
      expect(f.banc.getState().party[0].armour.corps).toBeGreaterThan(0);
    }
  });

  it('prononcer le Serment ôte l’armure portée et le bouclier tenu', () => {
    const { banc, uid } = fiche(true);
    banc.actions.equiperLObjet(uid('plastron'), true);
    const set = banc.getState().party[0].loadouts![0].id;
    banc.actions.garnirLaPanoplie('h', set, 'secondaire', uid('bouclier'));
    const lu = () => { const h = banc.getState().party[0]; return [h.armour.corps > 0, h.weapons.some((w) => w.shield)]; };
    expect(lu(), 'témoin : équipé').toEqual([true, true]);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, xp: 1000 })) }));
    banc.actions.changerDeCarriere('h', 'tueur', 1);
    expect([banc.getState().party[0].career, ...lu()]).toEqual(['tueur', false, false]);
  });
});

describe('Le Talent Criminel (LDB 10 l.285-298 ; DPG 20 l.53)', () => {
  const REGLE = 'criminel-nain-chez-les-siens';
  const criminel = (times: number, speciesId = 'nains', careerLevel = 4, carriere = 'receleur'): Combatant =>
    ({ ...heros(carriere, speciesId), careerLevel, talents: times ? [{ talentId: 'criminel', times }] : [] });
  const KARAK = lieuDeTest('karak');
  /** Le gain des Revenus de `h`, au karak ou hors de tout lieu. */
  const gain = (h: Combatant, { regle = false, karak = false, part = 100 } = {}): number => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ [REGLE]: regle }), etat: { party: [h] } });
    if (karak) banc.setState((s) => ({
      worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: KARAK, label: 'Karak', pos: { x: 0, y: 0 }, scene: { id: KARAK }, services: [], tenant: { faction: { id: 'royaumes-nains' } } }] },
      ...avecLaPosition(s, { lieu: KARAK }),
    }));
    const { gain: duStatut, illegaux } = revenusAPrendre(banc.getState(), h, part);
    const rng = makeRNG(3);
    return [duStatut, ...illegaux].reduce((n, g) => { const de = deDuGain(g); return n + gainAuTotal(h, g, cat, de && rollDice(de, rng)); }, 0);
  };

  it('au quatrième Niveau, une couronne de plus par fois où il est pris, à la part du Test', () => {
    const [sans, une, deux] = [0, 1, 2].map((n) => gain(criminel(n)));
    expect([une - sans, deux - sans]).toEqual([240, 480]);
    expect(gain(criminel(2), { part: 50 }) - gain(criminel(0), { part: 50 })).toBe(240);
  });

  it('au premier Niveau, 2d10 sous de cuivre', () => {
    const enPlus = gain(criminel(1, 'nains', 1)) - gain(criminel(0, 'nains', 1));
    expect(enPlus).toBeGreaterThanOrEqual(2);
    expect(enPlus).toBeLessThanOrEqual(20);
  });

  it('ses dés tombent en une étape à part, que « tirer deux fois » ne double pas (Salzenmund 71 l.95)', () => {
    const h = criminel(2, 'nains', 1);
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h] } });
    const { gain: duStatut, illegaux } = revenusAPrendre(banc.getState(), h, 100);
    expect(illegaux.map((g) => [g.de.n, g.de.sides, g.unite])).toEqual([[4, 10, 'brass']]);
    const etapes: { kind: string }[] = [];
    prendreLeGain(banc.getState, banc.setState, h, { gain: { ...duStatut, de: { n: 1, sides: 10 } }, deuxFois: true, illegaux }, 'bourse', (e) => etapes.push(e));
    expect(etapes.map((e) => e.kind)).toEqual([DEUX_JETS, 'gainDesRevenus']);
  });

  it('sous la règle, un Nain n’en tire rien au karak ; ailleurs, sans elle, ou pour un Humain, si', () => {
    const enPlus = (espece: string, o: Parameters<typeof gain>[1]) => gain(criminel(1, espece), o) - gain(criminel(0, espece), o);
    expect([
      enPlus('nains', { regle: true, karak: true }), enPlus('nains', { regle: true }), enPlus('nains', { karak: true }), enPlus('humains-reiklander', { regle: true, karak: true }),
    ]).toEqual([0, 240, 240, 240]);
  });

  it('devant qui n’est pas du milieu, il compte pour un Échelon plus bas ; le Caïd, et le Nain rangé devant un Nain, gardent le leur', () => {
    const vu = (c: Combatant, devant: string[] | undefined, regle = false) => actorStatus(c, catalogueDuBanc({ [REGLE]: regle }), devant);
    const c = criminel(1), tenu = vu(c, undefined);
    expect([vu(c, ['criminel']), vu(c, ['nain'], true)]).toEqual([tenu, tenu]);
    expect(vu({ ...c, talents: [...c.talents!, { talentId: 'caid', times: 1 }] }, ['humain'])).toEqual(tenu);
    const bas = [vu(c, ['humain']), vu(c, ['nain'])];
    expect(bas[0]).toEqual(bas[1]);
    expect(bas[0]).not.toEqual(tenu);
    const bronze = criminel(1, 'nains', 1, 'hors-la-loi');
    expect([vu(bronze, undefined).tier, vu(bronze, ['humain'])]).toEqual(['bronze', { tier: 'bronze', standing: 0 }]);
  });
});
