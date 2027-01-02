/**
 * #5473 — les lectures pures de la tenue et des factions (`src/engine/factions.ts`) et les Conditions de campagne
 * `tenant`, `presente`, `attitude` et `position` (#5474) qui les lisent (`evalCondition`). Factions de fixture (`factionsDeTest.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import {
  attitudeEnvers,
  cranEntre,
  factionsPresentes,
  lieuDeLaFaction,
  memeTenant,
  tenantDe,
  tenantDesigne,
  type CarteTenue,
  type MondeEnLecture,
} from './factions';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionCondCtxSchema } from '../data/schemas/grammaire/campagne';
import type { Attitude } from '../data/schemas/grammaire/faction';
import { scoreDeLAttitude } from './entente';
import { etablissementDeTest, lieuDeTest } from './lieuDeTest.testkit';
import { catalogueDesFactions, factionDeTest, GUILDE, LIGUE } from './factionsDeTest.testkit';

const BOURG = lieuDeTest('bourg');
const AUBERGE = etablissementDeTest('auberge');
const CONFRERIE = factionDeTest('confrerie');

/** L'entente au milieu du palier de l'attitude `a`. */
const pose = (a: Attitude) => ({ score: scoreDeLAttitude(a, catalogueDesFactions()), depuis: 0 });

const CARTE: CarteTenue = {
  places: [{
    id: BOURG,
    tenant: { faction: { id: GUILDE } },
    presences: [GUILDE],
    services: [{ id: AUBERGE, kind: { id: 'sorte-de-test' }, presences: [LIGUE] }],
  }],
};

const MONDE: MondeEnLecture = { magieDuLieu: () => ({}), evaluee: { porteurs: [], bourse: {}, lieuxDits: [] }, worldMap: CARTE, compagnies: [], auCoffre: () => 0, tenants: { [cleDuNoeud({ lieu: BOURG, etablissement: AUBERGE })]: { heros: { id: 'hero-1' } } }, ententes: {}, reputations: {}, accords: [], cat: catalogueDesFactions(), compagnieDuGroupe: 'compagnie-1', positionDuGroupe: null, ravitaillementApporte: {}, colonie: () => [], mecenes: {}, enInterlude: false, rangeesTirees: [], contenanceAFlot: 0, blocus: {}, ruinesAnnoncees: {}, jungle: {}, pays: () => ({ richesse: 0, habitants: 100, price: 0 }), intrigues: [], jauges: {}, faveurs: [], continentDe: () => undefined, terreTenue: () => false, entreprises: {}, detenteursDuGrief: () => [], membresVivants: () => 0, valeurDeLaFaction: () => 0, naturesIllicites: () => [], cargaisonCouverte: () => false, villeDuLieu: () => undefined, savoirs: () => [] };

describe('`factionsPresentes` — les présences déclarées du nœud désigné, lui seul', () => {
  it('le lieu rend ses présences, l’établissement les siennes', () => {
    expect(factionsPresentes(MONDE, { lieu: BOURG })).toEqual([GUILDE]);
    expect(factionsPresentes(MONDE, { lieu: BOURG, etablissement: AUBERGE })).toEqual([LIGUE]);
  });

  it('un nœud absent de la carte, ou sans carte, n’a aucune présence', () => {
    expect(factionsPresentes(MONDE, { lieu: lieuDeTest('ailleurs') })).toEqual([]);
    expect(factionsPresentes({ worldMap: null, compagnies: [] }, { lieu: BOURG })).toEqual([]);
  });
});

