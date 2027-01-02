/**
 * DOCTRINES TACTIQUES (déterministe, sans dé). Trois volets :
 *  (a) `pickDoctrine` CLASSE à partir de signaux de la fiche (traits/Intelligence/groups/sorts) et HONORE la
 *      doctrine posée (`aiDoctrine`) en PRIORITÉ ;
 *  (b) les POIDS et le seuil de repli d'une doctrine, lus au catalogue, changent réellement le choix de l'IA —
 *      SANS toucher une garde RAW. Les doctrines sont des fixtures posées au seam du registre (`poserLeDataset`) et
 *      désignées par `aiDoctrine` ;
 *  (c) une doctrine posée hors du catalogue est élaguée au chargement et nommée au joueur (`elaguerLePersiste`).
 *
 * Pur : `chooseEnemyAction`/`pickDoctrine` sont déterministes ; on donne des Caractéristiques RÉELLES pour que les
 * espérances de dégâts soient chiffrables.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { pickDoctrine } from './aiDoctrine';
import type { DoctrineData } from '../../data';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput, CastableSpell } from './ai/contrat';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { doctrineDeTest } from './doctrinesDeTest.testkit';
import { elaguerLePersiste } from '../persistance/elagage';
import { directionDesCorps } from './footprint';
import { isFlankOrRear } from './combatGeometry';
import type { Combatant, Weapon } from '../../engine/types';
import { doctrines, type SpellData } from '../../data';
import { chebyshev } from '../../engine/grid';
import { engage } from '../../engine/engagement';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { validateDataset } from '../../data/schemas/validate';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { versDisque } from '../../data/schemas/grammaire/prose';
import { emptyScene } from './sceneNeuve';

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const RANGED: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };

/** Sort RÉSOLU minimal (`CastableSpell`) pour piloter l'énumération op-driven. */
function spellData(over: Partial<SpellData> = {}): SpellData {
  return { id: idDeFixture('spell', 'sp'), type: 'spells', label: 'Sort', famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', source: { book: 'LDB', page: 0 }, ...over };
}
function castable(over: Partial<CastableSpell> & { id?: string } = {}): CastableSpell {
  const data = over.data ?? spellData({ id: idDeFixture('spell', over.id ?? 'sp'), missile: true, damage: 8 });
  return { id: over.id ?? data.id, data, range: over.range ?? null, shape: over.shape ?? 'single', landProb: over.landProb ?? (() => 1), focusState: over.focusState ?? 'none' };
}

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const ARMOUR = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos,
    wounds: blessuresDeBase(12), weapons: [MELEE],
    characteristics: { ...CHARS }, advantage: elanFixe(0), conditions: [], armour: { ...ARMOUR },
    skills: [], talents: [], movement: 4,
    ...opts,
  }) as Combatant;
}

const scene = emptyScene('scene-test', 24, 24);

