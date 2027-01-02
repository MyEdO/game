/**
 * L'ÉVÉNEMENT DU BIEN D'UN HÉROS (`evenementDInterlude` d'une sorte d'établissement, MyEdO/game#5482, lot B) : tiré à
 * chaque interlude par le héros qui le tient, où que soit le groupe ; ce que ses rangées laissent au bien, ses marques
 * (durée, attente, interdiction, levée, écart de niveau, compte, rangée rejouée) ; le Test opposé hors combat ; le prix lu
 * au bien ; sa vente et sa perte ; la rangée tirée pour un autre héros ; et ce qu'une rangée change aux Activités. Sorte,
 * table, Activités, carte et héros DÉCLARÉS par la suite. DSLF 059 l.13-35 ; DSLF 060 l.5-55
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, confirmerLeTestDuFlow, pratiquer } from './interlude.testkit';
import { draineCascade, jetSansEffet } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { refusDuChoix } from './choixDeFenetre';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { effectTableDie } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from '../engine/catalogueDu';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import type { CascadeStep } from './pendings/cascade';
import { testOuvert } from './testDeScene.testkit';

const REPAIRE = 'repaire-de-fixture';
const TABLE = 'evenements-de-fixture';
const [TENIR, RACHETER, OUVRIR, METIER] = ['tenir-de-fixture', 'racheter-de-fixture', 'ouvrir-de-fixture', 'metier-de-fixture'];
const RIVAL = 'rival-de-fixture';
const [BOSS, AUTRE, TIERS] = ['boss', 'autre', 'tiers'];
const VILLE = lieuDeTest('ville');
const CAMPAGNE = lieuDeTest('campagne');
const BIEN = etablissementDeTest('repaire-du-boss');
const COUTS = [100, 200, 300];
const BOURSE = 30000;
const source = { book: 'deft-steps-light-fingers', page: 60 };
const sorte = { id: REPAIRE };
const RIEN = { kind: 'sequence', etapes: [] };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: liste } });
const bien = (plus: object = {}) => ({ kind: 'etablissements', sortes: [REPAIRE], min: 1, duHeros: true, ...plus });
const marque = (id: string) => bien({ marque: { id } });
const marquer = (id: string, compte?: number | 'dr') => ({ op: 'marquer', sorte, marque: id, ...(compte === undefined ? {} : { compte }) });
const activite = (id: string, plus: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, refus: { texte: `Refus ${id}` }, ...plus });
const TEST = { skill: { id: 'commandement' }, difficulty: 'intermediaire' };

/** Les rangées de la table de la suite, chacune par son nom : ses ops, sa conséquence. */
const RANGEES = {
  calme: [],
  interlude: [marquer('interlude')],
  suivant: [marquer('suivant')],
  aventures: [marquer('aventures')],
  levable: [marquer('levable')],
  compte: [marquer('compte', 2)],
  petit: [marquer('petit')],
  petitPourUne: [marquer('petit-pour-une')],
  demarque: [{ op: 'demarquer', sorte, marques: ['compte', 'levable'] }],
  dissous: [{ op: 'niveauPerdu', sorte, tous: true }],
  vendu: [{ op: 'entrepriseRachetee', fois: 2, sorte }],
  relance: [{ op: 'tirageCommun', table: { id: TABLE }, target: 'heros' }],
  autrui: [{ op: 'tirageCommun', table: { id: TABLE }, target: 'autreHeros' }],
  evenementDAutrui: [{ op: 'tirageCommun', target: 'autreHeros' }],
  activiteEnMoins: [{ op: 'activitesDIntermede', delta: -1 }],
  aide: [{ op: 'modificateurDActivite', mod: 10, dr: 1 }],
  aideUneFois: [{ op: 'modificateurDActivite', activites: [METIER], mod: 10, once: true }],
  horsClasse: [{ op: 'modificateurDActivite', sansMalusDeClasse: true, once: true }],
  amende: { kind: 'choix', invite: 'Payer ?', options: [{ id: 'oui', label: 'Oui', price: { montant: { deLEntreprise: { base: 'dernierCout', pct: 10, sorte } }, payeur: 'heros' }, flow: RIEN }, { id: 'non', label: 'Non', flow: ops({ op: 'activitesDIntermede', delta: -1 }) }] },
  guerre: { kind: 'sequence', etapes: [
    ops(marquer('guerre')),
    { kind: 'test', test: { skill: { id: 'intimidation' }, difficulty: 'intermediaire', difficultyBy: [{ when: marque('levable'), difficulty: 'difficile' }], opposed: {
      attacker: 'force', attackerSkill: { id: 'intimidation' }, adversaire: { id: RIVAL }, modificateurs: [{ when: marque('compte'), mod: 10, label: 'Rival averti' }] },
      drAjoutes: [{ dr: 1, label: 'Repaire' }, { when: bien({ niveau: 3 }), dr: 2, label: 'Grand repaire' }] },
    reussite: ops(marquer('gagne', 'dr')), echec: ops(marquer('perdu', 'dr')) },
  ] },
} satisfies Record<string, object>;
type Rangee = keyof typeof RANGEES;
const NOMS = Object.keys(RANGEES) as Rangee[];
const de = (r: Rangee) => NOMS.indexOf(r) + 1;

