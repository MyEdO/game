/**
 * LES TABLES DE LA PLEINE NATURE DU LIVRE, jouées par un groupe en chemin hors des routes (MyEdO/game#5701) : le dé du jour, la
 * table du terrain dessiné, la rangée tirée et ses effets. DSLF 113 l.5-57
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, naitreDOffice, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { BETE_DE_FIXTURE, livreDeLaBete } from './betesDeFixture.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { applyRecoveryDay } from '../engine/rest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { campaignStart } from '../engine/clock';
import { stacks } from '../engine/pionsDEtat';
import { setCadence } from '../engine/cadence';
import type { CharKey, Combatant } from '../engine/types';
import { spawnEnemy } from './monde/spawn';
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

let banc: Banc;
let cat: Catalogue;
beforeEach(() => {
  setCadence('manuel');
  seule = undefined;
  sansMetal = false;
  peuples = [];
  cat = catalogueAvec(livreDeLaBete(), { regles: { 'voyage-en-pleine-nature': true, 'voyage-etapes': false } });
  banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
});
const get = () => banc.getState();

const scene = (id: string, champs: Partial<Scene> = {}): Scene => ({ ...emptyScene(id, 24, 16), id, label: id, ...champs });
const carte = (milieu: string): WorldMap => carteEcrite({
  id: 'c', label: 'c',
  places: ['pa', 'pb'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id: `scene-${id}` } })),
  routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 200, modes: ['pied'], horsPiste: true, perilDie: 8, ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' } }],
  decor: { poses: [], traces: [], zones: [], milieu: { id: milieu }, provenanceDuMilieu: maison },
} as never);
/** Deux héros sans Compétence, un objet chacun, et une bête de somme. */
const groupe = (objet: string) => ['h', 'k'].map((id, i) => combattantDeTest({ id, camp: 'groupe', label: id.toUpperCase(), ...(peuples[i] ? { groups: [peuples[i]] } : {}), items: [{ ...itemFromTrappingById(objet, idsDeTest)!, uid: `objet-${id}` }] }));
const bete = { uid: 'mule', ownerId: 'h', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never as Possession;

/** Le Groupe de chaque héros, dans l'ordre. */
let peuples: string[] = [];
/** Le groupe n'a-t-il que des objets sans métal ? */
let sansMetal = false;
/** La bête du jour, celle du banc sans elle. */
let seule: Possession | undefined;
/** Un jour de marche sur le terrain de la table `table`, dont le dé du jour tombe à `duJour` et la table à `rangee` ; chaque
 *  dé du monde à la suite de `nus`, chaque Test au d100 `d100`, chaque choix à `cle`, jusqu'à l'étape
 *  qu'`arret` retient. Rend les tables tirées. */
function jouerLeJour(table: TableDuLivre, rangee: number, { duJour = 8, d100 = 100, cle = 'non', nus = [], arret = () => false }: { duJour?: number; d100?: number; cle?: string; nus?: number[]; arret?: (etape: CascadeStep) => boolean } = {}) {
  banc.setState({ party: groupe(sansMetal ? 'baton-de-combat' : 'dague'), possessions: [], gameTime: campaignStart(), travelPlan: null, pendingCascade: null, journal: [] });
  get().chargerLeProjet({
    scenes: [scene('scene-pa'), scene('scene-pb'), scene('plateau', { entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] } as never)],
    entryId: 'scene-pa', worldMap: carte(TERRAINS[table]), projet: null,
  });
  banc.setState({ gameTime: campaignStart(), possessions: [structuredClone(seule ?? bete)] });
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  const tirees: string[] = [];
  const aPoser = [...nus];
  const poser: PoseDe = (etape) => {
    if (etape.de) return aPoser.shift();
    const id = etape.table?.tableId;
    if (id === undefined) return etape.participants || etape.target != null ? d100 : undefined;
    if (!etape.table!.result) tirees.push(id);
    return id.startsWith('rencontre-en-pleine-nature') ? duJour : id === table ? rangee : aPoser.shift();
  };
  const enCours = () => get().pendingCascade?.participants[get().pendingCascade!.cursor];
  const choisir: ChoisitCle = (etape) => (etape.options?.some((o) => o.key === cle) ? cle : undefined);
  for (let i = 0; i < 80 && enCours() && !arret(enCours()!); i++) avanceEtapeCascade(get, poser, choisir);
  return tirees;
}
/** Les rangées tirées, dans l'ordre du journal. */
const rangees = () => get().journal.flatMap((e) => (e.sorte === 'donnee' && e.cible.category === 'effectTableRows' ? [e.cible.id] : []));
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

  /** Les adversaires du combat que la rencontre du jour ouvre. */
  const bandeAuCombat = (): Combatant[] => {
    get().fenetreFermer('recitDeVoyage');
    naitreDOffice(get);
    return get().battle!.combatants.filter((c) => c.camp !== 'groupe');
  };
  const duBestiaire = (ref: string) => spawnEnemy({ ref }, ref, undefined, sourceDeLaGraine, undefined, cat);
  const traitDe = (c: Combatant, id: string) => c.traits?.find((x) => x.id === id);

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
    for (const h of get().party) {
      const ivresses = h.activeEffects?.filter((e) => e.duration?.scale === 'clock' && e.duration.until === get().gameTime + 10) ?? [];
      expect([ivresses.length > 0, ivresses.some((e) => e.flowAtExpiry)], h.id).toEqual([true, false]);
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