describe('`factionsPresentes` — les factions des compagnies posées au nœud exact s’ajoutent aux présences déclarées (#5474)', () => {
  it('une compagnie cachée ne s’y voit pas (MyEdO/game#7467)', () => {
    const monde = { ...MONDE, compagnies: [{ id: 'c1', position: { lieu: BOURG }, faction: CONFRERIE, cachee: true as const }] };
    expect(factionsPresentes(monde, { lieu: BOURG })).toEqual([GUILDE]);
  });

  const avec = (...compagnies: Omit<MondeEnLecture['compagnies'][number], 'id'>[]) => ({ ...MONDE, compagnies: compagnies.map((c, i) => ({ id: `compagnie-${i}`, ...c })) });

  it('les présences déclarées, puis les factions des compagnies posées, dans leur ordre', () => {
    expect(factionsPresentes(avec({ position: { lieu: BOURG }, faction: CONFRERIE }, { position: { lieu: BOURG }, faction: LIGUE }), { lieu: BOURG }))
      .toEqual([GUILDE, CONFRERIE, LIGUE]);
  });

  it('une compagnie à un établissement y est présente, pas à son lieu ; une compagnie au lieu, pas à ses établissements', () => {
    const aLAuberge = avec({ position: { lieu: BOURG, etablissement: AUBERGE }, faction: CONFRERIE });
    expect(factionsPresentes(aLAuberge, { lieu: BOURG, etablissement: AUBERGE })).toEqual([LIGUE, CONFRERIE]);
    expect(factionsPresentes(aLAuberge, { lieu: BOURG })).toEqual([GUILDE]);
    expect(factionsPresentes(avec({ position: { lieu: BOURG }, faction: CONFRERIE }), { lieu: BOURG, etablissement: AUBERGE })).toEqual([LIGUE]);
  });

  it('une compagnie hors carte ou sans faction ne compte pas', () => {
    expect(factionsPresentes(avec({ position: null, faction: CONFRERIE }, { position: { lieu: BOURG } }), { lieu: BOURG })).toEqual([GUILDE]);
  });

  it('une faction déclarée et posée, ou posée par deux compagnies, compte une fois', () => {
    expect(factionsPresentes(avec({ position: { lieu: BOURG }, faction: GUILDE }, { position: { lieu: BOURG }, faction: CONFRERIE }, { position: { lieu: BOURG }, faction: CONFRERIE }), { lieu: BOURG }))
      .toEqual([GUILDE, CONFRERIE]);
  });
});

describe('`tenantDe` — le tenant posé par l’état, sinon le tenant d’auteur du nœud, sinon personne', () => {
  it('sans tenant posé, le tenant d’auteur du lieu', () => {
    expect(tenantDe(MONDE, { lieu: BOURG })).toEqual({ faction: { id: GUILDE } });
  });

  it('le tenant posé prime sur le tenant d’auteur, et vaut pour son seul nœud', () => {
    const monde = { ...MONDE, tenants: { [cleDuNoeud({ lieu: BOURG })]: { compagnie: { id: 'compagnie-1' } } } };
    expect(tenantDe(monde, { lieu: BOURG })).toEqual({ compagnie: { id: 'compagnie-1' } });
    expect(tenantDe(MONDE, { lieu: BOURG, etablissement: AUBERGE })).toEqual({ heros: { id: 'hero-1' } });
  });

  it('personne posé (`null`) prime sur le tenant d’auteur ; un nœud sans tenant n’a personne', () => {
    expect(tenantDe({ ...MONDE, tenants: { [cleDuNoeud({ lieu: BOURG })]: null } }, { lieu: BOURG })).toBeNull();
    expect(tenantDe({ ...MONDE, tenants: {} }, { lieu: BOURG, etablissement: AUBERGE })).toBeNull();
  });
});

