/** Un Sort d'Arcane commun se lance au Domaine de son lanceur, attributs compris. LDB 47 l.307 ; LDB 48 l.201, l.397 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { hasCondition } from '../engine/conditions';
import { castingNumberOf, type CastResult } from '../engine/magic';
import { castTestDRModsInconditionnels, drDuJetDeFocalisation, evaluateCasting, evaluateMissile } from '../engine/testDeMagie';
import { resolveFocus } from '../engine/focalisation.testkit';
import type { CastingNumberMod } from '../engine/castingNumber';
import { desEnSuite } from '../engine/dice.testkit';
import { applyOps } from '../engine/ops';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { elanDe } from '../engine/elan';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass, toMoney } from '../engine/money';
import { findSpellById, type SpellData } from '../data';
import { marquesEnVue } from '../hote/projection';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { bus, EVT } from './bus';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { applyFocusInterruption } from './combat/tirsPreventifs';
import { domaineDuContrecoup } from './combat/imparfaite';
import { effetsDeLAppel, zonesQuiDurentEnVue } from './effetsDeLAppel';
import type { Jeu } from './etat';
import { zoneSansEffetSur } from './monde/zones';
import type { Evenement } from './partie/appels';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

/** Un Sort d'Arcane commun qui pose une zone à demeure sur sa cible. */
const BRASIER_COMMUN = sortDeTest('brasier-commun', {
  commun: true, duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', perRound: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } } }] } },
} as Partial<SpellData>);
poserLesSorts(BRASIER_COMMUN);

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.getState().ensemencerLeTirage(7);
});

const PA_DE_MAILLES = 2;
const lance: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(4), isCritical: false, isFumble: false };
const sort = (id: string) => findSpellById(id)!;

/** Un lanceur des Domaines `domaines`, face à une cible en cotte de mailles sur tout le corps. */
function duel(...domaines: string[]) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const { combatants } = banc.getState().battle!;
  const mage = combatants.find((c) => c.camp === 'groupe')!;
  const [cible, ...autres] = combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((e) => { e.dead = true; });
  mage.talents = domaines.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 }));
  mage.pos = { x: 10, y: 10 };
  cible.pos = { x: 11, y: 10 };
  poserLesBlessures(cible, blessuresDeBase(40, 40, cible));
  cible.traits = [];
  poserLInventaire(cible, [{ ...itemFromTrappingById('cotte-de-mailles', idsDeTest)!, equipped: true }]);
  recomputeLoadout(cible);
  return { mage, cible };
}

/** Le Projectile `id` par le chemin du jeu ; rend les Dégâts du Projectile et la cible après son application. */
function projeter({ mage, cible }: ReturnType<typeof duel>, id: string) {
  const touche = evaluateMissile(mage, cible, sort(id), lance);
  applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort(id), touche, true);
  draineCascade(banc.getState);
  return { degats: touche.damage!, cible: banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
}

describe('Projectile commun : l’attribut du Domaine de son lanceur', () => {
  it('Feu : la cible s’enflamme ; Métal et sans Domaine : non', () => {
    expect(hasCondition(projeter(duel('feu'), 'carreau').cible, 'en-flammes')).toBe(true);
    expect(hasCondition(projeter(duel('metal'), 'carreau').cible, 'en-flammes')).toBe(false);
    expect(hasCondition(projeter(duel(), 'carreau').cible, 'en-flammes')).toBe(false);
  });

  it('Métal : les PA de métal s’ajoutent aux Dégâts ; Feu et sans Domaine : non', () => {
    const nu = projeter(duel(), 'carreau').degats;
    expect(projeter(duel('metal'), 'carreau').degats).toBe(nu + PA_DE_MAILLES);
    expect(projeter(duel('feu'), 'carreau').degats).toBe(nu);
  });

  it('un sort propre d’un Domaine garde le sien, quel que soit celui du lanceur', () => {
    expect(hasCondition(projeter(duel('metal'), 'grands-feux-d-u-zhul').cible, 'en-flammes')).toBe(true);
    expect(projeter(duel('metal'), 'grands-feux-d-u-zhul').degats).toBe(projeter(duel(), 'grands-feux-d-u-zhul').degats);
  });
});

