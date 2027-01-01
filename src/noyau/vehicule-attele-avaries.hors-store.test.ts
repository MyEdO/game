/** Le véhicule attelé renversé, brisé, endommagé ou incontrôlable, ses bêtes mortes et son harnais rompu. */
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { tableStepDef } from './tableDEtape';
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { findSpellById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { garanti } from '../lib/garanti';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { offresDeLActif } from './verbesDeLaBarre';
import { lesDesA } from './battleRng.testkit';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { MELEE } from './combatDeTest.testkit';
import { humanizeRefus } from './codex/refus';
import { jouerDesOps } from './effets/ops';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import {
  allure,
  aLui,
  banc,
  bete,
  BETES,
  cat,
  choisir,
  essayer,
  etape,
  g,
  hero,
  homme,
  horsDUsage,
  jeter,
  lance,
  lancer,
  lu,
  type Mise,
  ou,
  poserLeBanc,
  poserLeBancCourant,
  roundSuivant,
  tomber,
  verse,
} from './vehiculeAttele.testkit';

poserLeBanc();

const TRAINEAU_ATTELE: Mise = { type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' };
/** Lancée à `allure`, la main au conducteur. */
function rouler(allure: number, mise: Mise = {}): void {
  lancer(mise);
  if (allure) lance(allure);
  aLui(hero());
}
/** Les corps `ids` tués du même coup, leur mort constatée ; le héros accepte son sort. */
function tuer(...ids: string[]): void {
  for (const id of ids) jouerDesOps(g, banc.setState, lu(id), [{ op: 'kill' }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() });
  essayer('', () => checkBattleOver(g, banc.setState));
  if (g().pendingFateSave) g().fenetreChoisir('destin', 'issue', 'accepter');
}
/** Joue ce qui reste à la porte, chaque d10 à 5, chaque d100 à `d100` ; rend chaque épreuve : qui la passe, sa Difficulté. */
function subir(d100 = 95): [string, string | undefined][][] {
  const epreuves = new Map<string, [string, string | undefined][]>();
  for (let i = 0; i < 40 && etape(); i++) {
    const e = etape()!;
    if (e.kind === 'testDeclencheEnBande') epreuves.set(e.id, e.participants!.map((p) => [p.id, p.difficulty]));
    lesDesA(5, d100, () => avanceEtapeCascade(g));
  }
  return [...epreuves.values()];
}
/** Ce que chacun de `ids` a perdu, et s'il est À Terre. */
const etats = (ids: string[], avant: Record<string, number>) => ids.map((id) => [avant[id] - lu(id).wounds.current, lu(id).conditions.some((e) => e.id === 'a-terre')]);
const blessures = (): Record<string, number> => Object.fromEntries(g().battle!.combatants.map((c) => [c.id, c.wounds.current]));
const abord = (): string[] => [hero(), ...BETES];
/** `ids`, chacun à la même Difficulté. */
const tousA = (difficulte: string, ids = abord()) => [ids.map((id) => [id, difficulte])];

describe('un véhicule renversé', () => {
  it.each([[60, { x: 9, y: 10 }, false], [70, { x: 5, y: 10 }, true]])('manœuvre manquée au dé %i (−5, −6 DR)', (d100, arrivee, renverse) => {
    rouler(4);
    const avant = blessures();
    essayer('manoeuvre-complexe');
    jeter(d100);
    const lieux = () => g().pendingCascade?.participants.filter((p) => p.label === 'Localisation touchée').map((p) => p.actorId) ?? [];
    expect(lieux(), 'une Localisation tirée par gens et bêtes').toEqual(renverse ? abord() : []);
    expect(subir()).toEqual(renverse ? tousA('tresDifficile') : []);
    expect([ou(), lu('char').conduite!.allure, horsDUsage(), verse()]).toEqual([arrivee, renverse ? 0 : 4, renverse, renverse]);
    expect(etats(abord(), avant), '2d10 à 10, moins le Bonus d’Endurance, 3 et 4').toEqual(renverse ? [[7, true], ...BETES.map(() => [6, true])] : abord().map(() => [0, false]));
  });

  it.each([[50, false], [60, true]])('manœuvre réussie au dé %i, que l’allure et le véhicule tirent à −5 ou −6 DR', (d100, renverse) => {
    rouler(18);
    essayer('manoeuvre-rapide');
    jeter(d100);
    expect([subir(), horsDUsage(), lu('char').conduite!.allure > 0]).toEqual([renverse ? tousA('tresDifficile') : [], renverse, !renverse]);
  });

  it('hors d’usage, il ne se conduit plus : chaque manœuvre le dit, et rien ne le relance', () => {
    rouler(4);
    essayer('manoeuvre-complexe');
    jeter(70);
    subir(1);
    roundSuivant();
    aLui(hero());
    const offres = projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat!.offres!.liste.filter((o) => o.id.startsWith('manoeuvre-sur-soi'));
    expect([...new Set(offres.flatMap((o) => o.candidats!.map((k) => [k.nom, k.refus && humanizeRefus(k.refus, cat())].join(' : '))))].sort()).toEqual(
      ['Manœuvre complexe', 'Manœuvre rapide', 'Manœuvre simple', 'Tenir le cap', 'Tirer sur les rênes'].map((nom) => `${nom} : le véhicule est hors d’usage : il ne roule plus sans réparation`));
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect([g().pendingCascade, ou(), lu('char').conduite!.allure]).toEqual([null, { x: 5, y: 10 }, 0]);
  });

  it('qui tombe sous les Dégâts ne passe pas l’épreuve', () => {
    rouler(4);
    essayer('manoeuvre-complexe');
    jeter(70);
    tomber('b1');
    expect(subir()).toEqual(tousA('tresDifficile', [hero(), 'b2', 'b3', 'b4']));
  });
});

describe('la mort d’une bête d’attelage', () => {
  const VIFS = ['b2', 'b3', 'b4'];
  it.each([
    [10, '+3', null, 0, 0, false], [20, '+2', 'intermediaire', 0, 0, false], [40, '+0', 'intermediaire', 0, 0, false],
    [41, '−0', 'complexe', 2, 1, false], [60, '−2', 'complexe', 2, 1, false], [70, '−3', 'tresDifficile', 7, 6, true],
  ])('au dé %i, %s DR, au trot', (d100, _dr, difficulte, heros, betes, renverse) => {
    rouler(8);
    const avant = blessures();
    tuer('b1');
    expect([etape()!.actorId, etape()!.difficulty, etape()!.modsDR, 'target' in etape()! && (etape() as { target?: number }).target], 'Conduite +0, sans l’allure').toEqual([hero(), 'intermediaire', undefined, 40]);
    jeter(d100);
    const siens = [hero(), ...VIFS];
    expect(subir()).toEqual(difficulte ? tousA(difficulte, siens) : []);
    expect(etats(siens, avant)).toEqual([[heros, !!difficulte], ...VIFS.map(() => [betes, !!difficulte])]);
    expect([ou(), lu('char').conduite!.allure, horsDUsage(), verse()]).toEqual([{ x: 5, y: 10 }, 0, renverse, renverse]);
  });

  it('deux bêtes tuées du même coup : un seul Test', () => {
    rouler(8);
    tuer('b1', 'b2');
    expect(g().pendingCascade!.participants.length).toBe(1);
    jeter(10);
    expect(g().pendingCascade).toBeNull();
  });

  it('à l’arrêt, aucun Test', () => {
    rouler(0);
    tuer('b1');
    expect([g().pendingCascade, horsDUsage()]).toEqual([null, false]);
  });

  it('sans conducteur en état, il se renverse', () => {
    rouler(8);
    tomber(hero());
    tuer('b1');
    expect([subir(), horsDUsage()]).toEqual([tousA('tresDifficile', VIFS), true]);
  });

  it('relue d’une sauvegarde au Test ou au milieu des dés, la suite ne se joue qu’une fois', () => {
    const jouer = (relire: number[]) => {
      poserLeBancCourant(ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }));
      rouler(8);
      const avant = blessures();
      tuer('b1');
      const relu = (rang: number): void => {
        if (!relire.includes(rang)) return;
        const b = ouvrirLeBanc({ catalogue: cat() });
        chargerSurLeBanc(b, sauverLeBanc(banc));
        poserLeBancCourant(b);
      };
      relu(0);
      jeter(70);
      relu(1);
      for (let i = 0; i < 3; i++) lesDesA(5, 95, () => avanceEtapeCascade(g));
      relu(2);
      return [subir(), etats([hero(), ...VIFS], avant), horsDUsage()];
    };
    const tenue = () => [tousA('tresDifficile', [hero(), ...VIFS]), [[7, true], ...VIFS.map(() => [6, true])], true];
    for (const relire of [[], [0], [1], [2], [0, 1, 2]]) expect(jouer(relire), relire.join()).toEqual(tenue());
  });
});

