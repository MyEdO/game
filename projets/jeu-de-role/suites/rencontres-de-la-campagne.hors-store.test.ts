/**
 * LES RENCONTRES QUE LA CAMPAGNE PRÉVOIT, jouées dans leurs scénarios : chaque rangée des tables du Reik, de l'écluse, des
 * égouts de Middenheim et de Karak Skygg, la Couronne Rouge et la Maria Borger. MSR 19 l.28-42 ; MSRC 15 ; MSRC 16 ; MSRC 17 ; MSRC 18 l.3-9 ;
 * MSR 40 l.5-9 ; MSRC 25 l.3-45 ; MSRC 37 ; PDTC 63 l.51-58 ; LRC 093 l.17-61 ; MyEdO/game#6595
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { toBrass } from '../../../src/engine/money';
import { campOf } from '../../../src/engine/relations';
import { t } from '../../../src/i18n';
import { garanti } from '../../../src/lib/garanti';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { draineEtapes, type ChoisitCle, type PoseDe } from '../../../src/noyau/cascade.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { avecLaPosition } from '../../../src/noyau/compagnies';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { runFlow } from '../../../src/noyau/effets/effets';
import { lancerLeScenario } from '../../../src/noyau/lancementDeScenario';
import { franchirLeRound } from '../../../src/noyau/ouvertureDuTour.testkit';
import { reachableCells } from '../../../src/noyau/mapQC';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { aPorteeDe } from '../../../src/noyau/monde/exploreNav';
import { startOf } from '../../../src/noyau/monde/scene';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { collectionDuCatalogue } from '../../../src/noyau';
import { lancementDuScenario, type TestScenario } from '../../../src/scenes/test-scenarios/_shared';
import { scenario as egouts } from '../scenarios/egouts-de-middenheim';
import { scenario as karak } from '../scenarios/karak-skygg';
import { CROISEE, REGLEE, SCENE as MARIA_BORGER } from '../scenarios/_maria-borger';
import { COURONNE_ROUGE, scenario as reik } from '../scenarios/rencontres-du-reik';

let banc: Banc;
const get = () => banc.getState();
const lancer = (scenario: TestScenario): void => {
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  draineEtapes(get);
};
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

/** Le journal du groupe, puis celui du combat en cours. */
const journal = () => [...get().journal, ...(get().battle?.log ?? []).map((e) => e.entree)];
const refusees = () => journal().filter((e) => e.sorte === 'refus');
const rangeesDe = (id: string) => garanti(collectionDuCatalogue('effectTables', get().catalogue).find((t) => t.id === id), id, 'table').entries;
/** Les rangées tirées, dans l'ordre du journal. */
const tirees = () => journal().flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'effectTableRows' ? [e.cible.id] : []));

/** Combien de Tests tombent à la valeur demandée avant de réussir : une fuite étendue finit. */
const ESSAIS = 12;
const LE_REIK = 'rencontres-sur-le-reik';
/** Un vent léger de travers, qui ne chavire personne. MSRC 28 l.7-17 */
const VENT: Record<string, number> = { 'fleuve-vent-force': 3, 'fleuve-vent-direction': 5 };
/** Joue ce qui est en cours : la table `table` tombe à `face`, le dé du jour ne fait de rencontre que pour celle du Reik, la barge tenue contre le courant (MSRC 28 l.22), les autres premiers Tests au d100 `d100`, chaque choix à sa `rang`-ième option. */
function derouler(table: string, face: number, d100: number, rang: number): void {
  let tests = 0;
  const poser: PoseDe = ({ kind, table: tiree, de }) => {
    if (tiree) return tiree.tableId === table ? face : tiree.tableId.startsWith('rencontre-du-jour-') ? (table === LE_REIK ? 8 : 1) : VENT[tiree.tableId];
    return de || kind === 'fleuveNavigation' || ++tests > ESSAIS ? 1 : d100;
  };
  const choisir: ChoisitCle = (etape) => etape.options?.[Math.min(rang, etape.options.length - 1)]?.key;
  draineEtapes(get, 200, poser, choisir);
}

