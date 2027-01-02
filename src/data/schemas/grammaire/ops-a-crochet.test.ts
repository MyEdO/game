/**
 * #5676 — une op À CROCHET (`estNomDOpACrochet`, `engine/famillesDOps.ts`) n'est exprimable que dans un conteneur dont
 * l'exécuteur la joue :
 *  - `delayed` (`opsDifferees`) : feuille de scène, sort, consommable, que `applyLeafOps` programme, et rangée d'une
 *    table du navire, que `appliquerAuNavire` programme ;
 *  - `zone` (`zones`) : sort (sa zone, `placeSpellZone`), effet déclenché d'une source que `effectSourcesOf` énumère
 *    (crochet `onZone` du walker de combat), hors des déclencheurs tirés hors du combat (`DECLENCHEURS_HORS_COMBAT`) ;
 *  - `grantFreeAttack` (`attaquesGratuites`) : sort (`mettreLesFrappesEnFile`), effet déclenché à `onHit`, `onCharged`, `onGainCondition`, `onRoundStart` ou `onCombatEnd` (`resolveFreeAttacks`), passif
 *    de Psychologie (`sourcesDesGratuitesDArme`), effet d'une manœuvre (`poursuivreLesFrappes`, #7491) ;
 *  - `breakBlade` (`marqueursDeCombat`) : aucun conteneur d'auteur ;
 *  - `summon`, `scheduleRespawn`, `interruptFocus`, `incantationImparfaite`, `lierLaBete`, `naitreLeFamilier`, `desapprendreLeTrait` (`opsDuWalkerDeCombat`, #5698, #7465) : sort, effet déclenché d'une source que
 *    `effectSourcesOf` énumère (crochets du walker de combat), hors des déclencheurs tirés hors du combat, et manœuvre sur
 *    soi (`resolveManeuver`), et la rangée d'une table de `tables.json`, que seul l'un d'eux tire ;
 *  - `avancerLaCoque`, `conduire` (`opsDeConduite`, #7491) : les mêmes, moins la rangée de table, `runCombatFlow` ne les lisant
 *    qu'au premier niveau d'une feuille ;
 *  - `push` (`poussees`, #5698) : les mêmes, moins la manœuvre ;
 *  - `teleport` (`teleportations`, #5698) : sort, dont le tour du lanceur garde ouvert le choix de la case d'arrivée, et
 *    effet d'une manœuvre, dont le tour de l'auteur fait de même (#7491) ;
 *  - `chain` (`rebonds`, #5698) : sort, que `applyCast` lit à la touche d'un Projectile magique.
 * Tout autre conteneur la refuse au parse, nommément. Un témoin par conteneur, avec son contrôle positif.
 * La fin d'un sort (`atExpiry`, #6043) ne s'écrit que dans un sort qui dure, et ce qu'une op porte sans durée propre
 * (`dureeDeLaSource`, #6723) dans une source qui la donne.
 */
import { describe, expect, it } from 'vitest';
import { flowSchema, gameOpSchema, passifsDe } from './mecanique/declarationsRecursives';
import { fenetreDeDeterminationSchema } from './mecanique/valeursDOp';
import { effectSchema, sceneFlowSchema } from '../defs-scenes/effets';
import { zoneBlastSchema } from '../defs-scenes/variantesDEffet';
import { rangee, schema as tablesSchema } from '../defs/regles/tables';
import etatsJson from '../../etats.json';
import stationsJson from '../../stations.json';
import tablesDeCoqueJson from '../../tables-de-coque.json';
import { schema as etatsSchema } from '../defs/combat/etats';
import { schema as stationsSchema } from '../defs/voyage/stations';
import { schema as tablesDeCoqueSchema } from '../defs/mer/tables-de-coque';
import { schema as psychologiesSchema } from '../defs/sante/psychology';
import { entree as sortEntree } from '../defs/magie/spells';
import { schema as manoeuvresSchema } from '../defs/creatures/maneuvers';
import { schema as trappingsSchema } from '../defs/objets/trappings';
import { noeudDuChamp } from '../validate';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { opsExecutees } from './mecanique/opsExecutees';

type Schema = Parameters<typeof parserSousCatalogue>[0];

const CREATURE = idDeFixture('creature', 'creature-de-la-fixture-5698');
const TABLE_QUI_POUSSE = idDeFixture('table', 'table-qui-pousse-de-la-fixture-5698');
const TABLE_QUI_TIRE_LA_POUSSEE = idDeFixture('table', 'table-qui-tire-la-poussee-de-la-fixture-5698');
const TABLE_QUI_SOIGNE = idDeFixture('table', 'table-qui-soigne-de-la-fixture-5698');
const TABLE_A_CONSEQUENCE = idDeFixture('table', 'table-a-consequence-de-la-fixture-5698');
const table = (id: string, ops: readonly unknown[]) => ({ id, type: 'tables', kind: 'tiree', label: id, die: { n: 1, sides: 10 }, source: { book: 'livre-de-base', page: 1 }, entries: [{ min: 1, max: 10, ops }] });
/** La base vivante, plus la créature qu'invoque le témoin de `summon` et les tables que tire le témoin de `rollTable`. */
const CATALOGUE = catalogueAvec({
  'creatures.json': [{
    id: CREATURE, type: 'creatures', label: 'Créature', source: { book: 'livre-de-base', page: 1 }, titre: null, folder: null,
    char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
  }],
  'tables.json': [
    table(TABLE_QUI_POUSSE, [{ op: 'push', metres: 2 }]),
    table(TABLE_QUI_TIRE_LA_POUSSEE, [{ op: 'rollTable', table: { id: TABLE_QUI_POUSSE } }]),
    table(TABLE_QUI_SOIGNE, [{ op: 'heal', amount: 1 }]),
  ],
} as never);

/** Les fautes du parse de `valeur` par `schema`, chacune `chemin message`. */
const fautes = (schema: Schema, valeur: unknown): string[] => {
  const r = parserSousCatalogue(schema, valeur, CATALOGUE);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};
const parse = (schema: Schema, valeur: unknown): boolean => fautes(schema, valeur).length === 0;