describe('une roue brisée', () => {
  const briser = (type: string, allure: number) => {
    rouler(allure, { type, betes: type === 'charrette' ? [bete('b1')] : BETES.map((id) => bete(id)) });
    const avant = blessures();
    ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'roues' }] });
    const epreuves = subir();
    return [epreuves.flat().map(([id, difficulte]) => [id, difficulte]), etats([hero(), 'b1'], avant), horsDUsage(), verse()];
  };
  it('en marche : le véhicule se renverse, gens et bêtes', () => {
    expect(briser('charrette', 4)).toEqual([tousA('tresDifficile', [hero(), 'b1'])[0], [[7, true], [6, true]], true, true]);
    expect(briser('diligence', 4)).toEqual([tousA('tresDifficile')[0], [[7, true], [6, true]], true, true]);
  });
  it('à l’arrêt : la rangée du livre, le cheval indemne, le véhicule debout', () => {
    const [, [[heros], cheval], hs, renverse] = briser('charrette', 0) as [unknown, [[number, boolean], [number, boolean]], boolean, boolean];
    expect([heros > 0, cheval, hs, renverse]).toEqual([true, [0, false], true, false]);
    expect(briser('diligence', 0)).toEqual([[], [[0, false], [0, false]], true, false]);
  });
});

describe('un second véhicule, son propre problème et son propre attelage, sans code', () => {
  it('sa bête morte lui fait subir sa rangée ; à l’arrêt, rien', () => {
    for (const [allure, perdu] of [[8, 4], [0, 0]]) {
      rouler(allure, TRAINEAU_ATTELE);
      const avant = blessures();
      tuer('b1');
      expect([subir(), etats([hero()], avant), horsDUsage()]).toEqual([[], [[perdu, false]], false]);
    }
  });

  it('une rangée sans fourchette se nomme et ne se tire pas', () => {
    expect(tableStepDef(TABLES_DE_VOYAGE.vehicule, cat())!.rows.map((r) => r.id)).toEqual(['incontrolable', 'endommage', 'casse', 'accident']);
  });

  it.each([[4, 85, 1, 5], [8, 85, 5, 8], [8, 60, 0, 0]])('un problème tiré à l’allure %i, au dé %i', (allure, d100, heros, coque) => {
    rouler(allure, TRAINEAU_ATTELE);
    const avant = blessures();
    lesDesA(5, d100, () => { g().manoeuvrerSurSoi('caprice-de-test'); });
    expect(etape()!.kind).toBe('problemeDeVehicule');
    subir(d100);
    expect([etats([hero(), 'b1'], avant), horsDUsage(), avant.char - lu('char').wounds.current > 0]).toEqual([[[heros, false], [0, false]], coque > 0, coque > 0]);
  });
});