describe('`lieuDeLaFaction` — un établissement que tient la faction, ou une faction qui la tient pour alliée, fait du lieu le sien (MyEdO/game#7016)', () => {
  const HAMEAU = lieuDeTest('hameau');
  const COMPTOIR = etablissementDeTest('comptoir');
  const hameau = (tenant?: { faction: { id: typeof GUILDE } }): MondeEnLecture => ({
    ...MONDE,
    tenants: {},
    worldMap: { places: [{ id: HAMEAU, services: [{ id: AUBERGE, kind: { id: 'sorte-de-test' } }, { id: COMPTOIR, kind: { id: 'sorte-de-test' }, ...(tenant ? { tenant } : {}) }] }] },
  });

  it('le tenant d’auteur d’un établissement', () => {
    expect(lieuDeLaFaction(hameau({ faction: { id: GUILDE } }), { faction: GUILDE }, HAMEAU)).toBe(true);
    expect(lieuDeLaFaction(hameau(), { faction: GUILDE }, HAMEAU)).toBe(false);
  });

  it('le tenant posé d’un établissement', () => {
    const monde = { ...hameau(), tenants: { [cleDuNoeud({ lieu: HAMEAU, etablissement: COMPTOIR })]: { faction: { id: LIGUE } } } };
    expect(lieuDeLaFaction(monde, { faction: LIGUE }, HAMEAU)).toBe(true);
    expect(lieuDeLaFaction(monde, { faction: GUILDE }, HAMEAU)).toBe(false);
  });

  it('une faction qui la tient pour alliée tient l’établissement', () => {
    const monde = { ...hameau({ faction: { id: GUILDE } }), ententes: { [GUILDE]: { [LIGUE]: pose('allie') } } };
    expect(lieuDeLaFaction(monde, { faction: LIGUE }, HAMEAU)).toBe(true);
  });
});

describe('`attitudeEnvers` — l’attitude posée, sinon la relation du catalogue, sinon neutre', () => {
  it('une relation déclarée au catalogue rend son attitude', () => {
    expect(attitudeEnvers(MONDE, GUILDE, LIGUE)).toBe('hostile');
  });

  it('une relation déclarée dans un seul sens ne vaut pas pour l’autre : neutre', () => {
    expect(attitudeEnvers(MONDE, LIGUE, GUILDE)).toBe('neutre');
  });

  it('une faction absente des relations, ou inconnue, est neutre', () => {
    expect(attitudeEnvers(MONDE, GUILDE, CONFRERIE)).toBe('neutre');
    expect(attitudeEnvers(MONDE, CONFRERIE, GUILDE)).toBe('neutre');
  });

  it('l’attitude posée en partie prime sur le catalogue, dans son seul sens', () => {
    const monde = { ...MONDE, ententes: { [GUILDE]: { [LIGUE]: pose('allie') } } };
    expect(attitudeEnvers(monde, GUILDE, LIGUE)).toBe('allie');
    expect(attitudeEnvers(monde, LIGUE, GUILDE)).toBe('neutre');
  });
});

describe('`cranEntre` — le plus grave des deux sens, dans l’ordre des crans (MyEdO/game#7191)', () => {
  it('le cran déclaré dans un seul sens vaut pour la paire, dans les deux ordres', () => {
    expect([cranEntre(MONDE, { faction: GUILDE }, { faction: LIGUE }), cranEntre(MONDE, { faction: LIGUE }, { faction: GUILDE })]).toEqual(['hostile', 'hostile']);
  });

  it('deux sens différents rendent le plus grave : allié et rival, rival ; hostile et en guerre, en guerre ; sans relation, neutre', () => {
    const avec = (ab: 'allie' | 'neutre' | 'rival' | 'hostile' | 'guerre', ba: typeof ab) => ({ ...MONDE, ententes: { [GUILDE]: { [LIGUE]: pose(ab) }, [LIGUE]: { [GUILDE]: pose(ba) } } });
    expect([
      cranEntre(avec('allie', 'rival'), { faction: GUILDE }, { faction: LIGUE }),
      cranEntre(avec('guerre', 'hostile'), { faction: LIGUE }, { faction: GUILDE }),
      cranEntre(avec('allie', 'allie'), { faction: GUILDE }, { faction: LIGUE }),
      cranEntre(avec('rival', 'neutre'), { faction: LIGUE }, { faction: GUILDE }),
      cranEntre(MONDE, { faction: GUILDE }, { faction: CONFRERIE }),
    ]).toEqual(['rival', 'guerre', 'allie', 'rival', 'neutre']);
  });
});