/** Le nœud que déclare le def de `fichier` pour son champ `champ` : le conteneur réel d'une entrée de dataset. */
const champ = (fichier: string, cle: string): Schema => {
  const noeud = noeudDuChamp(fichier, cle);
  if (!noeud) throw new Error(`${fichier} : aucun champ « ${cle} »`);
  return noeud as Schema;
};

const JOUEE = { op: 'heal', amount: 1 };
const DIFFEREE = { op: 'delayed', afterMinutes: 10, ops: [JOUEE] };
const ZONE = { op: 'zone', shape: 'disc', radiusM: 2, durationRounds: 3 };
const ZONE_DU_SORT = { op: 'zone', shape: 'disc', perRound: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [JOUEE] } } };
const GRATUITE = { op: 'grantFreeAttack', weapon: 'held', when: 'immediate' };
const MARQUEUR = { op: 'breakBlade' };
const INTERRUPTION = { op: 'interruptFocus' };
const INVOCATION = { op: 'summon', creature: { id: CREATURE }, count: 1 };
const RECONSTITUTION = { op: 'scheduleRespawn', creature: { id: 'self' }, delayDays: 1 };
const AVANCE = { op: 'avancerLaCoque' };
const CONDUITE = { op: 'conduire', virage: 90 };
const IMPARFAITE = { op: 'incantationImparfaite', gravite: 'mineure' };
const LIEN = { op: 'lierLaBete', trait: { id: 'familier-lie' } };
const NAISSANCE = { op: 'naitreLeFamilier' };
const DESAPPRENTISSAGE = { op: 'desapprendreLeTrait', trait: { id: 'dresse-magie' } };
const POUSSEE = { op: 'push', metres: 2 };
const TELEPORTATION = { op: 'teleport', metres: 2 };
const REBOND = { op: 'chain', when: { kind: 'always' }, maxBounces: 1, hopM: 2 };

const feuille = (ops: readonly unknown[], on = 'caster') => ({ type: 'ops', on, ops });
const effet = (ops: readonly unknown[], on?: string) => ({ kind: 'effet', effet: feuille(ops, on) });
const declenche = (ops: readonly unknown[], trigger = 'onHit') => [{ trigger, ...(trigger === 'onHorloge' ? { tousLes: { jours: 1 } } : {}), on: 'soi', flow: effet(ops) }];

/** Les conteneurs d'auteur, chacun avec l'enveloppe qui pose une liste d'ops là où son exécuteur la lit. */
const CONTENEURS = {
  'feuille de scène': (o: unknown) => parse(effectSchema, feuille([o], 'groupe')),
  'Flow de scène': (o: unknown) => parse(sceneFlowSchema, effet([o], 'groupe')),
  'sort (`spells.json` effects)': (o: unknown) => parse(champ('spells.json', 'effects'), effet([o])),
  'consommable (`trappings.json` consumable)': (o: unknown) => parse(champ('trappings.json', 'consumable'), effet([o])),
  'effet déclenché d’un Trait': (o: unknown) => parse(champ('traits.json', 'effects'), declenche([o])),
  'effet déclenché d’un Talent': (o: unknown) => parse(champ('talents.json', 'effects'), declenche([o])),
  'effet déclenché d’un État psychologique': (o: unknown) => parse(champ('psychology.json', 'effects'), declenche([o])),
  'effet à la touche d’un objet (`onHitEffects`)': (o: unknown) => parse(champ('trappings.json', 'onHitEffects'), declenche([o])),
  'effet déclenché d’une Manœuvre': (o: unknown) => parse(champ('maneuvers.json', 'effects'), declenche([o])),
  'effet déclenché d’un Domaine': (o: unknown) => parse(champ('domains.json', 'effects'), declenche([o])),
  'passif d’un État psychologique': (o: unknown) => parse(champ('psychology.json', 'passive'), [o]),
  'passif d’un Talent': (o: unknown) => parse(champ('talents.json', 'passive'), [o]),
  'passif d’un Trait': (o: unknown) => parse(champ('traits.json', 'passive'), [o]),
  'passif de la famille fermée': (o: unknown) => parse(passifsDe(), [o]),
  'Flow de catalogue (critique, maladie)': (o: unknown) => parse(flowSchema, effet([o])),
  'liste exécutée (`executeesDe`)': (o: unknown) => parse(opsExecutees(), [o]),
  'rangée `ops` de `tables.json`': (o: unknown) => parse(rangee, { min: 1, max: 10, ops: [o] }),
  'conséquence d’une rangée de `tables.json`': (o: unknown) => parse(tablesSchema, [{ ...table(TABLE_A_CONSEQUENCE, []), entries: [{ min: 1, max: 10, ops: [], consequence: effet([o], 'heros') }] }]),
  'souffle de zone d’une scène': (o: unknown) => parse(zoneBlastSchema, { type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 1, ops: [o] }),
};
type Conteneur = keyof typeof CONTENEURS;
const TOUS = Object.keys(CONTENEURS) as Conteneur[];

/** Les conteneurs que joue le walker de combat, ses crochets compris. */
const DU_WALKER: Conteneur[] = ['sort (`spells.json` effects)', 'effet déclenché d’un Trait', 'effet déclenché d’un Talent', 'effet déclenché d’un État psychologique', 'effet à la touche d’un objet (`onHitEffects`)'];