/** Le véhicule d'en face, qu'un second héros frappe pendant que le premier le mène. */
const FRAPPEE: Mise = { allies: false, frappeur: true };
interface Coup { d100: number; degats?: number; lieu?: string }
/** Le frappeur, au contact, frappe la coque de son tour : son d100 à `d100`, à la `lieu` visée ; la main revient au conducteur. */
function frapper({ d100, degats = 6, lieu }: Coup): void {
  const f = lu('frappeur');
  f.pos = { ...lu('char').pos!, x: lu('char').pos!.x - 1 };
  f.weapons = [{ ...MELEE, uid: 'masse', hand: 'main', damage: { plusBF: false, flat: degats } }];
  aLui('frappeur');
  cliquerSurLeCombattant(g, 'char', { confirm: true });
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'char');
  if (lieu) g().jetRegler('cascade', 'localisation', lieu, idDeLAttaque(g()));
  lesDesA(5, d100, () => { lancerLAttaque(g()); g().jetValider('cascade'); });
}
/** Le conducteur jette à 40, avant la Difficulté. */
const formerLeConducteur = (): void => essayer('', () => undefined);
const portes = (): (string | number | undefined)[][] => lu('char').conditions.map((e) => [e.id, e.roundsLeft]);

describe('un véhicule brisé en marche', () => {
  it.each<[string, Coup, number, number, boolean]>([
    ['un coup critique non visé', { d100: 11 }, 50, 4, true],
    ['un coup ordinaire qui l’amène à 0 Blessure', { d100: 12, degats: 60 }, 20, 4, true],
    ['les deux du même coup', { d100: 11, degats: 60 }, 20, 4, true],
    ['un coup ordinaire', { d100: 12 }, 50, 4, false],
    ['un coup ordinaire à qui est déjà à 0 Blessure', { d100: 12, degats: 60 }, 0, 4, false],
    ['à l’arrêt, un coup critique qui l’amène à 0 Blessure', { d100: 11, degats: 60 }, 20, 0, false],
  ])('%s', (_nom, coup, blessures, a, eprouve) => {
    rouler(a, FRAPPEE);
    formerLeConducteur();
    poserLesBlessures(lu('char'), { ...lu('char').wounds, current: blessures });
    frapper(coup);
    const e = etape();
    expect([e?.kind, e?.actorId, e?.difficulty]).toEqual(eprouve ? ['testDeclenche', hero(), 'difficile'] : [undefined, undefined, undefined]);
    if (eprouve) jeter(1);
    expect([g().pendingCascade, allure(), ou(), portes()], 'un seul Test ; réussi, rien').toEqual([null, a, { x: 5, y: 10 }, []]);
    expect([lu('char').outOfRencontre ?? false, lu('char').dead ?? false], 'à 0 Blessure, elle reste en jeu').toEqual([false, false]);
  });

  it.each<[string, number, number, unknown[]]>([
    ['−5 DR : tout droit, l’avance du Round prise', 50, 50, [{ x: 9, y: 10 }, 4, false, undefined]],
    ['−6 DR : renversé', 60, 50, [{ x: 5, y: 10 }, 0, true, 'vehicule-hors-d-usage']],
    ['à 0 Blessure, −5 DR : un Problème se tire, ici Incontrôlable au dé 50, elle n’avance pas', 50, 0, [{ x: 5, y: 10 }, 4, false, 'vehicule-incontrolable']],
    ['à 0 Blessure, −6 DR : renversé', 60, 0, [{ x: 5, y: 10 }, 0, true, 'vehicule-hors-d-usage']],
  ])('manqué, %s', (_nom, d100, blessures, issue) => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    poserLesBlessures(lu('char'), { ...lu('char').wounds, current: blessures || 20 });
    frapper({ d100: 11, degats: blessures ? 6 : 60 });
    jeter(d100);
    subir();
    expect([ou(), allure(), horsDUsage(), portes()[0]?.[0]]).toEqual(issue);
  });

  it('un second véhicule y répond par ses Problèmes à lui : il patine un Round, puis glisse', () => {
    rouler(4, { ...TRAINEAU_ATTELE, ...FRAPPEE });
    frapper({ d100: 11 });
    subir();
    expect([portes(), allure()]).toEqual([[['patine-de-test', 1]], 4]);
    const avant = blessures()[hero()];
    franchirLeRound(banc, [hero()]);
    subir();
    expect([portes(), avant - lu(hero()).wounds.current]).toEqual([[], 4]);
  });

  it('la roue brisée l’a déjà renversé : aucun Test', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'roues' });
    const genres = new Set<string | undefined>();
    for (let i = 0; i < 40 && etape(); i++) { genres.add(etape()!.kind); lesDesA(5, 95, () => avanceEtapeCascade(g)); }
    expect([horsDUsage(), allure(), genres.has('testDeclenche'), genres.has('testDeclencheEnBande')]).toEqual([true, 0, false, true]);
  });

  it('le siège touché d’abord, les effets du Critique ; puis le Test, une fois', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'chargement' });
    const genres: (string | undefined)[] = [];
    for (let i = 0; i < 40 && etape(); i++) { genres.push(etape()!.kind); lesDesA(5, 1, () => avanceEtapeCascade(g)); }
    expect(genres.filter((k) => k === 'testDeclenche')).toHaveLength(1);
    expect(genres[genres.length - 1]).toBe('testDeclenche');
  });
});