describe('`memeTenant` et `tenantDesigne`', () => {
  it('deux tenants de même sorte et même id sont le même ; une autre sorte ne l’est pas', () => {
    expect(memeTenant({ faction: { id: GUILDE } }, { faction: { id: GUILDE } })).toBe(true);
    expect(memeTenant({ faction: { id: GUILDE } }, { faction: { id: LIGUE } })).toBe(false);
    expect(memeTenant({ pnj: { id: 'x' } }, { heros: { id: 'x' } })).toBe(false);
    expect(memeTenant(null, { faction: { id: GUILDE } })).toBe(false);
  });

  it('le héros d’un état de campagne posé, la compagnie du groupe ; rien sans état', () => {
    expect(tenantDesigne({ heros: { etat: 'elu' } }, { etats: { elu: 'hero-1' }, compagnies: [], compagnieDuGroupe: 'compagnie-1' })).toEqual({ heros: { id: 'hero-1' } });
    expect(tenantDesigne({ heros: { etat: 'elu' } }, { etats: {}, compagnies: [], compagnieDuGroupe: 'compagnie-1' })).toBeUndefined();
    expect(tenantDesigne({ compagnie: 'groupe' }, { compagnies: [], compagnieDuGroupe: 'compagnie-1' })).toEqual({ compagnie: { id: 'compagnie-1' } });
  });
});

