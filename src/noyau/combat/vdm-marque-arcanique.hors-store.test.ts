import { poserLInventaire } from '../../engine/items/pose';
import { openRestNight } from '../ouvertureDuRepos';
import { emptyScene } from '../monde/sceneNeuve';
import { fireTriggers, jouerLIssueDuTest } from '../declenchement';
import { stacks } from '../../engine/pionsDEtat';
import { pionsRetirables, poserLEtat } from '../../engine/poseDesEtats';
import { combatTestPenalty, drPassifs, lignesDuTesteur } from '../../engine/porteeDUnTest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { applyMiscast } from './contrecoupDuSort';
import { seedBattleRng } from '../battleRng';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade } from '../cascade.testkit';
import { createHero } from '../../engine/character';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { hasTalent, testDuLancement } from '../../engine/canauxDeMagie';
import { effectiveTalents } from '../../engine/talentEffects';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, type Combatant } from '../../engine/types';
import { testScene } from '../../scenes/scene.testkit';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { skillDRBonus, talentTestSLBonus } from '../../engine/drDuPorteur.testkit';
import {
  poserLesBlessures,
  bonus,
} from '../../engine/characteristics';
import { hasCondition } from '../../engine/conditions';
import { miscastRowSource } from '../../engine/miscast';
import { tirerAuDe } from '../../engine/miscast.testkit';
import { issueDeTest } from '../../engine/issueDeTest';
import { drFixe, verdictFixe } from '../../engine/tests.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { woundsFromHit } from '../../engine/woundsCalc';
import { applyExposureFailure, exposureCoatMods, isWeatherWarded } from '../../engine/exposure';
import { toDate } from '../../engine/clock';
import { applySurprise } from './protection';
import { fireWakeTriggers } from '../clockHooks';
import { cascadeDuTest, idDuTest, testOuvert } from '../testDeScene.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { ficheDuPorteur } from '../ficheDuPorteur';
import { jouerDesOps } from '../effets/ops';
import { offresDesGestesOfferts } from './gestes/offerts';
import { GESTE_D_UNE_REGLE } from '../visee';
import { sceneLightSources } from '../visionState';
import { sceneMetresPerTile } from '../../geometry/grid';
import { withinVoice } from '../monde/commandTeam';
import { type Scene } from '../monde/scene';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import type { Pt } from '../monde/path';
import { poserLeGroupe } from '../marcheDuGroupe';
import { constaterDeces } from '../../engine/fortune';
import { constaterLesMisesHorsDeCombat } from './finDeCombat';
import { emitCombatEvent } from '../combatEvents';
import { menerLeCouple } from './crochets';
import { menerAuBout } from './approche';
import { contexteEnMelee } from './choixDeDefense';
import { defenseDeLaFenetre } from './defense';
import { fenetreDeDefense } from '../fenetreDeDefense';
import { jouerLaDefense, ouvrirLaDefense, reglerLaReaction } from '../defenseReactive.testkit';
import { garanti } from '../../lib/garanti';
import { PASSE } from '../laissezPasser.testkit';

let banc: Banc;