/** La voiture du combat, possession du héros, qui porte `plus`. */
const posseder = (plus: object = {}): void =>
  banc.setState({ possessions: [{ uid: 'char', ownerId: hero(), nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [], ...plus }] as never });

describe('après le combat, la voiture possédée (EDOC 047 l.34)', () => {
  it('garde le Critique qui l’arrête et ses Blessures', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    posseder();
    frapper({ d100: 11, lieu: 'roues' });
    draineCascade(g);
    const { critEntriesSuffered, wounds } = lu('char');
    for (const c of g().battle!.combatants) if (c.camp === 'ennemis' && c.id !== 'char') c.dead = true;
    checkBattleOver(g, banc.setState);
    draineCascade(g);
    g().fenetreFermer('victoire');
    draineCascade(g);
    expect([g().battle, critEntriesSuffered?.length]).toEqual([null, 1]);
    expect(g().possessions[0]).toMatchObject({ criticals: critEntriesSuffered, wounds: { current: wounds.current }, conditions: expect.arrayContaining([expect.objectContaining({ id: 'vehicule-hors-d-usage' })]) });
  });
});

describe('un coup au chargement (EDOC 047 l.38)', () => {
  const LOT = { uid: 'lot', cargoId: 'charbon', enc: 20, basePriceGold: 1 };
  /** La voiture possédée, qui porte `plus`, frappée au chargement ; le dé de ce qui est touché tombe à `rang`, à sa dernière face au-delà.
   *  Rend les Dégâts du coup et les faces du dé. */
  function toucher(plus: object, rang: number): { degats: number; faces: number } {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    mettreLeMJ(banc);
    posseder(plus);
    frapper({ d100: 11, lieu: 'chargement' });
    const coups = g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'coup' && 'chiffres' in e ? [e.chiffres.degats ?? 0] : []));
    let faces = 0;
    for (let i = 0; i < 40 && etape() && etape()!.kind !== 'testDeclenche'; i++) {
      if (etape()!.kind === 'deDuCritiqueDeNavire') faces = garanti(etape()!.de, 'de', 'dé de l’occupant').spec.sides;
      avanceEtapeCascade(g, (e) => (e.kind === 'deDuCritiqueDeNavire' ? rang : undefined));
    }
    return { degats: coups[coups.length - 1], faces };
  }
  const corde = () => garanti(itemFromTrappingById('corde', idsDeTest), 'corde', 'objet');
  const chargement = () => { const { cargo, items } = g().possessions[0]; return { enc: cargo?.[0]?.enc, objets: items }; };

  it('le dé compte chaque occupant et chaque élément chargé', () => {
    const { faces } = toucher({ cargo: [LOT] }, 1);
    expect(toucher({ cargo: [LOT, { ...LOT, uid: 'autre' }], items: [corde()] }, 1).faces).toBe(faces + 2);
  });

  it('un lot perd la moitié des Dégâts du coup, en Encombrement ; les occupants n’ont rien', () => {
    const { degats } = toucher({ cargo: [LOT] }, 99);
    expect(degats).toBeGreaterThan(1);
    expect(chargement().enc).toBe(20 - Math.floor(degats / 2));
    expect(g().battle!.combatants.filter((c) => c.id !== 'char' && c.wounds.current < c.wounds.max).map((c) => c.id)).toEqual([]);
  });

  it('une charrette qui verse en marche perd sa cargaison ; la diligence garde la sienne (l.343)', () => {
    for (const [type, betes, reste] of [['charrette', ['b1'], []], ['diligence', BETES, [LOT]]] as const) {
      rouler(2, { type, betes: betes.map((id) => bete(id)) });
      posseder({ vehicleId: type, cargo: [LOT] });
      ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'roues' }] });
      draineCascade(g);
      expect([type, g().possessions[0].cargo]).toEqual([type, reste]);
    }
  });

  it('un Projectile magique transmet ses Dégâts comme une arme', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    posseder({ cargo: [LOT] });
    const sort = garanti(findSpellById('carreau'), 'carreau', 'sort');
    const mres = evaluateMissile(lu('frappeur'), lu('char'), sort, { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false });
    const touche = { casterId: 'frappeur', de: 'frappeur', targetId: 'char', spell: sort, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: true, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 };
    ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'chargement' }], coup: { ctx: { coup: { mode: 'projectile', touche } }, lieu: 'corps', origine: 'coup' } } as never);
    for (let i = 0; i < 40 && etape() && etape()!.kind !== 'testDeclenche'; i++) avanceEtapeCascade(g, (e) => (e.kind === 'deDuCritiqueDeNavire' ? 99 : undefined));
    expect(mres.damage).toBeGreaterThan(1);
    expect(chargement().enc).toBe(20 - Math.floor(mres.damage! / 2));
  });

  it('un objet s’use d’un Dégât ; un occupant touché, le chargement n’a rien', () => {
    toucher({ items: [corde()] }, 99);
    expect(chargement().objets).toMatchObject([{ trappingId: 'corde', damageTaken: 1 }]);
    toucher({ cargo: [LOT] }, 1);
    expect(chargement().enc).toBe(20);
  });
});