const manieres = [1, 99].flatMap((d100) => [0, 1, 2].map((rang) => [d100, rang] as const));

describe.each([
  ['les égouts de Middenheim', egouts, 'rencontres-des-egouts-de-middenheim', 'cultiste-du-croc-jaune'],
  ['Karak Skygg', karak, 'rencontres-dans-karak-skygg', 'vermine-de-choc'],
] as const)('%s', (_, scenario, table, adversaire) => {
  const passer = (face: number, d100: number, rang: number): void => {
    lancer(scenario);
    runFlow(get, banc.setState, garanti(get().scene!.triggers?.[0], scenario.id, 'passage').flow, undefined, { heroId: get().party[0].id });
    derouler(table, face, d100, rang);
  };

  it('chaque rangée se joue à chaque choix, sans refus', () => {
    for (const { min, id } of rangeesDe(table)) for (const [d100, rang] of manieres) {
      passer(min!, d100, rang);
      expect([id, tirees(), refusees()], `d100 ${d100}, option ${rang}`).toEqual([id, expect.arrayContaining([id]), []]);
      expect(get().pendingCascade).toBeNull();
    }
  });

  it('une bande y attaque par le bout le plus proche', () => {
    const profils = new Set(rangeesDe(table).flatMap(({ min }) => manieres.flatMap(([d100, rang]) => {
      passer(min!, d100, rang);
      return get().battle?.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.creatureId) ?? [];
    })));
    expect([...profils]).toContain(adversaire);
  });
});

describe('le Reik', () => {
  /** Un jour de navigation sur la route `route`, dont la table `table` tombe à `face`, le récit acquitté. */
  const naviguer = (route: string, table: string, face: number, d100: number, rang: number): void => {
    lancer(reik);
    banc.setState({ flags: { ...get().flags, [COURONNE_ROUGE]: true, [CROISEE]: true } });
    get().partirEnVoyage(route, 'barge-fluviale', { cadence: 'jourParJour' });
    derouler(table, face, d100, rang);
  };

  it.each([['r-reik', LE_REIK], ['r-ecluse', 'rencontres-a-l-ecluse']])('sur %s, chaque rangée de %s se joue à chaque choix, sans refus', (route, table) => {
    for (const { min, id } of rangeesDe(table)) for (const [d100, rang] of manieres) {
      naviguer(route, table, min!, d100, rang);
      expect([id, tirees(), refusees()], `d100 ${d100}, option ${rang}`).toEqual([id, expect.arrayContaining([id]), []]);
      expect(get().pendingCascade).toBeNull();
    }
  });

  /** Ce que gagne ou perd la bourse du groupe, en sous, depuis le départ de la route de l'écluse, à la rangée `face`. */
  const bourse = (face: number, d100: number, rang: number): number => {
    lancer(reik);
    const avant = laiton();
    naviguer('r-ecluse', 'rencontres-a-l-ecluse', face, d100, rang);
    return laiton() - avant;
  };
  it('l’écluse du Stir coûte 2 CO au départ ; le bateau dégagé les rend, et le supplément en prend dix pistoles de plus (MSR 40 l.5 ; MSRC 25 l.19-33)', () => {
    const CO = 240;
    expect([bourse(1, 1, 0), bourse(6, 1, 0), bourse(7, 1, 0), bourse(7, 99, 0), bourse(9, 99, 0), bourse(9, 1, 1)]).toEqual([-2 * CO, -2 * CO, 0, -2 * CO, -2 * CO - 120, -2 * CO - 120]);
  });

  it('sur le Stir, la barge va à 6 et chaque Test de Navigation perd 10 (MSR 40 l.9)', () => {
    lancer(reik);
    banc.setState({ ...avecLaPosition(get(), { lieu: lieuDeTest('ecluse-du-stir') }), flags: { ...get().flags, [COURONNE_ROUGE]: true, [CROISEE]: true } });
    get().partirEnVoyage('r-stir', 'barge-fluviale', { cadence: 'jourParJour' });
    let malus: number[] | undefined;
    draineEtapes(get, 200, (etape) => {
      if (etape.id === 'fleuve-navigation') malus = etape.mods?.filter((m) => m.label === t('fleuve.modificateurDesEaux')).map((m) => m.value);
      return etape.table ? (etape.table.tableId.startsWith('rencontre-du-jour-') ? 1 : VENT[etape.table.tableId]) : 1;
    });
    expect(malus).toEqual([-10]);
    expect(Math.round(get().travelPlan!.kmDone)).toBe(36);
  });

  it('une collision survenue pendant une rencontre laisse la rencontre finir avant l’accostage', () => {
    naviguer('r-ecluse', LE_REIK, 7, 99, 1);
    const dits = get().journal;
    const rang = (sorte: string, vrai: (texte: string) => boolean) => Math.max(...dits.map((e, i) => (e.sorte === sorte && vrai(JSON.stringify(e)) ? i : -1)));
    const [collision, plainte, accostage] = [rang('fait', (s) => s.includes('"blessures"')), rang('fait', (s) => s.includes('"argent"')), rang('jalon', (s) => s.includes('"arrivee"'))];
    expect(collision).toBeGreaterThan(-1);
    expect([collision < plainte, plainte < accostage]).toEqual([true, true]);
  });
});

