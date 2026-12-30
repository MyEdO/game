import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { applyMiscast } from './contrecoupDuSort';
import { seedBattleRng } from '../battleRng';
import { draineCascade } from '../cascade.testkit';
import { createHero } from '../../engine/character';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { hasTalent } from '../../engine/magic';
import { effectiveTalents } from '../../engine/talentEffects';
import { testScene } from '../../scenes/test-fixture';
import { sommeDesModificateursDR, type Combatant } from '../../engine/types';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { skillDRBonus, talentTestSLBonus } from '../../engine/drDuPorteur.testkit';
import { bonus } from '../../engine/characteristics';
import { drPassifs, lignesDuTesteur, poserLEtat } from '../../engine/conditions';
import { degatsReduits, type SourceDeDegats } from '../../engine/mitigation';
import { miscastRowSource } from '../../engine/miscast';
import { tirerAuDe } from '../../engine/miscast.testkit';
import { ficheDuPorteur } from '../ficheDuPorteur';
import { jouerDesOps } from '../effets/ops';
import { offresDesGestesOfferts } from './gestes/offerts';

let banc: Banc;

// Marque Arcanique — PREUVE DE CÂBLAGE sur le chemin RÉEL (`applyMiscast` → rangée « Marqué par la
// Magie » → table de Marques du Vent → op `grantTalent`), pas sur un `talents[]` posé à la main.
// Ce que le trajet doit produire : une POSSESSION au même titre qu'un Talent acheté — `hasTalent`,
// fiche (`effectiveTalents`) ET +DR de Talent de la ligne « Tests » (`talentTestSLBonus`).
// `VDM 02 l.238` · `VDM 13 l.461` · `LDB 10 l.19`

/** Hysh (Domaine de la Lumière) : sa rangée 10 octroie `empreint-de-hysh`, dont la ligne « Tests »
 *  désigne Recherche. */
const SORT = 'bannissement';
const TALENT = 'empreint-de-hysh';