describe('le harnais rompu', () => {
  it('−4 DR à la Conduite du conducteur dès le Test suivant, dit avant le jet, reprise comprise', () => {
    const lignes = () => etape()?.modsDR?.map((l) => [l.label, l.dr]);
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'harnachement' });
    expect([etape()!.kind, lignes()]).toEqual(['testDeclenche', [['Critique de véhicule', -4], ['Diligence', -2]]]);
    jeter(1);
    expect([allure(), portes(), ou()], '+2 DR, moins 4 : tout droit, et rien d’autre').toEqual([4, [], { x: 9, y: 10 }]);
    aLui(hero());
    probleme('incontrolable', 5);
    aLui(hero());
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    expect([etape()!.kind, lignes()], 'à la reprise').toEqual(['liberation', [['Critique de véhicule', -4]]]);
    jeter(1);
    expect(portes()).toEqual([]);
    tuer('b1');
    expect(lignes(), 'au Test de la bête morte').toEqual([['Critique de véhicule', -4]]);
  });
});

/** Le véhicule à `a`, incontrôlable pour `rounds` Rounds. */
function emporter(a: number, rounds: number, mise: Mise = {}): void {
  rouler(a, mise);
  formerLeConducteur();
  probleme('incontrolable', rounds);
}
/** L'op `subirUnProbleme` du catalogue, jouée par le geste d'une fixture que porte le conducteur. */
function probleme(id: string, d10: number): void {
  lu(hero()).traits = [...(lu(hero()).traits ?? []), { id: 'sort-de-test' }];
  lesDesA(d10, 95, () => { g().manoeuvrerSurSoi(`${id}-de-test`); while (etape()) avanceEtapeCascade(g); });
}
const refusDits = () => [...new Set(projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat!.offres!.liste.filter((o) => o.id.startsWith('manoeuvre-sur-soi')).flatMap((o) => o.candidats!.flatMap((k) => (k.refus ? [humanizeRefus(k.refus, cat())] : []))))];
const secours = () => offresDeLActif({
  scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat(),
}).filter((o) => o.args.afflictionId === 'vehicule-incontrolable').map((o) => [o.args.crewId, o.gate.ok]);

