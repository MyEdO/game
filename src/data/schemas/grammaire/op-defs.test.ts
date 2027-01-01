/**
 * `OP_DEFS` (`grammaire/mecanique/opsRecursives.ts`) — payload strict par op, refus au site.
 */
import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { elanFixe } from '../../../engine/elan.testkit';
import { idsDeTest } from '../../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import { conditionSchema } from './mecanique/conditions';
import { gameOpSchema, mecaniqueDe } from './mecanique/declarationsRecursives';
import { OP_DEFS } from './mecanique/opsRecursives';
import { REGIMES_DE_SCENE, REGIMES_DU_MONDE } from './mecanique/regimes';
import { defDe, enfantsDe, ouverts, valeursAdmises } from './descente';
import { TOUTES_LES_OPS } from './toutesLesOps.testkit';
import { unionDuNoeud } from '../../../noyau/codex/editFields';
import { applyOps } from '../../../engine/ops';
import { estNomDOpACrochet, FAMILLES_DU_MONDE, FAMILLES_DU_NAVIRE, FAMILLES_DU_WALKER_DE_COMBAT, estNomDOpDeFamille } from '../../../engine/famillesDOps';
import { messageRecurrenceHorloge } from '../../../engine/ops/contexte';
import type { GameOp } from './mecanique/typesDesOps';
import { SELF_REF } from '../../../engine/flowCore';
import { opAvecLArgument } from '../../../engine/marcheDuFlux';
import { champsDOpASlot } from '../../../../scripts/docs/lib/slots-registre.mjs';
import type { Combatant } from '../../../engine/types';
import { collectionDuCatalogue } from '../catalogue/catalogue';
import { versDisque } from './prose';
import { validateDataset } from '../validate';
import type { Catalogue } from '../catalogue/catalogue';
import { blessuresSurLeProfil, blessuresDeBase } from '../../../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { catalogueAvec, sourceDuCoeur } from '../../catalogueAvec.testkit';
import type { LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { qualityRefSchema, traitInstanceSchema } from './reference';
import { resoudreTrait } from '../../../engine/statEntry';

/** Une op que seule la famille de scène admet (#5663). */
const deScene = (op: string): boolean => estNomDOpDeFamille(op, ...FAMILLES_DU_NAVIRE) || op === 'attaquesSubies' || op === 'meteoImposee';
/** Une op que seul un Sort admet, sur l’objet qu’il vise (régime `alterations`). #6255 */
const surLObjetVise = (op: string): boolean => op === 'prixFeint' || op === 'horsDuMonde';

/** Première op `condition` d'un document `miscast.json` — FAIL-FAST : sans elle, la sonde ne mesure rien. */
const premiereCondition = (doc: Catalogue['miscast.json']) => {
  const op = doc.flatMap((table) => table.entries).flatMap((e) => e.ops ?? []).find((o) => o.op === 'condition');
  if (op === undefined) throw new Error('aucune op `condition` dans miscast.json : la sonde ne mesure rien.');
  return op;
};

describe('OP_DEFS — payload strict par op, refus au site', () => {
  it('chaque famille garde les slots directs et confie les opérations imbriquées à leur propre entrée', () => {
    for (const famille of [mecaniqueDe({}), mecaniqueDe({ 'grantTalent.talent': 'specOuChoixFacultatifs' })]) {
      const champs = champsDOpASlot(famille.opDefs);
      expect(champs.has('rollTable.table')).toBe(true);
      expect(champs.has('removeTrait.trait')).toBe(true);
      expect(champs.has('rollTable.entries')).toBe(false);
      expect(champs.has('transform.ops')).toBe(false);
    }
  });
  it('une op TYPÉE valide son payload et refuse un champ étranger', () => {
    expect(gameOpSchema.safeParse({ op: 'heal', amount: { dice: { n: 1, sides: 10 } } }).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'heal', amount: 2, parDR: { every: 2, amount: 1 } }).success).toBe(true);
    const res = gameOpSchema.safeParse({ op: 'heal', amount: 2, champInvente: true });
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/GameOp « heal »/);
    expect(gameOpSchema.safeParse({ op: 'kill' }).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'kill', target: 'x' }).success).toBe(false);
  });

  it('une échéance au Turn est seule : ni Rounds, ni fin de rencontre, qu’elle porte déjà (CRB 021 l.63 ; CRB 021 l.199)', () => {
    expect(gameOpSchema.safeParse({ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true }).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'effetDurable', effet: 'distrait', durationRounds: 2, finDeRencontre: true }).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true, finDeRencontre: true }).success).toBe(false);
    expect(gameOpSchema.safeParse({ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true, durationRounds: 1 }).success).toBe(false);
    expect(gameOpSchema.safeParse({ op: 'ap', amount: 1, jusquALaFinDuProchainTour: true, durationRounds: 1 }).success).toBe(false);
  });

  it('statusMod exige une formule et refuse un champ étranger', () => {
    const op = { op: 'statusMod', amount: 1 };
    expect(gameOpSchema.parse(op)).toEqual(op);
    const champEtranger = gameOpSchema.safeParse({ ...op, quoiQueCeSoit: 3 });
    expect(champEtranger.error?.issues).toContainEqual(expect.objectContaining({
      code: 'unrecognized_keys', keys: ['quoiQueCeSoit'],
    }));
    const formuleInvalide = gameOpSchema.safeParse({ ...op, amount: 'beaucoup' });
    expect(formuleInvalide.error?.issues).toContainEqual(expect.objectContaining({ path: ['amount'] }));
  });

  it('arrowWard n’admet que son discriminant', () => {
    const op = { op: 'arrowWard' };
    expect(gameOpSchema.parse(op)).toEqual(op);
    expect(gameOpSchema.safeParse({ ...op, zzz: 1 }).error?.issues).toContainEqual(expect.objectContaining({
      code: 'unrecognized_keys', keys: ['zzz'],
    }));
  });

  it('narrative est typée : texte et provenance locaux, aucun champ étranger', () => {
    expect(gameOpSchema.safeParse({ op: 'narrative', texte: 'un récit' }).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'narrative', texte: 'un récit', source: { book: 'ennemi-dans-l-ombre', page: 12 } }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'narrative', texte: 'un récit', adapteDe: { book: 'ennemi-dans-l-ombre', page: 14 } }, catalogueDuProcessus()).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'narrative', texte: 'un récit', count: { dice: { n: 1, sides: 10 } } }).success).toBe(true);
    expect(gameOpSchema.safeParse({ op: 'narrative', texte: 'un récit', quoiQueCeSoit: 3 }).success).toBe(false);
  });

  /** La combinaison que `applyOps` lève en plein combat (récurrence comptée en Rounds vs durée d'HORLOGE)
   *  se refuse déjà AU PARSE, du MÊME message. */
  it('`condition` : `pionDistinct` sans verrou est refusé, sa durée ne le motive pas', () => {
    const juger = (extra: object) => parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'extenue' }, ...extra }, catalogueDuProcessus());
    const refus = juger({ pionDistinct: true, durationHours: 5 });
    expect(refus.error?.issues.map((i) => i.path.join('.'))).toEqual(['pionDistinct']);
    for (const permis of [{ durationHours: 5 }, { pionDistinct: true, unlockBy: 'surgery' }, { pionDistinct: true, lockedUntil: { kind: 'always' } }]) expect(juger(permis).success).toBe(true);
  });

  it('`condition` à `perRound` + durée d’horloge est refusée au PARSE', () => {
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'inconscient' }, perRound: true, durationRounds: 3 }, catalogueDuProcessus()).success).toBe(true);
    for (const duree of [{ durationHours: 1 }, { durationMinutes: 30 }]) {
      const res = parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'inconscient' }, perRound: true, ...duree }, catalogueDuProcessus());
      expect(res.success, JSON.stringify(duree)).toBe(false);
      expect(res.error!.issues.map((i) => i.path.join('.'))).toContain('perRound');
      expect(res.error!.issues[0].message).toBe(`GameOp « condition » : ${messageRecurrenceHorloge('inconscient')}`);
    }
    expect(() => applyOps(
      blessuresSurLeProfil({ id: 'c', label: 'Cobaye', camp: 'groupe', characteristics: {}, wounds: blessuresDeBase(5), advantage: elanFixe(0), conditions: [], movement: 4, weapons: [], armour: {}, skills: [], talents: [] }) as unknown as Combatant,
      [{ op: 'condition', id: { id: 'inconscient' }, perRound: true, durationHours: 1 }],
      { auteurId: null, idNeuf: idsDeTest },
    ), 'le PARSE et l’APPLICATION disent le même refus').toThrow(messageRecurrenceHorloge('inconscient'));
  });

  it('une op `condition`/`removeCondition` qui nomme un État hors du registre est refusée AU CHAMP (#1463 LD.1)', () => {
    const connu = collectionDuCatalogue('etats', catalogueDuProcessus()).map((e) => e.id)[0];
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: connu }, onlyIfCondition: { id: connu }, unlessCondition: { id: connu } }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'removeCondition', id: { id: connu } }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'petrifie' } }, catalogueDuProcessus()).success, 'un marqueur narratif est un État connu').toBe(true);
    for (const op of [
      { op: 'condition', id: { id: 'etat-hors-registre' } },
      { op: 'condition', id: { id: connu }, onlyIfCondition: { id: 'etat-hors-registre' } },
      { op: 'condition', id: { id: connu }, unlessCondition: { id: 'etat-hors-registre' } },
      { op: 'removeCondition', id: { id: 'etat-hors-registre' } },
    ]) {
      const res = parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus());
      expect(res.success, JSON.stringify(op)).toBe(false);
      const champ = Object.keys(op).find((k) => ((op as Record<string, unknown>)[k] as { id?: string }).id === 'etat-hors-registre')!;
      expect(res.error!.issues.map((i) => i.path.join('.'))).toContain(`${champ}.id`);
    }
  });

  it('un `onlyGroups` de `condition` est jugé AU CHAMP : liste d’ids de Groupe connus (#1473)', () => {
    for (const base of [{ op: 'condition', id: { id: collectionDuCatalogue('etats', catalogueDuProcessus()).map((e) => e.id)[0] } }]) {
      expect(parserSousCatalogue(gameOpSchema, { ...base, onlyGroups: ['demon'] }, catalogueDuProcessus()).success, base.op).toBe(true);
      for (const [onlyGroups, chemin, message] of [
        [['groupe-fantome'], 'onlyGroups.0', '« groupe-fantome » est absent du catalogue des groupes (groups.json).'],
        ['groupe-fantome', 'onlyGroups', undefined],
        [[42], 'onlyGroups.0', undefined],
      ] as const) {
        const res = parserSousCatalogue(gameOpSchema, { ...base, onlyGroups }, catalogueDuProcessus());
        expect(res.success, `${base.op} ${JSON.stringify(onlyGroups)}`).toBe(false);
        const issue = res.error!.issues.find((i) => i.path.join('.') === chemin);
        expect(issue, `${base.op} ${JSON.stringify(onlyGroups)}`).toBeDefined();
        if (message) expect(issue!.message).toBe(`GameOp « condition » : ${message}`);
      }
    }
  });

  it('ops de miscast : un État hors du registre est refusé au chargement, par la référence d’État de l’op `condition` (#1473)', () => {
    const cat = catalogueDuProcessus();
    expect(validateDataset('miscast.json', versDisque(cat['miscast.json']), cat)).toBeNull();
    for (const op of ['condition', 'removeCondition']) {
      const doc = structuredClone(versDisque(cat['miscast.json']));
      Object.assign(premiereCondition(doc), { op, id: { id: 'etat-fantome' } });
      expect(validateDataset('miscast.json', doc, cat), op).toContain('« etat-fantome » est absent du catalogue des états (etats.json).');
    }
  });

  it('ops de miscast : une op `condition` sans État est refusée au chargement, par son payload canonique', () => {
    const cat = catalogueDuProcessus();
    const doc = structuredClone(versDisque(cat['miscast.json']));
    Reflect.deleteProperty(premiereCondition(doc), 'id');
    expect(validateDataset('miscast.json', doc, cat)).toMatch(/GameOp « condition » .*id/s);
  });

  it('une op inconnue est nommée au discriminant', () => {
    const res = gameOpSchema.safeParse({ op: 'nImporteQuoi' });
    expect(res.success).toBe(false);
    expect(res.error?.issues).toContainEqual(expect.objectContaining({
      path: ['op'], message: 'GameOp « nImporteQuoi » : op inconnue de OP_DEFS.',
    }));
  });

  it('une op TYPÉE au payload FAUX est refusée AU CHAMP (le gate ne s’arrête pas au nom de l’op)', () => {
    // `heal.amount` est un nombre ou une Formula — une chaîne n'en est ni l'un ni l'autre. Le rouge
    // doit venir du CHAMP (`amount`), pas du repli nominatif : sans cela, une op nommée juste passerait
    // avec n'importe quelle charge utile.
    const res = gameOpSchema.safeParse({ op: 'heal', amount: 'beaucoup' });
    expect(res.success).toBe(false);
    const issues = res.error!.issues;
    expect(issues.map((i) => i.path.join('.'))).toContain('amount');
    // Le CODE d'issue du payload est REPORTÉ (jamais aplati en `custom`) : c'est lui le contrat, la
    // phrase appartient à la locale. Le préfixe `GameOp « heal » : ` est du code MAISON, lui stable.
    expect(issues.map((i) => i.code)).toContain('invalid_union');
    expect(JSON.stringify(issues)).toMatch(/GameOp « heal » : /);
  });

  it('une op TYPÉE à CLÉ EN TROP est refusée par la clé NOMMÉE, pas par un message générique', () => {
    const res = gameOpSchema.safeParse({ op: 'kill', zzz: 1 });
    expect(res.success).toBe(false);
    expect(res.error!.issues.map((i) => i.code)).toContain('unrecognized_keys');
    expect(JSON.stringify(res.error!.issues)).toMatch(/zzz/);
  });

  it('`skillDRBonus` : cible EXCLUSIVE — `skill` OU `testType`, jamais les deux, jamais aucune, refus NOMMÉ', () => {
    expect(parserSousCatalogue(gameOpSchema, { op: 'skillDRBonus', skill: { id: 'calme' }, bonus: 1 }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'skillDRBonus', crewTestType: { id: 'progression-poursuite' }, bonus: 1 }, catalogueDuProcessus()).success).toBe(true);
    for (const cible of [{ skill: { id: 'calme' }, crewTestType: { id: 'progression-poursuite' } }, {}]) {
      const res = parserSousCatalogue(gameOpSchema, { op: 'skillDRBonus', ...cible, bonus: 1 }, catalogueDuProcessus());
      expect(res.success).toBe(false);
      expect(res.error!.issues.map((i) => i.code)).toEqual(['invalid_union']);
      expect(res.error!.issues[0].message).toMatch(/GameOp « skillDRBonus » : cible EXCLUSIVE : « skill » .* OU « crewTestType »/);
    }
    // Une cible UNIQUE mais fausse garde le refus de sa FEUILLE, pas celui de l'exclusivité.
    const fantome = parserSousCatalogue(gameOpSchema, { op: 'skillDRBonus', skill: { id: 'id-fantome' }, bonus: 1 }, catalogueDuProcessus());
    expect(fantome.error!.issues.map((i) => i.path.join('.'))).toEqual(['skill.id']);
  });

  it('`rollTable` : table EXCLUSIVE — `entries` OU `table`, jamais les deux, jamais aucune, refus NOMMÉ', () => {
    const entries = [{ min: 1, max: 10, ops: [{ op: 'kill' }] }];
    expect(gameOpSchema.safeParse({ op: 'rollTable', die: { n: 1, sides: 10 }, entries }).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'rollTable', table: { id: 'mendier-ennuis' } }, catalogueDuProcessus()).success).toBe(true);
    for (const table of [{ die: { n: 1, sides: 10 }, entries, table: { id: 'mendier-ennuis' } }, {}]) {
      const res = parserSousCatalogue(gameOpSchema, { op: 'rollTable', ...table }, catalogueDuProcessus());
      expect(res.success).toBe(false);
      expect(res.error!.issues.map((i) => i.code)).toEqual(['invalid_union']);
      expect(res.error!.issues[0].message).toMatch(/GameOp « rollTable » : table EXCLUSIVE : « entries » .* OU « table »/);
    }
    const fantome = parserSousCatalogue(gameOpSchema, { op: 'rollTable', table: { id: 'table-fantome' } }, catalogueDuProcessus());
    expect(fantome.error!.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['table.id', 'GameOp « rollTable » : « table-fantome » est absent du catalogue des tables (tables.json).'],
    ]);
    // Le diagnostic de la référence d’une op de rangée garde son chemin complet.
    const imbriquee = parserSousCatalogue(gameOpSchema, { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'contractDisease', disease: { id: 'maladie-fantome' } }] }] }, catalogueDuProcessus());
    expect(imbriquee.error!.issues.map((i) => [i.code, i.path.join('.'), i.message])).toEqual([
      ['custom', 'entries.0.ops.0.disease.id', 'GameOp « rollTable » : GameOp « contractDisease » : « maladie-fantome » est absent du catalogue des maladies (maladies.json).'],
    ]);
  });

  // VDM 78 l.133.
  it('`rollTable` à `table` ne porte pas de `die`, au type comme au schéma', () => {
    // @ts-expect-error -- `die?: never` sur la variante `table`.
    const op: GameOp = { op: 'rollTable', die: { n: 1, sides: 10 }, table: { id: 'vdm-maladie-coups-de-poing-maudits' } };
    const res = parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus());
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error!.issues)).toMatch(/die/);
  });

  /** `opAvecLArgument` écarte l'op dont l'instance n'a pas l'argument (#3060) : un champ qui admet `$arg` est requis, ou l'op
   *  sans argument s'écarte ; un champ qui admet `$indice` peut être facultatif, parce que le chargement refuse l'instance d'une
   *  def à `$indice` sans Indice (bloc « Une instance d’une def à Indice »). Angle mort : un scénario de test écrit en TS
   *  (`src/scenes/test-scenarios/*.ts`) ne passe pas par ce chargement. MyEdO/game#6968 */
  it('un champ d’op qui admet `$arg` est requis, ou l’op sans argument s’écarte ; un champ qui admet `$indice` peut être facultatif', () => {
    const porteurs: string[] = [];
    for (const [op, def] of Object.entries(OP_DEFS)) {
      const shape = (def as { shape?: Record<string, z.ZodType> }).shape ?? {};
      for (const [champ, schema] of Object.entries(shape)) {
        const admise = (gabarit: string) => [
          (id: string) => id,
          (id: string) => ({ id }),
        ].find((forme) =>
          parserSousCatalogue(schema, forme(gabarit), catalogueDuProcessus()).success &&
          !parserSousCatalogue(schema, forme('$non-reserve'), catalogueDuProcessus()).success);
        const arg = admise(ARG_TEMPLATE);
        if (!arg && !admise(INDICE_TEMPLATE)) continue;
        porteurs.push(`${op}.${champ}`);
        if (arg && schema.safeParse(undefined).success) expect(opAvecLArgument({ op, [champ]: arg(ARG_TEMPLATE) } as unknown as GameOp, {}), `${op}.${champ}`).toBeNull();
      }
    }
    expect(porteurs).toEqual(expect.arrayContaining(['exposeDisease.disease', 'topUpAdvantage.amount', 'condition.escapeStrength']));
  });

  it('valeur RÉSERVÉE au même nœud que la feuille : acceptée sur SON champ seul, et le refus garde le message nommé d’`idDe`', () => {
    expect(parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'exposeDisease', disease: { id: ARG_TEMPLATE } }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'scheduleRespawn', creature: { id: SELF_REF }, delayDays: 1 }, catalogueDuProcessus()).success).toBe(true);
    // Hors du champ qui la déclare, la valeur réservée est un id comme un autre : refusé.
    expect(parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'contractDisease', disease: { id: ARG_TEMPLATE } }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'summon', creature: { id: SELF_REF }, count: 1 }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'exposeDisease', disease: { id: INDICE_TEMPLATE } }, catalogueDuProcessus()).success).toBe(false);
    for (const [op, champ, catalogue, dataset, reste] of [
      ['exposeDisease', 'disease', 'maladies', 'maladies.json', {}],
      ['scheduleRespawn', 'creature', 'créatures', 'creatures.json', { delayDays: 1 }],
    ] as const) {
      const res = parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op, [champ]: { id: 'entite-fantome' }, ...reste }, catalogueDuProcessus());
      expect(res.success, `${op}.${champ}`).toBe(false);
      expect(res.error!.issues.map((i) => [i.path.join('.'), i.message]), `${op}.${champ}`).toEqual([
        [`${champ}.id`, `GameOp « ${op} » : « entite-fantome » est absent du catalogue des ${catalogue} (${dataset}).`],
      ]);
    }
  });

  it('le facteur est jugé parmi ceux de sa jauge au chemin facteur.id', () => {
    const op = { op: 'jauge', jauge: { id: 'humeur-de-manann' }, facteur: { id: 'vaincre-stromfels' } };
    const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => opDeScene.parse(op))).toEqual(op);
    const fantome = parserSousCatalogue(opDeScene, { ...op, facteur: { id: 'facteur-fantome-1468' } }, catalogueDuProcessus());
    expect(fantome.error?.issues).toContainEqual(expect.objectContaining({
      path: ['facteur', 'id'],
      message: 'GameOp « jauge » : « facteur-fantome-1468 » n’est pas un facteur de la jauge « Humeur de Manann ».',
    }));
  });

  it('la table de hauteur de chute est jugée dans le catalogue au chemin hauteur.table.id', () => {
    const op = { op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } };
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse(op))).toEqual(op);
    const fantome = parserSousCatalogue(gameOpSchema, { ...op, hauteur: { table: { id: 'table-fantome-1468' } } }, catalogueDuProcessus());
    expect(fantome.error?.issues).toContainEqual(expect.objectContaining({
      path: ['hauteur', 'table', 'id'],
      message: 'GameOp « fall » : « table-fantome-1468 » est absent du catalogue des tables de hauteur de chute (tables-de-coque.json#[navire].tablesDeChute).',
    }));
  });

  it('`testMod.exceptSkills` exempte des Compétences ENTIÈRES (LDB 16 l.52) : `{ id }` strict, une spécialisation est refusée', () => {
    expect(parserSousCatalogue(gameOpSchema, { op: 'testMod', amount: -10, exceptSkills: [{ id: 'langue' }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'testMod', amount: -10, exceptSkills: [{ id: 'langue', spec: 'bretonnien' }] }, catalogueDuProcessus()).success).toBe(false);
  });

  it('`testMod` : `domains` se borne au contexte `incantation`, `saufContexte` à un modificateur en pourcentage ou en DR sans contexte (HEPG 16 l.42 ; TNP 23 l.27 ; LDB 14 l.27 ; LDB 19 l.163)', () => {
    const admis = (champs: object) => parserSousCatalogue(gameOpSchema, { op: 'testMod', amount: -1, ...champs }, catalogueDuProcessus()).success;
    expect(admis({ unite: 'dr', contexte: 'incantation', domains: ['feu'] })).toBe(true);
    expect(admis({ unite: 'dr', saufContexte: 'incantation' })).toBe(true);
    expect(admis({ unite: 'dr', contexte: 'incantation', domains: [] }), 'aucun Domaine').toBe(false);
    expect(admis({ unite: 'dr', domains: ['feu'] }), 'Domaines sans contexte').toBe(false);
    expect(admis({ unite: 'dr', contexte: 'course', domains: ['feu'] }), 'Domaines d’un autre contexte').toBe(false);
    expect(admis({ unite: 'dr', contexte: 'course', saufContexte: 'incantation' }), 'les deux contextes').toBe(false);
    expect(admis({ contexte: 'incantation', domains: ['necromancie'] }), 'Incantation en pourcentage').toBe(true);
    expect(admis({ saufContexte: 'incantation' }), 'hors Incantation en pourcentage').toBe(true);
    expect(admis({ unite: 'cran', saufContexte: 'incantation' }), 'hors Incantation en crans').toBe(false);
  });

  it('les CHAMPS D’OP À SLOT se lisent sur `OP_DEFS` : feuille `idDe` du champ, jamais celles d’une op imbriquée', () => {
    const champs = champsDOpASlot();
    // `summon.count` : une `Formula` porte le terme `{rule}`, feuille `idDe('regleOptionnelle')` ; `summon.addTraits`
    // des `traitInstanceSchema`, dont l'`id` est la feuille `idDe('trait')` ; `rollThreshold.seuils` : le seuil
    // `atLeast` est une `Formula` (terme `{rule}`), ses `ops` imbriquées n'y comptent pas ;
    // `zone.perRound`, `zone.onCross` : un Flow, dont le Test et les Conditions désignent par id.
    for (const k of ['grantTrait.trait', 'removeTrait.trait', 'diseaseTestMod.diseases', 'testMod.exceptSkills', 'rollTable.table', 'transform.creature', 'summon.count', 'summon.addTraits', 'grantWeapon.objet', 'rollThreshold.seuils', 'zone.perRound', 'zone.onCross']) {
      expect(champs.has(k), k).toBe(true);
    }
    // `entries`/`ops`/`passive` portent des ops IMBRIQUÉES (`z.lazy`) : aucun n'est un champ à slot.
    for (const k of ['rollTable.entries', 'transform.ops', 'perRound.ops', 'delayed.ops', 'augmentWeapon.passive']) {
      expect(champs.has(k), k).toBe(false);
    }
  });

  it('la clé `op` SURCHARGÉE d’une `Condition` (comparateur) ne passe pas par ce rouge', () => {
    for (const comparateur of ['>=', '<=', '>', '<', '==']) {
      const cond = { kind: 'slThreshold', op: comparateur, value: 2 };
      expect(conditionSchema.safeParse(cond).success).toBe(true);
    }
  });

  it.each([
    { famille: 'fermée', regimes: {}, offertes: (op: string) => !estNomDOpDeFamille(op, 'alteration') && !estNomDOpACrochet(op) && !estNomDOpDeFamille(op, ...FAMILLES_DU_MONDE) && !deScene(op) && !surLObjetVise(op) },
    { famille: 'du monde', regimes: REGIMES_DU_MONDE, offertes: (op: string) => !estNomDOpDeFamille(op, 'alteration') && !estNomDOpACrochet(op) && !deScene(op) && !surLObjetVise(op) },
    { famille: 'de scène', regimes: REGIMES_DE_SCENE, offertes: (op: string) => op === 'delayed' || (estNomDOpDeFamille(op, ...FAMILLES_DU_WALKER_DE_COMBAT) && !estNomDOpDeFamille(op, 'conduite')) || (!estNomDOpDeFamille(op, 'alteration') && !estNomDOpACrochet(op) && !surLObjetVise(op)) },
  ])('le parse de la famille $famille expose chaque charge stricte qu’elle admet sous son discriminant', ({ regimes, offertes }) => {
    const { gameOp, opDefs } = mecaniqueDe(regimes);
    const catalogue = unionDuNoeud(gameOp);
    expect(catalogue?.discriminant).toBe('op');
    const charges = Object.entries(opDefs).filter(([op]) => offertes(op));
    expect(catalogue?.variantes).toHaveLength(charges.length);
    expect(new Map(catalogue?.variantes.map(({ cle, noeud }) => [cle, noeud]))).toEqual(new Map(charges));
    for (const [op, noeud] of charges) {
      const formes = ouverts([noeud]).filter((forme) => defDe(forme)?.type === 'object');
      expect(formes.length, op).toBeGreaterThan(0);
      for (const forme of formes) {
        expect(valeursAdmises(forme).op, op).toEqual(new Set([op]));
        const horsForme = enfantsDe(forme).find(({ segment }) => segment === '.*');
        expect(defDe(horsForme?.noeud)?.type, op).toBe('never');
      }
    }
  });
});