describe('Tests d’un sort commun : les modificateurs du Domaine de son lanceur', () => {
  const dr = (id: string, kind: 'incantation' | 'focalisation', sea: { atSea?: boolean; wind?: string }, ...domaines: string[]) => {
    const { mage } = duel(...domaines);
    mage.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    poserLInventaire(mage, []);
    return castTestDRModsInconditionnels(mage, kind, { spell: sort(id), sea, env: {} });
  };

  it('Vent de la Lumière : -1 DR (VDM 23 l.27)', () => {
    expect([dr('carreau', 'incantation', {}, 'lumiere'), dr('carreau', 'focalisation', {}, 'lumiere')]).toEqual([-1, -1]);
    expect([dr('carreau', 'incantation', {}), dr('carreau', 'incantation', {}, 'metal')]).toEqual([0, 0]);
  });

  it('en mer : Feu et Cieux (MDG 11 l.11-13)', () => {
    expect([dr('carreau', 'focalisation', { atSea: true }, 'feu'), dr('carreau', 'focalisation', { atSea: true })]).toEqual([-1, 0]);
    expect(dr('carreau', 'incantation', { atSea: true, wind: 'violente-tempete' }, 'cieux')).toBe(1);
  });

  it('en mer, Vie : le DR de Focalisation double (MDG 11 l.15)', () => {
    const focalise = (...domaines: string[]) => drDuJetDeFocalisation(duel(...domaines).mage, sort('carreau'), { success: true, sl: 3 }, true, {}).dr;
    expect([focalise('vie'), focalise('feu'), focalise()]).toEqual([6, 3, 3]);
  });

  it('en mer, Bête : Incantation critique sur un 0 (MDG 11 l.9)', () => {
    const critique = (...domaines: string[]) => evaluateCasting(duel(...domaines).mage, sort('carreau'), evaluateTest(20, cibleDuTest(70)), true, {}).isCritical;
    expect([critique('bete'), critique('feu'), critique()]).toEqual([true, false, false]);
  });

  it('en mer, Bête : Focalisation critique sur un 0 (MDG 11 l.9)', () => {
    const critique = (...domaines: string[]) => {
      const { mage } = duel(...domaines);
      mage.characteristics['force-mentale'] = 60;
      mage.skills = [{ id: 'focalisation', spec: domaines[0], characteristic: 'force-mentale', advances: 10 }];
      return resolveFocus(mage, sort('carreau'), desEnSuite([20]), undefined, true, undefined, undefined, {}).isCritical;
    };
    expect([critique('bete'), critique('feu')]).toEqual([true, false]);
  });

  it('en mer, Bête : la mer raccourcit la Focalisation estimée d’un sort commun (MDG 11 l.9)', () => {
    const { mage } = duel('bete');
    mage.skills = [{ id: 'focalisation', spec: 'bete', characteristic: 'force-mentale', advances: 10 }];
    const rounds = (atSea: boolean) => roundsDeFocalisationAttendus(mage, sort('carreau'), { sea: { atSea }, env: {} }, catalogueDuBanc())!;
    expect(rounds(true)).toBeLessThan(rounds(false));
  });

  it('un DR lié à un Domaine vaut pour le sort commun de ce Domaine', () => {
    const bonus = (...domaines: string[]) => {
      const { mage } = duel(...domaines);
      const avant = castTestDRModsInconditionnels(mage, 'incantation', { spell: sort('carreau'), env: {} });
      applyOps(mage, [{ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, domain: { id: 'feu' }, bonus: -2 }], { idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1 });
      return castTestDRModsInconditionnels(mage, 'incantation', { spell: sort('carreau'), env: {} }) - avant;
    };
    expect([bonus('feu'), bonus('metal')]).toEqual([-2, 0]);
  });

  it('un NI réduit pour un Domaine l’est pour le sort commun de ce Domaine', () => {
    const reduction: CastingNumberMod = { delta: -1, scope: { domains: ['feu'] }, source: { book: 'vents-de-la-magie', page: 1 }, desc: 'Réduction de test.' };
    const ni = (...domaines: string[]) => castingNumberOf(sort('carreau'), {}, [reduction], duel(...domaines).mage);
    expect([ni('feu'), ni('metal'), ni()]).toEqual([3, 4, 4]);
  });
});

/** Les contrecoups que le jeu met à la table, chacun avec son contexte. */
const contrecoups = () => (banc.getState().pendingCascade?.participants ?? []).flatMap((e) => (e.incantationImparfaite ? [{ ...e.incantationImparfaite, domaine: domaineDuContrecoup(lanceurDe(e.incantationImparfaite.casterId), e.incantationImparfaite, banc.getState().catalogue) }] : []));
const lanceurDe = (id: string) => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;
const vivant = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const couleurDe = (domaine: string) => entreeDe('domains', domaine, catalogueDuProcessus())!.couleur;
const etat = () => banc.getState() as unknown as Jeu;
/** Lance le sort `id` de `mage` sur `cible`, hors Projectile, à l'issue `issue`. */
const lancer = ({ mage, cible }: ReturnType<typeof duel>, id: string, issue: CastResult = lance) => applyCast(banc.getState, banc.setState, PASSE, mage, [cible], sort(id), issue, false);