describe('un véhicule incontrôlable', () => {
  it('les manœuvres se ferment et le disent ; il va tout droit, puis au pas l’échéance l’endommage', () => {
    emporter(4, 3);
    expect(portes()).toEqual([['vehicule-incontrolable', 3]]);
    aLui(hero());
    expect(refusDits()).toEqual(['Véhicule incontrôlable : le véhicule n’obéit plus à qui le conduit']);
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect([ou(), g().battle!.acted, etape()]).toEqual([{ x: 5, y: 10 }, false, undefined]);
    roundSuivant();
    expect([ou(), portes()]).toEqual([{ x: 9, y: 10 }, [['vehicule-incontrolable', 2]]]);
    roundSuivant();
    roundSuivant();
    expect([ou(), portes(), allure()]).toEqual([{ x: 17, y: 10 }, [['vehicule-endommage', undefined]], 4]);
  });

  it('plus vite que le pas, l’échéance est un Accident : 2d10 Blessures à chacun, le véhicule brisé et arrêté', () => {
    emporter(8, 1);
    const avant = blessures();
    franchirLeRound(banc, [hero()]);
    subir();
    lancerLeRoundDu(banc);
    expect([ou(), portes().map(([id]) => id), allure(), g().battle!.round]).toEqual([{ x: 13, y: 10 }, ['vehicule-hors-d-usage'], 0, 2]);
    expect(etats([hero()], avant), '2d10 à 10, moins le Bonus d’Endurance 5').toEqual([[5, false]]);
  });

  it('le conducteur le reprend à Conduite +0 ; manqué, il file toujours', () => {
    emporter(8, 5);
    aLui(hero());
    expect(secours()).toEqual([[hero(), true]]);
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    expect([etape()!.kind, etape()!.actorId, etape()!.difficulty]).toEqual(['liberation', hero(), 'intermediaire']);
    jeter(41);
    expect([portes(), g().battle!.acted]).toEqual([[['vehicule-incontrolable', 5]], true]);
    aLui(hero());
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    jeter(40);
    expect([portes(), allure()]).toEqual([[], 8]);
    aLui(hero());
    expect(refusDits()).toEqual([]);
  });

  it.each([[4, ['vehicule-endommage']], [8, ['vehicule-hors-d-usage']]])('à l’allure %i, un obstacle qui l’arrête vaut l’échéance', (a, etat) => {
    emporter(a, 9, { autres: [homme('passant', 8, 10)] });
    franchirLeRound(banc, [hero()]);
    expect([etape()?.kind, g().battle!.round], 'les dés de l’Accident tombent avant la fin du Round').toEqual(a > 4 ? ['operationsDe', 1] : ['round', 2]);
    subir();
    expect([portes().map(([id]) => id), allure(), g().battle!.round]).toEqual([etat, 0, 2]);
  });

  it('conducteur tué en marche : qui prend sa place le reprend, nul autre à bord', () => {
    rouler(4, { autres: [], frappeur: true });
    const f = lu('frappeur');
    lesDesA(5, 95, () => tuer(hero()));
    subir();
    expect(portes()).toEqual([['vehicule-incontrolable', 5]]);
    f.pos = { ...lu('char').pos!, x: 4 };
    aLui('frappeur');
    expect(secours(), 'à terre, il n’y peut rien').toEqual([]);
    g().prendreLaStation('char', 'conduite');
    expect(lu('frappeur').station).toBe('conduite');
    expect(testOuvert(g())?.sujet.skill?.id, 'il y saute en marche').toBe('athletisme');
    lesDesA(5, 1, () => { g().jetLancer('cascade', idDuTest(g())); g().jetValider('cascade'); });
    banc.abandonner();
    aLui('frappeur');
    expect(secours()).toEqual([['frappeur', true]]);
    lu('frappeur').skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 10 }];
    g().seRemettre('frappeur', 'vehicule-incontrolable', 'char');
    jeter(5);
    expect([portes(), allure()]).toEqual([[], 4]);
  });

  it('à l’écran du conducteur, ce qu’il en reste, et qui le reprend comment', () => {
    emporter(4, 3);
    aLui(hero());
    const zones = zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, []);
    const actif = zones['combat.actif'].flatMap((e) => (e.type === 'entite' ? e.elements : []));
    expect(actif.find((e) => e.id === 'vehicule/etat/vehicule-incontrolable')).toMatchObject({ libelle: 'Véhicule incontrôlable', detail: `Encore 3 Rounds. ${entreeDe('etats', 'vehicule-incontrolable', cat())!.recover!.stake}` });
  });

  it('conducteur assommé en marche : incontrôlable de même', () => {
    rouler(4);
    lesDesA(6, 95, () => { tomber(hero()); essayer('', () => checkBattleOver(g, banc.setState)); });
    subir();
    expect(portes().map(([id]) => id)).toEqual(['vehicule-incontrolable']);
  });

  it('conducteur tué à l’arrêt : rien', () => {
    rouler(0);
    tuer(hero());
    expect([portes(), etape()]).toEqual([[], undefined]);
  });

  it('un voyageur à bord n’a pas les rênes : il ne le reprend pas', () => {
    emporter(4, 5, { type: 'patache-de-test', betes: [...BETES.map((id) => bete(id)), homme('v1', 5, 10, 'banc-de-test')] });
    aLui('v1');
    expect(secours()).toEqual([]);
    g().seRemettre('v1', 'vehicule-incontrolable', 'char');
    expect([etape(), g().battle!.acted]).toEqual([undefined, false]);
  });

  it('l’IA le reprend avant tout autre geste', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(4);
    lesDesA(5, 95, () => { jouerDesOps(g, banc.setState, lu('char'), [{ op: 'condition', id: { id: 'vehicule-incontrolable' }, durationRounds: 5 }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() }); });
    lu('cocher').skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }];
    lesDesA(5, 5, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
    expect([portes(), ou()], 'repris, puis le cap tenu, que l’État fermait').toEqual([[], { x: 9, y: 10 }]);
  });
});