function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return { enemy, heroes, scene, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// (a) CLASSIFICATION par signaux + OVERRIDE prioritaire
// ════════════════════════════════════════════════════════════════════════════════════════════════
describe('pickDoctrine — classification par signaux DATA (pas de nom en dur)', () => {
  it('un LOUP (Bestial, Int animale, mêlée seule) → meute', () => {
    const loup = mk('loup', 'ennemis', { x: 0, y: 0 }, {
      traits: [{ id: 'bestial' } as never], characteristics: { ...CHARS, intelligence: 14 }, weapons: [MELEE],
    });
    expect(pickDoctrine(loup)).toBe('meute');
  });

  it('un SOLDAT (groupe militaire, ni Bestial ni Stupide) → soldats', () => {
    const soldat = mk('soldat', 'ennemis', { x: 0, y: 0 }, { groups: ['soldat'], weapons: [MELEE] });
    expect(pickDoctrine(soldat)).toBe('soldats');
  });

  it('un MAGE (possède des sorts, Int vive) → artillerie', () => {
    const mage = mk('mage', 'ennemis', { x: 0, y: 0 }, { spells: ['carreau'], weapons: [], characteristics: { ...CHARS, intelligence: 40 } });
    expect(pickDoctrine(mage)).toBe('artillerie');
  });

  it('un ZOMBIE (Fabriqué → mindless) → horde', () => {
    const zombie = mk('zombie', 'ennemis', { x: 0, y: 0 }, { traits: [{ id: 'fabrique' } as never], weapons: [MELEE] });
    expect(pickDoctrine(zombie)).toBe('horde');
  });

  it('une créature STUPIDE → horde (avance droit, immunité psy)', () => {
    const troll = mk('troll', 'ennemis', { x: 0, y: 0 }, { traits: [{ id: 'stupide' } as never], weapons: [MELEE] });
    expect(pickDoctrine(troll)).toBe('horde');
  });

  it('un TIRAILLEUR (arme à distance + Agilité haute) → tirailleurs', () => {
    const skirm = mk('skirm', 'ennemis', { x: 0, y: 0 }, { weapons: [RANGED], characteristics: { ...CHARS, agilite: 45 } });
    expect(pickDoctrine(skirm)).toBe('tirailleurs');
  });

  it('une RACAILLE (groupe criminel, sans signal militaire/magique) → racaille', () => {
    const brigand = mk('brigand', 'ennemis', { x: 0, y: 0 }, { groups: ['criminel'], weapons: [MELEE] });
    expect(pickDoctrine(brigand)).toBe('racaille');
  });

  it('une fixture GÉNÉRIQUE (sans groups/trait/sort, Caractéristiques moyennes) → standard (défaut neutre)', () => {
    const plain = mk('plain', 'ennemis', { x: 0, y: 0 }, { weapons: [MELEE] });
    expect(pickDoctrine(plain)).toBe('standard');
  });

  it('Caractéristiques ABSENTES (combattant de test minimal) → standard (aucun signal chiffrable)', () => {
    const bare = blessuresSurLeProfil({ id: 'b', label: 'b', camp: 'ennemis', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(10), weapons: [MELEE], characteristics: {} as never, conditions: [], advantage: elanFixe(0), armour: {} as never, skills: [], talents: [], movement: 4 }) as Combatant;
    expect(pickDoctrine(bare)).toBe('standard');
  });

  it('la doctrine POSÉE (`aiDoctrine`) prime sur la sélection auto', () => {
    // Un loup (signaux → meute) qui porte une doctrine : elle gagne.
    const posee = doctrineDeTest('posee').id;
    const loup = mk('loup', 'ennemis', { x: 0, y: 0 }, {
      traits: [{ id: 'bestial' } as never], characteristics: { ...CHARS, intelligence: 14 }, weapons: [MELEE], aiDoctrine: posee,
    });
    expect(pickDoctrine(loup)).toBe(posee);
  });

  // #127 — signal RÉEL de charge d'embuscade : l'État Surpris (LDB 16 l.131-139), posé par `applySurprise`
  // (LDB 13 l.52-81) SEULEMENT sur le camp pris en embuscade et JAMAIS sur l'embusqueur, retiré en fin de
  // Round (etats.json `surpris.effects[0]` onRoundEnd) : l'embuscade se lit dans l'ÉTAT, pas dans un override.
  it('un ennemi qui ouvre le combat depuis l’embuscade (héros Surpris) → embuscade AUTO (sans override)', () => {
    const enemy = mk('e', 'ennemis', { x: 0, y: 0 }, { weapons: [MELEE] }); // fixture générique (→ standard SANS le signal)
    const surprisedHero = mk('h', 'groupe', { x: 1, y: 0 }, { conditions: [{ id: 'surpris', value: 1 } as never] });
    expect(pickDoctrine(enemy, [surprisedHero])).toBe('embuscade');
  });

  it('un ennemi VISIBLE (aucun héros Surpris) → PAS d’embuscade auto (reste standard)', () => {
    const enemy = mk('e', 'ennemis', { x: 0, y: 0 }, { weapons: [MELEE] });
    const hero = mk('h', 'groupe', { x: 1, y: 0 });
    expect(pickDoctrine(enemy, [hero])).toBe('standard');
  });

  it('un ennemi lui-même Surpris (victime, pas embusqueur) → PAS embuscade même si un héros l’est aussi', () => {
    const enemy = mk('e', 'ennemis', { x: 0, y: 0 }, { weapons: [MELEE], conditions: [{ id: 'surpris', value: 1 } as never] });
    const hero = mk('h', 'groupe', { x: 1, y: 0 });
    expect(pickDoctrine(enemy, [hero])).not.toBe('embuscade');
  });
});

describe('le choix d’une doctrine est de la donnée (MyEdO/game#5607)', () => {
  const choisie = (nom: string, priorite: number, when: NonNullable<DoctrineData['choix']>['when']): DoctrineData => ({ ...doctrineDeTest(nom), choix: { priorite, when } });
  const TOUJOURS = choisie('toujours', 1, { kind: 'always' });
  const avec = (...livre: DoctrineData[]) => catalogueDeTest({ ...livreDe(catalogueDuProcessus()), 'doctrines.json': livre });
  const loup = (traits: string[]) => mk('loup', 'ennemis', { x: 0, y: 0 }, { traits: traits.map((id) => ({ id }) as never), characteristics: { ...CHARS, intelligence: 14 }, weapons: [MELEE] });

  it('la plus haute priorité vraie gagne, quel que soit le rang au catalogue', () => {
    const BASSE = choisie('basse', 5, { kind: 'nature', who: 'caster', est: 'bestial' }), HAUTE = choisie('haute', 9, { kind: 'nature', who: 'caster', est: 'bestial' });
    expect([avec(TOUJOURS, BASSE, HAUTE), avec(HAUTE, BASSE, TOUJOURS)].map((cat) => pickDoctrine(loup(['bestial']), [], cat))).toEqual([HAUTE.id, HAUTE.id]);
    expect(pickDoctrine(loup([]), [], avec(HAUTE, TOUJOURS))).toBe(TOUJOURS.id);
  });

  it('une doctrine sans choix ne se choisit jamais seule', () => {
    expect(pickDoctrine(loup(['bestial']), [], avec(doctrineDeTest('posee-seule'), TOUJOURS))).toBe(TOUJOURS.id);
  });

  it('une bête Domptée n’est plus de nature Bestiale (LDB 85 l.106)', () => {
    expect([loup(['bestial']), loup(['bestial', 'dresse-dompte'])].map((c) => pickDoctrine(c))).toEqual(['meute', 'standard']);
  });

  it('le catalogue refuse deux priorités égales, et une sélection qui peut ne rien rendre', () => {
    const juger = (livre: DoctrineData[]) => validateDataset('doctrines.json', versDisque(livre), catalogueDuProcessus());
    expect(juger([TOUJOURS])).toBeNull();
    expect(juger([TOUJOURS, choisie('jumelle', 1, { kind: 'always' })])).toContain('deux doctrines ont la même priorité');
    expect(juger([doctrineDeTest('posee-seule')])).toContain('aucune doctrine ne se choisit « Toujours »');
  });
});

describe('l’IA lit les Traits et les doctrines du catalogue de la partie (MyEdO/game#5215)', () => {
  const SEULE = doctrineDeTest('seule-au-catalogue');
  const catalogue = catalogueDeTest({
    ...livreDe(catalogueDuProcessus()),
    'traits.json': (['mindless', 'stupid', 'bestial', 'territorial'] as const).map((capacite) => (
      { id: `${capacite}-de-test`, type: 'traits', label: capacite, source: { book: 'livre-de-base', page: 1 }, capabilities: { [capacite]: true } })),
    'doctrines.json': [...doctrines, SEULE],
  });
  const porteur = (capacites: string[], opts: Partial<Combatant> = {}) => mk('e', 'ennemis', { x: 5, y: 5 }, {
    traits: capacites.map((capacite) => ({ id: idDeFixtureSousCatalogue('trait', `${capacite}-de-test`, undefined, catalogue) })), ...opts });

  it('sa classification', () => {
    const bete = { characteristics: { ...CHARS, intelligence: 10 } };
    expect([porteur(['mindless']), porteur(['stupid']), porteur(['bestial'], bete)].map((c) => pickDoctrine(c, [], catalogue))).toEqual(['horde', 'horde', 'meute']);
  });

  it('la fuite d’un Bestial entamé, que Territorial retient', () => {
    const h = mk('h', 'groupe', { x: 5, y: 9 });
    const ecart = (capacites: string[]) => {
      const a = chooseEnemyAction(input(porteur(capacites, { wounds: blessuresDeBase(12, 2) }), [h], { catalogue }));
      return a.kind === 'deplacement' ? chebyshev(a.to, h.pos!) : null;
    };
    expect(ecart(['bestial'])).toBeGreaterThan(4);
    expect(ecart(['bestial', 'territorial'])).toBeLessThan(4);
  });

  it('la doctrine posée sur le combattant', () => {
    expect(chooseEnemyAction(input(porteur([], { aiDoctrine: SEULE.id }), [mk('h', 'groupe', { x: 5, y: 9 })], { catalogue })).kind).toBe('deplacement');
  });
});

// ════════════════════════════════════════════════════════════════════════════════════════════════
// (b) LES POIDS ET LE REPLI D'UNE DOCTRINE changent le choix (doctrines de fixture, posées au registre)
// ════════════════════════════════════════════════════════════════════════════════════════════════
const NEUTRE = doctrineDeTest('neutre');
const A_DISTANCE = doctrineDeTest('a-distance', { preferredRange: 12, dangerAvoid: 1.2, threat: 1.6 });
const A_REVERS = doctrineDeTest('a-revers', { threat: 1.8, flankRear: 8 });
const SANS_PRUDENCE = doctrineDeTest('sans-prudence', { dangerAvoid: 0, cohesion: 0 });
const EN_LIGNE = doctrineDeTest('en-ligne', { damageDealt: 1.4, coverGain: 6, preferredRange: 8, cohesion: 3 });
const PRUDENTE = doctrineDeTest('prudente', { threat: 1.5, killSecure: 16, dangerAvoid: 0.9 }, 1 / 3);
const SANS_RECUL = doctrineDeTest('sans-recul', { threat: 1.8, flankRear: 12, killSecure: 18 });

describe('Doctrines — les poids et le repli lus au catalogue changent le choix', () => {
  poserLeDataset('doctrines', () => [NEUTRE, A_DISTANCE, A_REVERS, SANS_PRUDENCE, EN_LIGNE, PRUDENTE, SANS_RECUL]);

  it('une forte PORTÉE PRÉFÉRÉE garde la distance : en portée de tir, le tireur TIRE (ne charge pas au contact)', () => {
    const e = mk('e', 'ennemis', { x: 10, y: 10 }, { weapons: [RANGED], characteristics: { ...CHARS, agilite: 45 }, movement: 4, aiDoctrine: A_DISTANCE.id });
    const h = mk('h', 'groupe', { x: 10, y: 14 }); // à portée, LdV dégagée
    const a = chooseEnemyAction(input(e, [h]));
    expect(a.kind).toBe('tir');
  });

  it('la décision ZdE est doctrine-AGNOSTIQUE (op-driven) : la ZdE sur un paquet l’emporte sous toute doctrine', () => {
    // La valeur d'une ZdE = Σ de la sortie de ses GameOp sur les héros couverts (`spellActionValue`), identique pour
    // TOUTE doctrine. Une ZdE qui couvre 2 héros (16 Blessures-équiv.) bat un missile mono (~10) → castArea.
    const h1 = mk('h1', 'groupe', { x: 10, y: 16 }, { weapons: [MELEE] });
    const h2 = mk('h2', 'groupe', { x: 11, y: 16 }, { weapons: [MELEE] }); // collés (un centre couvre les 2)
    const areaSp = castable({ id: 'vortex-d-ames', shape: { area: { kind: 'disque', rayon: 1 } }, range: 30, data: spellData({ id: 'vortex-d-ames', effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 8 }] } } }) });
    const missileSp = castable({ id: 'carreau', range: 30 });
    const common: Partial<EnemyTurnInput> = { spells: [areaSp, missileSp] };
    for (const doctrine of [NEUTRE, A_DISTANCE]) {
      const lanceur = mk('lanceur', 'ennemis', { x: 10, y: 10 }, { weapons: [], spells: ['carreau'], characteristics: { ...CHARS, intelligence: 40 }, aiDoctrine: doctrine.id });
      expect(chooseEnemyAction(input(lanceur, [h1, h2], common)).kind, doctrine.id).toBe('incantationDeZone');
    }
  });

  it('un poids FLANC/DOS renforcé prend la proie à revers', () => {
    // LDB 14 l.62 : la proie est Engagée par l'escouade, l'ennemi vient du sud.
    const e = mk('e', 'ennemis', { x: 10, y: 14 }, { weapons: [MELEE], movement: 6, aiDoctrine: A_REVERS.id });
    const h = mk('h', 'groupe', { x: 10, y: 10 });
    const allie = mk('allie', 'ennemis', { x: 10, y: 9 });
    /** L'approche du contact, la proie au cap `cap` : par le flanc ou le dos ? */
    const aRevers = (cap: 'SO' | 'SE') => {
      const a = chooseEnemyAction(input(e, [h], { combatants: [e, h, allie], facing: { h: cap } }));
      if (a.kind !== 'deplacement') throw new Error(`approche attendue, ${a.kind} rendu`);
      expect(chebyshev(a.to, h.pos!)).toBe(1);
      return isFlankOrRear(cap, directionDesCorps(null, { pos: h.pos! }, { pos: a.to }));
    };
    expect(aRevers('SO'), 'proie sans Engagement : son cap ne détourne pas l’approche, de face').toBe(false);
    engage(allie, h);
    expect([aRevers('SO'), aRevers('SE')]).toEqual([true, true]);
  });

  it('sans ÉVITEMENT DU DANGER, l’ennemi avance droit, là où les poids neutres contournent la case exposée', () => {
    // L'ennemi (mêlée) ne peut atteindre QUE `prey` ce tour ; il l'aborde par l'une de deux cases de contact
    // équidistantes. La case EST est plus exposée à un archer ; les poids neutres préfèrent l'OUEST (danger-map),
    // `dangerAvoid` = 0 y est indifférent → la case par défaut (la plus directe).
    const prey = mk('prey', 'groupe', { x: 10, y: 15 }, { weapons: [] });
    const archer = mk('archer', 'groupe', { x: 13, y: 16 }, { weapons: [{ label: 'Fronde', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 6, qualities: [] }] });
    const neutre = mk('neutre', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE], movement: 5, aiDoctrine: NEUTRE.id });
    const aStd = chooseEnemyAction(input(neutre, [prey, archer]));
    expect(aStd.kind).toBe('deplacement');
    if (aStd.kind === 'deplacement') expect(aStd.to.x).toBeLessThan(prey.pos!.x); // ouest, à l'abri
    const droit = mk('droit', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE], movement: 5, aiDoctrine: SANS_PRUDENCE.id });
    const aH = chooseEnemyAction(input(droit, [prey, archer]));
    expect(aH.kind).toBe('deplacement');
    if (aH.kind === 'deplacement') expect(aH.to.x).toBeGreaterThanOrEqual(prey.pos!.x); // PAS le contournement prudent
  });

  it('un seuil de REPLI n’envoie pas fuir celui que l’Action éteint : son feu passe avant (LDB 16 l.84)', () => {
    const rab = (conditions: Combatant['conditions']) => mk('rab', 'ennemis', { x: 5, y: 5 }, {
      weapons: [MELEE], aiDoctrine: PRUDENTE.id,
      wounds: blessuresDeBase(12, 2), // < 1/3
      conditions,
    });
    const h = mk('h', 'groupe', { x: 11, y: 11 }); // loin (pas au contact) → aucune mêlée jouable
    const fuit = (c: Combatant): boolean => { const a = chooseEnemyAction(input(c, [h])); return a.kind === 'deplacement' && !!a.fuite; };
    expect([fuit(rab([])), fuit(rab([{ id: 'en-flammes', value: 1 }] as never))]).toEqual([true, false]);
  });

  it('le seuil de REPLI d’une doctrine replie le très entamé ; une doctrine sans seuil reste à l’attaque', () => {
    // Même fixture très entamée et NON Engagée : sous un seuil de 1/3 elle FUIT ; sans seuil elle charge.
    const lowHP = blessuresDeBase(12, 2);
    const prudent = mk('prudent', 'ennemis', { x: 5, y: 5 }, { weapons: [MELEE], wounds: { ...lowHP }, movement: 5, aiDoctrine: PRUDENTE.id });
    const tenace = mk('tenace', 'ennemis', { x: 5, y: 5 }, { weapons: [MELEE], wounds: { ...lowHP }, movement: 5, aiDoctrine: SANS_RECUL.id });
    const h = mk('h', 'groupe', { x: 5, y: 9 }); // à portée d’approche, pas au contact
    const aPrudent = chooseEnemyAction(input(prudent, [h]));
    const aTenace = chooseEnemyAction(input(tenace, [h]));
    expect(aPrudent.kind).toBe('deplacement');
    expect(aTenace.kind).toBe('deplacement');
    const dist = (p: { x: number; y: number }) => chebyshev(p, h.pos!);
    const d0 = dist({ x: 5, y: 5 }); // distance de départ au héros
    if (aPrudent.kind === 'deplacement' && aTenace.kind === 'deplacement') {
      expect(dist(aPrudent.to)).toBeGreaterThan(d0); // S'ÉLOIGNE (repli)
      expect(dist(aTenace.to)).toBeLessThan(d0); // SE RAPPROCHE (charge l'isolé)
    }
  });

  it('une forte COHÉSION tient la formation : la case d’approche reste près de l’escouade', () => {
    // L'ennemi peut aborder `prey` par deux cases de contact équidistantes : l'une PROCHE de l'allié (en formation),
    // l'autre LOIN (isolée > 3 cases de tout allié).
    const prey = mk('prey', 'groupe', { x: 10, y: 15 }, { weapons: [] });
    const ally = mk('ally', 'ennemis', { x: 6, y: 15 }); // à l'OUEST de la proie → la case de contact ouest reste près de l'allié
    const soldat = mk('soldat', 'ennemis', { x: 10, y: 10 }, { weapons: [MELEE], movement: 5, aiDoctrine: EN_LIGNE.id });
    const a = chooseEnemyAction(input(soldat, [prey], { squad: [ally] }));
    expect(a.kind).toBe('deplacement');
    if (a.kind === 'deplacement') expect(a.to.x).toBeLessThanOrEqual(prey.pos!.x);
  });
});