describe('Une instance d’une def à Indice porte sa valeur, ou le défaut de la def (MDG 82 l.9-13 ; MyEdO/game#6968)', () => {
  const QUALITE = 'qualite-a-indice-de-fixture';
  const TRAIT = 'trait-a-indice-de-fixture';
  const TRAIT_A_DEFAUT = 'trait-a-indice-par-defaut-de-fixture';
  const source = sourceDuCoeur('4e');
  const empetrer = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: INDICE_TEMPLATE }] } } }];
  const relever = [{ trigger: 'onTurnStart', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'topUpAdvantage', amount: INDICE_TEMPLATE }] } } }];
  const qualite = (id: string, champs: object) => ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source, effects: empetrer, ...champs });
  const trait = (id: string, champs: object) => ({ id, type: 'traits', label: id, desc: 'Trait de fixture.', source, effects: relever, rendu: null, ...champs });
  const CAT = catalogueAvec({
    'qualities.json': [qualite(QUALITE, { indice: { label: 'Force' } })],
    'traits.json': [trait(TRAIT, { indice: { label: 'Indice' } }), trait(TRAIT_A_DEFAUT, { indice: { label: 'Indice', defaut: 1 } })],
  } as unknown as Omit<LivreDeTest, 'regles'>);
  const refus = (schema: z.ZodType, v: unknown) => parserSousCatalogue(schema, v, CAT).error?.issues.map((i) => i.message) ?? [];

  it('la def dont un effet lit `$indice` déclare son Indice', () => {
    expect({
      qualite: validateDataset('qualities.json', [qualite('qualite-sans-indice-de-fixture', {})], CAT),
      trait: validateDataset('traits.json', [trait('trait-sans-indice-de-fixture', {})], CAT),
    }).toEqual({
      qualite: expect.stringContaining('un effet lit l’Indice de l’instance ($indice) ; la Qualité déclare son « indice »'),
      trait: expect.stringContaining('un effet lit l’Indice de l’instance ($indice) ; le Trait déclare son « indice »'),
    });
  });
  it('l’instance d’une def à Indice sans défaut porte sa valeur ; celle d’une def à défaut le reçoit à la résolution', () => {
    expect({
      qualiteNue: refus(qualityRefSchema, { id: QUALITE }),
      qualite: refus(qualityRefSchema, { id: QUALITE, value: 40 }),
      traitNu: refus(traitInstanceSchema, { id: TRAIT }),
      trait: refus(traitInstanceSchema, { id: TRAIT, value: 2 }),
      defautNu: refus(traitInstanceSchema, { id: TRAIT_A_DEFAUT }),
      resolu: [resoudreTrait({ id: TRAIT_A_DEFAUT }, {}, CAT).value, resoudreTrait({ id: TRAIT_A_DEFAUT, value: 3 }, {}, CAT).value],
    }).toEqual({
      qualiteNue: [`Qualité « ${QUALITE} » : elle déclare un Indice ; sa référence porte sa valeur.`],
      qualite: [],
      traitNu: [`Trait « ${TRAIT} » : un effet lit son Indice, sans valeur par défaut ; la pose porte sa valeur.`],
      trait: [],
      defautNu: [],
      resolu: [1, 3],
    });
  });
});