describe('un véhicule endommagé', () => {
  const endommager = (a: number, mise: Mise = {}): void => { rouler(a, mise); formerLeConducteur(); probleme('endommage', 3); aLui(hero()); };
  const libelles = (): Record<string, string> => Object.fromEntries((etape()?.options ?? []).map((o) => [o.key, o.label]));
  const FORCE = 'Véhicule endommagé : plus vite que le pas, le véhicule gagne l\'État *Véhicule près de casser* pendant 1d10 Rounds)';

  it('au pas, il roule sans délai ; au-delà, l’allure s’offre avec son prix, et la prendre lance un seul délai', () => {
    endommager(4);
    g().manoeuvrerSurSoi('tenir-le-cap');
    roundSuivant();
    expect(portes(), 'au pas, rien').toEqual([['vehicule-endommage', undefined]]);
    lance(0);
    aLui(hero());
    g().manoeuvrerSurSoi('manoeuvre-simple');
    const dits = libelles();
    expect(['allure:4', 'allure:8', 'allure:10'].map((k) => dits[k].split(' (')[1])).toEqual([undefined, FORCE, FORCE]);
    lesDesA(3, 95, () => { choisir('allure:8'); while (etape()) avanceEtapeCascade(g); });
    expect([allure(), portes()]).toEqual([8, [['vehicule-endommage', undefined], ['vehicule-force', 3]]]);
    lesDesA(9, 95, () => { roundSuivant(); roundSuivant(); });
    expect(portes(), 'le même délai, aucun second, l’allure gardée').toEqual([['vehicule-endommage', undefined], ['vehicule-force', 1]]);
  });

  /** Forcé au trot, le délai de trois Rounds lancé, puis mené à `a` au Round où il échoit. */
  const forcer = (a: number, relire = false): void => {
    endommager(0);
    g().manoeuvrerSurSoi('manoeuvre-simple');
    lesDesA(3, 95, () => { choisir('allure:8'); while (etape()) avanceEtapeCascade(g); });
    roundSuivant();
    if (relire) { const relu = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(relu, sauverLeBanc(banc)); poserLeBancCourant(relu); }
    roundSuivant();
    expect(portes()).toEqual([['vehicule-endommage', undefined], ['vehicule-force', 1]]);
    lance(a);
  };
  it.each([[false], [true]])('ramené au pas avant l’échéance, il casse au Round tiré ; relu au milieu du délai : %s', (relire) => {
    forcer(4, relire);
    const avant = blessures();
    franchirLeRound(banc, [hero()]);
    const epreuves = subir(95);
    expect(epreuves, 'le conducteur seul, à Athlétisme +0').toEqual([[[hero(), 'intermediaire']]]);
    expect([horsDUsage(), allure(), avant.char - lu('char').wounds.current > 0]).toEqual([true, 0, true]);
    expect(avant[hero()] - lu(hero()).wounds.current, 'la Blessure de Cassé et la chute').toBeGreaterThan(1);
  });
  it('encore au trot à l’échéance, Cassé est un Accident (EDOC 044 l.95)', () => {
    forcer(8);
    franchirLeRound(banc, [hero()]);
    expect([subir(95), horsDUsage()]).toEqual([[], true]);
  });

  it('un conducteur ennemi ne force pas : au trot, il s’arrête d’abord', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(8);
    jouerDesOps(g, banc.setState, lu('char'), [{ op: 'condition', id: { id: 'vehicule-endommage' } }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() });
    lesDesA(5, 50, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
    expect([allure(), ou(), portes()]).toEqual([0, { x: 5, y: 10 }, [['vehicule-endommage', undefined]]]);
  });
});