/** Pour chaque op à crochet, son témoin et, parmi les `CONTENEURS`, ceux qui la jouent. */
const OUVERTS: { op: string; temoin: (c: Conteneur) => unknown; ouverts: Conteneur[] }[] = [
  {
    op: 'delayed', temoin: () => DIFFEREE,
    ouverts: ['feuille de scène', 'Flow de scène', 'sort (`spells.json` effects)', 'consommable (`trappings.json` consumable)'],
  },
  {
    op: 'zone', temoin: (c) => (c === 'sort (`spells.json` effects)' ? ZONE_DU_SORT : ZONE),
    ouverts: ['sort (`spells.json` effects)', 'effet déclenché d’un Trait', 'effet déclenché d’un Talent', 'effet déclenché d’un État psychologique', 'effet à la touche d’un objet (`onHitEffects`)'],
  },
  {
    op: 'grantFreeAttack', temoin: (c) => (c === 'passif d’un État psychologique' ? { ...GRATUITE, when: 'available' } : GRATUITE),
    ouverts: ['sort (`spells.json` effects)', 'effet déclenché d’un Trait', 'effet déclenché d’un Talent', 'effet déclenché d’un État psychologique', 'effet à la touche d’un objet (`onHitEffects`)', 'effet déclenché d’une Manœuvre', 'passif d’un État psychologique'],
  },
  ...[INVOCATION, RECONSTITUTION, INTERRUPTION, IMPARFAITE, LIEN, NAISSANCE, DESAPPRENTISSAGE].map((temoin) => ({ op: temoin.op, temoin: () => temoin, ouverts: TOUS.filter((c) => c === 'consommable (`trappings.json` consumable)' || c === 'effet déclenché d’une Manœuvre' || c === 'effet déclenché d’un Domaine' || c === 'rangée `ops` de `tables.json`' || DU_WALKER.includes(c)) })),
  ...[AVANCE, CONDUITE].map((temoin) => ({ op: temoin.op, temoin: () => temoin, ouverts: [...DU_WALKER, 'effet déclenché d’une Manœuvre'] as Conteneur[] })),
  { op: 'push', temoin: () => POUSSEE, ouverts: [...DU_WALKER, 'rangée `ops` de `tables.json`'] },
  { op: 'teleport', temoin: () => TELEPORTATION, ouverts: ['sort (`spells.json` effects)', 'effet déclenché d’une Manœuvre'] },
  { op: 'chain', temoin: () => REBOND, ouverts: ['sort (`spells.json` effects)'] },
];

describe('#7422 — l’op du walker de combat d’une manœuvre ne se joue que sur soi', () => {
  const manoeuvre = (ciblage: string, op: unknown) => [{
    id: 'manoeuvre-de-la-fixture-7422', type: 'maneuvers', label: 'Manœuvre', kind: 'hurlement', activation: 'action', coutEnAvantage: 0, ciblage,
    effects: declenche([op]), source: { book: 'livre-de-base', page: 1 }, rendu: null,
  }];
  const REFUS = '0.effects manoeuvre-de-la-fixture-7422 : une op du walker de combat ne se joue que d’une manœuvre sur soi (« ciblage: soi »)';

  it('sur soi : admise ; en mêlée, à distance ou en zone : refusée', () => {
    expect(fautes(manoeuvresSchema, manoeuvre('soi', INVOCATION))).toEqual([]);
    for (const ciblage of ['melee', 'distance', 'zone', 'toutAutour']) expect(fautes(manoeuvresSchema, manoeuvre(ciblage, INVOCATION))).toEqual([REFUS]);
    expect(fautes(manoeuvresSchema, manoeuvre('melee', JOUEE))).toEqual([]);
  });

  it('#7491 — la route : elle mène à une seule cible par « vers », joue les ops de conduite et nulle autre du walker', () => {
    const ROUTE = '0.effects manoeuvre-de-la-fixture-7422 : « avancerLaCoque » mène à une cible (« vers », un seul) et finit son avance (« reste ») sous le ciblage « surLaRoute », et sous lui seul.';
    const sousLaRoute = (...ops: object[]) => manoeuvre('surLaRoute', JOUEE).map((m) => ({ ...m, effects: declenche(ops) }));
    const [flanc, contact, reste] = [{ ...AVANCE, vers: 'flanc' }, { ...AVANCE, vers: 'contact' }, { ...AVANCE, reste: true }];
    for (const ops of [[flanc], [contact, reste], [flanc, CONDUITE, AVANCE]]) expect(fautes(manoeuvresSchema, sousLaRoute(...ops))).toEqual([]);
    for (const ops of [[AVANCE], [reste], [flanc, contact]]) expect(fautes(manoeuvresSchema, sousLaRoute(...ops))).toEqual([ROUTE]);
    expect(fautes(manoeuvresSchema, sousLaRoute(flanc, INVOCATION))).toEqual([REFUS]);
    for (const op of [flanc, reste]) expect(fautes(manoeuvresSchema, manoeuvre('soi', op))).toEqual([ROUTE]);
    expect(gameOpSchema.safeParse({ ...flanc, reste: true }).success).toBe(false);
  });
});

describe('#5676 — une op à crochet n’est exprimable que là où son exécuteur la joue', () => {
  it.each(TOUS)('%s : bien formé hors de l’op à crochet', (conteneur) => {
    expect(CONTENEURS[conteneur](JOUEE)).toBe(true);
  });

  it.each(OUVERTS)('$op : parmi les conteneurs, admise par ceux qui la jouent et eux seuls', ({ temoin, ouverts }) => {
    expect(TOUS.filter((c) => CONTENEURS[c](temoin(c)))).toEqual(ouverts);
  });

  it('`breakBlade` : admise par aucun conteneur d’auteur', () => {
    expect(TOUS.filter((c) => CONTENEURS[c](MARQUEUR))).toEqual([]);
  });

  it('hors de son régime, le refus se dit à son `op`', () => {
    expect(fautes(flowSchema, effet([DIFFEREE]))).toContain('effet.ops.0.op « delayed » est une op différée : ce conteneur ne la joue pas.');
    expect(fautes(effectSchema, feuille([ZONE], 'groupe'))).toContain('ops.0.op « zone » est une zone : ce conteneur ne la joue pas.');
    expect(fautes(passifsDe(), [GRATUITE])).toContain('0.op « grantFreeAttack » est une attaque gratuite : ce conteneur ne la joue pas.');
    expect(fautes(effectSchema, feuille([MARQUEUR], 'groupe'))).toContain('ops.0.op « breakBlade » est une op interne au combat : ce conteneur ne la joue pas.');
    expect(fautes(flowSchema, effet([POUSSEE]))).toContain('effet.ops.0.op « push » est une poussée : ce conteneur ne la joue pas.');
    expect(fautes(flowSchema, effet([INVOCATION]))).toContain('effet.ops.0.op « summon » est une op du walker de combat : ce conteneur ne la joue pas.');
    expect(fautes(rangee, { min: 1, max: 10, ops: [CONDUITE] })).toContain('ops.0.op « conduire » est une op de conduite d’un véhicule : ce conteneur ne la joue pas.');
    expect(fautes(champ('traits.json', 'effects'), declenche([TELEPORTATION]))).toContain('0.flow.effet.ops.0.op « teleport » est une téléportation : ce conteneur ne la joue pas.');
    expect(fautes(champ('traits.json', 'effects'), declenche([REBOND]))).toContain('0.flow.effet.ops.0.op « chain » est un rebond de Projectile magique : ce conteneur ne la joue pas.');
  });
});

