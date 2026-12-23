import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyCrewHit } from './shipCritical';
import { applyOps, type GameOp } from './ops';
import type { Combatant, ShipPoste } from './types';
import type { ShipCrewHit } from '../data/schemas/catalogue/shipCriticals';
import { hydratePoste, isUnarmed } from './items';
import { faitsDe, surUnePieceDArmure } from './faits';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { campOf } from './relations';
import { aucunDe, deFixe } from './dice.testkit';
import { combattantDeTest, blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/** Marin minimal — assez pour `testValue(c, { skill: { id: 'athletisme' } })` (Ag=36) + `applyOps` wounds (BE=3, PA=0). */
const sailor = (id: string, over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, kind: 'pnj', characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 31, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
  armour: { corps: 0 }, wounds: blessuresDeBase(13), advantage: elanFixe(0), ...over,
})) as unknown as Combatant;

/** Un engin de fixture par famille, et un sans famille. MDG 12 l.381, l.385, l.393 */
const source = { book: 'livre-de-base', page: 1 } as const;
const GROUPE = idDeFixtureSousCatalogue('weaponGroup', 'groupe-de-siege', undefined, catalogueDeTest({}));
const engin = (id: string, label: string, famille?: 'canon' | 'pierrier') => ({
  id, type: 'siege-engines' as const, label, categorie: 'distance' as const, subType: { id: GROUPE }, ...(famille ? { famille } : {}),
  qualities: [], availability: 'rare' as const, price: { gold: 1, silver: 0, brass: 0 }, source,
});
const cat = catalogueDeTest({
  'trappings.json': [{
    id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
    availability: null, qualities: [], price: null, source, unarmed: true, damage: { plusBF: true, flat: 0 },
  }],
  'siege-engines.json': [engin('canon-de-fixture', 'Canon', 'canon'), engin('pierrier-de-fixture', 'Pierrier', 'pierrier'), engin('baliste-de-fixture', 'Baliste')],
});
const poste = (id: string, i: number, crewIds: string[] = []): ShipPoste => ({ ...hydratePoste({ engin: { id } }, `p${i}`, cat), side: 'tribord', crewIds });

/**
 * « Canon perdu » (MDG 13 l.765) : une pièce passe par-dessus bord. Mécanisé par l'op GÉNÉRIQUE
 * `removeShipPoste` (authoré en DONNÉE — `ops` du Critique dans `critiques-de-coque.json`), aucun flag/branche
 * en dur. Le `target` est la coque ; l'équipage vient de `ctx.crew` (pour démanciper le chef).
 */
