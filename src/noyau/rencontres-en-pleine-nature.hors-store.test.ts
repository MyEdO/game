/**
 * LES TABLES DE LA PLEINE NATURE DU LIVRE, jouées par un groupe en chemin hors des routes (MyEdO/game#5701) : le dé du jour, la
 * table du terrain dessiné, la rangée tirée et ses effets, jusqu'aux sites où elle mène. DSLF 113 l.5-57 ; DSLF 114 l.7-75
 */
import { finishCombatEnd } from './combat/victoire';
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, naitreDOffice, renonceApres, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { BETE_DE_FIXTURE, livreDeLaBete } from './betesDeFixture.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { applyRecoveryDay } from '../engine/rest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { campaignStart, MINUTES_PER_DAY } from '../engine/clock';
import { contractDisease } from '../engine/disease';
import { stacks } from '../engine/pionsDEtat';
import { setCadence } from '../engine/cadence';
import type { CharKey, Combatant } from '../engine/types';
import { spawnEnemy } from './monde/spawn';
import { bourseDeLaCotisation } from './bourseFlow';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { garderPourLaVictoire } from './travelFlow';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { sourceDeLaGraine } from './rollSeam';
import type { CascadeStep } from './pendings/cascade';
import { jeterAuRound, poserLeDR, testEtendu } from './testEtendu.testkit';
import type { Possession } from '../engine/possession';
import { type Scene } from './monde/scene';
import { carteEcrite, type WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const TERRAINS = { 'rencontres-en-pays-decouvert': 'prairie', 'rencontres-en-montagne': 'montagne', 'rencontres-en-foret-profonde': 'foret', 'rencontres-en-marais': 'marais' } as const;
type TableDuLivre = keyof typeof TERRAINS;
const maison = { maison: 'Banc de la pleine nature.' };
/** Les Rounds au bout desquels le groupe renonce à ce qui lui résiste. */
const ESSAIS = 10;

let banc: Banc;
let cat: Catalogue;
beforeEach(() => {
  setCadence('manuel');
  seule = undefined;
  sansMetal = false;
  peuples = [];
  experts = false;
  embusquee = true;
  cat = catalogueAvec(livreDeLaBete(), { regles: { 'voyage-en-pleine-nature': true, 'voyage-etapes': false } });
  banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
});
const get = () => banc.getState();

const scene = (id: string, champs: Partial<Scene> = {}): Scene => ({ ...emptyScene(id, 24, 16), id, label: id, ...champs });
const carte = (milieu: string): WorldMap => carteEcrite({
  id: 'c', label: 'c',
  places: ['pa', 'pb'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id: `scene-${id}` } })),
  routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 200, modes: ['pied'], horsPiste: true, perilDie: 8, ...(embusquee ? { ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' } } : {}) }],
  decor: { poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: maison },
} as never);
/** Deux héros sans Compétence, un objet chacun, et une bête de somme. */
const groupe = (objet: string) => ['h', 'k'].map((id, i) => combattantDeTest({ id, camp: 'groupe', label: id.toUpperCase(), ...(peuples[i] ? { groups: [peuples[i]] } : {}), ...(experts ? { skills: [{ id: 'crochetage', characteristic: 'dexterite', advances: 10 }, { id: 'natation', characteristic: 'force', advances: 10 }, { id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 }] } : {}), items: [{ ...itemFromTrappingById(objet, idsDeTest)!, uid: `objet-${id}` }] }));
const bete = { uid: 'mule', ownerId: 'h', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never as Possession;

/** Le Groupe de chaque héros, dans l'ordre. */
let peuples: string[] = [];
/** La route tient-elle une rencontre d'embuscade ? */
let embusquee = true;
/** Les héros savent-ils crocheter, nager et soigner les bêtes ? */
let experts = false;
/** Le groupe n'a-t-il que des objets sans métal ? */
let sansMetal = false;
/** La bête du jour, celle du banc sans elle. */
let seule: Possession | undefined;
/** Un jour de marche sur le terrain de la table `table`, dont le dé du jour tombe à `duJour` et la table à `rangeeDuJour` ; chaque
 *  dé du monde à la suite de `nus`, ceux des `tables` nommées à leur suite, chaque Test au d100 `d100` (par héros s'il en est
 *  une liste), chaque choix à la première des `cle` qu'il offre, ou à celle qu'elle rend, jusqu'à l'étape
 *  qu'`arret` retient, ce qui résiste à `ESSAIS` Rounds abandonné. Rend les tables tirées. */
function jouerLeJour(table: TableDuLivre, rangeeDuJour: number, { duJour = 8, d100 = 100, cle = 'non', nus = [], tables = {}, arret = () => false }: { duJour?: number; d100?: number | Record<string, number>; cle?: string | string[] | ChoisitCle; nus?: number[]; tables?: Record<string, number | number[]>; arret?: (etape: CascadeStep) => boolean } = {}) {
  banc.setState({ party: groupe(sansMetal ? 'baton-de-combat' : 'dague'), possessions: [], gameTime: campaignStart(), travelPlan: null, pendingCascade: null, journal: [] });
  get().chargerLeProjet({
    scenes: [scene('scene-pa'), scene('scene-pb'), scene('plateau', { entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] } as never)],
    entryId: 'scene-pa', worldMap: carte(TERRAINS[table]), projet: null,
  });
  banc.setState({ gameTime: campaignStart(), possessions: [structuredClone(seule ?? bete)] });
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  const tirees: string[] = [];
  const aPoser = [...nus];
  const desTables = new Map(Object.entries(tables).map(([id, n]) => [id, [n].flat()]));
  const poser: PoseDe = (etape, rangee) => {
    if (etape.de) return aPoser.shift();
    const id = etape.table?.tableId;
    if (id === undefined) return etape.participants || etape.target != null ? typeof d100 === 'number' ? d100 : d100[rangee?.id ?? ''] : undefined;
    if (!etape.table!.result) tirees.push(id);
    return id.startsWith('rencontre-en-pleine-nature') ? duJour : id === table ? rangeeDuJour : desTables.has(id) ? desTables.get(id)!.shift() : aPoser.shift();
  };
  const enCours = () => get().pendingCascade?.participants[get().pendingCascade!.cursor];
  const choisir: ChoisitCle = typeof cle === 'function' ? cle : (etape) => [cle].flat().find((c) => etape.options?.some((o) => o.key === c));
  for (let i = 0; i < 400 && enCours() && !arret(enCours()!); i++) if (!renonceApres(get, ESSAIS)) avanceEtapeCascade(get, poser, choisir);
  return tirees;
}
/** Les rangées tirées, dans l'ordre du journal. */
const rangees = () => get().journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'effectTableRows' ? [e.cible.id] : []));
/** Les adversaires du combat que la rencontre du jour ouvre. */
const bandeAuCombat = (): Combatant[] => {
  get().fenetreFermer('recitDeVoyage');
  naitreDOffice(get);
  return get().battle!.combatants.filter((c) => c.camp !== 'groupe');
};
const traitDe = (c: Combatant, id: string) => c.traits?.find((x) => x.id === id);
const derniere = <T>(liste: readonly T[]): T | undefined => liste[liste.length - 1];
const refusees = () => get().journal.filter((e) => e.sorte === 'refus' || e.sorte === 'sansObjet');