describe('#5698 — une table référencée ne se tire que d’un conteneur qui joue chacune de ses ops', () => {
  const tirer = (id: string) => ({ op: 'rollTable', table: { id } });
  const TIRENT_UNE_TABLE = TOUS.filter((c) => CONTENEURS[c](tirer(TABLE_QUI_SOIGNE)));

  it('une table sans op restreinte : tirée par tout conteneur qui tire une table', () => {
    expect(TIRENT_UNE_TABLE).toEqual(expect.arrayContaining([...DU_WALKER, 'effet déclenché d’une Manœuvre', 'feuille de scène', 'Flow de catalogue (critique, maladie)']));
  });

  it.each([TABLE_QUI_POUSSE, TABLE_QUI_TIRE_LA_POUSSEE])('%s : tirée par les seuls conteneurs qui jouent la poussée', (id) => {
    expect(TIRENT_UNE_TABLE.filter((c) => CONTENEURS[c](tirer(id)))).toEqual([...DU_WALKER, 'rangée `ops` de `tables.json`']);
  });

  it('hors de son régime, le refus se dit à son `table.id`', () => {
    expect(fautes(flowSchema, effet([tirer(TABLE_QUI_TIRE_LA_POUSSEE)])))
      .toContain(`effet.ops.0.table.id « rollTable » : la table « ${TABLE_QUI_TIRE_LA_POUSSEE} » porte « push », une poussée : ce conteneur ne la joue pas.`);
  });
});

describe('EDOC 104 l.52 — la rangée en ligne d’un `rollTable` joue l’op à crochet que joue son conteneur', () => {
  const enLigne = (o: unknown) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [o] }] });
  const TIRENT = TOUS.filter((c) => CONTENEURS[c](enLigne(JOUEE)));

  it.each([INVOCATION, RECONSTITUTION, POUSSEE, TELEPORTATION])('$op : admise, à toute profondeur, par les conteneurs qui la jouent et eux seuls', (o) => {
    const ouverts = TIRENT.filter((c) => CONTENEURS[c](o));
    expect(ouverts).toContain('sort (`spells.json` effects)');
    expect(TIRENT.filter((c) => CONTENEURS[c](enLigne(o)))).toEqual(ouverts);
    expect(TIRENT.filter((c) => CONTENEURS[c](enLigne(enLigne(o))))).toEqual(ouverts);
  });

  it.each([DIFFEREE, ZONE, ZONE_DU_SORT, GRATUITE, REBOND])('$op, que seule une feuille porte : refusée dans toute rangée', (o) => {
    expect(TOUS.filter((c) => CONTENEURS[c](enLigne(o)))).toEqual([]);
  });

  it('hors de son régime, le refus se dit à son `op`', () => {
    expect(fautes(flowSchema, effet([enLigne(INVOCATION)])))
      .toEqual(['effet.ops.0.entries.0.ops.0.op GameOp « rollTable » : « summon » est une op du walker de combat : ce conteneur ne la joue pas.']);
  });
});

describe('#5676 — le `delayed` d’une rangée en ligne ne se programme que dans une table du navire', () => {
  const NAVIRE = { op: 'equipage', delta: 1 };
  const table = (...rangees: unknown[][]) => ({ op: 'rollTable', die: { n: 1, sides: rangees.length }, entries: rangees.map((ops, i) => ({ min: i + 1, max: i + 1, ops })) });
  const MESSAGE = '« delayed » d’une rangée ne se programme que dans une table du navire, sous une feuille « on: navire ».';

  it('table du navire, sous une feuille du navire : admis', () => {
    expect(fautes(effectSchema, feuille([table([NAVIRE], [DIFFEREE])], 'navire'))).toEqual([]);
  });

  it('table sans op de navire, sous une feuille du navire : refusé à son op', () => {
    expect(fautes(effectSchema, feuille([table([JOUEE], [DIFFEREE])], 'navire'))).toEqual([`ops.0.entries.1.ops.0.op ${MESSAGE}`]);
  });

  it('table imbriquée sans op de navire, sous une table du navire : refusé à son op', () => {
    expect(fautes(effectSchema, feuille([table([NAVIRE], [table([DIFFEREE])])], 'navire'))).toEqual([`ops.0.entries.1.ops.0.entries.0.ops.0.op ${MESSAGE}`]);
  });

  it('sous une feuille du groupe : refusé à son op', () => {
    expect(fautes(effectSchema, feuille([table([JOUEE], [DIFFEREE])], 'groupe'))).toEqual([`ops.0.entries.1.ops.0.op ${MESSAGE}`]);
  });

  it('dans un Flow de catalogue : refusé comme op différée', () => {
    expect(fautes(flowSchema, effet([table([DIFFEREE])]))).toEqual(['effet.ops.0.entries.0.ops.0.op GameOp « rollTable » : « delayed » est une op différée : ce conteneur ne la joue pas.']);
  });
});