describe('op removeShipPoste — Canon perdu (MDG 13 l.765)', () => {
  const setup = () => {
    const p = poste('pierrier-de-fixture', 1, ['chef']);
    const hull = combattantDeTest({ id: 'hull', label: 'Cogue', postes: [p] });
    const chef = { id: 'chef', name: 'Canonnier', mannedPoste: p, weapons: [{ uid: 'p1', name: 'Pierrier', type: 'distance' }] } as unknown as Combatant;
    return { hull, chef, poste: p };
  };
  const rng0 = deFixe(0); // tire le poste d'index 0

  it('retire le poste de la coque ET démancipe son chef (mannedPoste + arme du poste)', () => {
    const { hull, chef } = setup();
    applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [chef], rng: rng0, catalogue: cat });
    expect(hull.postes).toHaveLength(0); // passé par-dessus bord
    expect(chef.mannedPoste).toBeUndefined(); // il ne sert plus rien
    expect(chef.weapons.find((w) => w.uid === 'p1')).toBeUndefined(); // l'arme du poste disparaît du loadout
  });

  it('la pièce perdue se dit par EXACTEMENT un fait d’objet `perdue` sur la coque', () => {
    const { hull, chef } = setup();
    const a = applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [chef], rng: rng0, catalogue: cat });
    expect(faitsDe(a)).toEqual([{ genre: 'objet', cible: 'hull', camp: campOf(hull), objet: { id: 'pierrier-de-fixture', nom: 'Pierrier' }, valeur: -1, issue: 'perdue' }]);
  });

  // `LDB 62 l.28` : le chef qui ne tenait que la pièce frappe aux Mains nues (`items.lacherLArme`).
  it('le chef qui ne tenait que la pièce tient les Mains nues', () => {
    const { hull, chef } = setup();
    applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [chef], rng: rng0, catalogue: cat });
    expect(chef.weapons.map(isUnarmed)).toEqual([true]);
  });

  it('coque sans poste → inerte (aucun retrait fantôme)', () => {
    const hull = combattantDeTest({ id: 'hull', postes: [] });
    applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [], rng: rng0, catalogue: cat });
    expect(hull.postes).toHaveLength(0);
  });

  // MDG 13 l.765 : la première famille portée (canons, à défaut pierriers), tirée parmi ses seuls postes.
  it('la pièce perdue est tirée dans la première famille que la coque porte ; sans aucune, rien n’est perdu', () => {
    const perdue = (ids: string[], de: number) => {
      const hull = combattantDeTest({ id: 'hull', label: 'Cogue', postes: ids.map((id, i) => poste(id, i)) });
      const a = applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [], rng: deFixe(de), catalogue: cat });
      return { faits: faitsDe(a).map((f) => (f.genre === 'objet' && !surUnePieceDArmure(f) ? f.objet.id : f.genre)), restent: (hull.postes ?? []).map((p) => p.item.uid) };
    };
    expect(perdue(['baliste-de-fixture', 'canon-de-fixture', 'pierrier-de-fixture'], 1)).toEqual({ faits: ['canon-de-fixture'], restent: ['p0', 'p2'] });
    expect(perdue(['baliste-de-fixture', 'pierrier-de-fixture'], 1)).toEqual({ faits: ['pierrier-de-fixture'], restent: ['p0'] });
    expect(perdue(['baliste-de-fixture'], 1)).toEqual({ faits: [], restent: ['p0'] });
    expect(perdue(['canon-de-fixture', 'baliste-de-fixture', 'canon-de-fixture'], 1)).toEqual({ faits: ['canon-de-fixture'], restent: ['p1', 'p2'] });
    expect(perdue(['canon-de-fixture', 'baliste-de-fixture', 'canon-de-fixture'], 2)).toEqual({ faits: ['canon-de-fixture'], restent: ['p0', 'p1'] });
  });

  it('l’op nomme ses familles : sans elles, elle ne se type pas', () => {
    // @ts-expect-error — `familles` est exigé.
    const op: GameOp = { op: 'removeShipPoste' };
    expect(op.op).toBe('removeShipPoste');
  });

  it('ne touche au chef QUE s’il servait bien CE poste (pas de démancipation parasite)', () => {
    const { hull, chef } = setup();
    const autre = poste('canon-de-fixture', 2, ['chef']);
    chef.mannedPoste = autre; // le chef sert un AUTRE poste
    applyOps(hull, [{ op: 'removeShipPoste', familles: ['canon', 'pierrier'] }], { auteurId: null, idNeuf: idsDeTest, crew: [chef], rng: rng0, catalogue: cat }); // retire `poste` (p1)
    expect(chef.mannedPoste).toBe(autre); // intact : il ne servait pas le poste perdu
    expect(chef.weapons.find((w) => w.uid === 'p1')).toBeDefined();
  });
});

/** « Canon détaché » authoré en DONNÉE : le nœud `test` du Flow porte le jet ET, dans sa branche
 *  d'ÉCHEC, la conséquence en `GameOp` (branche `reussite` vide — seul l'échec est servi). */
const detachTest: ShipCrewHit = {
  crewTarget: { poste: { familles: ['canon'] } },
  test: {
    kind: 'test',
    test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount: 12, ignoreTB: false, ignoreAP: false }], on: 'target' } },
  },
};

/** Coup à l'équipage SANS jet (MSRC 07 l.82 « les échardes infligent +5 Dégâts ») — la conséquence est
 *  CERTAINE, c'est le seul cas où `applyCrewHit` applique encore quelque chose. */