describe('Conditions de campagne — `evalCondition` sur la vue du monde (`ConditionCtx.monde`)', () => {
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, etats: { elu: 'hero-1' }, monde: MONDE };
  const vraie = (c: Condition) => evalCondition(c, ctx, MONDE.cat);

  it('`tenant` sans personne : vraie du nœud que nul ne tient, posé `null` ou jamais, fausse hors du monde (MyEdO/game#7026)', () => {
    const libre = (tenants: object, c: ConditionCtx = ctx) => evalCondition({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: null }, c.monde ? { ...c, monde: { ...MONDE, tenants } as typeof MONDE } : c, MONDE.cat);
    expect([libre(MONDE.tenants), libre({ [BOURG]: null }), libre({}, { ...ctx, monde: undefined })]).toEqual([false, true, false]);
  });

  it('`tenant` : le tenant du nœud désigné (`tenantDe`), d’un lieu comme d’un établissement', () => {
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: GUILDE } } })).toBe(true);
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBe(false);
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG }, etablissement: { id: AUBERGE } }, tenant: { heros: { etat: 'elu' } } })).toBe(true);
  });

  it('`presente` : vraie pour une faction présente, fausse sinon', () => {
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE } })).toBe(true);
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE } })).toBe(false);
  });

  it('`attitude` : la relation déclarée, neutre dans l’autre sens et envers une faction absente', () => {
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'hostile' } })).toBe(true);
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'allie' } })).toBe(false);
    expect(vraie({ kind: 'attitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'neutre' } })).toBe(true);
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: CONFRERIE }, attitude: 'neutre' } })).toBe(true);
  });

  it('`position` : la position du groupe (`positionDuGroupe`), au lieu seul ou au nœud de l’établissement', () => {
    const a = (positionDuGroupe: MondeEnLecture['positionDuGroupe']) => (c: Condition) => evalCondition(c, { ...ctx, monde: { ...MONDE, positionDuGroupe } }, MONDE.cat);
    const auBourg: Condition = { kind: 'position', lieu: { lieu: { id: BOURG } } };
    const aLAuberge: Condition = { kind: 'position', lieu: { lieu: { id: BOURG }, etablissement: { id: AUBERGE } } };
    expect(a({ lieu: BOURG, etablissement: AUBERGE })(auBourg)).toBe(true);
    expect(a({ lieu: BOURG, etablissement: AUBERGE })(aLAuberge)).toBe(true);
    expect(a({ lieu: BOURG })(aLAuberge)).toBe(false);
    expect(a({ lieu: lieuDeTest('hameau') })(auBourg)).toBe(false);
    expect(a(null)(auBourg)).toBe(false);
  });

  it('`lieuxTenus` : les lieux que tient la faction, le tenant posé avant celui d’auteur, ni l’alliée ni l’établissement comptés (MyEdO/game#7430)', () => {
    const [h1, h2, h3] = ['un', 'deux', 'trois'].map((id) => ({ id: lieuDeTest(id) }));
    const tenu = (lieu: { id: typeof BOURG }, faction: typeof GUILDE) => ({ [cleDuNoeud({ lieu: lieu.id })]: { faction: { id: faction } } });
    const juge = (tenants: MondeEnLecture['tenants'], valeurs: Partial<Record<typeof GUILDE, number>> = {}) => (c: { min: number } | { enTete: true }, faction = GUILDE) =>
      evalCondition({ kind: 'lieuxTenus', faction: { id: faction }, ...c }, { ...ctx, monde: { ...MONDE, worldMap: { places: [...CARTE.places, h1, h2, h3] }, tenants, ententes: { [LIGUE]: { [GUILDE]: pose('allie') } }, valeurDeLaFaction: (f) => valeurs[f] ?? 0 } }, MONDE.cat);
    const etablissement = { [cleDuNoeud({ lieu: BOURG, etablissement: AUBERGE })]: { faction: { id: GUILDE } } };
    const deux = juge({ ...etablissement, ...tenu(h1, GUILDE), ...tenu(h2, LIGUE) });
    expect([deux({ min: 2 }), deux({ min: 3 }), deux({ min: 1 }, LIGUE), deux({ min: 2 }, LIGUE)]).toEqual([true, false, true, false]);
    expect([deux({ enTete: true }), deux({ enTete: true }, LIGUE), deux({ enTete: true }, CONFRERIE)]).toEqual([true, false, false]);
    const egales = { ...tenu(h1, LIGUE) };
    expect([juge(egales, { [GUILDE]: 9, [LIGUE]: 10 })({ enTete: true }, LIGUE), juge(egales, { [GUILDE]: 9, [LIGUE]: 10 })({ enTete: true })]).toEqual([true, false]);
    expect([GUILDE, LIGUE].map((f) => juge(egales, { [GUILDE]: 10, [LIGUE]: 10 })({ enTete: true }, f)), 'égalité parfaite : personne').toEqual([false, false]);
    const personne = juge({ [cleDuNoeud({ lieu: BOURG })]: null });
    expect(personne({ enTete: true }), 'aucun lieu tenu : personne').toBe(false);
  });

  it('`lieuxTenus` porte exactement un de `min` et `enTete`, `membresVivants` un `min` d’au moins 1 ; les deux se lisent sur la carte (MyEdO/game#7430)', () => {
    const admise = (c: object) => parserSousCatalogue(conditionCondCtxSchema, { faction: { id: GUILDE }, ...c }, MONDE.cat).success;
    expect([{ min: 1 }, { enTete: true }].map((c) => admise({ kind: 'lieuxTenus', ...c }))).toEqual([true, true]);
    expect([{}, { min: 1, enTete: true }, { min: 0 }, { min: 1.5 }, { enTete: false }].map((c) => admise({ kind: 'lieuxTenus', ...c }))).toEqual([false, false, false, false, false]);
    expect([{ min: 1 }, {}, { min: 0 }].map((c) => admise({ kind: 'membresVivants', ...c }))).toEqual([true, false, false]);
  });

  it('sans `faction`, c’est celle de la compagnie dont le monde se lit ; `rivales`, toutes les autres ; sans faction, fausses (MyEdO/game#5325)', () => {
    const compagnies = [{ id: 'a', position: null, faction: GUILDE }, { id: 'b', position: null, faction: LIGUE }, { id: 'c', position: null }];
    const juge = (compagnieDuGroupe: string, c: object) => evalCondition(c as never, { ...ctx, monde: {
      ...MONDE, compagnies, compagnieDuGroupe, tenants: { [cleDuNoeud({ lieu: BOURG })]: { faction: { id: GUILDE } } }, membresVivants: (f) => (f === GUILDE ? 2 : 3),
    } }, MONDE.cat);
    const deChacun = (c: object) => ['a', 'b', 'c'].map((id) => juge(id, c));
    expect(deChacun({ kind: 'lieuxTenus', min: 1 })).toEqual([true, false, false]);
    expect(deChacun({ kind: 'lieuxTenus', enTete: true })).toEqual([true, false, false]);
    expect(deChacun({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { factionDuGroupe: true } })).toEqual([true, false, false]);
    expect(deChacun({ kind: 'membresVivants', min: 3 })).toEqual([false, true, false]);
    expect(deChacun({ kind: 'membresVivants', rivales: true, min: 3 }), 'a compte b, b compte a, c compte les deux').toEqual([true, false, true]);
    const admise = (c: object) => parserSousCatalogue(conditionCondCtxSchema, c, MONDE.cat).success;
    expect([{ min: 1 }, { rivales: true, min: 1 }, { rivales: true, faction: { id: GUILDE }, min: 1 }].map((c) => admise({ kind: 'membresVivants', ...c }))).toEqual([true, true, false]);
  });

  it('`rivales` ne compte pas une compagnie qui ne fait que garder son lieu (`gardienne`) ; `factionDuGroupe` nomme la faction de la compagnie dont le monde se lit (MyEdO/game#5215)', () => {
    const lu = (gardienne: boolean, c: Condition) => evalCondition(c, { flags: {}, gameTime: 0, monde: {
      ...MONDE, compagnies: [{ id: 'a', position: null, faction: GUILDE }, { id: 'b', position: null, faction: LIGUE, gardienne }], compagnieDuGroupe: 'a', membresVivants: () => 2,
    } });
    const rivales = { kind: 'membresVivants', rivales: true, min: 1 } as const;
    expect([lu(false, rivales), lu(true, rivales)]).toEqual([true, false]);
    expect([GUILDE, LIGUE].map((id) => lu(true, { kind: 'factionDuGroupe', faction: { id } }))).toEqual([true, false]);
    const sansFaction = (faction?: typeof GUILDE) => evalCondition({ kind: 'factionDuGroupe', faction: null }, { flags: {}, gameTime: 0, monde: { ...MONDE, compagnies: [{ id: 'a', position: null, faction }], compagnieDuGroupe: 'a' } });
    expect([sansFaction(), sansFaction(GUILDE)], '`faction` nulle : elle n’en a aucune (MyEdO/game#8124)').toEqual([true, false]);
    expect(evalCondition({ kind: 'factionDuGroupe', faction: { id: GUILDE } }, { flags: {}, gameTime: 0 }, MONDE.cat)).toBe(false);
  });

  it('sans vue du monde, elles sont fausses', () => {
    const sans: ConditionCtx = { flags: {}, gameTime: 0 };
    expect(evalCondition({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE } }, sans, MONDE.cat)).toBe(false);
    expect(evalCondition({ kind: 'attitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'neutre' } }, sans, MONDE.cat)).toBe(false);
    expect(evalCondition({ kind: 'position', lieu: { lieu: { id: BOURG } } }, sans, MONDE.cat)).toBe(false);
    expect(evalCondition({ kind: 'lieuxTenus', faction: { id: GUILDE }, enTete: true }, sans, MONDE.cat)).toBe(false);
    expect(evalCondition({ kind: 'membresVivants', faction: { id: GUILDE }, min: 1 }, sans, MONDE.cat)).toBe(false);
  });
});