describe('#7491 — une rangée en ligne ne porte aucune op de conduite', () => {
  const enLigne = (op: unknown) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [op] }] });
  const refus = (op: { op: string }) => `0.flow.effet.ops.0.entries.0.ops.0.op GameOp « rollTable » : « ${op.op} » est une op de conduite d’un véhicule : ce conteneur ne la joue pas.`;

  it.each(['maneuvers.json', 'traits.json'])('%s : refusée à son `op`', (dataset) => {
    expect(fautes(champ(dataset, 'effects'), declenche([enLigne(JOUEE)]))).toEqual([]);
    for (const op of [AVANCE, CONDUITE]) expect(fautes(champ(dataset, 'effects'), declenche([enLigne(op)]))).toEqual([refus(op)]);
  });
});

describe('#5676 — l’attaque gratuite passive d’un État psychologique ne se joue que « proposée »', () => {
  const livre = idDeFixture('book', 'livre-de-la-fixture-5676');
  const CAT = catalogueAvec({ 'books.json': [{ id: livre, type: 'books', label: 'Livre de la fixture', abbr: 'F.+', langue: 'VF', folder: null }] } as never);
  const etat = (when: string) => [{ id: 'etat-de-la-fixture-5676', type: 'psychology', label: 'État', marqueCouleur: '#c0301e', desc: 'Texte.', source: { book: livre, page: 1 }, rendu: null, passive: [{ ...GRATUITE, when }] }];
  const refus = (when: string) => {
    const r = parserSousCatalogue(psychologiesSchema, etat(when), CAT);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
  };

  it('« proposée » : admise', () => {
    expect(refus('available')).toEqual([]);
  });

  it('« immédiate » : refusée à son `when`', () => {
    expect(refus('immediate')).toEqual(['0.passive.0.when grantFreeAttack : en passif, l’attaque gratuite ne se joue que « proposée ».']);
  });
});

describe('#5676 — l’attaque gratuite d’un effet déclenché ne se joue qu’à `onHit`, `onCharged`, `onGainCondition`, `onRoundStart` ou `onCombatEnd`', () => {
  const effets = champ('traits.json', 'effects');

  it.each(['onHit', 'onCharged', 'onGainCondition', 'onRoundStart'])('%s : admise', (trigger) => {
    expect(fautes(effets, declenche([GRATUITE], trigger))).toEqual([]);
  });

  it('onCombatEnd : admise vers le plus proche, et à lui seul', () => {
    const versLePlusProche = { ...GRATUITE, versLePlusProche: { id: 'vivant' } };
    const faute = '0.trigger une attaque gratuite va « versLePlusProche » à « onCombatEnd », qui n’a pas de victime, et à lui seul.';
    expect(fautes(effets, declenche([versLePlusProche], 'onCombatEnd'))).toEqual([]);
    expect(fautes(effets, declenche([GRATUITE], 'onCombatEnd'))).toEqual([faute]);
    expect(fautes(effets, declenche([versLePlusProche], 'onHit'))).toEqual([faute]);
  });

  it.each(['onTurnStart', 'onCrit'])('%s : refusée à son déclencheur', (trigger) => {
    expect(fautes(effets, declenche([GRATUITE], trigger))).toEqual([
      `0.trigger attaque gratuite au déclencheur « ${trigger} » : « grantFreeAttack » ne se joue qu’à « onHit » ou « onCharged » ou « onGainCondition » ou « onRoundStart » ou « onCombatEnd ».`,
    ]);
  });
});

describe('#5676 #5699 #7587 — l’op à dé d’un effet déclenché, zone comprise, ne se tire pas d’un déclencheur qui n’ouvre aucun dé', () => {
  const effets = champ('traits.json', 'effects');
  const CHUTE = { op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } };

  const OPS_A_DE = { chute: CHUTE, zone: { ...ZONE, durationRounds: { dice: { n: 1, sides: 10 } } } };
  const cas = (triggers: readonly string[]) => triggers.flatMap((trigger) => Object.entries(OPS_A_DE).map(([nom, op]) => [nom, trigger, op] as const));

  it.each(cas(['onRoundStart', 'onHit', 'onSlain']))('%s à %s : admise', (_nom, trigger, op) => {
    expect(fautes(effets, declenche([op], trigger))).toEqual([]);
  });

  it.each(['onHorloge', 'onOwnTestFailed'])('%s attend son dé : la chute y est admise, la zone y manque de crochet', (trigger) => {
    expect(fautes(effets, declenche([OPS_A_DE.chute], trigger))).toEqual([]);
    expect(fautes(effets, declenche([OPS_A_DE.zone], trigger))).toEqual([
      `0.trigger op à crochet au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun crochet ne la joue.`,
    ]);
  });

  it.each(cas(['onWake', 'onAgression']))('%s à %s : refusée à son déclencheur', (_nom, trigger, op) => {
    expect(fautes(effets, declenche([op], trigger))).toEqual([
      `0.trigger op à dé au déclencheur « ${trigger} » : ce déclencheur se joue sans ouvrir de dé à la porte.`,
    ]);
  });

  it('une op sans dé à l’horloge : admise', () => {
    expect(fautes(effets, declenche([JOUEE], 'onHorloge'))).toEqual([]);
  });
});

/** MUTATION : la garde du flux d’`onRoundEnd` retirée de `mecanique/` — rouge. */
describe('#5172 — le Test ou le choix d’un effet de fin de Round s’ouvre à la racine de son flux', () => {
  const effets = champ('traits.json', 'effects');
  const rien = { kind: 'sequence', etapes: [] };
  const TEST = { kind: 'test', test: { characteristic: 'endurance' }, reussite: rien, echec: rien };
  const SI = { kind: 'si', condition: { kind: 'always' }, alors: TEST };
  const effet = (flow: unknown, trigger = 'onRoundEnd') => [{ trigger, on: 'soi', flow }];

  it('à la racine : admis', () => {
    expect(fautes(effets, effet(TEST))).toEqual([]);
  });

  it.each([['si', SI], ['séquence', { kind: 'sequence', etapes: [TEST] }]])('sous « %s » : refusé en fin de Round, admis à son début', (_nom, flow) => {
    expect(fautes(effets, effet(flow))).toEqual([
      '0.flow Test ou choix enfoui au déclencheur « onRoundEnd » : ce Test s’ouvre à la racine du flux, sa condition s’écrit à sa porte (`when`).',
    ]);
    expect(fautes(effets, effet(flow, 'onRoundStart'))).toEqual([]);
  });
});

