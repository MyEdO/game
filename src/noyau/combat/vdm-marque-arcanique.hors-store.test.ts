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
import { drPassifs, hasCondition, lignesDuTesteur, pionsRetirables, poserLEtat } from '../../engine/conditions';
import { degatsReduits, type SourceDeDegats } from '../../engine/mitigation';
import { miscastRowSource } from '../../engine/miscast';
import { tirerAuDe } from '../../engine/miscast.testkit';
import { issueDeTest } from '../../engine/issueDeTest';
import { drFixe, verdictFixe } from '../../engine/tests.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { woundsFromHit } from '../../engine/woundsCalc';
import { applyExposureFailure, exposureCoatMods, isWeatherWarded } from '../../engine/exposure';
import { toDate } from '../../engine/clock';
import { applySurprise } from './protection';
import { jouerLIssueDuTest } from '../triggeredEffects';
import { fireWakeTriggers } from '../clockHooks';
import { cascadeDuTest, idDuTest, testOuvert } from '../testDeScene.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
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

  const auTest = (c: Combatant, skill: string, dr: number, roll = 47, enDefense?: true): void => {
    const cat = banc.getState().catalogue;
    jouerLIssueDuTest(banc.getState, live(c.id), { issue: issueDeTest({ roll, target: 50, success: verdictFixe(dr >= 0), sl: drFixe(dr) }, { gagne: dr >= 0, net: dr }, cat), de: roll, jet: { porteur: c.id, teste: { skill: { id: skill } }, ...(enDefense ? { enDefense } : {}) }, set: banc.setState });
    draineCascade(banc.getState);
  };

  it('issue d’un Test : la Prévision met À Terre au Test raté de Force Mentale de 3 DR, le Fantasmatique se voile au double d’une défense (VDM 07 l.142 ; VDM 08 l.148)', () => {
    const aTerre = (skill: string, dr: number) => {
      const H = setup();
      marquer(H, 'cieux', 1);
      auTest(H, skill, dr);
      return hasCondition(live(H.id), 'a-terre');
    };
    expect([aTerre('calme', -3), aTerre('calme', -2), aTerre('athletisme', -3)]).toEqual([true, false, false]);
    const voile = (roll: number, enDefense?: true) => {
      const H = setup();
      marquer(H, 'ombres', 9);
      auTest(H, 'esquive', 2, roll, enDefense);
      return (live(H.id).traits ?? []).filter((t) => ['protection', 'instable'].includes(t.id)).map((t) => t.value ?? null);
    };
    expect([voile(33, true), voile(34, true), voile(33)]).toEqual([[9, null], [], []]);
  });

  it('Solidité : un coup de métal trop faible ne coûte plus sa Blessure minimale, tout autre la garde (VDM 05 l.142)', () => {
    const H = setup();
    const epee = banc.getState().battle!.combatants.flatMap((c) => c.weapons).find((w) => w.type === 'melee')!;
    const subies = (matiere: 'metal' | 'organique') => woundsFromHit({ ...epee, matiere }, live(H.id), 'corps', 1, 0, 1, undefined, banc.getState().catalogue);
    expect([subies('metal'), subies('organique')]).toEqual([1, 1]);
    marquer(H, 'metal', 8);
    expect([subies('metal'), subies('organique')]).toEqual([0, 1]);
  });

  it('tant que : chaussé, dans la vapeur, sous l’Exposition au froid, dans une grande ville (VDM 06 l.146 ; VDM 08 l.141 ; VDM 10 l.145 ; VDM 11 l.148)', () => {
    const H = setup();
    marquer(H, 'vie', 2);
    marquer(H, 'ombres', 2);
    marquer(H, 'feu', 4);
    marquer(H, 'bete', 3);
    const poser = (ecrit: Partial<Combatant>) => { const b = banc.getState().battle!; banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === H.id ? { ...c, ...ecrit } : c)) } }); };
    const agilite = () => sommeDR(H, { characteristic: 'agilite' });
    const pieds = (equipped: boolean) => { poser({ items: [{ ...itemFromTrappingById('bottes', () => 'b', undefined, undefined, banc.getState().catalogue)!, equipped }] }); return agilite(); };
    expect([pieds(false), pieds(true), pieds(false)]).toEqual([0, -2, 0]);
    const discretion = () => sommeDR(H, { skill: { id: 'discretion' } });
    const clair = discretion();
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, zones: [{ label: 'Fumée' as never, tiles: [{ x: live(H.id).pos!.x, y: live(H.id).pos!.y }], duration: { scale: 'rounds', left: 9 }, blocksLoS: true, vapeur: true }] } });
    expect(discretion() - clair).toBe(1);
    banc.setState({ battle: { ...banc.getState().battle!, zones: [] } });
    const cible = () => lignesDuTesteur(live(H.id), { skill: { id: 'charme' } }, 'intermediaire', banc.getState().catalogue).mods.reduce((n, l) => n + l.value, 0);
    const avant = cible();
    applyExposureFailure(live(H.id), 1, null, 'froid', 0, banc.getState().catalogue, () => 0);
    poser({});
    expect(cible() - avant).toBe(-10);
    poser({ conditions: [{ id: 'extenue', value: 1 }] });
    const reposees = (id: string, taille: number) => {
      const place = lieuDeTest(id), { worldMap, compagnies, compagnieDuGroupe } = banc.getState();
      banc.setState({ compagnies: compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, position: { lieu: place } } : c)), worldMap: { ...worldMap, id: 'c', label: 'c', routes: [], regions: [], places: [{ id: place, label: id, pos: { x: 1, y: 1 }, taille, scene: { id: banc.getState().scene!.id } }] } as never });
      return pionsRetirables(live(H.id), 'extenue', false, banc.getState().catalogue, true);
    };
    expect([reposees('altdorf', 4), reposees('altdorf', 3), reposees('middenheim', 4)]).toEqual([0, 1, 1]);
  });

  it('Au cœur de l’hiver : le réveil éprouve la Résistance en Ulriczeit, pas en Nachhexen (VDM 06 l.147)', () => {
    const reveil = (mois: string) => {
      const H = setup();
      marquer(H, 'vie', 3);
      const { catalogue } = banc.getState();
      const gameTime = Array.from({ length: 400 }, (_, j) => j * 1440 + 420).find((m) => toDate(m, catalogue).mois?.id === mois)!;
      banc.setState({ battle: null, party: [H], pendingCascade: null, gameTime });
      fireWakeTriggers(banc.getState, banc.setState, banc.getState().party);
      const difficulte = banc.getState().pendingCascade?.participants[0].difficulty;
      draineCascade(banc.getState, 20, () => 99);
      return [difficulte, hasCondition(banc.getState().party[0], 'extenue')];
    };
    expect([reveil('ulriczeit'), reveil('nachhexen')]).toEqual([['tresFacile', true], [undefined, false]]);
  });

  it('Poilu : mal vêtu, aucun malus au Test d’Exposition au froid, qui se joue (VDM 11 l.150)', () => {
    const H = setup(), { catalogue } = banc.getState();
    H.items = [];
    expect(exposureCoatMods(live(H.id), 'froid', catalogue)).toHaveLength(1);
    marquer(H, 'bete', 5);
    expect(exposureCoatMods(live(H.id), 'froid', catalogue)).toEqual([]);
    expect(isWeatherWarded(live(H.id), 'froid', catalogue)).toBe(false);
  });

  it('contexte : l’éclat trahit qui peut voir, la main glacée au toucher, le musc devant l’Or (VDM 05 l.142 ; VDM 09 l.140 ; VDM 11 l.152)', () => {
    const H = setup();
    marquer(H, 'metal', 3);
    marquer(H, 'mort', 3);
    const discretion = { skill: { id: 'discretion' } } as const, charme = { skill: { id: 'charme' } } as const;
    expect([sommeDR(H, discretion), sommeDR(H, { ...discretion, contexte: 'aLOuie' })]).toEqual([-1, 0]);
    expect([sommeDR(H, { ...charme, contexte: 'auToucher' }), sommeDR(H, charme)]).toEqual([-1, 0]);
    marquer(H, 'bete', 7);
    const devant = (tier: 'or' | 'argent') => sommeDR(H, { ...charme, vsStatus: { tier, standing: 1 } });
    expect([devant('or'), devant('argent')]).toEqual([-1, 0]);
  });

  it('l’éclat trahit l’embusqueur devant des guetteurs qui voient, pas devant des Aveuglés (VDM 05 l.142)', () => {
    const embuscade = (aveugle: boolean, marque: boolean) => {
      const H = setup();
      if (marque) for (const c of banc.getState().battle!.combatants) if (c.kind !== 'heros') marquer(c, 'metal', 3);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === H.id ? { ...c, conditions: aveugle ? [{ id: 'aveugle', value: 1 }] : [] } : c)) } });
      seedBattleRng(5);
      applySurprise(banc.getState, banc.setState, 'groupe');
      return banc.getState().pendingCascade!.participants[0].meta!.opposed!.aT.sl;
    };
    const ecart = (aveugle: boolean) => embuscade(aveugle, true) - embuscade(aveugle, false);
    expect([ecart(false), ecart(true)]).toEqual([-1, 0]);
  });

  it('Souvenir instantané : la relance d’un Savoir que paie la Chance réussit, à +1 DR au moins ; un autre Test la rejette (VDM 04 l.156)', () => {
    const relance = (skill: string) => {
      const H = setup();
      marquer(H, 'lumiere', 8);
      const heros = { ...live(H.id), fortune: 1 };
      banc.setState({ battle: null, party: [heros], pendingCascade: cascadeDuTest({ sujet: { skill: { id: skill } }, actorId: H.id, target: 1, roll: 99 }) });
      seedBattleRng(5);
      banc.actions.jetRelancer('cascade', idDuTest(banc.getState()));
      const { success, sl } = testOuvert(banc.getState())!;
      return [banc.getState().party[0].fortune, success, sl];
    };
    expect(relance('savoir')).toEqual([0, true, 1]);
    expect(relance('athletisme').slice(0, 2)).toEqual([0, false]);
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