describe('Marque Arcanique — le Talent marqué est RÉELLEMENT possédé', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': true } }));
  });

  function setup(): Combatant {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    H.wounds = blessuresDeBase(400, 400, H);
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return H;
  }

  const live = (id: string): Combatant => banc.getState().battle!.combatants.find((x) => x.id === id)!;

  /** Graine de `battleRng` qui, sur une Imparfaite Mineure d'un lanceur de Hysh, tire « Marqué par la
   *  Magie » PUIS la rangée 10 de la table des Marques (celle qui porte l'op `grantTalent`). */
  function seedYieldingMark(): number {
    for (let s = 0; s < 600; s++) {
      const H = setup();
      seedBattleRng(s);
      applyMiscast(banc.getState, banc.setState, H, 'mineure', { suppressReveal: true, sort: SORT });
      draineCascade(banc.getState); // le dé du Tableau tombe à SON étape : la Marque n'existe qu'après
      if (effectiveTalents(live(H.id)).some((t) => t.talentId === TALENT)) return s;
    }
    throw new Error('aucune graine ne produit la Marque du Vent');
  }

  it('marqué par le chemin RÉEL : possession (`hasTalent`) ET +DR de Talent (`talentTestSLBonus`)', () => {
    const seed = seedYieldingMark();
    const H = setup();
    // Témoin AVANT : rien n'est possédé, aucun +DR.
    expect(hasTalent(H, 'empreint-de-hysh')).toBe(false);
    expect(talentTestSLBonus(H, { skill: { id: 'recherche' } })).toBe(0);

    seedBattleRng(seed);
    applyMiscast(banc.getState, banc.setState, H, 'mineure', { suppressReveal: true, sort: SORT });
    draineCascade(banc.getState);

    const marque = live(H.id);
    expect(hasTalent(marque, 'empreint-de-hysh')).toBe(true);
    expect(talentTestSLBonus(marque, { skill: { id: 'recherche' } })).toBe(1);
    expect(talentTestSLBonus(marque, { skill: { id: 'natation' } })).toBe(0);
    // La Marque est DÉFINITIVE : acquisition structurelle, pas un effet actif qui expire.
    expect(marque.talents.some((t) => t.talentId === TALENT)).toBe(true);
    expect((marque.activeEffects ?? []).some((e) => e.grantedTalent?.talentId === TALENT)).toBe(false);
    expect(marque.activeEffects).toEqual([expect.objectContaining({ label: 'Marque de Hysh', source: { kind: 'rangee', id: 'marque-lumiere-marque-de-hysh' }, duration: { scale: 'permanent' } })]);
    expect(ficheDuPorteur(banc.getState(), marque.id)!.marques).toEqual([{ libelle: 'Marque de Hysh', renvoi: { categorie: 'effectTableRows', id: 'marque-lumiere-marque-de-hysh' }, texte: expect.stringContaining('Empreint de Hysh') }]);
  });

  it('Maxi 1 (LDB 10 l.13-20) : trois marquages identiques n’empilent ni acquisition ni effet actif', () => {
    const seed = seedYieldingMark();
    const H = setup();
    for (let i = 0; i < 3; i++) {
      seedBattleRng(seed);
      applyMiscast(banc.getState, banc.setState, live(H.id), 'mineure', { suppressReveal: true, sort: SORT });
      draineCascade(banc.getState);
    }
    const marque = live(H.id);
    expect(marque.talents.filter((t) => t.talentId === TALENT)).toHaveLength(1);
    expect(marque.talents.find((t) => t.talentId === TALENT)!.times).toBe(1);
    expect((marque.activeEffects ?? []).filter((e) => e.grantedTalent?.talentId === TALENT)).toHaveLength(0);
    expect(talentTestSLBonus(marque, { skill: { id: 'recherche' } })).toBe(1);
    expect((marque.activeEffects ?? []).filter((e) => e.source?.id === 'marque-lumiere-marque-de-hysh')).toHaveLength(1);
  });

  /** Marque `c` de la rangée `n` des Marques du Domaine `domaine`, tout dé de la suite posé sur `n`. */
  function marquer(c: Combatant, domaine: string, n: number): void {
    const { catalogue, forgerUnId } = banc.getState();
    const m = tirerAuDe('mineure', 88, catalogue, { domaine });
    jouerDesOps(banc.getState, banc.setState, live(c.id), m.ops, { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marqué par la Magie', source: miscastRowSource(m.tirage.rangee.id) });
    draineCascade(banc.getState, 200, () => n);
  }
  const sommeDR = ({ id }: Combatant, sujet: Parameters<typeof lignesDuTesteur>[1]) => {
    const c = live(id), { catalogue } = banc.getState();
    return sommeDesModificateursDR([...lignesDuTesteur(c, sujet, 'intermediaire', catalogue).modsDR, ...drPassifs(c, sujet, catalogue)]);
  };

  it('une Marque déjà possédée relance au Tableau Majeur, sans s’empiler (VDM 02 l.238)', () => {
    const H = setup();
    marquer(H, 'ombres', 1);
    expect(skillDRBonus(live(H.id), { id: 'charme' })).toBe(-1);
    marquer(H, 'ombres', 1);
    expect(skillDRBonus(live(H.id), { id: 'charme' })).toBe(-1);
    expect(banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'fiasco' ? [e.tirage.gravite] : []))).toEqual(['majeure']);
  });

  it('jet : la Voix des morts gêne l’Incantation seule, le Stoïcisme la seule Psychologie (VDM 09 l.142 ; VDM 04 l.156)', () => {
    const H = setup();
    marquer(H, 'mort', 5);
    marquer(H, 'lumiere', 4);
    const magick = { id: 'langue', spec: 'magick' };
    expect([sommeDR(H, { skill: magick, contexte: 'incantation' }), sommeDR(H, { skill: magick })]).toEqual([-1, 0]);
    expect([sommeDR(H, { skill: { id: 'calme' }, contexte: 'psych' }), sommeDR(H, { skill: { id: 'calme' } })]).toEqual([2, 0]);
  });

  it('feu : le Résistant double son Bonus d’Endurance, le Vulnérable prend 1 Dégât de plus, d’En flammes seulement (VDM 10 l.143 ; VDM 06 l.150)', () => {
    const cat = banc.getState().catalogue;
    const subis = (domaine: string, n: number, types: string[], provenance: SourceDeDegats['provenance']) => {
      const H = setup();
      marquer(H, domaine, n);
      return degatsReduits(H, 20, { types, magique: false, provenance } as SourceDeDegats, cat, provenance === 'autre').degats;
    };
    const be = bonus(setup().characteristics.endurance);
    expect(subis('feu', 9, ['feu'], 'autre')).toBe(20 - be);
    expect(subis('feu', 9, [], 'melee')).toBe(20);
    expect(subis('vie', 6, ['feu'], 'autre')).toBe(21);
    expect(subis('vie', 6, ['feu'], 'sort')).toBe(20);
  });

  it('aura : Nourrir le feu ajoute 1 Dégât d’En flammes au porteur et à 4 mètres, pas au-delà (VDM 10 l.143)', () => {
    const H = setup();
    marquer(H, 'feu', 8);
    const autre = banc.getState().battle!.combatants.find((c) => c.id !== H.id)!.id;
    const sansAura = (c: Combatant): Combatant => ({ ...c, passifsProjetes: undefined });
    const a = (x: number) => {
      const { battle, catalogue } = banc.getState();
      const corps = battle!.combatants.map((c) => (c.id === autre ? { ...c, pos: { ...live(H.id).pos!, x: live(H.id).pos!.x + x } } : c));
      banc.setState({ battle: { ...battle!, combatants: corps } });
      return [H.id, autre].map((id) => degatsReduits(live(id), 20, { types: ['feu'], magique: false, provenance: 'autre' }, catalogue, true).degats - degatsReduits(sansAura(live(id)), 20, { types: ['feu'], magique: false, provenance: 'autre' }, catalogue, true).degats);
    };
    expect(a(1)).toEqual([1, 1]);
    expect(a(9)).toEqual([1, 0]);
  });

  it('à l’État Surpris, la Brume rouge fait tester le Calme : raté, Frénésie en combat, Animosité hors combat (VDM 10 l.143)', () => {
    const surpris = (horsCombat: boolean) => {
      const H = setup();
      marquer(H, 'feu', 3);
      if (horsCombat) banc.setState({ battle: null, party: [H], pendingCascade: null });
      poserLEtat(H, 'surpris', 1, banc.getState().catalogue);
      banc.setState({});
      expect(banc.getState().pendingCascade).not.toBeNull();
      draineCascade(banc.getState, 20, () => 99);
      return (horsCombat ? banc.getState().party[0] : live(H.id)).psychState?.map((p) => p.type);
    };
    expect([surpris(false), surpris(true)]).toEqual([['frenesie'], ['animosite']]);
  });

  it('geste offert : écouter les morts se joue à volonté, une Maladresse expose à la Corruption (VDM 09 l.145)', () => {
    const H = setup();
    marquer(H, 'mort', 8);
    banc.setState({ battle: null, party: [H], pendingCascade: null });
    const [offre] = offresDesGestesOfferts(banc.getState(), H.id);
    expect(offre).toMatchObject({ libelle: 'J\'entends des gens qui sont morts', ref: { category: 'effectTableRows' }, refus: null });
    banc.actions.jouerLeGesteOffert(H.id, offre.id);
    draineCascade(banc.getState, 20, () => 100);
    expect(banc.getState().party[0].corruption).toBe(2);
  });

  it('la fiche nomme chaque Marque et rend son texte, sans mécanique comprise', () => {
    const H = setup();
    for (const [d, n] of [['vie', 4], ['mort', 2], ['feu', 2]] as const) marquer(H, d, n);
    expect(ficheDuPorteur(banc.getState(), H.id)!.marques.map((m) => [m.libelle, m.texte?.replace(/\s+/g, ' ')])).toEqual([
      ['Parfum de Ghyran', expect.stringContaining('une odeur de terre humide')],
      ['Cataractes', expect.stringContaining('Un voile blanc couvre vos yeux')],
      ['Odeur d\'Aqshy', expect.stringContaining('une odeur de pain brûlé')],
    ]);
  });
});