describe('l’application d’un sort commun lit le Domaine de son lanceur', () => {
  it('l’immunité au Domaine de la Bête arrête celui d’un mage de la Bête, pas celui d’un autre (Middenheim p.115)', () => {
    const blessures = (domaine: string) => {
      const d = duel(domaine);
      d.cible.traits = [{ id: 'manifestation-de-ghur' }];
      return 40 - projeter(d, 'carreau').cible.wounds.current;
    };
    expect(blessures('bete')).toBe(0);
    expect(blessures('feu')).toBeGreaterThan(0);
  });

  it('un second sort du même Domaine sur la cible donne +1 Avantage (LDB 46 l.126-128)', () => {
    const gain = (premier: string, ...domaines: string[]) => {
      const d = duel(...domaines);
      projeter(d, premier);
      const avant = elanDe(vivant(d.mage.id));
      projeter({ mage: vivant(d.mage.id), cible: vivant(d.cible.id) }, 'carreau');
      return elanDe(vivant(d.mage.id)) - avant;
    };
    expect([gain('carreau', 'feu'), gain('grands-feux-d-u-zhul', 'feu')]).toEqual([1, 1]);
    expect([gain('grands-feux-d-u-zhul', 'metal'), gain('carreau')]).toEqual([0, 0]);
  });

  it('Sorcellerie : Imparfaite Mineure et Corruption, sauf composant (LDB 49 l.5)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'magie-sorcellerie': true }) });
    lancer(duel('sorcellerie'), 'carreau');
    expect(contrecoups()).toEqual([expect.objectContaining({ severity: 'mineure', domaine: 'sorcellerie', corruptionParTirage: 1 })]);
    banc.abandonner();
    const muni = duel('sorcellerie');
    poserLInventaire(muni.mage, [objetDeTest('composant-d-incantation', { sortLie: 'carreau' })]);
    lancer(muni, 'carreau');
    expect(contrecoups()).toEqual([]);
    lancer(duel('feu'), 'carreau');
    expect(contrecoups()).toEqual([]);
  });

  it('le contrecoup d’une Incantation critique est celui du Domaine du lanceur', () => {
    lancer(duel('lumiere'), 'chute', { ...lance, roll: 11, isCritical: true });
    expect(contrecoups()).toEqual([expect.objectContaining({ severity: 'mineure', domaine: 'lumiere' })]);
  });
});

describe('la Focalisation d’un sort commun lit le Domaine de son lanceur', () => {
  /** Le Round de Focalisation de `carreau` d'un mage de `domaine`, en mer ou non, au dé `de`, joué par la cascade. */
  function focaliser(domaine: string, de: number, enMer: boolean) {
    banc = ouvrirLeBanc({ desFixes: true });
    const mage = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 1 });
    mage.talents = [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }];
    mage.characteristics['force-mentale'] = 60;
    mage.skills = [{ id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 10 }];
    mage.spells = ['carreau'];
    banc.setState({ party: [mage], travelPlan: (enMer ? { mode: 'mer' } : null) as never, vessel: null });
    banc.getState().focaliserLeSort(mage.id, 'carreau');
    const { id } = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'focalisation')!;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', de, id);
    banc.getState().jetValider('cascade');
    return contrecoups().map(({ severity, domaine }) => [severity, domaine]);
  }

  it('critique : son contrecoup est celui du Domaine ; en mer, Majeur pour la Vie (MDG 11 l.15)', () => {
    expect(focaliser('vie', 33, false)).toEqual([['mineure', 'vie']]);
    expect(focaliser('vie', 33, true)).toEqual([['majeure', 'vie']]);
    expect(focaliser('feu', 33, true)).toEqual([['mineure', 'feu']]);
  });

  it('en mer, Bête : critique sur un 0 (MDG 11 l.9)', () => {
    expect(focaliser('bete', 20, true)).toEqual([['mineure', 'bete']]);
    expect(focaliser('feu', 20, true)).toEqual([]);
  });

  it('Maladresse : son contrecoup est celui du Domaine (LDB 46 l.143)', () => {
    expect(focaliser('lumiere', 99, false).map(([, domaine]) => domaine)).toEqual(['lumiere']);
  });

  it('interrompue : son contrecoup est celui du Domaine (LDB 46 l.147)', () => {
    const { mage } = duel('lumiere');
    mage.focus = { spell: 'carreau', dr: 2 };
    applyFocusInterruption(banc.getState, banc.setState, mage);
    expect(contrecoups()).toEqual([expect.objectContaining({ severity: 'mineure', domaine: 'lumiere' })]);
  });
});