// Marque Arcanique — PREUVE DE CÂBLAGE sur le chemin RÉEL (`applyMiscast` → rangée « Marqué par la
// Magie » → table de Marques du Vent → op `grantTalent`), pas sur un `talents[]` posé à la main.
// Ce que le trajet doit produire : une POSSESSION au même titre qu'un Talent acheté — `hasTalent`,
// fiche (`effectiveTalents`) ET +DR de Talent de la ligne « Tests » (`talentTestSLBonus`).
// `VDM 10 l.239` · `VDM 83 l.102` · `LDB 10 l.19`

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
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    poserLesBlessures(H, blessuresDeBase(400, 400, H));
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return H;
  }

  const live = (id: string): Combatant => banc.getState().battle!.combatants.find((x) => x.id === id)!;

  let graineDeLaMarque: number | undefined;
  /** Graine de `battleRng` qui, sur une Imparfaite Mineure d'un lanceur de Hysh, tire « Marqué par la
   *  Magie » PUIS la rangée 10 de la table des Marques (celle qui porte l'op `grantTalent`), chacune jouée sur le même combat. */
  function seedYieldingMark(): number {
    if (graineDeLaMarque !== undefined) return graineDeLaMarque;
    const { id } = setup();
    const depart = structuredClone(banc.getState().battle!);
    for (let s = 0; s < 600; s++) {
      banc.setState({ battle: structuredClone(depart), pendingCascade: null, pendingLogQueue: [] });
      seedBattleRng(s);
      applyMiscast(banc.getState, banc.setState, live(id), 'mineure', { suppressReveal: true, sort: SORT });
      draineCascade(banc.getState); // le dé du Tableau tombe à SON étape : la Marque n'existe qu'après
      if (effectiveTalents(live(id)).some((t) => t.talentId === TALENT)) return (graineDeLaMarque = s);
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

  it('une Marque déjà possédée relance au Tableau Majeur, sans s’empiler (VDM 10 l.239)', () => {
    const H = setup();
    marquer(H, 'ombres', 1);
    expect(skillDRBonus(live(H.id), { id: 'charme' })).toBe(-1);
    marquer(H, 'ombres', 1);
    expect(skillDRBonus(live(H.id), { id: 'charme' })).toBe(-1);
    expect(banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'fiasco' ? [e.tirage.gravite] : []))).toEqual(['majeure']);
  });

  it('jet : la Voix des morts gêne l’Incantation seule, le Stoïcisme la seule Psychologie (VDM 55 l.21 ; VDM 25 l.24)', () => {
    const H = setup();
    marquer(H, 'mort', 5);
    marquer(H, 'lumiere', 4);
    const magick = { id: 'langue', spec: 'magick' };
    expect([sommeDR(H, { skill: magick, contexte: 'incantation' }), sommeDR(H, { skill: magick })]).toEqual([-1, 0]);
    expect([sommeDR(H, { skill: { id: 'calme' }, contexte: 'psych' }), sommeDR(H, { skill: { id: 'calme' } })]).toEqual([2, 0]);
  });

  /** Les Blessures que `c` perd à `geste`, tout d10 à 9. */
  const perdues = (c: Combatant, geste: () => void): number => {
    const avant = live(c.id).wounds.current;
    lesDesA(9, 50, () => { geste(); draineCascade(banc.getState); });
    return avant - live(c.id).wounds.current;
  };
  const bruler = (c: Combatant) => perdues(c, () => {
    poserLEtat(live(c.id), 'en-flammes', 1, banc.getState().catalogue, { auteur: null });
    fireTriggers(banc.getState, live(c.id), 'onRoundEnd', { set: banc.setState });
  });
  const subir = (c: Combatant, op: object, source: { kind: 'manoeuvre' | 'sort'; id: string }) => perdues(c, () => {
    const { catalogue, forgerUnId } = banc.getState();
    jouerDesOps(banc.getState, banc.setState, live(c.id), [op as never], { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Feu', source });
  });
  /** Un Souffle de feu, que le Bonus d'Endurance réduit ; la Comète à deux queues, qui l'ignore. LDB 85 l.316 ; LDB 43 l.115 */
  const souffler = (c: Combatant, type = 'feu') => subir(c, { op: 'wounds', amount: 20, ignoreTB: false, ignoreAP: false, min: 1, typeDeDegats: { id: type } }, { kind: 'manoeuvre', id: 'souffle' });
  const cometer = (c: Combatant) => subir(c, { op: 'wounds', amount: 20, ignoreTB: true, ignoreAP: true, typeDeDegats: { id: 'feu' } }, { kind: 'sort', id: 'comete-a-deux-queues' });

  it('Résistant au feu : le Bonus d’Endurance se double où il se déduit, contre le feu seul (VDM 61 l.25 ; LDB 43 l.115)', () => {
    const subis = (marque: boolean) => [bruler, souffler, (c: Combatant) => souffler(c, 'froid'), cometer].map((geste) => {
      const H = setup();
      if (marque) marquer(H, 'feu', 9);
      return geste(H);
    });
    const be = bonus(setup().characteristics.endurance), sans = subis(false);
    expect(sans[1]).toBeGreaterThan(be);
    expect(subis(true)).toEqual([Math.max(1, sans[0] - be), sans[1] - be, sans[2], sans[3]]);
  });

  it('Vulnérabilité au feu : 1 Dégât de plus de l’État En flammes, pas du Souffle ni d’un Sort de feu (VDM 37 l.26)', () => {
    const subis = (marque: boolean) => [bruler, souffler, cometer].map((geste) => {
      const H = setup();
      if (marque) marquer(H, 'vie', 6);
      return geste(H);
    });
    const [flammes, souffle, comete] = subis(false);
    expect(subis(true)).toEqual([flammes + 1, souffle, comete]);
  });

  it('Nourrir le feu : 1 Dégât d’En flammes de plus au porteur et à 4 mètres, pas au-delà, ni du Souffle (VDM 61 l.24)', () => {
    const subis = (marque: boolean, metres: number, geste: (c: Combatant) => number) => {
      const H = setup();
      if (marque) marquer(H, 'feu', 8);
      const autre = banc.getState().battle!.combatants.find((c) => c.id !== H.id)!.id;
      const { battle } = banc.getState();
      banc.setState({ battle: { ...battle!, combatants: battle!.combatants.map((c) => (c.id === autre ? { ...c, wounds: blessuresDeBase(400, 400, c), pos: { ...live(H.id).pos!, x: live(H.id).pos!.x + metres / sceneMetresPerTile(banc.getState().scene) } } : c)) } });
      return [H.id, autre].map((id) => geste(live(id)));
    };
    const deplus = (metres: number, geste: (c: Combatant) => number) => { const sans = subis(false, metres, geste); return subis(true, metres, geste).map((n, i) => n - sans[i]); };
    expect([deplus(4, bruler), deplus(10, bruler), deplus(4, souffler)]).toEqual([[1, 1], [1, 0], [0, 0]]);
  });

  it('Détermination inébranlable : l’Exténué ne pèse ni sur la Langue (Magick) ni sur la Focalisation ; il pèse sur une autre Langue (VDM 55 l.23)', () => {
    const malus = (marque: boolean) => {
      const H = setup();
      if (marque) marquer(H, 'mort', 7);
      poserLEtat(live(H.id), 'extenue', 1, banc.getState().catalogue);
      return [{ skill: { id: 'langue', spec: 'magick' } }, { skill: { id: 'focalisation', spec: 'mort' } }, { skill: { id: 'langue', spec: 'bretonnien' } }, { skill: { id: 'calme' } }].map((sujet) => combatTestPenalty(live(H.id), sujet, banc.getState().catalogue));
    };
    expect([malus(false), malus(true)]).toEqual([[-10, -10, -10, -10], [0, 0, -10, -10]]);
  });

  it('à l’État Surpris, la Brume rouge fait tester le Calme : raté, Frénésie en combat, Animosité hors combat (VDM 61 l.19)', () => {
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

  it('geste offert : écouter les morts se joue à volonté, une Maladresse expose à la Corruption (VDM 55 l.24)', () => {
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

  it('issue d’un Test : la Prévision met À Terre au Test raté de Force Mentale de 3 DR, le Fantasmatique se voile au double d’une défense (VDM 43 l.21 ; VDM 49 l.29)', () => {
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

  it('Solidité : un coup de métal trop faible ne coûte plus sa Blessure minimale, tout autre la garde (VDM 31 l.26)', () => {
    const H = setup();
    const epee = banc.getState().battle!.combatants.flatMap((c) => c.weapons).find((w) => w.type === 'melee')!;
    const subies = (matiere: 'metal' | 'organique') => woundsFromHit({ ...epee, matiere }, live(H.id), 'corps', 1, 0, 1, undefined, banc.getState().catalogue);
    expect([subies('metal'), subies('organique')]).toEqual([1, 1]);
    marquer(H, 'metal', 8);
    expect([subies('metal'), subies('organique')]).toEqual([0, 1]);
  });

  it('tant que : chaussé, dans la vapeur, sous l’Exposition au froid, dans une grande ville (VDM 37 l.22 ; VDM 49 l.22 ; VDM 61 l.20 ; VDM 67 l.21)', () => {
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

  it('Au cœur de l’hiver : le réveil éprouve la Résistance en Ulriczeit, pas en Nachhexen (VDM 37 l.23)', () => {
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

  it('Poilu : mal vêtu, aucun malus au Test d’Exposition au froid, qui se joue (VDM 67 l.23)', () => {
    const H = setup(), { catalogue } = banc.getState();
    poserLInventaire(H, []);
    expect(exposureCoatMods(live(H.id), 'froid', catalogue)).toHaveLength(1);
    marquer(H, 'bete', 5);
    expect(exposureCoatMods(live(H.id), 'froid', catalogue)).toEqual([]);
    expect(isWeatherWarded(live(H.id), 'froid', catalogue)).toBe(false);
  });

  it('contexte : l’éclat trahit qui peut voir, la main glacée au toucher, le musc devant l’Or (VDM 31 l.21 ; VDM 55 l.19 ; VDM 67 l.25)', () => {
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

  it('la flamme trahit qui peut voir, la puanteur gêne toute la Sociabilité (VDM 61 l.23 ; VDM 55 l.22)', () => {
    const H = setup();
    const discretion = { skill: { id: 'discretion' } } as const;
    marquer(H, 'feu', 7);
    expect([sommeDR(H, discretion), sommeDR(H, { ...discretion, contexte: 'aLOuie' })]).toEqual([-1, 0]);
    marquer(H, 'mort', 6);
    expect([sommeDR(H, { skill: { id: 'charme' } }), sommeDR(H, { skill: { id: 'ragot' } }), sommeDR(H, { skill: { id: 'calme' } })]).toEqual([-1, -1, 0]);
  });

  it('l’éclat trahit l’embusqueur devant des guetteurs qui voient, pas devant des Aveuglés (VDM 31 l.21)', () => {
    const embuscade = (aveugle: boolean, marque: boolean) => {
      const H = setup();
      if (marque) for (const c of banc.getState().battle!.combatants) if (c.camp !== 'groupe') marquer(c, 'metal', 3);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === H.id ? { ...c, conditions: aveugle ? [{ id: 'aveugle', value: 1 }] : [] } : c)) } });
      seedBattleRng(5);
      applySurprise(banc.getState, banc.setState, 'groupe');
      return banc.getState().pendingCascade!.participants[0].meta!.opposed!.aT.sl;
    };
    const ecart = (aveugle: boolean) => embuscade(aveugle, true) - embuscade(aveugle, false);
    expect([ecart(false), ecart(true)]).toEqual([-1, 0]);
  });

  it('Souvenir instantané : la relance d’un Savoir que paie la Chance réussit, à +1 DR au moins ; un autre Test la rejette (VDM 25 l.28)', () => {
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

  it('Astronome, Pyromane : chaque nuit sans ciel, chaque jour sans feu durcit d’un cran, une heure de contemplation d’affilée rend le Test normal (VDM 43 l.29 ; VDM 61 l.22)', () => {
    const suivre = (marque: (H: Combatant) => void, voir: (vu: boolean) => void) => {
      const H = setup();
      marque(H);
      banc.setState({ battle: null, party: [live(H.id)], pendingCascade: null, gameTime: 400 * 1440 + 22 * 60 });
      const passer = (heures: number) => { banc.actions.avancerLHorloge(heures * 60); draineCascade(banc.getState); };
      const malus = (characteristic: 'intelligence' | 'agilite' = 'intelligence', difficulte: Parameters<typeof lignesDuTesteur>[2] = DIFFICULTE_PAR_DEFAUT) =>
        lignesDuTesteur(banc.getState().party[0], { characteristic }, difficulte, banc.getState().catalogue).mods.reduce((n, l) => n + l.value, 0);
      voir(false);
      const suite = Array.from({ length: 6 }, () => { passer(24); return malus(); });
      const ailleurs = [malus('agilite'), malus('intelligence', 'tresFacile'), malus('intelligence', 'tresDifficile')];
      voir(true);
      passer(1);
      const avantLHeure = malus();
      voir(false);
      passer(1);
      voir(true);
      passer(2);
      return { suite, ailleurs, avantLHeure, rendu: malus() };
    };
    const ciel = (vu: boolean) => banc.setState({ scene: { ...banc.getState().scene!, ambiance: vu ? undefined : 'interieur' } });
    const feu = (vu: boolean) => {
      const scene = banc.getState().scene!, { x, y } = banc.getState().partyPos;
      banc.setState({ scene: { ...scene, entities: [...scene.entities.filter((e) => e.id !== 'feu-de-test'), ...(vu ? [{ id: 'feu-de-test', kind: 'prop', decor: { id: 'brasero' }, pos: { x: x + 1, y } } as never] : [])] } });
    };
    const attendu = { suite: [0, -10, -20, -30, -30, -30], ailleurs: [0, -80, 0], avantLHeure: -30, rendu: 0 };
    expect(suivre((H) => marquer(H, 'cieux', 9), ciel)).toEqual(attendu);
    expect(suivre((H) => marquer(H, 'feu', 6), feu)).toEqual(attendu);
    // Les deux à la fois : le feu contemplé n'apaise que le manque de feu.
    expect(suivre((H) => { marquer(H, 'cieux', 9); marquer(H, 'feu', 6); }, (vu) => { feu(vu); ciel(false); }).rendu).toBeLessThan(0);
    // Une rangée fictive, le même manque sur un autre fait de lieu : aucun code.
    const { catalogue, forgerUnId } = banc.getState();
    const rangee = catalogue['tables.json'].flatMap((t) => ('entries' in t ? t.entries : [])).find((r) => r.id === 'marque-feu-pyromane')!;
    const fictive = JSON.parse(JSON.stringify(rangee.ops).replace('{"kind":"regarde","vers":"feu"}', '{"kind":"pleinAir"}')) as never;
    expect(suivre((H) => { jouerDesOps(banc.getState, banc.setState, live(H.id), fictive, { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marque fictive', source: { kind: 'rangee', id: 'marque-feu-pyromane' } }); }, ciel)).toEqual(attendu);
  });

  it('Aura de lumière : les sources à 20 mètres portent 2 mètres plus loin, l’Autoluminescence comprise (VDM 25 l.22-23)', () => {
    const H = setup();
    marquer(H, 'lumiere', 3);
    const { scene } = banc.getState(), metres = sceneMetresPerTile(scene), { pos } = live(H.id);
    const a = (m: number) => ({ pos: { x: pos!.x + m / metres, y: pos!.y }, radiusTiles: 10 / metres });
    banc.setState({ battle: { ...banc.getState().battle!, lumieres: [a(20), a(24)] } });
    const portees = () => {
      const sources = sceneLightSources(banc.getState());
      return [...sources.filter((l) => l.srcId === H.id), ...sources.filter((l) => banc.getState().battle!.lumieres!.some((x) => x.pos.x === l.pos.x))].map((l) => Math.round(l.radiusTiles * metres));
    };
    expect(portees()).toEqual([2, 10, 10]);
    marquer(H, 'lumiere', 2);
    expect(portees()).toEqual([4, 12, 10]);
    // Une autre Marque améliore l'aura : à 22 mètres, elle n'atteint la lumière que d'un porteur qui luit.
    const a22 = (luit: boolean) => {
      const M = setup();
      if (luit) marquer(M, 'lumiere', 3);
      marquer(M, 'lumiere', 2);
      const p = live(M.id).pos!;
      banc.setState({ battle: { ...banc.getState().battle!, lumieres: [{ pos: { x: p.x + 22 / metres, y: p.y }, radiusTiles: 10 / metres }] } });
      return Math.round(sceneLightSources(banc.getState()).find((l) => l.srcId !== M.id && l.pos.x === p.x + 22 / metres)!.radiusTiles * metres);
    };
    expect([a22(false), a22(true)]).toEqual([10, 12]);
  });

  it('Autoluminescence : la lueur baisse pendant le sommeil et revient au réveil, en combat comme au groupe (VDM 25 l.23)', () => {
    const lueur = (H: Combatant) => Math.round(sceneLightSources(banc.getState()).find((l) => l.srcId === H.id)!.radiusTiles * sceneMetresPerTile(banc.getState().scene));
    const nuit = (enCombat: boolean) => {
      const H = setup();
      marquer(H, 'lumiere', 3);
      if (!enCombat) banc.setState({ battle: null, pendingCascade: null, party: [live(H.id)] });
      const porteur = () => (enCombat ? live(H.id) : banc.getState().party[0]);
      const avec = (conditions: Combatant['conditions']) => {
        const c = { ...porteur(), conditions }, { battle } = banc.getState();
        banc.setState(battle ? { battle: { ...battle, combatants: battle.combatants.map((x) => (x.id === H.id ? c : x)) } } : { party: [c] });
        return lueur(H);
      };
      return [lueur(H), avec([{ id: 'inconscient', value: 1 }]), avec([])];
    };
    expect([nuit(true), nuit(false)]).toEqual([[2, 1, 2], [2, 1, 2]]);
  });

  it('Affinité métallique : le Numismate ne sert qu’à l’objet en métal (VDM 31 l.27)', () => {
    const H = setup();
    marquer(H, 'metal', 9);
    const marque = live(H.id);
    const { catalogue } = banc.getState();
    const evaluer = (c: Combatant, trapping: string) => {
      const piece = { ...itemFromTrappingById(trapping, idsDeTest)!, uid: 'piece', identified: false as const };
      banc.setState({ battle: null, pendingCascade: null, party: [{ ...c, items: [piece], skills: [...c.skills.filter((s) => s.id !== 'evaluation'), { id: 'evaluation', characteristic: 'intelligence', advances: 5 }] }] });
      banc.actions.evaluerLObjet('piece' as never, 'evaluation');
      const p = banc.getState().pendingCascade!, { contexte } = p.participants[p.cursor];
      return [contexte, talentTestSLBonus(banc.getState().party[0], { skill: { id: 'evaluation' }, contexte })];
    };
    expect([evaluer(marque, 'epee'), evaluer(marque, 'parchemin')]).toEqual([['objetEnMetal', 1], [undefined, 0]]);
    // Une rangée fictive, un autre Talent, le même vocabulaire : aucun code.
    const F = setup();
    jouerDesOps(banc.getState, banc.setState, live(F.id), [{ op: 'grantTalent', talent: { id: 'negociateur' }, contexte: 'auToucher' }] as never, { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marque fictive' });
    expect([undefined, 'auToucher' as const].map((contexte) => talentTestSLBonus(live(F.id), { skill: { id: 'marchandage' }, contexte }))).toEqual([0, 1]);
  });

  it('Mains glacées : la Sociabilité au toucher perd 1 DR, celle d’un Sort de Contact comprise, nulle autre (VDM 55 l.19)', () => {
    const H = setup();
    marquer(H, 'mort', 3);
    const charme = { skill: { id: 'charme' } };
    expect([sommeDR(H, charme), sommeDR(H, { ...charme, auToucher: true }), sommeDR(H, { ...charme, contexte: 'auToucher' }), sommeDR(H, { ...charme, auToucher: true, contexte: 'incantation' })]).toEqual([0, -1, -1, -1]);
    expect(sommeDR(H, { skill: { id: 'athletisme' }, auToucher: true })).toBe(0);
    const jet = (id: string) => testDuLancement(live(H.id), garanti(banc.getState().catalogue['spells.json'].find(id === 'contact' ? (s) => s.range?.kind === 'touch' && s.target?.kind === 'count' : (s) => s.range?.kind === 'distance' && s.target?.kind === 'count'), id, 'sort') as never, banc.getState().catalogue).auToucher;
    expect([jet('contact'), jet('distance')]).toEqual([true, undefined]);
  });

  it('Pyromane : la nuit au feu d’un campement lui rend le Test normal, la nuit à l’auberge non (VDM 61 l.22)', () => {
    const nuit = (lodging: 'dehors' | 'commune') => {
      const H = setup();
      marquer(H, 'feu', 6);
      banc.setState({ battle: null, party: [live(H.id)], pendingCascade: null, gameTime: 400 * 1440 + 20 * 60 });
      banc.actions.avancerLHorloge(3 * 1440);
      draineCascade(banc.getState);
      const malus = () => lignesDuTesteur(banc.getState().party[0], { characteristic: 'intelligence' }, 'intermediaire', banc.getState().catalogue).mods.reduce((n, l) => n + l.value, 0);
      const avant = malus();
      openRestNight(banc.getState, banc.setState, { places: { auberge: true }, lieu: null, couchages: [{ id: 'commune' }, { id: 'repas' }], quality: 'normale', jours: 1, phase: 'setup', perHero: { [H.id]: { lodging, food: 'repas' } } } as never, 1);
      draineCascade(banc.getState);
      return [avant < 0, malus() < 0];
    };
    expect([nuit('dehors'), nuit('commune')]).toEqual([[true, false], [true, true]]);
  });

  it('Voix murmurée, Voix des morts : ne plus crier borne la voix (VDM 43 l.23 ; VDM 55 l.21)', () => {
    const entendu = (marque?: ['cieux', 3] | ['mort', 5]) => {
      const H = setup();
      if (marque) marquer(H, marque[0], marque[1]);
      const { scene } = banc.getState(), { pos } = live(H.id);
      return [10, 20].map((m) => withinVoice(scene, live(H.id), { ...live(H.id), id: 'loin', pos: { ...pos!, x: pos!.x + m / sceneMetresPerTile(scene) } }));
    };
    expect([entendu(), entendu(['cieux', 3]), entendu(['mort', 5])]).toEqual([[true, true], [true, false], [true, false]]);
  });

  it('Cheveux de feu : un sort lancé ou la colère les embrase dix Rounds, d’une flamme nue (VDM 61 l.17)', () => {
    const feux = (c: Combatant) => (live(c.id).activeEffects ?? []).filter((e) => e.light).map((e) => [e.light!.radiusM, !!e.light!.feu, e.duration]);
    const embraser = (geste: (H: Combatant) => void) => {
      const H = setup();
      marquer(H, 'feu', 1);
      const avant = feux(H);
      geste(H);
      draineCascade(banc.getState);
      return [avant, feux(H)];
    };
    const entrer = (id: string) => (H: Combatant) => {
      const { catalogue, forgerUnId } = banc.getState();
      jouerDesOps(banc.getState, banc.setState, live(H.id), [{ op: 'beginPsych', psychType: { id }, ...(id === 'frenesie' ? { active: true } : { target: { id: 'tout' } }) } as never], { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Colère' });
    };
    const feu = [[], [[10, true, { scale: 'rounds', left: 10 }]]];
    expect(['animosite', 'haine', 'frenesie'].map((id) => embraser(entrer(id)))).toEqual([feu, feu, feu]);
    expect(embraser(entrer('peur'))).toEqual([[], []]);
    expect(embraser((H) => { emitCombatEvent('onCastResolved', { get: banc.getState, set: banc.setState, battle: banc.getState().battle, self: live(H.id), sink: () => {} }); })).toEqual(feu);
  });

  it('Claustrophobe : le Test raté au seuil d’un bâtiment, scène ou toit, donne un État Brisé ; ni réussi, ni au-dedans (VDM 67 l.20)', () => {
    const scene = (id: string, ambiance?: 'interieur') => ({ ...emptyScene('scene-test', 6, 6), id, ...(ambiance ? { ambiance } : {}) });
    const entrer = (de: number, vers: 'maison' | 'champ') => {
      const H = setup();
      marquer(H, 'bete', 2);
      const porteur = live(H.id);
      banc.setState({ battle: null, pendingCascade: null, party: [porteur] });
      banc.getState().chargerLeProjet({ scenes: [scene('pre'), scene('champ'), scene('maison', 'interieur'), scene('cave', 'interieur')], entryId: 'pre', projet: null });
      const brises = () => stacks(banc.getState().party[0], 'brise', banc.getState().catalogue);
      banc.getState().quitterLaScene(vers);
      draineCascade(banc.getState, 20, () => de);
      const auSeuil = brises();
      banc.getState().quitterLaScene('cave');
      const attend = !!banc.getState().pendingCascade;
      return [auSeuil, attend];
    };
    expect(entrer(100, 'maison')).toEqual([1, false]);
    expect(entrer(1, 'maison')).toEqual([0, false]);
    expect(entrer(100, 'champ')).toEqual([0, true]);
    // Dans une scène du dehors, le pas qui passe sous un toit.
    const H = setup();
    marquer(H, 'bete', 2);
    const porteur = live(H.id);
    const hameau: Scene = { ...scene('hameau'), architecture: [{ id: 'corps', label: 'Corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [{ id: 'nef', z: 0, footprint: [{ x: 2, y: 2, w: 3, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' } }] }] };
    const passer = (de: Pt, vers: Pt) => {
      banc.setState({ battle: null, pendingCascade: null, party: [porteur] });
      banc.getState().chargerLeProjet({ scenes: [hameau], entryId: 'hameau', projet: null });
      banc.setState({ partyPos: de });
      poserLeGroupe(banc.getState, banc.setState, vers);
      return banc.getState().pendingCascade?.participants[0]?.actorId;
    };
    expect([passer({ x: 1, y: 2 }, { x: 2, y: 2 }), passer({ x: 2, y: 2 }, { x: 3, y: 2 }), passer({ x: 2, y: 2 }, { x: 1, y: 2 })]).toEqual([H.id, undefined, undefined]);
  });

  it('Claustrophobe en combat : le pas ou la Charge qui passe sous un toit l’éprouve, lui seul, une fois par entrée (VDM 67 l.20)', () => {
    const hameau = [{ id: 'corps', label: 'Corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [{ id: 'nef', z: 0, footprint: [{ x: 2, y: 2, w: 3, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' } }] }] as never;
    const passer = (marque: boolean, chemin: Pt[], mener: 'pas' | 'charge' = 'pas') => {
      const H = setup();
      if (marque) marquer(H, 'bete', 2);
      const { battle, scene } = banc.getState();
      const autre = battle!.combatants.find((c) => c.camp !== 'groupe')!.id;
      banc.setState({ scene: { ...emptyScene('scene-test', 12, 12), id: scene!.id, architecture: hameau }, battle: { ...battle!, combatants: battle!.combatants.map((c) => (c.id === H.id ? { ...c, pos: chemin[0] } : c.id === autre ? { ...c, pos: { x: 9, y: 9 } } : { ...c, pos: { x: 11, y: 11 } })) } });
      const definitif = mener === 'pas' ? menerLeCouple(banc.getState, banc.setState, live(H.id), chemin, chemin.slice(1))
        : menerAuBout(banc.getState, banc.setState, live(H.id), chemin[chemin.length - 1], chemin.slice(1), 'charge').definitif;
      let tests = 0;
      draineCascade(banc.getState, 20, (e) => { if (e?.target) tests++; return 100; });
      return [definitif, tests, stacks(live(H.id), 'brise', banc.getState().catalogue)];
    };
    const p = (x: number): Pt => ({ x, y: 2 });
    expect(passer(true, [p(0), p(1), p(2), p(3)])).toEqual([true, 1, 1]);
    expect(passer(true, [p(0), p(1), p(2), p(3)], 'charge')).toEqual([true, 1, 1]);
    expect(passer(true, [p(2), p(3)])).toEqual([false, 0, 0]);
    expect(passer(true, [p(2), p(1)])).toEqual([false, 0, 0]);
    expect(passer(false, [p(0), p(1), p(2)])).toEqual([false, 0, 0]);
  });

  it('Regard féroce : la Force Mentale défend contre un loup, pas contre un mutant ; Critique, elle le Brise des Blessures d’un Critique à la tête (VDM 67 l.19)', () => {
    const REGARD = 'substituee:force-mentale';
    const defendre = (creature: string, de?: number) => {
      const H = setup();
      marquer(H, 'bete', 1);
      const E = banc.getState().battle!.combatants.find((c) => c.camp !== 'groupe')!;
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? { ...c, creatureId: creature, pos: { ...live(H.id).pos!, x: live(H.id).pos!.x + 1 } } : c)) } });
      expect(ouvrirLaDefense(banc.getState, banc.setState, live(E.id), live(H.id), live(E.id).weapons.find((w) => w.type === 'melee')!, { passe: PASSE })).toBe(true);
      const options = fenetreDeDefense(banc.getState())!.reaction!.options.map((o) => o.valeur);
      if (de === undefined) return options.includes(REGARD);
      reglerLaReaction(banc.getState, REGARD);
      expect(fenetreDeDefense(banc.getState())).toMatchObject({ test: 'Force Mentale' });
      seedBattleRng(5);
      jouerLaDefense(banc.getState, de);
      draineCascade(banc.getState);
      return stacks(live(E.id), 'brise', banc.getState().catalogue);
    };
    expect([defendre('loup'), defendre('rat'), defendre('mutant')]).toEqual([true, true, false]);
    expect(defendre('loup', 11)).toBeGreaterThan(0);
    expect(defendre('loup', 12)).toBe(0);
    // Un PNJ marqué s'en sert d'office quand c'est sa meilleure défense.
    const doffice = (creatureId: string, fm: number) => {
      const H = setup();
      marquer(H, 'bete', 1);
      const { battle } = banc.getState();
      const pnj = { ...live(H.id), id: 'pnj-marque', camp: 'ennemis' as const, characteristics: { ...live(H.id).characteristics, 'force-mentale': fm } };
      const attaquant = { ...battle!.combatants.find((c) => c.camp !== 'groupe')!, creatureId };
      return defenseDeLaFenetre(banc.getState(), pnj, pnj, contexteEnMelee(banc.getState(), pnj, attaquant, attaquant.weapons.find((w) => w.type === 'melee')), undefined).competenceSubstituee;
    };
    expect([doffice('loup', 95), doffice('loup', 1), doffice('mutant', 95)]).toEqual([{ characteristic: 'force-mentale' }, undefined, undefined]);
  });

  it('Lueur vacillante : à la Force Mentale, il éteint la flamme de son choix à 20 mètres, du décor ou d’une lanterne portée (VDM 49 l.28)', () => {
    const H = setup();
    marquer(H, 'ombres', 8);
    const { scene, partyPos } = banc.getState(), pas = Math.round(20 / sceneMetresPerTile(scene));
    const lanterne = { ...itemFromTrappingById('lanterne', idsDeTest)!, equipped: true };
    const torche = (id: string, x: number) => ({ id, kind: 'prop', decor: { id: 'torche-plantee' }, pos: { x: partyPos.x + x, y: partyPos.y } } as never);
    banc.setState({ battle: null, pendingCascade: null, party: [{ ...live(H.id), items: [lanterne] }], scene: { ...scene!, entities: [...scene!.entities, torche('pres', 2), torche('loin', pas + 1)] } });
    const cibles = () => offresDesGestesOfferts(banc.getState(), H.id).map((o) => o.geste.args[2]);
    expect(cibles()).toEqual(['pres', H.id]);
    const eteindre = (cible: string, de: number) => {
      const offre = offresDesGestesOfferts(banc.getState(), H.id).find((o) => o.geste.args[2] === cible)!;
      expect(offre.refus).toBeNull();
      banc.actions.jouerLeGesteOffert(H.id, offre.id, cible);
      draineCascade(banc.getState, 20, () => de);
    };
    eteindre('pres', 100);
    expect(cibles()).toEqual(['pres', H.id]);
    eteindre('pres', 1);
    expect(cibles()).toEqual([H.id]);
    eteindre(H.id, 1);
    expect([cibles(), banc.getState().party[0].items![0].equipped]).toEqual([[], false]);
    // Hors combat, la lanterne d'une personne de la scène ; un âtre ni un brasier n'est une petite flamme.
    const passant = { id: 'passant', kind: 'personnage', creature: { id: 'humain' }, inventaire: { lanterne: true }, pos: { x: partyPos.x + 1, y: partyPos.y } } as never;
    const decor = (id: string, y: number) => ({ id, kind: 'prop', decor: { id }, pos: { x: partyPos.x, y: partyPos.y + y } } as never);
    banc.setState({ scene: { ...scene!, entities: [passant, decor('brasero', 1), decor('cheminee-interieure', 2), decor('torche-plantee', 3)] } });
    const tenue = () => ficheDuPnjDeScene(banc.getState(), 'passant', null)!.items!.find((i) => i.trappingId === 'lanterne')!.equipped;
    expect([cibles(), tenue()]).toEqual([['torche-plantee', 'passant'], true]);
    eteindre('passant', 1);
    expect([cibles(), tenue()]).toEqual([['torche-plantee'], false]);
    // En combat, la lanterne d'un adversaire en vue ; au-delà de 20 mètres, hors d'atteinte.
    const vue = (metres: number) => {
      const M = setup();
      marquer(M, 'ombres', 8);
      const b = banc.getState().battle!, E = b.combatants.find((c) => c.camp !== 'groupe')!, { pos } = live(M.id);
      const corps = b.combatants.map((c) => (c.id === E.id ? { ...c, items: [{ ...lanterne, equipped: true }], pos: { ...pos!, x: pos!.x + metres / sceneMetresPerTile(banc.getState().scene) } } : c));
      banc.setState({ battle: { ...b, combatants: corps } });
      return offresDesGestesOfferts(banc.getState(), M.id).filter((o) => !o.id.startsWith(GESTE_D_UNE_REGLE)).map((o) => o.geste.args[2] === E.id);
    };
    expect([vue(4), vue(24)]).toEqual([[true], []]);
  });

  it('Ferment : à 10 mètres, une maladie incube deux fois plus vite, dure deux fois plus, et les vivres frais du bord vieillissent deux fois plus vite (VDM 37 l.27)', () => {
    const { catalogue, forgerUnId } = banc.getState();
    const jouer = (c: Combatant, ops: unknown) => { jouerDesOps(banc.getState, banc.setState, c, ops as never, { idNeuf: forgerUnId, auteurId: null, catalogue, now: 0, label: 'Marque' }); draineCascade(banc.getState, 20, () => 4); };
    const suivre = (marque?: (H: Combatant) => void) => {
      const H = setup();
      const sain = structuredClone(live(H.id));
      marque?.(H);
      const party = [live(H.id), { ...sain, id: 'compagnon', label: 'Compagnon' }];
      const frais = 'nourriture-courses-journee';
      banc.setState({ battle: null, pendingCascade: null, party, gameTime: 100 * 1440, vessel: { uid: 'navire', vehicleId: 'cogue', jauges: {}, provisions: [{ vivre: frais, entre: 100 * 1440, rations: 900 }] } as never });
      jouer(banc.getState().party[1], [{ op: 'contractDisease', disease: { id: 'infection-mineure' } }]);
      const { minutesLeft, durationMinutes } = banc.getState().party[1].diseases![0];
      banc.actions.avancerLHorloge(1440);
      return { incubation: minutesLeft / 1440, duree: durationMinutes / 1440, age: banc.getState().vessel!.provisions!.map((l) => (banc.getState().gameTime - l.entre) / 1440)[0] ?? 'pourris' };
    };
    expect(suivre()).toEqual({ incubation: 4, duree: 4, age: 1 });
    expect(suivre((H) => marquer(H, 'vie', 7))).toEqual({ incubation: 2, duree: 8, age: 2 });
    // Une rangée fictive, d'autres valeurs : aucun code.
    const fictive = [{ op: 'aura', rangeM: 5, affects: 'tous', porteurCompris: true, passive: [{ op: 'facteurDeTemps', de: 'incubation', facteur: 3 }, { op: 'facteurDeTemps', de: 'vivres', facteur: 1 / 3 }] }];
    expect(suivre((H) => jouer(live(H.id), fictive))).toEqual({ incubation: 12, duree: 4, age: 3 });
  });

  it('Siphon : la mort d’un être vivant de Taille Petite au moins, Exténué par un Sort du porteur, lui rend 1 Blessure, quel que soit le tueur (VDM 55 l.25)', () => {
    const rendues = ({ parId, etat = 'extenue', taille, trait }: { parId?: string; etat?: 'extenue' | 'aveugle'; taille?: string; trait?: string }) => {
      const H = setup();
      marquer(H, 'mort', 9);
      const E = banc.getState().battle!.combatants.find((c) => c.camp !== 'groupe')!;
      poserLesBlessures(live(H.id), { ...live(H.id).wounds, current: 10 });
      if (taille) live(E.id).size = taille as never;
      if (trait) live(E.id).traits = [...(live(E.id).traits ?? []), { id: trait } as never];
      poserLEtat(live(E.id), etat, 1, banc.getState().catalogue, { source: { entite: { kind: 'sort', id: SORT, lancer: { parId: parId ?? H.id, dr: 1 } } } });
      constaterDeces(live(E.id), { genre: 'coup' }, null, [], banc.getState().catalogue);
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      draineCascade(banc.getState);
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      return live(H.id).wounds.current - 10;
    };
    expect([rendues({}), rendues({ taille: 'petite' })]).toEqual([1, 1]);
    expect([rendues({ taille: 'tresPetite' }), rendues({ parId: 'un-autre' }), rendues({ etat: 'aveugle' }), rendues({ trait: 'mort-vivant' })]).toEqual([0, 0, 0, 0]);
  });

  it('Purification : la Résistance ratée donne la Fièvre 2d10 jours ; la même période passée, réussie ou non, +1 DR contre les maladies (VDM 25 l.29)', () => {
    const purifier = (enCombat: boolean, de: number) => {
      const H = setup();
      if (!enCombat) banc.setState({ battle: null, pendingCascade: null, party: [H] });
      const porteur = () => (enCombat ? live(H.id) : banc.getState().party[0]);
      const { catalogue, forgerUnId } = banc.getState();
      const m = tirerAuDe('mineure', 88, catalogue, { domaine: 'lumiere' });
      jouerDesOps(banc.getState, banc.setState, porteur(), m.ops, { idNeuf: forgerUnId, auteurId: null, catalogue, now: banc.getState().gameTime, label: 'Marqué par la Magie', source: miscastRowSource(m.tirage.rangee.id) });
      const difficultes = new Set<unknown>();
      draineCascade(banc.getState, 200, (e) => { difficultes.add(e?.difficulty); return e?.target ? de : 9; });
      const fievre = () => (porteur().activeEffects ?? []).some((e) => e.grantedSymptom?.symptom === 'fievre');
      const dr = () => sommeDesModificateursDR([...lignesDuTesteur(porteur(), { skill: { id: 'resistance' }, contexte: 'contraction' }, 'intermediaire', catalogue).modsDR, ...drPassifs(porteur(), { skill: { id: 'resistance' }, contexte: 'contraction' }, catalogue)]);
      const auDebut = [fievre(), dr()];
      if (enCombat) banc.setState({ battle: null, pendingCascade: null, party: [porteur()] });
      enCombat = false;
      banc.actions.avancerLHorloge(8 * 1440);
      const pendant = [fievre(), dr()];
      banc.actions.avancerLHorloge(2 * 1440);
      draineCascade(banc.getState);
      return [auDebut, pendant, [fievre(), dr()]];
    };
    const ratee = [[true, 0], [true, 0], [false, 1]], reussie = [[false, 0], [false, 0], [false, 1]];
    expect([purifier(true, 100), purifier(false, 100), purifier(true, 1), purifier(false, 1)]).toEqual([ratee, ratee, reussie, reussie]);
  });

  it('Petits amis, Puanteur de la tombe : la Maladresse d’un membre du groupe près du marqué lance une bête sur lui (VDM 67 l.27 ; VDM 55 l.22)', () => {
    const rater = (marque: (H: Combatant) => void, { skill = 'charme', roll = 99, sl = -4, environment = 'sauvage' }: { skill?: string; roll?: number; sl?: number; environment?: Scene['environment'] } = {}) => {
      const H = setup();
      const sain = structuredClone(live(H.id));
      marque(H);
      banc.setState((s) => ({ battle: null, pendingCascade: null, scene: { ...s.scene!, environment }, party: [live(H.id), { ...sain, id: 'compagnon', label: 'Compagnon' }] }));
      banc.setState({ pendingCascade: cascadeDuTest({ sujet: { skill: { id: skill } }, actorId: 'compagnon', target: 50, roll, sl: drFixe(sl), success: verdictFixe(false) }) });
      draineCascade(banc.getState);
      return (banc.getState().battle?.combatants ?? []).filter((c) => c.camp !== 'groupe').map((c) => c.porteurDeFiche?.ref ?? c.label);
    };
    const bete = (H: Combatant) => marquer(H, 'bete', 9), mort = (H: Combatant) => marquer(H, 'mort', 6);
    expect([rater(bete), rater(bete, { roll: 98 }), rater(bete, { skill: 'athletisme' }), rater(() => {})]).toEqual([['ecureuil'], [], [], []]);
    expect([rater(mort, { skill: 'athletisme' }), rater(mort, { roll: 98 }), rater(mort, { roll: 98, sl: -3 }), rater(mort, { environment: 'urbain' })]).toEqual([['vautours'], ['vautours'], [], []]);
  });

  it('Puanteur de la tombe : le charognard vient à la Maladresse commise à 20 mètres, pas au-delà (VDM 55 l.22)', () => {
    const attires = (metres: number) => {
      const H = setup();
      const sain = structuredClone(live(H.id));
      marquer(H, 'mort', 6);
      const { battle, scene } = banc.getState(), pos = live(H.id).pos!, vue = { ...scene!, environment: 'sauvage' as const };
      const compagnon = { ...sain, id: 'compagnon', label: 'Compagnon', pos: { ...pos, x: pos.x + metres / sceneMetresPerTile(scene) } };
      banc.setState({ scene: vue, battle: { ...battle!, combatants: [...battle!.combatants, compagnon], order: [...battle!.order, 'compagnon'] } });
      const avant = banc.getState().battle!.combatants.length;
      banc.setState({ pendingCascade: cascadeDuTest({ sujet: { skill: { id: 'athletisme' } }, actorId: 'compagnon', target: 50, roll: 99, sl: drFixe(-4), success: verdictFixe(false) }) });
      draineCascade(banc.getState);
      return banc.getState().battle!.combatants.slice(avant).map((c) => c.porteurDeFiche?.ref);
    };
    expect([attires(20), attires(22)]).toEqual([['vautours'], []]);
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