/** L'action attend ce qui l'ouvre. */
const RESERVEE = expect.objectContaining({ motif: 'accesReserve' });
/** Mène le groupe à portée de l'entité `id`, par une case que son entrée atteint à pied. */
function approcher(id: string): void {
  const scene = garanti(get().scene, id, 'scène');
  const ent = garanti(scene.entities.find((e) => e.id === id), id, 'entité');
  const abord = [...reachableCells(scene, startOf(scene)!)].map((c) => c.split(',').map(Number)).find(([x, y, z]) => aPorteeDe(null, { x, y, z }, ent));
  const [x, y, z] = garanti(abord, id, 'abord atteignable');
  poserLeGroupe(get, banc.setState, { x, y, z });
}
/** Joue l'action `action` de l'entité `id`, ses Tests au d100 `d100`, son choix à l'option `option` ; `refus` : la raison qu'elle rend sans se jouer. */
function jouer(id: string, action: string, d100: number, option?: string, refus: unknown = null): void {
  approcher(id);
  banc.setState({ refus: null });
  get().jouerAction(id, action);
  expect(get().refus?.raison ?? null, `${id} › ${action}`).toEqual(refus);
  draineEtapes(get, 60, () => d100, (etape) => (etape.options?.some((o) => o.key === option) ? option : etape.options?.[etape.options.length - 1]?.key));
}
const px = () => get().party.map((h) => h.xp ?? 0);
/** Les ennemis tombés, la rencontre se gagne et son écran se ferme. */
function vaincre(): void {
  banc.setState({ battle: { ...get().battle!, combatants: get().battle!.combatants.map((c) => (campOf(c) === 'ennemis' ? { ...c, dead: true, wounds: { ...c.wounds, current: 0 } } : c)) } });
  expect(checkBattleOver(get, banc.setState)).toBe(true);
  draineEtapes(get);
  get().fenetreFermer('victoire');
  draineEtapes(get);
}

const flag = (id: string) => get().flags[id] === true;
const laiton = () => toBrass(partyMoneyTotal(get));
/** Choisit la réplique `id` du nœud courant. */
const dire = (id: string): void => {
  expect(reponsesDuNoeud(get()).map((r) => r.id)).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
};
/** Part de `lieu` par la route `route`, le premier jour joué et son récit acquitté. */
function partir(lieu: string, route: string): void {
  banc.setState(avecLaPosition(get(), { lieu: lieuDeTest(lieu) }));
  get().partirEnVoyage(route, 'barge-fluviale', { cadence: 'jourParJour' });
  derouler('', 1, 1, 0);
  if (get().travelRecap) get().fenetreFermer('recitDeVoyage');
  draineEtapes(get);
}