const echardes: ShipCrewHit = { crewTarget: { stations: ['avirons'] }, ops: [{ op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: false }] };

/**
 * « Canon détaché » (MDG 13 l.763-764) : `applyCrewHit` DÉSIGNE l'équipage du poste et REND le nœud
 * `test` de la rangée — il ne le ROULE pas (#1657 B3-2, la porte canonique décide de la surface).
 * Le canon RESTE à bord (≠ « Canon perdu »). Aucune valeur (12 / Athlétisme) en dur.
 */
describe('applyCrewHit — Canon détaché (data-driven, MDG 13 l.763-764)', () => {
  const hullWith = (crewIds: string[]) => {
    return { hull: combattantDeTest({ id: 'hull', postes: [poste('canon-de-fixture', 1, crewIds)] }) };
  };

  it('l’équipage du poste est DÉSIGNÉ et le nœud RENDU — rien n’est appliqué, rien n’est jeté', () => {
    const { hull } = hullWith(['m1']);
    const m1 = sailor('m1');
    const out = applyCrewHit(hull, [m1], detachTest, undefined, aucunDe, idsDeTest, null, cat);
    expect(out.victims).toEqual(['m1']);
    expect(out.testFlow).toBe(detachTest.test); // le nœud AUTHORÉ part tel quel à la porte
    expect(out.applique).toEqual([]);           // aucune conséquence : l'issue n'est pas encore jouée
    expect(m1.wounds.current).toBe(13);
  });

  it('le poste touché est celui que le dé désigne parmi les seuls canons (MDG 13 l.763)', () => {
    const hull = combattantDeTest({ id: 'hull', postes: [poste('pierrier-de-fixture', 0, ['pierrier']), poste('canon-de-fixture', 1, ['m1']), poste('canon-de-fixture', 2, ['m2'])] });
    const crew = ['pierrier', 'm1', 'm2'].map((id) => sailor(id));
    const vises = (de: number | undefined) => applyCrewHit(hull, crew, detachTest, de, aucunDe, idsDeTest, null, cat).victims;
    expect(vises(1)).toEqual(['m1']);
    expect(vises(2)).toEqual(['m2']);
    expect(() => vises(undefined), 'deux canons sans dé : anomalie nommée').toThrow('dé du poste touché');
  });

  it('sans canon, personne n’est touché, même aux autres pièces (MDG 13 l.763)', () => {
    const hull = combattantDeTest({ id: 'hull', postes: [poste('pierrier-de-fixture', 0, ['m1']), poste('baliste-de-fixture', 1, ['m2'])] });
    expect(applyCrewHit(hull, [sailor('m1'), sailor('m2')], detachTest, undefined, aucunDe, idsDeTest, null, cat).victims).toEqual([]);
  });

  it('coque sans poste → personne de visé (rien à détacher)', () => {
    const hull = combattantDeTest({ id: 'hull', postes: [] });
    expect(applyCrewHit(hull, [], detachTest, undefined, aucunDe, idsDeTest, null, cat).victims).toEqual([]);
  });

  it('servants déjà hors de combat (mort / 0 PB) ignorés', () => {
    const { hull } = hullWith(['mort', 'ko']);
    const mort = sailor('mort', { dead: true });
    const ko = sailor('ko', { wounds: blessuresDeBase(13, 0) });
    expect(applyCrewHit(hull, [mort, ko], detachTest, undefined, aucunDe, idsDeTest, null, cat).victims).toEqual([]);
  });

  it('coup CERTAIN (`ops`, MSRC 07 l.82) : appliqué sur place au rameur ÉPINGLÉ, aucun nœud à ouvrir', () => {
    const m1 = sailor('m1', { station: 'avirons' });
    const out = applyCrewHit({ id: 'hull', creatureId: 'barque-fluviale' } as unknown as Combatant, [m1], echardes, undefined, aucunDe, idsDeTest, null);
    expect(out.testFlow).toBeUndefined();
    expect(out.victims).toEqual(['m1']);
    expect(m1.wounds.current).toBe(13 - (5 - 3)); // 5 − BE(3) − PA(0) = 2 PB perdus
  });
});