describe('la zone d’un sort commun garde le Domaine de son lanceur', () => {
  it('elle épargne l’immunisé à ce Domaine, même son lanceur parti, et se teint de lui', () => {
    const poser = (domaine: string) => {
      banc = ouvrirLeBanc();
      const d = duel(domaine);
      lancer(d, BRASIER_COMMUN.id);
      const [zone] = banc.getState().battle!.zones!;
      d.mage.talents = [];
      return { zone, ghur: combattantDeTest({ traits: [{ id: 'manifestation-de-ghur' }] }) };
    };
    const bete = poser('bete');
    expect(zoneSansEffetSur(bete.zone, bete.ghur)).toEqual({ motif: 'immuniteAuxSorts', sort: BRASIER_COMMUN.id });
    expect(zonesQuiDurentEnVue(etat())).toEqual([expect.objectContaining({ couleur: couleurDe('bete') })]);
    const feu = poser('feu');
    expect(zoneSansEffetSur(feu.zone, feu.ghur)).toBeNull();
    expect(zonesQuiDurentEnVue(etat())).toEqual([expect.objectContaining({ couleur: couleurDe('feu') })]);
  });
});

describe('le composant d’un sort commun', () => {
  it('coûte le NI en sous de cuivre à un Sorcier dissident, en pistoles d’argent à un autre (LDB 49 l.5 ; LDB 46 l.116)', () => {
    const cout = (domaine: string) => {
      const mage = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 });
      mage.talents = [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }];
      const avant = { ...withBourseMoney(mage, toMoney({ gold: 100 }), idsDeTest), spells: ['carreau'] };
      banc.setState({ party: [avant] });
      banc.getState().acheterLaComposante(avant.id, 'carreau');
      return toBrass(bourseOf(avant)) - toBrass(bourseOf(banc.getState().party[0]));
    };
    const ni = sort('carreau').cn!;
    expect([cout('sorcellerie'), cout('feu')]).toEqual([ni, toBrass(toMoney({ silver: ni }))]);
  });
});

describe('le rendu d’un sort commun suit le Domaine de son lanceur', () => {
  it('le trait, l’incantation, l’incantation ratée et la zone d’effet', () => {
    const emis: Evenement[] = [];
    const lacher = [
      bus.on(EVT.ANIM_ATTACK, (payload) => { emis.push({ type: 'emis', evt: 'anim_attack', payload: structuredClone(payload) }); }),
      bus.on(EVT.ANIM_AOE, (payload) => { emis.push({ type: 'emis', evt: 'anim_aoe', payload: structuredClone(payload) }); }),
    ];
    const teintes = (joue: () => void) => {
      emis.length = 0;
      joue();
      return [...new Set(effetsDeLAppel(etat(), emis).flatMap((e) => ('couleur' in e ? [e.couleur] : [])))];
    };
    for (const domaine of ['feu', 'metal']) {
      expect(teintes(() => { projeter(duel(domaine), 'carreau'); }), `trait, ${domaine}`).toEqual([couleurDe(domaine)]);
      expect(teintes(() => { lancer(duel(domaine), 'chute'); }), `incantation, ${domaine}`).toEqual([couleurDe(domaine)]);
      expect(teintes(() => { lancer(duel(domaine), 'chute', { ...lance, cast: false, roll: 92 }); }), `ratée, ${domaine}`).toEqual([couleurDe(domaine)]);
      expect(teintes(() => { lancer(duel(domaine), BRASIER_COMMUN.id); }), `zone, ${domaine}`).toEqual([couleurDe(domaine)]);
    }
    lacher.forEach((off) => off());
  });

  it('la marque de l’effet, de la Focalisation et de la Dissipation, sur qui les porte', () => {
    const { mage, cible } = duel('metal');
    lancer({ mage, cible }, 'effrayant');
    vivant(mage.id).focus = { spell: 'carreau', dr: 1 };
    vivant(cible.id).dispel = { spellId: 'effrayant', spellCasterId: mage.id, total: 1 };
    const marques = marquesEnVue(etat(), [mage, cible]);
    const teinte = (porteur: string, id: string) => marques[porteur].find((m) => m.id.id === id)?.couleur;
    expect([teinte(cible.id, 'effrayant'), teinte(mage.id, 'focalisation'), teinte(cible.id, 'dissipation-sort')]).toEqual(Array(3).fill(couleurDe('metal')));
  });
});