describe('la Maria Borger', () => {
  const demander = (d100: number): void => {
    approcher('bernhardt');
    get().jouerAction('bernhardt', 'parler');
    dire('cargaison');
    dire(reponsesDuNoeud(get()).find((r) => r.id.startsWith('ouvrir'))!.id);
    draineEtapes(get, 20, () => d100);
  };
  beforeEach(() => {
    lancer(reik);
    partir('ecluse-du-stir', 'r-stir');
    expect(get().scene?.id).toBe(MARIA_BORGER);
  });

  it.each([['pieu', 40], ['soleil', 40], ['bruler', 40], ['fleuve', 40]])('Bernhardt convaincu, la caisse ouverte, le comte finit : %s', (option, points) => {
    const avant = { px: px(), laiton: laiton() };
    demander(1);
    jouer('caisse', 'ouvrir', 1, option);
    expect([flag(REGLEE), laiton() - avant.laiton, px().map((p, i) => p - avant.px[i])]).toEqual([true, 25 * 240, avant.px.map(() => points)]);
  });

  it('frappé dans son cercueil, le comte se bat avec la comtesse ; vaincu, il laisse la prime', () => {
    const avant = px();
    demander(1);
    jouer('caisse', 'ouvrir', 1, 'frapper');
    expect(get().battle?.combatants.filter((c) => campOf(c) === 'ennemis').map((c) => c.creatureId)).toEqual(['graf-orlok', 'vampire']);
    vaincre();
    expect([flag(REGLEE), px().map((p, i) => p - avant[i])]).toEqual([true, avant.map(() => 50)]);
  });

  it('Bernhardt refuse : la caisse reste close, le congé vaut le moindre des gains et le voyage reprend', () => {
    const avant = px();
    demander(99);
    jouer('caisse', 'ouvrir', 1, 'pieu', RESERVEE);
    expect(flag(REGLEE)).toBe(false);
    approcher('bernhardt');
    get().jouerAction('bernhardt', 'parler');
    dire('conge');
    dire('partir');
    draineEtapes(get);
    expect([flag(REGLEE), px().map((p, i) => p - avant[i])]).toEqual([true, avant.map(() => 20)]);
    get().reprendreLeVoyage();
    derouler('', 1, 1, 0);
    expect(get().travelPlan?.kmDone ?? 0).toBeGreaterThan(0);
  });

  it('le comte réveillé la nuit se laisse amuser et le groupe repart ; ennuyé, il attaque', () => {
    const avant = px();
    demander(1);
    jouer('caisse', 'ouvrir', 1, 'attendre');
    expect([flag(REGLEE), get().battle, px().map((p, i) => p - avant[i])]).toEqual([true, null, avant.map(() => 30)]);
  });

  it('le comte ennuyé attaque', () => {
    demander(1);
    jouer('caisse', 'ouvrir', 99, 'attendre');
    expect([flag(REGLEE), get().battle?.combatants.some((c) => c.creatureId === 'graf-orlok')]).toEqual([false, true]);
  });

  it('refusé sans preuve, Bernhardt se laisse encore convaincre par la morsure reconnue ; refusé avec elle, il ne cède plus', () => {
    demander(99);
    for (const action of ['examiner', 'marques']) jouer('hans', action, 1);
    approcher('bernhardt');
    get().jouerAction('bernhardt', 'parler');
    dire('cargaison');
    expect(reponsesDuNoeud(get()).map((r) => r.id)).toEqual(['ouvrir-preuve', 'retour']);
    dire('ouvrir-preuve');
    draineEtapes(get, 20, () => 99);
    approcher('bernhardt');
    get().jouerAction('bernhardt', 'parler');
    dire('cargaison');
    expect(reponsesDuNoeud(get()).map((r) => r.id)).toEqual(['retour']);
  });

  it('les marques d’Hans, reconnues, se disent à Bernhardt', () => {
    jouer('hans', 'marques', 1, undefined, RESERVEE);
    for (const action of ['examiner', 'marques', 'soigner']) jouer('hans', action, 1);
    jouer('karl', 'couchette', 1);
    jouer('caisse', 'sceau', 1);
    approcher('bernhardt');
    get().jouerAction('bernhardt', 'parler');
    dire('marques'); dire('retour'); dire('cargaison');
    expect(reponsesDuNoeud(get()).map((r) => r.id)).toEqual(['ouvrir-preuve', 'retour']);
  });
});