describe('le dé du jour en pleine nature — DSLF 113 l.5', () => {
  it.each(Object.keys(TERRAINS) as TableDuLivre[])('à 8, la table du terrain (%s) ; à 7, rien', (table) => {
    expect(jouerLeJour(table, 6).filter((t) => t in TERRAINS)).toEqual([table]);
    expect(jouerLeJour(table, 6, { duJour: 7 }).filter((t) => t in TERRAINS)).toEqual([]);
  });

  it.each(['rencontres-en-montagne', 'rencontres-en-foret-profonde', 'rencontres-en-marais'] as const)('de 1 à 5, %s renvoie à la table du pays découvert, tirée à sa fenêtre', (table) => {
    for (const n of [1, 5]) {
      expect(jouerLeJour(table, n, { nus: [8] }).slice(1)).toEqual([table, 'rencontres-en-pays-decouvert']);
      expect(rangees().slice(1)).toEqual(['nature-source']);
    }
  });
});

describe('chaque rangée se joue en chemin, à chaque choix, sans refus', () => {
  const toutes = (Object.keys(TERRAINS) as TableDuLivre[]).flatMap((table) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n > 5 || table === 'rencontres-en-pays-decouvert').map((n) => [table, n] as const));
  it.each(toutes)('%s, %i', (table, n) => {
    for (const cle of ['oui', 'non']) for (const d100 of [1, 99]) {
      expect(jouerLeJour(table, n, { cle, d100 })).toContain(table);
      expect(refusees(), `${cle}, d100 ${d100}`).toEqual([]);
    }
  });
});