const CATALOGUE = catalogueAvec({
  'creatures.json': [{ id: RIVAL, type: 'creatures', label: 'Rival', source, char: { M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 50, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [] } as never],
  'tables.json': [{ id: TABLE, type: 'tables', kind: 'tiree', label: 'Table de fixture', source, die: { n: 1, sides: NOMS.length }, stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
    entries: NOMS.map((nom) => ({ id: `rangee-${nom}`, min: de(nom), max: de(nom), label: nom, ...(Array.isArray(RANGEES[nom]) ? { ops: RANGEES[nom] } : { ops: [], consequence: RANGEES[nom] }) })) } as never],
  'lieux-services.json': [{ id: REPAIRE, type: 'lieux-services', label: 'Repaire', icon: 'objet/dague', source,
    niveaux: COUTS.map((brass) => ({ price: { montant: { brass }, payeur: 'heros' }, source })), bienDeHeros: true, entretien: [TENIR], evenementDInterlude: { table: { id: TABLE } },
    marques: [
      { id: 'interlude', label: 'Interlude', duration: { borne: 'cloture', n: 1 }, interdit: [TENIR] },
      { id: 'suivant', label: 'Suivant', duration: { borne: 'cloture', n: 1 }, desLInterludeSuivant: true, interdit: [TENIR] },
      { id: 'aventures', label: 'Aventures', duration: { borne: 'aventure', n: 2 } },
      { id: 'levable', label: 'Levable', interdit: [TENIR], leveePar: [METIER] },
      { id: 'compte', label: 'Compte' },
      { id: 'petit', label: 'Petit', niveau: { ecart: -1 } },
      { id: 'petit-pour-une', label: 'Petit pour une', niveau: { ecart: -1, pour: [TENIR] } },
      { id: 'guerre', label: 'Guerre', suite: 'rangee-guerre' },
      { id: 'gagne', label: 'Gagné' }, { id: 'perdu', label: 'Perdu' },
    ] } as never],
  'activities.json': [
    activite(TENIR, { when: bien(), flow: ops({ op: 'money', montant: { brass: 1 } }) }),
    activite(RACHETER, { when: marque('compte'), price: { montant: { deLEntreprise: { base: 'cout', pct: 50, sorte } }, payeur: 'heros' }, flow: ops({ op: 'demarquer', sorte, marques: ['compte'] }) }),
    activite(OUVRIR, { when: bien({ niveau: 2, pour: { id: TENIR } }), flow: RIEN }),
    activite(METIER, { flow: { kind: 'test', test: { ...TEST, difficultyBy: [{ when: { kind: 'not', of: { kind: 'classeDeCarriere', classes: ['roublards'] } }, crans: -1 }] }, reussite: RIEN, echec: RIEN } }),
  ] as never,
}); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const heros = (id: string) => withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe' }), fromBrass(BOURSE), idsDeTest);

interface Monte { rangee?: Rangee; puis?: number; niveau?: number; marques?: object[]; dernierCout?: number; ici?: typeof VILLE; groupe?: string[]; choix?: 'oui' | 'non'; test?: number; mort?: boolean; genre?: string }

/** Un interlude s'ouvre : l'Événement de chaque héros est tiré sans effet, celui du repaire tombe sur `rangee`, tout autre
 *  dé sur `puis`, les choix tranchés par `choix`, les Tests au dé `test`. Rend les étapes jouées. */
function ouvrir(banc: Banc, { rangee = 'calme', puis = 1, choix, test }: Monte = {}): CascadeStep[] {
  const jouees: CascadeStep[] = [];
  let tiree = false;
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(3);
  draineCascade(banc.getState, 200, (e) => {
    jouees.push(e);
    if (e.table && !e.table.result && e.table.tableId === TABLE && !tiree) { tiree = true; return de(rangee); }
    if (e.table && !e.table.result && e.table.tableId !== TABLE) return jetSansEffet(e.table.tableId);
    return e.table || e.de ? puis : test;
  }, (e) => { jouees.push(e); return choix; });
  return jouees;
}
/** Le Boss, d'autres héros et un repaire de niveau `niveau` au Boss en ville, le groupe au lieu `ici`, un interlude ouvert. */
function monter(m: Monte = {}): { banc: Banc; etapes: CascadeStep[] } {
  const { niveau = 2, marques, dernierCout, ici = VILLE, groupe = [BOSS, AUTRE], mort, genre = REPAIRE } = m;
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: groupe.map(heros).map((h) => (mort && h.id === BOSS ? { ...h, dead: true } : h)) } });
  const lieu = (id: typeof VILLE) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [], places: [
      { ...lieu(VILLE), services: [{ id: BIEN, kind: { id: genre }, niveau, ...(marques ? { marques } : {}), ...(dernierCout ? { dernierCout } : {}) }] }, lieu(CAMPAGNE),
    ] } as never,
    tenants: { [cleDuNoeud({ lieu: VILLE, etablissement: BIEN })]: { heros: { id: BOSS } } } as never,
    ...avecLaPosition(s, { lieu: ici }),
  }));
  return { banc, etapes: ouvrir(banc, m) };
}
const service = (banc: Banc) => banc.getState().worldMap!.places.flatMap((p) => p.services ?? [])[0];
const marques = (banc: Banc) => (service(banc)?.marques ?? []).map((m) => [m.id, m.compte ?? m.reste]);
const bourse = (banc: Banc, id = BOSS) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
const reste = (banc: Banc, id = BOSS) => banc.getState().interlude!.perHero[id].left;
const refus = (banc: Banc, a: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', a, BOSS);
const tirages = (etapes: CascadeStep[]) => etapes.filter((e) => e.kind === 'evenementDuBien').map((e) => e.actorId);
const cibleDuMetier = (banc: Banc) => {
  pratiquer(banc.getState, BOSS, METIER);
  const { target, difficulty } = testOuvert(banc.getState())!;
  return { target, difficulty };
};

beforeEach(() => resetSceneRegistry());

describe('son tirage', () => {
  it.each([['dans sa ville', {}, [BOSS]], ['loin d’elle', { ici: CAMPAGNE }, [BOSS]], ['son tenant mort', { mort: true }, []]] as const)('%s', (_, m, attendu) => {
    expect(tirages(monter(m).etapes)).toEqual(attendu);
  });

  it('un par interlude, après l’Événement de son héros et avant celui du héros suivant', () => {
    const { banc, etapes } = monter();
    const genres = [...new Set(etapes)].filter((e) => e.kind === 'evenementDuBien' || e.kind === 'evenementDInterlude').map((e) => [e.kind, e.actorId]);
    expect(genres).toEqual([['evenementDInterlude', BOSS], ['evenementDuBien', BOSS], ['evenementDInterlude', AUTRE]]);
    expect(banc.getState().interlude!.bienEnJeu).toBeUndefined();
  });

  it('sa rangée vise le bien même loin de sa ville', () => {
    expect(marques(monter({ rangee: 'compte', ici: CAMPAGNE }).banc)).toEqual([['compte', 2]]);
  });

  it('une marque à `suite` rejoue sa rangée à la place du tirage', () => {
    const { banc } = monter({ rangee: 'compte', marques: [{ id: 'guerre' }], test: 1 });
    expect(marques(banc).map(([id]) => id)).toEqual(['guerre', 'gagne']);
  });
});

describe('ses marques', () => {
  /** Les marques après chacun des moments d'une vie d'aventure : l'interlude, sa clôture, l'ouverture du suivant, sa clôture. */
  const vie = (rangee: Rangee) => {
    const { banc } = monter({ rangee, niveau: 3 });
    const moments = [marques(banc)];
    clore(banc);
    moments.push(marques(banc));
    ouvrir(banc);
    moments.push(marques(banc));
    clore(banc);
    moments.push(marques(banc));
    return moments.map((ms) => ms.map(([, n]) => n));
  };
  it.each([
    ['interlude', [[1], [], [], []]],
    ['suivant', [[1], [1], [1], []]],
    ['aventures', [[2], [2], [1], [1]]],
    ['compte', [[2], [2], [2], [2]]],
  ] as const)('la durée de « %s »', (rangee, attendu) => {
    expect(vie(rangee)).toEqual(attendu);
  });

  it('un compte s’accroît, une levée ne touche que les marques nommées', () => {
    expect(marques(monter({ rangee: 'compte', marques: [{ id: 'compte', compte: 5 }] }).banc)).toEqual([['compte', 7]]);
    expect(marques(monter({ rangee: 'demarque', marques: [{ id: 'compte', compte: 5 }, { id: 'petit' }] }).banc)).toEqual([['petit', undefined]]);
  });

  it('elle interdit ses Activités dans sa ville, l’attente passée', () => {
    expect([refus(monter({ rangee: 'interlude' }).banc, TENIR), refus(monter({ rangee: 'suivant' }).banc, TENIR), refus(monter({ rangee: 'compte' }).banc, TENIR)])
      .toEqual([expect.objectContaining({ motif: 'marqueQuiInterdit' }), null, null]);
  });

  it('une Activité qui la lève rouvre celles qu’elle interdit', () => {
    const { banc } = monter({ rangee: 'levable' });
    pratiquer(banc.getState, BOSS, METIER);
    confirmerLeTestDuFlow(banc, false, -1);
    draineCascade(banc.getState);
    expect([marques(banc), refus(banc, TENIR)]).toEqual([[], null]);
  });

  it('elle abaisse le niveau, pour toute Activité ou pour les siennes, jamais sous 1', () => {
    const ouvert = (m: Monte) => refus(monter(m).banc, OUVRIR) === null;
    expect([ouvert({}), ouvert({ rangee: 'petit' }), ouvert({ rangee: 'petitPourUne' }), ouvert({ rangee: 'petitPourUne', niveau: 3 })]).toEqual([true, false, false, true]);
    expect(refus(monter({ rangee: 'petit', niveau: 1 }).banc, TENIR)).toBeNull();
  });
});

describe('ce qu’il coûte et ce qu’il rapporte', () => {
  it.each([['oui', BOURSE - 20, 3], ['non', BOURSE, 2]] as const)('10 %% du dernier coût, sinon une Activité (choix, bourse, reste) : %s, %i, %i', (choix, sous, activites) => {
    const { banc } = monter({ rangee: 'amende', dernierCout: 200, choix });
    expect([bourse(banc), reste(banc)]).toEqual([sous, activites]);
  });

  it('une Activité au prix lu sur le bien se paie, et se refuse à qui ne le peut', () => {
    const { banc } = monter({ rangee: 'compte' });
    pratiquer(banc.getState, BOSS, RACHETER);
    expect([bourse(banc), marques(banc)]).toEqual([BOURSE - COUTS[1] / 2, []]);
    const pauvre = monter({ rangee: 'compte' }).banc;
    pauvre.setState((s) => ({ party: s.party.map((h) => withBourseMoney(h, fromBrass(COUTS[1] / 2 - 1), idsDeTest)) }));
    expect(refus(pauvre, RACHETER)).toMatchObject({ motif: 'bourseInsuffisante' });
  });

  it('vendu, il rend le double du dernier coût ; dissous, rien', () => {
    const [vendu, dissous] = [monter({ rangee: 'vendu', dernierCout: 200 }).banc, monter({ rangee: 'dissous', niveau: 3 }).banc];
    expect([service(vendu), bourse(vendu), service(dissous), bourse(dissous)]).toEqual([undefined, BOURSE + 400, undefined, BOURSE]);
  });
});

describe('le Test opposé hors combat', () => {
  const oppose = (m: Monte) => {
    const { banc, etapes } = monter({ rangee: 'guerre', ...m });
    const etape = etapes.find((e) => e.kind === 'testOppose')!;
    return { banc, etape, rival: etape.meta!.opposed as { aT: { sl: number; target: number }; bonusSL?: number } };
  };
  it('la fiche de l’adversaire jette, et la branche joue le DR net', () => {
    const { banc, etape, rival } = oppose({ test: 1 });
    const sien = Math.floor(etape.target! / 10) + rival.bonusSL!;
    expect([rival.aT.target, rival.bonusSL]).toEqual([50, 1]);
    expect(marques(banc)).toEqual([['guerre', undefined], ['gagne', sien - rival.aT.sl]]);
  });

  it('raté, l’autre camp marque le DR net', () => {
    const { banc, etape, rival } = oppose({ test: 95 });
    const sien = Math.floor(etape.target! / 10) - 9 + rival.bonusSL!;
    expect(marques(banc)).toEqual([['guerre', undefined], ['perdu', rival.aT.sl - sien]]);
  });

  it.each([[1, 1], [95, -1]])('la guerre ouverte des gangs (`crime-guerre-ouverte`) marque l’écart des DR, gagnée ou perdue : dé %i', (test, sens) => {
    const { banc, etapes } = monter({ genre: 'gang', marques: [{ id: 'guerre' }], test });
    const etape = etapes.find((e) => e.kind === 'testOppose')!;
    const { aT, bonusSL } = etape.meta!.opposed as { aT: { sl: number }; bonusSL: number };
    const sien = evaluateTest(test, cibleDuTest(etape.target!)).sl + bonusSL;
    expect(Math.sign(sien - aT.sl)).toBe(sens);
    expect(marques(banc).filter(([id]) => id !== 'guerre')).toEqual([[expect.any(String), Math.abs(sien - aT.sl)]]);
  });

  it('ses conditions changent la Difficulté du jeteur, la cible de l’adversaire et les DR ajoutés', () => {
    const { etape, rival } = oppose({ test: 1, niveau: 3, marques: [{ id: 'levable' }, { id: 'compte' }] });
    expect([etape.difficulty, rival.aT.target, rival.bonusSL]).toEqual(['difficile', 60, 3]);
  });
});

describe('ses renvois', () => {
  it('relancé pour le même héros, la rangée tirée vise le bien', () => {
    expect(marques(monter({ rangee: 'relance', puis: de('compte') }).banc)).toEqual([['compte', 2]]);
  });

  /** Les dés du monde tombés en cours d'interlude, sans la rangée du bien. */
  const des = (m: Monte) => [...new Set(monter(m).etapes)].flatMap((e) => (e.kind !== 'operationsDuMondeDe' ? [] : e.table ? (e.table.result ? [] : [effectTableDie(e.table.tableId, CATALOGUE)]) : [e.de!.spec]));
  it('joué pour un autre héros, un dé le désigne quand ils sont plusieurs ; seul, rien', () => {
    const { banc } = monter({ rangee: 'autrui', puis: de('activiteEnMoins') });
    expect([reste(banc), reste(banc, AUTRE)]).toEqual([3, 2]);
    const DE_DE_LA_TABLE = { n: 1, sides: NOMS.length };
    expect(des({ rangee: 'autrui' })).toEqual([DE_DE_LA_TABLE]);
    expect(des({ rangee: 'autrui', groupe: [BOSS, AUTRE, TIERS] })).toEqual([{ n: 1, sides: 2 }, DE_DE_LA_TABLE]);
    expect(des({ rangee: 'autrui', groupe: [BOSS] })).toEqual([]);
  });

  it('sans table, celle des Événements de l’autre héros', () => {
    const { banc, etapes } = monter({ rangee: 'calme' });
    const sienne = etapes.find((e) => e.kind === 'evenementDInterlude' && e.actorId === AUTRE)!.table!.tableId;
    expect(des({ rangee: 'evenementDAutrui' })).toEqual([effectTableDie(sienne, catalogueDu(banc.getState()))]);
  });
});

describe('la sauvegarde', () => {
  type Lue = { data: { worldMap: { places: { services?: Record<string, unknown>[] }[] }; interlude: Record<string, unknown> } };
  const relue = (faute: (repaire: Record<string, unknown>, interlude: Record<string, unknown>) => void) => {
    const { banc } = monter({ rangee: 'compte', dernierCout: 200 });
    const save = JSON.parse(sauverLeBanc(banc)) as Lue;
    faute(save.data.worldMap.places.flatMap((p) => p.services ?? [])[0], save.data.interlude);
    return lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
  };
  it('garde les marques, le dernier coût et le tirage fait', () => {
    const garde: unknown[] = [];
    expect(relue((r, i) => garde.push(r.marques, r.dernierCout, i.biensTires))).toEqual(expect.any(Object));
    expect(garde).toEqual([[{ id: 'compte', compte: 2 }], 200, [cleDuNoeud({ lieu: VILLE, etablissement: BIEN })]]);
  });
  it.each<[string, Parameters<typeof relue>[0]]>([
    ['une marque que sa sorte ne déclare pas', (r) => { r.marques = [{ id: 'inconnue' }]; }],
    ['un compte nul', (r) => { r.marques = [{ id: 'compte', compte: 0 }]; }],
    ['un dernier coût négatif', (r) => { r.dernierCout = -1; }],
    ['un bien en jeu sans lieu', (_, i) => { i.bienEnJeu = {}; }],
  ])('refuse %s', (_, faute) => {
    expect(relue(faute)).toBe('sceneInvalide');
  });
});

describe('ce qu’il change aux Activités du héros', () => {
  it('un modificateur sans Activité nommée vaut pour toutes, jusqu’à la clôture', () => {
    const [nu, aide] = [cibleDuMetier(monter().banc), cibleDuMetier(monter({ rangee: 'aide' }).banc)];
    expect(aide.target! - nu.target!).toBe(10);
  });

  it('un modificateur d’une fois ne sert qu’à la première', () => {
    const { banc } = monter({ rangee: 'aideUneFois' });
    const premiere = cibleDuMetier(banc);
    confirmerLeTestDuFlow(banc, true, 1);
    draineCascade(banc.getState);
    expect(premiere.target! - cibleDuMetier(banc).target!).toBe(10);
  });

  it('le malus de Classe se lève une fois', () => {
    const { banc } = monter({ rangee: 'horsClasse' });
    const premiere = cibleDuMetier(banc);
    confirmerLeTestDuFlow(banc, true, 1);
    draineCascade(banc.getState);
    expect([premiere.difficulty, cibleDuMetier(banc).difficulty]).toEqual(['intermediaire', 'complexe']);
  });
});