describe('la Couronne Rouge', () => {
  it.each([[1, true], [99, false]])('au premier jour du Reik, deux cavaliers passent sur la berge : à %i, Heidlemann reconnu %s', (d100, reconnu) => {
    lancer(reik);
    jouer('amarres', 'nuit', 1, 'garde', RESERVEE);
    partir('kemperbad', 'r-reik');
    expect(get().scene?.entities.map((e) => e.id)).toContain('cavalier');
    poserLeGroupe(get, banc.setState, { x: 5, y: 8 });
    dire('devisager');
    draineEtapes(get, 10, () => d100);
    expect([flag(COURONNE_ROUGE), get().scene?.entities.some((e) => e.id === 'cavalier'), JSON.stringify(get().journal).includes('Heidlemann')]).toEqual([true, false, reconnu]);
  });

  const auQuai = (option: string): void => {
    lancer(reik);
    banc.setState({ flags: { ...get().flags, [COURONNE_ROUGE]: true } });
    jouer('amarres', 'nuit', 1, option);
  };

  it('la garde montée à quai surprend les deux incendiaires', () => {
    auQuai('garde');
    const avant = px();
    expect(get().battle?.combatants.filter((c) => campOf(c) === 'ennemis').map((c) => c.creatureId)).toEqual(['humain-malfrat', 'humain-malfrat']);
    vaincre();
    expect(px().map((p, i) => p - avant[i])).toEqual(avant.map(() => 10));
  });

  it('le bateau laissé seul perd la moitié de ses Blessures, abîmé ou non', () => {
    auQuai('auberge');
    const { current, max } = get().vessel!.wounds!;
    expect(current).toBe(Math.floor(max / 2));
    lancer(reik);
    banc.setState({ flags: { ...get().flags, [COURONNE_ROUGE]: true }, vessel: { ...get().vessel!, wounds: { current: max - 5, max } } });
    jouer('amarres', 'nuit', 1, 'auberge');
    expect(get().vessel!.wounds!.current).toBe(current - 5);
  });
});

it('l’ail du maraîcher scelle le cercueil du comte, la preuve intacte', () => {
  lancer(reik);
  jouer('tresse-d-ail', 'prendre', 1);
  get().fenetreFermer('butin');
  partir('ecluse-du-stir', 'r-stir');
  const avant = px();
  banc.setState({ flags: { ...get().flags, 'maria-borger-caisse-permise': true } });
  jouer('caisse', 'ouvrir', 1, 'ail');
  expect([flag(REGLEE), px().map((p, i) => p - avant[i])]).toEqual([true, avant.map(() => 50)]);
});