describe('#5698 — l’op d’un crochet du walker de combat ne se joue pas d’un déclencheur hors du combat', () => {
  const effets = champ('traits.json', 'effects');
  const cas = (triggers: readonly string[]) => triggers.flatMap((trigger) => [INVOCATION, POUSSEE].map((op) => [op.op, trigger, op] as const));

  it.each(cas(['onRoundStart', 'onHit', 'onDeath']))('%s à %s : admise', (_nom, trigger, op) => {
    expect(fautes(effets, declenche([op], trigger))).toEqual([]);
  });

  it('l’invocation se joue du Test raté de son porteur, hors du combat aussi : admise (VDM 67 l.27)', () => {
    expect(fautes(effets, declenche([INVOCATION], 'onOwnTestFailed'))).toEqual([]);
  });

  it('sous la seule Condition d’un Round de combat, le flux ne se joue jamais hors du combat : admise', () => {
    const sous = (kind: string) => declenche([POUSSEE], 'onHorloge').map((e) => ({ ...e, flow: { kind: 'si', condition: { kind }, alors: e.flow } }));
    expect(fautes(effets, sous('roundDeCombat'))).toEqual([]);
    expect(fautes(effets, sous('always'))).toHaveLength(1);
  });

  it.each([...cas(['onHorloge', 'onWake']), ['push', 'onOwnTestFailed', POUSSEE] as const])('%s à %s : refusée à son déclencheur', (_nom, trigger, op) => {
    expect(fautes(effets, declenche([op], trigger))).toEqual([
      `0.trigger op à crochet au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun crochet ne la joue.`,
    ]);
  });
});

describe('la période `tousLes` : en Rounds à `onRoundEnd`, en temps à `onHorloge`', () => {
  const effets = champ('traits.json', 'effects');
  const periodique = (trigger: string, tousLes?: unknown) => fautes(effets, declenche([JOUEE], 'onHit').map((e) => ({ ...e, trigger, ...(tousLes === undefined ? {} : { tousLes }) })));

  it.each([
    ['onRoundEnd', 6], ['onRoundEnd', { bonusOf: 'endurance' }], ['onRoundEnd', undefined],
    ['onHorloge', { minutes: 10 }], ['onHorloge', { jours: 1 }], ['onHorloge', { semaines: 2 }], ['onHorloge', { mois: 1 }],
  ])('%s, %j : admise', (trigger, tousLes) => {
    expect(periodique(trigger, tousLes)).toEqual([]);
  });

  it.each([
    ['onRoundEnd', { minutes: 10 }], ['onHorloge', 6], ['onHorloge', { bonusOf: 'endurance' }], ['onHorloge', undefined],
    ['onHorloge', { minutes: 0 }], ['onHit', 6], ['onWake', { jours: 1 }],
  ])('%s, %j : refusée', (trigger, tousLes) => {
    expect(periodique(trigger, tousLes)).not.toEqual([]);
  });
});

describe('#4202 #5676 — hors sort, la zone porte sa durée et, en disque, son rayon (`crochetDeZone`)', () => {
  const effets = champ('traits.json', 'effects');
  const sans = (cle: string) => Object.fromEntries(Object.entries(ZONE).filter(([k]) => k !== cle));

  it('durée et rayon : admise ; un mur sans rayon : admis', () => {
    expect(fautes(effets, declenche([ZONE]))).toEqual([]);
    expect(fautes(effets, declenche([{ ...sans('radiusM'), shape: 'wall', longueurM: 2 }]))).toEqual([]);
  });

  it('sans « durationRounds » : refusée', () => {
    expect(fautes(effets, declenche([sans('durationRounds')]))).toEqual(['0.flow.effet.ops.0 op « zone » hors sort sans « durationRounds » : la zone porte sa durée.']);
  });

  it('en disque sans « radiusM » : refusée', () => {
    expect(fautes(effets, declenche([sans('radiusM')]))).toEqual(['0.flow.effet.ops.0 op « zone » hors sort en disque sans « radiusM » : aucune Zone d’Effet ne le donne.']);
  });
});

describe('#5676 — la zone d’un sort est celle que `placeSpellZone` pose', () => {
  const effets = champ('spells.json', 'effects');
  const sequence = (...etapes: unknown[]) => ({ kind: 'sequence', etapes });

  it('une zone sans durée, dans une feuille `on: caster` de premier niveau : admise', () => {
    expect(fautes(effets, sequence(effet([JOUEE], 'target'), effet([ZONE_DU_SORT])))).toEqual([]);
  });

  it('une zone à durée propre : refusée à sa durée', () => {
    expect(fautes(effets, effet([ZONE]))).toEqual(['effet.ops.0.durationRounds la zone d’un sort dure ce que dure le sort : sans « durationRounds ».']);
  });

  it('une seconde zone : refusée', () => {
    expect(fautes(effets, effet([ZONE_DU_SORT, ZONE_DU_SORT]))).toEqual([]);
  });

  it('une zone hors d’une feuille `on: caster` de premier niveau : refusée', () => {
    const message = 'la zone d’un sort se pose depuis une feuille « on: caster » de premier niveau.';
    expect(fautes(effets, effet([ZONE_DU_SORT], 'target'))).toEqual([`effet.ops.0 ${message}`]);
    const test = { kind: 'test', test: { characteristic: 'force-mentale' }, reussite: effet([ZONE_DU_SORT]), echec: effet([]) };
    expect(fautes(effets, test)).toEqual([`reussite.effet.ops.0 ${message}`]);
  });
});