describe('les effets du livre', () => {
  const PAYS = 'rencontres-en-pays-decouvert';
  const nuitsHantees = (h: Combatant) => !!h.activeEffects?.some((e) => e.passive?.some((op) => op.op === 'etatTenace' && op.jusquAuJourDeRepos));

  const duBestiaire = (ref: string) => spawnEnemy({ ref }, ref, undefined, sourceDeLaGraine, undefined, cat);

  it('Voie barrée : le détour fait perdre deux jours (l.18)', () => {
    jouerLeJour(PAYS, 2);
    const [sans, km] = [get().gameTime, get().travelPlan!.kmDone];
    jouerLeJour(PAYS, 1);
    expect([(get().gameTime - sans) / 1440, get().travelPlan!.kmDone]).toEqual([2, km]);
  });

  it('Animal souffrant : la bête contracte une Blessure Purulente, et meurt d’une seconde (l.22)', () => {
    jouerLeJour(PAYS, 5);
    const [mule] = get().possessions;
    expect(mule.nature === 'bete' && mule.corps?.diseases?.map((d) => d.id)).toEqual(['blessure-purulente']);
    seule = mule;
    jouerLeJour(PAYS, 5);
    expect(get().possessions[0]).toMatchObject({ uid: 'mule', destroyed: true });
  });

  it('Animal souffrant : guérie, la bête meurt encore au second tirage ; malade d’ailleurs, elle survit au premier (l.22)', () => {
    const maladies = () => { const [p] = get().possessions; return p.nature === 'bete' ? p.corps?.diseases?.map((d) => d.id) ?? [] : []; };
    jouerLeJour(PAYS, 5);
    banc.setState({ travelPlan: null });
    for (let pas = 0; pas < 400 && maladies().length; pas++) {
      if (get().pendingCascade) avanceEtapeCascade(get, (etape) => (etape.participants || etape.target != null ? 5 : 1));
      else get().avancerLeTemps(MINUTES_PER_DAY);
    }
    expect([maladies(), !!get().possessions[0].destroyed]).toEqual([[], false]);
    [seule] = get().possessions;
    jouerLeJour(PAYS, 5);
    expect(get().possessions[0]).toMatchObject({ uid: 'mule', destroyed: true });
    seule = { ...bete, corps: { diseases: [contractDisease('blessure-purulente', {}, cat)!] } } as never as Possession;
    jouerLeJour(PAYS, 5);
    expect([maladies(), !!get().possessions[0].destroyed]).toEqual([['blessure-purulente'], false]);
  });

  it.each([[5, 5], [5, 100], [100, 5]])('Animal souffrant : des Tests à %i puis %i, la seconde fois la bête meurt (l.22)', (premier, second) => {
    experts = true;
    jouerLeJour(PAYS, 5, { d100: premier });
    const [mule] = get().possessions;
    expect([mule.nature === 'bete' ? mule.corps?.diseases?.length ?? 0 : undefined, !!mule.destroyed]).toEqual([premier === 5 ? 0 : 1, false]);
    seule = mule;
    jouerLeJour(PAYS, 5, { d100: second });
    expect(get().possessions[0]).toMatchObject({ uid: 'mule', destroyed: true });
  });

  it('Objet usé : le métal devient Bâclé (l.23)', () => {
    jouerLeJour(PAYS, 6);
    const qualites = get().party.map((h) => h.items!.find((i) => i.trappingId === 'dague')?.qualities.some((q) => q.id === 'bacle'));
    expect(qualites.filter(Boolean)).toHaveLength(1);
  });

  it('Objet usé : sans métal, il est perdu (l.23)', () => {
    sansMetal = true;
    jouerLeJour(PAYS, 6);
    expect(get().party.flatMap((h) => h.items ?? [])).toHaveLength(1);
  });

  it('Mal des montagnes : chacun le contracte, hors le Nain et l’Ogre (l.33)', () => {
    peuples = ['nain'];
    jouerLeJour('rencontres-en-montagne', 6);
    expect(get().party.map((h) => h.diseases?.map((d) => d.id) ?? [])).toEqual([[], ['mal-des-montagnes']]);
    peuples = ['ogre', 'nain'];
    jouerLeJour('rencontres-en-montagne', 6);
    expect(get().party.flatMap((h) => h.diseases ?? [])).toEqual([]);
  });

  it('Blizzard : le temps du jour suivant est imposé (l.35)', () => {
    jouerLeJour('rencontres-en-montagne', 8);
    expect(JSON.stringify(get().travelPlan)).toContain('blizzard');
  });

  it('Esprits malins : chacun est Exténué jusqu’à son jour de repos (l.45)', () => {
    jouerLeJour('rencontres-en-foret-profonde', 8);
    for (const h of get().party) {
      expect(stacks(h, 'extenue')).toBeGreaterThan(0);
      expect(nuitsHantees(h)).toBe(true);
    }
    const [h] = structuredClone(get().party);
    applyRecoveryDay(h, null, [], cat);
    expect([stacks(h, 'extenue'), nuitsHantees(h)], 'une nuit n’y suffit pas').toEqual([1, true]);
    applyRecoveryDay(h, null, [], cat, { journeesDeRepos: 1 });
    expect([stacks(h, 'extenue'), nuitsHantees(h)], 'un jour de repos le délivre').toEqual([0, false]);
  });

  it('Fièvre des marais : chacun manque la Contraction et la contracte (l.53)', () => {
    jouerLeJour('rencontres-en-marais', 6);
    for (const h of get().party) expect(h.diseases?.map((d) => d.id)).toContain('fievre-des-marais');
  });

  it('Vase mouvante : chacun son Test étendu de 15 DR, seul ; la Maladresse coûte une Blessure et remet le compte à zéro (l.54)', () => {
    const suite: [string, number][] = [];
    const des = [1, 1, 100];
    jouerLeJour('rencontres-en-marais', 7, { cle: 'oui', arret: (etape) => !!etape.meta?.testEtendu });
    const pleines = get().party.map((h) => h.wounds.current);
    for (let round = testEtendu(get()); round; round = testEtendu(get())) {
      expect(round.rangees.map((r) => r.id), 'nul ne l’aide').toEqual([round.actorId]);
      suite.push([round.actorId, round.total]);
      if (des.length) jeterAuRound(banc, des.shift());
      else poserLeDR(banc, 15);
      get().jetValider('cascade');
      if (suite.length > 20) break;
    }
    expect(suite.map(([id]) => id)).toEqual(['h', 'h', 'h', 'h', 'k']);
    expect(suite.map(([, total]) => total > 0)).toEqual([false, true, true, false, false]);
    expect(get().party.map((h, i) => pleines[i] - h.wounds.current)).toEqual([1, 0]);
  });

  it('Air vicié : deux Tests de Résistance ratés font boire deux verres d’air, dissipés en dix minutes sans gueule de bois (l.55)', () => {
    jouerLeJour('rencontres-en-marais', 8);
    const faits = get().journal.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []));
    for (const h of get().party) {
      const siens = faits.flatMap((f) => ('cible' in f && f.cible === h.id ? [f.genre === 'ivresse' && 'total' in f ? ['bu', f.total] : [f.genre, 'valeur' in f ? f.valeur : undefined]] : []));
      expect(siens, h.id).toEqual([['bu', 1], ['bu', 2], ['effet', -1]]); // dissipée avant le soir
      expect(h.activeEffects?.filter((e) => e.duration?.scale === 'clock') ?? [], h.id).toEqual([]);
    }
  });

  it('Ennemis : la bande du terrain interrompt la marche (l.27)', () => {
    jouerLeJour(PAYS, 10, { nus: [1] });
    expect(get().travelPlan?.interrupted).toBe(true);
    expect(bandeAuCombat().map((c) => c.creatureId)).toEqual(Array(5).fill('gobelin'));
  });

  it('Trolls de Pierre : 5 d’Endurance et 3 d’Armure sur le Troll (l.37)', () => {
    jouerLeJour('rencontres-en-montagne', 10, { nus: [5, 5] });
    const trolls = bandeAuCombat();
    expect(trolls.map((c) => [c.creatureId, c.characteristics.endurance - duBestiaire('troll').characteristics.endurance, traitDe(c, 'armure')?.value])).toEqual(Array(2).fill(['troll', 5, 3]));
  });

  it.each([['1', 'griffon'], ['6', 'vouivre']] as const)('L’antre, à %s : la bête (%s) se bat à mort, Territoriale (l.36)', (de, creature) => {
    jouerLeJour('rencontres-en-montagne', 9, { cle: 'oui', nus: [Number(de)] });
    expect(bandeAuCombat().map((c) => [c.creatureId, !!traitDe(c, 'territorial')])).toEqual([[creature, true]]);
  });

  it('L’antre, à 4 : le Griffon affamé perd 20 de Force et d’Endurance, 10 du reste (l.36)', () => {
    jouerLeJour('rencontres-en-montagne', 9, { cle: 'oui', nus: [4] });
    const [affame] = bandeAuCombat();
    const griffon = duBestiaire('griffon');
    const ecart = (k: CharKey) => affame.characteristics[k] - griffon.characteristics[k];
    expect([ecart('force'), ecart('endurance'), ecart('capacite-de-combat'), ecart('initiative'), ecart('agilite'), ecart('force-mentale')]).toEqual([-20, -20, -10, -10, -10, -10]);
    expect(affame.wounds.max).toBeLessThan(griffon.wounds.max);
  });

  it('Araignées géantes : toutes se battent à mort, une seule est Grande (l.46)', () => {
    jouerLeJour('rencontres-en-foret-profonde', 9);
    const bande = bandeAuCombat();
    expect(bande.every((c) => traitDe(c, 'territorial'))).toBe(true);
    expect(bande.filter((c) => c.size === 'grande')).toHaveLength(1);
  });
});