describe('les bandes de Karak Skygg (LRC 093 l.26-61)', () => {
  const TABLE = 'rencontres-dans-karak-skygg';
  const GARDES = Array.from({ length: 6 }, () => 'vermine-de-choc');
  const meute = (esclaves: number) => ['chef-de-meute-du-clan-moulder', ...Array.from({ length: esclaves }, () => 'esclave-skaven')];
  const hostiles = () => (get().battle?.combatants ?? []).filter((c) => campOf(c) === 'ennemis');
  const profils = () => hostiles().map((c) => c.creatureId).sort();
  /** Entre dans la première salle : la table tombe à `face`, chaque Test au d100 `d100`, chaque autre dé au d100 `autre`, l'option `option` prise. */
  const entrer = (face: number, option: string, d100 = 99, autre = d100): void => {
    lancer(karak);
    runFlow(get, banc.setState, get().scene!.triggers[0].flow, undefined, { heroId: get().party[0].id });
    draineEtapes(get, 200, (etape) => (etape.table?.tableId === TABLE ? face : etape.table ? undefined : etape.de ? autre : d100),
      (etape) => (etape.options?.some((o) => o.key === option) ? option : etape.options?.[0]?.key));
  };

  it.each([
    [1, meute(2)], [17, GARDES], [31, meute(5)], [51, ['chef-de-meute-du-clan-moulder', 'chef-de-meute-du-clan-moulder']], [66, ['technomage-lrc']],
    [86, meute(6)], [91, ['guerrier-des-clans', 'guerrier-des-clans', 'guerrier-des-clans']], [96, Array.from({ length: 4 }, () => 'cultiste-du-croc-jaune-lrc')],
  ])('à %i, frappés les premiers, ils sont ce que le livre compte', (face, attendus) => {
    entrer(face, 'combattre');
    expect(profils()).toEqual([...attendus].sort());
  });

  it('chaque garde a trois globes de vent toxique ; le technomage n’a qu’un PA, et un pistolet à 25 au d100, pas au-dessus', () => {
    entrer(17, 'combattre');
    expect(hostiles().map((c) => (c.items ?? []).filter((i) => i.trappingId === 'globe-de-vent-toxique').reduce((n, i) => n + (i.qty ?? 1), 0))).toEqual(GARDES.map(() => 3));
    const arme = (d100: number) => {
      entrer(66, 'combattre', 99, d100);
      const [c] = hostiles();
      return [c.traits?.find((tr) => tr.id === 'armure')?.value, c.traits?.some((tr) => tr.id === 'a-distance' && tr.arg === 'pistolet-a-malepierre')];
    };
    expect([arme(25), arme(26)]).toEqual([[1, true], [1, false]]);
  });

  it('la fuite manquée en cinq Rounds, la bande attaque une fois ; réussie, personne ne suit', () => {
    entrer(17, 'fuir', 95);
    expect(profils()).toEqual(GARDES);
    lancer(karak);
    runFlow(get, banc.setState, get().scene!.triggers[0].flow, undefined, { heroId: get().party[0].id });
    let tests = 0;
    draineEtapes(get, 200, (etape) => (etape.table ? 17 : ++tests > 1 ? 1 : 99), () => 'fuir');
    expect([get().battle, get().pendingCascade]).toEqual([null, null]);
  });

  it('le tonneau lâché inflige 8 Dégâts moins l’Endurance et l’Armure', () => {
    lancer(karak);
    const avant = new Map(get().party.map((h) => [h.id, h.wounds.current]));
    runFlow(get, banc.setState, get().scene!.triggers[0].flow, undefined, { heroId: get().party[0].id });
    draineEtapes(get, 200, (etape) => (etape.table ? 11 : 99));
    for (const h of get().party) {
      const perdues = avant.get(h.id)! - h.wounds.current;
      expect(perdues, h.id).toBeGreaterThan(0);
      expect(perdues, h.id).toBeLessThan(8);
    }
  });

  /** Joue un combat contre les gardes, puis un Round où le bruit tombe à `bruit` et la table à `face`. */
  const renfort = (bruit: number, face: number) => {
    entrer(17, 'combattre');
    const avant = profils();
    const tests: string[] = [];
    get().fenetreValider('debutDuRound');
    franchirLeRound(banc, []);
    draineEtapes(get, 200, (etape) => {
      if (etape.table) return etape.table.tableId === TABLE ? face : undefined;
      if (etape.de) return bruit;
      tests.push(etape.kind);
      return 99;
    }, (etape) => etape.options?.[0]?.key);
    if (get().pendingRoundStart) get().fenetreValider('debutDuRound');
    return { avant, apres: profils(), tests };
  };

  it('le bruit du combat attire la bande tirée au d100 de 15, sans Test, dès le premier Round ; pas au-dessus (LRC 093 l.55)', () => {
    expect(renfort(16, 17).apres).toEqual(GARDES);
    const { avant, apres } = renfort(15, 17);
    expect([avant, apres]).toEqual([GARDES, [...GARDES, ...GARDES]]);
  });

  it('au milieu d’un combat, le tonneau éclate sans aucun Test (LRC 093 l.28)', () => {
    expect(renfort(15, 11).tests).toEqual(renfort(16, 11).tests);
    renfort(15, 11);
    expect(tirees().slice(-1)).toEqual(['skygg-tonneau']);
  });

  it('chaque rangée se joue en renfort, sans refus', () => {
    for (const { min, id } of rangeesDe(TABLE)) {
      renfort(15, min!);
      expect([id, tirees().slice(-1)[0], refusees()]).toEqual([id, id, []]);
      expect(get().pendingCascade).toBeNull();
    }
  });
});