describe('#5698 — le rebond d’un sort est celui que `applyCast` déclare à la touche de son Projectile magique', () => {
  const effets = champ('spells.json', 'effects');
  const sort = (missile: boolean) => ({
    id: 'sort-de-la-fixture-5698', type: 'spells', label: 'Sort', famille: 'arcane', cn: 4,
    range: { kind: 'self' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: 'Texte.', source: { book: 'guide-frenchy', page: 1 },
    ...(missile ? { missile: true, damage: 0 } : {}), effects: effet([REBOND]),
  });

  it('un rebond dans une feuille `on: caster` de premier niveau, d’un Projectile magique : admis', () => {
    expect(fautes(sortEntree, sort(true))).toEqual([]);
  });

  it('un rebond hors d’un Projectile magique : refusé', () => {
    expect(fautes(sortEntree, sort(false))).toEqual(['effects op « chain » : le rebond est celui d’un Projectile magique (« missile »).']);
  });

  it('un second rebond, ou un rebond hors d’une feuille `on: caster` de premier niveau : refusé', () => {
    expect(fautes(effets, effet([REBOND, REBOND]))).toEqual(['effet.ops.1 un sort déclare un seul rebond.']);
    expect(fautes(effets, effet([REBOND], 'target'))).toEqual(['effet.ops.0 le rebond d’un sort se pose depuis une feuille « on: caster » de premier niveau.']);
  });
});

describe('#6043 — la fin d’un sort (`atExpiry`) ne s’écrit que dans un sort qui dure', () => {
  const sort = (duration: unknown, propre: object = {}) => ({
    id: 'sort-de-la-fixture-6043', type: 'spells', label: 'Sort', famille: 'arcane', cn: 4,
    range: { kind: 'self' }, target: { kind: 'count', n: 1 }, duration, desc: 'Texte.', source: { book: 'guide-frenchy', page: 1 },
    effects: effet([{ op: 'atExpiry', flow: effet([JOUEE], 'target'), ...propre }], 'target'),
  });

  it('un sort à durée en Rounds : admis', () => {
    expect(fautes(sortEntree, sort({ kind: 'rounds', value: 3 }))).toEqual([]);
  });

  it('un sort instantané : refusé', () => {
    expect(fautes(sortEntree, sort({ kind: 'instant' }))).toEqual(['effects op « atExpiry » : un sort sans durée ne s’achève pas, sa fin ne se jouerait jamais.']);
  });

  it('un sort instantané dont l’op déclare sa durée (`durationRounds`) : admis', () => {
    expect(fautes(sortEntree, sort({ kind: 'instant' }, { durationRounds: 1 }))).toEqual([]);
  });
});

describe('#7493 — un Rituel sans durée pose ses effets déclenchés à demeure', () => {
  const sort = (over: object) => ({
    id: 'sort-de-la-fixture-7493', type: 'spells', label: 'Sort', famille: 'arcane', cn: 4,
    range: null, target: null, duration: null, desc: 'Texte.', source: { book: 'guide-frenchy', page: 1 },
    effects: effet([{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeath', on: 'invocation', flow: effet([JOUEE], 'target') }] }]), ...over,
  });
  const refus = ['effects op « effetsDeclenches » : un sort sans durée ne porte ses effets déclenchés à aucun moment, sauf à leur propre échéance.'];

  it('un Rituel sans durée : admis', () => {
    expect(fautes(sortEntree, sort({ isRitual: true }))).toEqual([]);
  });

  it('un Rituel instantané, ou un sort ordinaire sans durée : refusé', () => {
    expect(fautes(sortEntree, sort({ isRitual: true, duration: { kind: 'instant' } }))).toEqual(refus);
    expect(fautes(sortEntree, sort({}))).toEqual(refus);
  });
});

describe('#6723 — ce qu’une op porte a une durée, de l’op ou de sa source', () => {
  const PORTEES = [
    ['un État porté', { op: 'condition', id: { id: 'sonne' }, carried: true }],
    ['un symptôme octroyé sans maladie', { op: 'grantSymptom', symptom: { id: 'nausee' } }],
    ['une Ivresse d’emblée', { op: 'intoxicate', ivre: true }],
  ] as const;
  const GESTE = { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'Démangeaison' }, reussite: effet([JOUEE], 'target'), echec: { kind: 'sequence', etapes: [] } };
  const source = { book: 'guide-frenchy', page: 1 };
  const refusee = (chemin: string) => [expect.stringMatching(new RegExp(`^${chemin}.*exige une durée`))];
  const sort = (duration: unknown, op: unknown, variants?: unknown) => ({
    id: 'sort-de-la-fixture-6723', type: 'spells', label: 'Sort', famille: 'arcane', cn: 4,
    range: { kind: 'self' }, target: { kind: 'count', n: 1 }, duration, desc: 'Texte.', source, effects: effet([op], 'target'), ...(variants ? { variants } : {}),
  });
  const potion = (over: object) => [{ id: 'potion-de-la-fixture-6723', type: 'trappings', label: 'Potion', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...over }];

  it.each(PORTEES)('%s sans durée : refusé d’un Flow de scène et d’une rangée de table, admis avec la sienne', (_cas, op) => {
    expect(fautes(sceneFlowSchema, effet([op], 'groupe'))).toEqual(refusee('effet.ops.0'));
    expect(fautes(rangee, { min: 1, max: 10, ops: [op] })).toEqual(refusee('ops.0'));
    expect(fautes(sceneFlowSchema, effet([{ ...op, durationMinutes: 10 }], 'groupe'))).toEqual([]);
  });

  it.each(PORTEES)('%s sans durée, dans un Sort : la Durée du Sort la donne, sauf instantanée, spéciale ou absente, variante comprise', (_cas, op) => {
    expect(fautes(sortEntree, sort({ kind: 'rounds', value: 3 }, op))).toEqual([]);
    for (const duration of [{ kind: 'instant' }, { kind: 'special', texte: 'Spéciale.' }, null]) expect(fautes(sortEntree, sort(duration, op))).toEqual(refusee('effects'));
    expect(fautes(sortEntree, sort({ kind: 'rounds', value: 3 }, op, [{ when: { coeur: '5e' }, source, duration: { kind: 'instant' } }]))).toEqual(refusee('variants.0.effects'));
  });

  it.each(PORTEES)('%s sans durée, dans un consommable : `consumableDuration` la donne, variante comprise', (_cas, op) => {
    const consumable = effet([op], 'caster');
    expect(fautes(trappingsSchema, potion({ consumable, consumableDuration: { heures: 1 } }))).toEqual([]);
    expect(fautes(trappingsSchema, potion({ consumable }))).toEqual(refusee('0.consumable'));
    expect(fautes(trappingsSchema, potion({ variants: [{ when: { coeur: '5e' }, source, consumable }] }))).toEqual(refusee('0.variants.0.consumable'));
  });

  it('un geste offert par un Sort de 3 Rounds, sans Test, prend sa durée ; hors des trois coûts, il se refuse', () => {
    const geste = { op: 'gesteOffert', viseUnAdversaire: true, flow: effet([{ op: 'wounds', amount: 4 }], 'target') };
    const rounds = { kind: 'rounds', value: 3 };
    for (const op of [geste, { ...geste, cout: 'mouvement' }, { ...geste, cout: 'gratuit' }]) expect(fautes(sortEntree, sort(rounds, op))).toEqual([]);
    expect(fautes(sortEntree, sort(rounds, { ...geste, cout: 'tour' }))).not.toEqual([]);
  });

  it.each([...PORTEES, ['un geste offert', { op: 'gesteOffert', minutes: 10, flow: GESTE }]] as const)('%s sans durée, dans une op différée de consommable : sa durée (`forMinutes`) la donne', (_cas, op) => {
    const differee = (duree: object) => effet([{ op: 'delayed', afterMinutes: 5, ...duree, ops: [op] }], 'caster');
    expect(fautes(trappingsSchema, potion({ consumable: differee({ forMinutes: 40 }) }))).toEqual([]);
    expect(fautes(trappingsSchema, potion({ consumable: differee({}) }))).toEqual(refusee('0.consumable'));
  });

  it('une durée de consommable sans aucune composante est refusée', () => {
    expect(fautes(trappingsSchema, potion({ consumable: effet([JOUEE], 'caster'), consumableDuration: {} }))).toEqual([expect.stringContaining('0.consumableDuration')]);
  });
});

describe('#7587 — ce qui se joue sans ouvrir de dé à la porte refuse le dé', () => {
  const DE = { dice: { n: 1, sides: 10 } };

  it('l’op tenue à chaque Round', () => {
    const chaqueRound = (amount: unknown) => fautes(gameOpSchema, { op: 'perRound', ops: [{ op: 'heal', amount }] });
    expect(chaqueRound(2)).toEqual([]);
    expect(chaqueRound(DE)).toEqual(['ops.0 GameOp « perRound » : op « heal » à dé : elle se joue ici sans ouvrir de dé à la porte.']);
  });

  it('le palier d’un seuil', () => {
    const auSeuil = (amount: unknown) => fautes(gameOpSchema, { op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 8, ops: [{ op: 'heal', amount }] }] });
    expect(auSeuil({ rolled: true })).toEqual([]);
    expect(auSeuil(DE)).toEqual([expect.stringContaining('op « heal » à dé : elle se joue ici sans ouvrir de dé à la porte.')]);
  });

  it.each([
    ['l’effet d’une station', stationsSchema, stationsJson, 'passive'],
    ['la sortie d’un État', etatsSchema, etatsJson, 'aLaSortie'],
    ['les Éclats d’une table de coque', tablesDeCoqueSchema, tablesDeCoqueJson, 'shrapnelHit'],
  ] as const)('%s', (_cas, schema, doc, champ) => {
    const avec = (amount: unknown) => fautes(schema, [{ ...doc[0], [champ]: [{ op: 'heal', amount }] }]);
    const refus = expect.stringContaining(`0.${champ}.0`);
    expect(avec(2)).not.toContainEqual(expect.stringContaining('à dé'));
    expect(avec(DE)).toContainEqual(refus);
    expect(avec(DE)).toContainEqual(expect.stringContaining('op « heal » à dé : elle se joue ici sans ouvrir de dé à la porte.'));
  });

  it('la sortie d’un État ne forge aucun objet, et seule une pose y dure un temps d’horloge (#5101)', () => {
    const sortie = (...aLaSortie: object[]) => fautes(etatsSchema, [{ ...etatsJson[0], aLaSortie }]);
    const pose = { op: 'condition', id: { id: 'extenue' }, value: 3 };
    const [objet, horloge] = [expect.stringContaining('la sortie d’un État ne crée aucun objet'), expect.stringContaining('seule la pose d’un État dure un temps d’horloge')];
    for (const op of [pose, { ...pose, durationMinutes: 5 }, { op: 'wounds', amount: 1 }]) expect(sortie(op)).toEqual(sortie());
    for (const op of [{ op: 'giveTrapping', objet: { id: 'dague' } }, { op: 'perRound', ops: [{ op: 'money', montant: { brass: 1 } }] }]) expect(sortie(op)).toContainEqual(objet);
    for (const op of [{ ...pose, durationHours: 1, carried: true }, { ...pose, jusquALAube: true }]) expect(sortie(op)).toContainEqual(horloge);
  });

  it.each(['grantTrait', 'domeWard'])('%s : le Trait qu’elle accorde, ou qu’il confère, porte un Indice écrit, jamais une fourchette', (op) => {
    const accorde = (trait: object) => fautes(gameOpSchema, { op, trait: { id: 'arme', value: 3, ...trait } });
    const refus = expect.stringContaining('une op accorde un Indice écrit, jamais une fourchette à tirer.');
    expect(accorde({})).toEqual([]);
    expect(fautes(gameOpSchema, { op, trait: { id: 'peur', plage: { min: 1, max: 2 } } })).toContainEqual(refus);
    expect(accorde({ confere: [{ id: 'peur', plage: { min: 1, max: 2 } }] })).toContainEqual(refus);
  });

  it.each([['rounds', 'left'], ['clock', 'minutes']])('la durée d’une fenêtre de Détermination (%s)', (scale, champDeDuree) => {
    expect(parse(fenetreDeDeterminationSchema, { echelle: scale, [champDeDuree]: 2 })).toBe(true);
    expect(parse(fenetreDeDeterminationSchema, { echelle: scale, [champDeDuree]: DE })).toBe(false);
  });
});