describe('les sites croisés en chemin — DSLF 114 l.7-75', () => {
  const PAYS = 'rencontres-en-pays-decouvert';
  const [TUMULUS, MONOLITHE, RUINE] = [2, 3, 4];
  const ENTREE = 'entrees-de-tombeau', DEDANS = 'particularites-de-tombeau', OCCUPANTS = 'occupants-de-tombeau', BUTIN = 'butin-d-un-tombeau';
  /** Le chemin qui mène à chaque table : la rangée du jour et les dés des tables qu'elle traverse. */
  const CHEMINS: Record<string, [number, Record<string, number>]> = {
    'ruines-en-pleine-nature': [RUINE, {}], 'trolls-des-ruines': [RUINE, { 'ruines-en-pleine-nature': 19 }],
    'retour-des-trolls': [RUINE, { 'ruines-en-pleine-nature': 19, 'trolls-des-ruines': 8 }],
    monolithes: [MONOLITHE, {}], 'visiteurs-de-la-harde': [MONOLITHE, { monolithes: 4 }], 'visiteurs-du-totem': [MONOLITHE, { monolithes: 10 }],
    'pierre-de-garde-elfique': [MONOLITHE, { monolithes: 7 }],
    [ENTREE]: [TUMULUS, {}], [DEDANS]: [TUMULUS, { [ENTREE]: 1 }], [OCCUPANTS]: [TUMULUS, { [ENTREE]: 1, [DEDANS]: 1 }],
    'occupants-sans-repos': [TUMULUS, { [ENTREE]: 1, [DEDANS]: 3 }],
  };
  /** Le tombeau ouvert, sa particularité et ses occupants. */
  const auTombeau = (dedans: number, occupant: number, options: Parameters<typeof jouerLeJour>[2] = {}) =>
    jouerLeJour(PAYS, TUMULUS, { cle: 'oui', d100: 1, ...options, tables: { [ENTREE]: 1, [DEDANS]: dedans, [OCCUPANTS]: occupant, 'occupants-sans-repos': occupant, [BUTIN]: 3, ...options.tables } });
  /** Les butins reçus, chacun d'ornements d'or à 2 CO (rangée 3). */
  const butins = () => toBrass(bourseDeLaCotisation(get())) / 480;
  /** Le combat de la rencontre fini sur `issue`, et ce qu'il ouvre joué. */
  const finir = (issue: 'victoire' | 'fuite') => {
    const jouer = () => { for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get, (etape) => (etape.table?.tableId === BUTIN ? 3 : undefined)); };
    jouer();
    finishCombatEnd(banc.getState, banc.setState, { groupe: issue, ennemis: issue === 'victoire' ? 'defaite' : 'victoire' });
    jouer();
  };

  describe.each(Object.entries(CHEMINS))('chaque rangée de %s se joue, à chaque choix, réussie ou ratée, sans refus', (table, [jour, traversees]) => {
    const minimums = findEffectTableById(table, catalogueDuProcessus()).entries.map((e) => e.min!);
    it.each(minimums)('à %i', (n) => {
      experts = true;
      const suite = table === 'pierre-de-garde-elfique' ? [n, 1, 2, 3] : [n];
      for (const cle of [['crocheter', 'oui'], ['oui']]) for (const d100 of [1, 99]) {
        expect(jouerLeJour(PAYS, jour, { cle, d100, tables: { ...traversees, [table]: suite } })).toContain(table);
        expect(refusees(), `${cle.join()}, d100 ${d100}`).toEqual([]);
      }
    });
  });

  it('passer au large ne tire rien de plus', () => {
    for (const jour of [TUMULUS, MONOLITHE, RUINE]) expect(derniere(jouerLeJour(PAYS, jour, { cle: 'non' }))).toBe(PAYS);
  });

  it('le butin d’un tombeau gardé tombe une fois ses occupants battus, pas avant', () => {
    auTombeau(1, 2);
    expect(get().travelPlan?.interrupted).toBe(true);
    expect(bandeAuCombat()[0].creatureId).toBe('gobelin');
    expect(butins()).toBe(0);
    finir('victoire');
    expect(butins()).toBe(1);
  });

  it('le butin d’un tombeau gardé est perdu à la fuite', () => {
    auTombeau(1, 2);
    bandeAuCombat();
    finir('fuite');
    expect(butins()).toBe(0);
  });

  describe('les Trolls chez eux — DSLF 114 l.29', () => {
    /** Leur rencontre, chaque choix de bête à la clé `cle` ; rend les clés de chaque choix ouvert et sa valeur par défaut. */
    const chezLesTrolls = (cle: string) => {
      const ouvertes: [string[], string | undefined][] = [];
      jouerLeJour(PAYS, RUINE, { tables: { 'ruines-en-pleine-nature': 19, 'trolls-des-ruines': 1 }, cle: (etape) => {
        if (etape.kind !== 'cederUneBete') return etape.options?.find((o) => o.key === 'oui')?.key;
        ouvertes.push([etape.options!.map((o) => o.key), etape.defaultChoice]);
        return cle;
      } });
      return ouvertes;
    };
    const perdue = () => !!get().possessions[0].destroyed;

    it('repus d’une bête, ils laissent passer le groupe, sans combat ni butin', () => {
      expect(chezLesTrolls('mule')).toEqual([[['mule', 'aucune'], 'aucune']]);
      expect([perdue(), !!get().travelPlan?.interrupted, butins(), refusees()]).toEqual([true, false, 0, []]);
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession')).toHaveLength(1);
      expect(get().battle).toBeNull();
    });

    it('sans bête cédée, ils se battent, et leur butin tombe à la victoire', () => {
      chezLesTrolls('aucune');
      expect([perdue(), !!get().travelPlan?.interrupted, butins()]).toEqual([false, true, 0]);
      expect(bandeAuCombat().map((c) => c.creatureId)).toEqual(Array(3).fill('troll'));
      finir('victoire');
      expect(butins()).toBe(2);
    });

    it('sans bête de leur goût, ils se battent aussitôt, sans rien demander', () => {
      seule = { ...bete, ref: { id: 'chien' } } as never as Possession;
      expect(chezLesTrolls('mule')).toEqual([]);
      expect([perdue(), !!get().travelPlan?.interrupted]).toEqual([false, true]);
    });
  });

  it('un chamane mène la bande du totem (l.61)', () => {
    jouerLeJour(PAYS, MONOLITHE, { cle: 'oui', nus: [2, 1], tables: { monolithes: 10, 'visiteurs-du-totem': 1 } });
    const bande = bandeAuCombat().map((c) => c.creatureId);
    expect(['chamane-orc-sauvage', 'orc', 'gobelin'].map((id) => bande.filter((c) => c === id).length)).toEqual([1, 2, 1]);
  });

  it('sans embuscade possible sur la route, le butin gardé reste sans objet, et se dit', () => {
    embusquee = false;
    auTombeau(1, 2);
    expect(refusees().map((e) => e.sorte === 'sansObjet' && 'op' in e.raison && e.raison.op)).toEqual(['embuscadeDeRoute', 'aLaVictoireEnRoute']);
    expect([butins(), !!get().travelPlan?.interrupted]).toEqual([0, false]);
  });

  it('l’embuscade qu’une rencontre n’a pas trouvée ne prive pas la suivante de sa victoire', () => {
    auTombeau(1, 1);
    const evenement = garanti(get().travelPlan?.evenements?.[0] ?? get().travelPlan?.log?.flatMap((j) => j.events ?? [])[0], 'evenement', 'rencontre du jour');
    const garder = (rencontres: number) => {
      banc.setState((s) => ({ travelPlan: { ...s.travelPlan!, evenements: Array.from({ length: rencontres }, () => evenement), land: { marchHeroes: [], sansEmbuscade: 1 } } }));
      return garderPourLaVictoire(banc.getState, banc.setState, { kind: 'sequence', etapes: [] } as never);
    };
    expect([garder(1), garder(2)]).toEqual(['sansObjet', 'libre']);
  });

  it('un tombeau désert livre son butin aussitôt', () => {
    auTombeau(1, 1);
    expect([butins(), !!get().travelPlan?.interrupted]).toEqual([1, false]);
  });

  it('une porte close laisse le tombeau intact', () => {
    const renoncer: ChoisitCle = () => (derniere(rangees())?.startsWith('tombe-') ? 'non' : 'oui');
    for (const [entree, cle] of [[3, 'oui'], [4, renoncer], [6, renoncer], [8, renoncer], [10, renoncer]] as const) {
      expect(derniere(jouerLeJour(PAYS, TUMULUS, { cle, d100: 99, tables: { [ENTREE]: entree } })), `entrée ${entree}`).toBe(ENTREE);
      expect([derniere(rangees())?.startsWith('tombe-'), !!get().travelPlan?.interrupted]).toEqual([true, false]);
    }
  });

  it.each([['enfoncée', ['oui']], ['crochetée', ['crocheter', 'oui']]] as const)('une porte %s ouvre le tombeau', (_, cle) => {
    experts = true;
    expect(jouerLeJour(PAYS, TUMULUS, { cle: [...cle], d100: 1, tables: { [ENTREE]: 4, [DEDANS]: 1, [OCCUPANTS]: 1 } })).toContain(DEDANS);
  });

  it('sans Crochetage, la serrure ne se propose pas', () => {
    let offertes: string[] = [];
    jouerLeJour(PAYS, TUMULUS, { cle: 'oui', tables: { [ENTREE]: 4 }, arret: (etape) => { offertes = etape.options?.map((o) => o.key) ?? []; return offertes.includes('non') && derniere(rangees()) === 'tombe-chene'; } });
    expect(offertes).toEqual(['oui', 'non']);
  });

  it('les rats et les occupants ne font qu’une embuscade, et un seul butin', () => {
    auTombeau(6, 9, { nus: [4] });
    const bande = bandeAuCombat().map((c) => c.creatureId);
    expect(['rat-geant', 'squelette', 'banshee'].map((id) => bande.filter((c) => c === id).length)).toEqual([6, 4, 1]);
    finir('victoire');
    expect(butins()).toBe(1);
  });

  it('le groupe mène la dalle ensemble et peut y renoncer ; une Maladresse l’épuise sans remettre le compte à zéro', () => {
    jouerLeJour(PAYS, TUMULUS, { cle: 'oui', tables: { [ENTREE]: 8 }, arret: (etape) => !!etape.meta?.testEtendu });
    poserLeDR(banc, 9);
    get().jetValider('cascade');
    const round = testEtendu(get())!;
    expect([round.total, round.etape.candidats?.map((c) => c.id)]).toEqual([9, ['h', 'k']]);
    jeterAuRound(banc, 44);
    get().jetValider('cascade');
    expect(stacks(get().party.find((h) => h.id === round.actorId)!, 'extenue')).toBe(1);
    const suivant = testEtendu(get())!;
    expect(suivant.total).toBeLessThan(9);
    expect(suivant.total).toBeGreaterThan(0);
    get().jetAnnuler('cascade');
    expect([derniere(rangees()), !!get().travelPlan?.interrupted]).toEqual(['tombe-dalle', false]);
  });

  it('abandonné de Morr : les morts-vivants régénèrent, les vivants non', () => {
    auTombeau(3, 8, { nus: [3] });
    expect(bandeAuCombat().map((c) => [c.creatureId, !!traitDe(c, 'regeneration')])).toEqual(Array(3).fill(['squelette', true]));
    auTombeau(3, 2, { nus: [1] });
    expect(bandeAuCombat().map((c) => [c.creatureId, !!traitDe(c, 'regeneration')])).toEqual([['gobelin', false]]);
  });

  it.each([[{ h: 1, k: 99 }, 'k'], [{ h: 99, k: 99 }, 'h'], [{ h: 1, k: 1 }, undefined]] as const)('l’éboulement frappe à la Tête le premier qui échoue (%o)', (d100, frappe) => {
    auTombeau(8, 1, { d100, nus: [10] });
    expect(get().party.filter((h) => h.wounds.current < h.wounds.max).map((h) => h.id)).toEqual(frappe ? [frappe] : []);
  });

  it('l’air glacial expose chacun au froid, sans Étape', () => {
    let exposes: string[] = [];
    auTombeau(7, 1, { arret: (etape) => { if (etape.meta?.temperature === 'glaciale') exposes = etape.participants?.map((p) => p.id) ?? [etape.actorId ?? '']; return exposes.length > 0; } });
    expect(get().travelPlan?.stage).toBeUndefined();
    expect(exposes).toEqual(['h', 'k']);
  });

  it('les spores aveuglent qui échoue, et coûtent 1 Blessure à chacun', () => {
    auTombeau(9, 1, { d100: 99 });
    for (const h of get().party) expect([h.wounds.max - h.wounds.current, stacks(h, 'aveugle') >= 2], h.id).toEqual([1, true]);
  });

  it('un bâtiment debout vaut 5 DR à monter le camp', () => {
    jouerLeJour(PAYS, RUINE, { cle: 'oui', tables: { 'ruines-en-pleine-nature': 15 } });
    for (const h of get().party) expect(h.activeEffects?.flatMap((e) => e.passive ?? []), h.id).toContainEqual(expect.objectContaining({ op: 'testMod', amount: 5, unite: 'dr' }));
  });
});