// ════════════════════════════════════════════════════════════════════════════════════════════════
// (c) Une doctrine posée HORS du catalogue est élaguée au chargement
// ════════════════════════════════════════════════════════════════════════════════════════════════
describe('Doctrines — élagage d’une doctrine inconnue au chargement', () => {
  poserLeDataset('doctrines', () => [NEUTRE]);

  it('une doctrine hors du catalogue est retirée du porteur et rendue ; une doctrine connue reste', () => {
    const inconnue = mk('inconnue', 'ennemis', { x: 0, y: 0 }, { aiDoctrine: 'doctrine-hors-catalogue' as never });
    const connue = mk('connue', 'ennemis', { x: 0, y: 0 }, { aiDoctrine: NEUTRE.id });
    const { porteurs, retraits } = elaguerLePersiste({ porteurs: [inconnue, connue] });
    expect(porteurs.map((p) => p.aiDoctrine)).toEqual([undefined, NEUTRE.id]);
    expect('aiDoctrine' in porteurs[0]).toBe(false);
    expect(retraits).toEqual({ regles: [], etats: [], groupes: [], entrees: { doctrines: ['doctrine-hors-catalogue'] }, profils: [] });
  });

  it('une doctrine et un plan de carrière inconnus sont rendus chacun sous son catalogue', () => {
    const porteur = mk('porteur', 'groupe', { x: 0, y: 0 }, { aiDoctrine: 'doctrine-hors-catalogue' as never, planDeCarriere: 'plan-hors-catalogue' });
    const { retraits } = elaguerLePersiste({ porteurs: [porteur] });
    expect(retraits.entrees).toEqual({ doctrines: ['doctrine-hors-catalogue'], plansDeCarriere: ['plan-hors-catalogue'] });
  });
});
