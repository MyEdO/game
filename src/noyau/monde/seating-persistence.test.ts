import type { ActeurDeScene } from '../../data/schemas/defs-scenes/communs';
import { describe, it, expect } from 'vitest';
import { type Scene, type SceneEntity } from './scene';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { PERSONNAGE_DE_SCENE, TABLE_DU_BANC } from './sceneCatalogue.testkit';
import { LIVRE_DES_ASSISES } from './seatingCatalogue.testkit';
import { applyMutation, captureMutation } from './sceneInstance';
import { assignSeat, releaseSeat, type SeatAssignments } from './seating';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest(LIVRE_DES_ASSISES);
const TABLE = TABLE_DU_BANC.id;
const PROP = 'table-1';
const NPC: ActeurDeScene = { kind: 'entite', entityId: { id: 'pnj-1' } };
const AUTHORED_NPC_SEAT: SeatAssignments = { [PROP]: { 'place-1': NPC } };

function sceneWithAssignments(seatAssignments?: SeatAssignments): Scene {
  const s = emptyScene('scene-test', 10, 10, CAT);
  s.id = 'taverne';
  // Table en (4,4) cap `N`. RÈGLE : la `pos` d'un attablé EST l'abord de sa place —
  // nord (4,3), sud (4,5).
  s.entities = [
    { id: PROP, kind: 'prop', pos: { x: 4, y: 4 }, decor: { id: TABLE }, facing: 'N', usable: { assise: true } },
    { id: 'pnj-1', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 4, y: 3 } },
    { id: 'pnj-2', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 4, y: 5 } },
  ] as SceneEntity[];
  if (seatAssignments) s.seatAssignments = seatAssignments;
  return s;
}

describe('SceneMutation — l’assise se persiste en OVERRIDE COMPLET', () => {
  it('round-trip un effacement complet sans ressusciter l’assise authorée', () => {
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    const current = { ...authored, seatAssignments: {} };
    const mutation = captureMutation(current, authored);
    expect(mutation?.seatAssignments).toEqual({});
    expect(applyMutation(structuredClone(authored), mutation, undefined, CAT).seatAssignments).toEqual({});
  });

  it('un déplacement de place se capture en entier et se réapplique tel quel', () => {
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    const leve = releaseSeat(authored, NPC);
    const rassis = assignSeat(leve, PROP, 'place-3', NPC, 0, CAT);
    expect(rassis.ok).toBe(true);
    const mutation = captureMutation(rassis.scene, authored);
    expect(mutation?.seatAssignments).toEqual({ [PROP]: { 'place-3': NPC } });
    const revisite = applyMutation(structuredClone(authored), mutation, undefined, CAT);
    expect(revisite.seatAssignments).toEqual({ [PROP]: { 'place-3': NPC } });
  });

  it('une assise INCHANGÉE (même contenu, autre ordre d’écriture) ne produit AUCUNE mutation', () => {
    const authored = sceneWithAssignments({ [PROP]: { 'place-1': NPC, 'place-3': { kind: 'entite', entityId: { id: 'pnj-2' } } } });
    const current: Scene = {
      ...authored,
      seatAssignments: { [PROP]: { 'place-3': { kind: 'entite', entityId: { id: 'pnj-2' } }, 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } },
    };
    expect(captureMutation(current, authored)).toBeUndefined();
  });

  it('une scène SANS assise des deux côtés reste sans mutation ; une assise APPARUE en produit une', () => {
    const authored = sceneWithAssignments();
    expect(captureMutation(sceneWithAssignments(), authored)).toBeUndefined();
    expect(captureMutation(sceneWithAssignments({}), authored)).toBeUndefined(); // `{}` == rien d'assis
    const apparue = captureMutation(sceneWithAssignments(AUTHORED_NPC_SEAT), authored);
    expect(apparue?.seatAssignments).toEqual(AUTHORED_NPC_SEAT);
  });

  it('applyMutation sans override d’assise laisse l’assise AUTHORÉE intacte', () => {
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    const out = applyMutation(structuredClone(authored), { removedEntityIds: [], flags: { porte: true } }, undefined, CAT);
    expect(out.seatAssignments).toEqual(AUTHORED_NPC_SEAT);
  });
});

/**
 * RÈGLE : au chargement comme à l'application d'une mutation, `pruneSeatAssignments` élimine les
 * références devenues invalides. Les deux coutures sont mesurées ici (pur) et sur le banc du noyau (bout
 * en bout) dans `sceneInstance.hors-store.test.ts`.
 */
describe('applyMutation — élagage de l’assise quand le groupe est fourni', () => {
  it('l’assise au même meuble privé survit à la revisite sous le catalogue qui définit sa place', () => {
    const table = { ...TABLE_DU_BANC, id: 'table-privee-de-la-revisite' };
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    authored.entities = authored.entities.map((e) => e.id === PROP ? { ...e, decor: { id: table.id } } : e);
    const avecPlace = catalogueDeTest({ ...LIVRE_DES_ASSISES, 'props.json': [table] });
    const sansPlace = catalogueDeTest({ ...LIVRE_DES_ASSISES, 'props.json': [{ ...table, seatSlots: [] }] });
    expect(applyMutation(authored, undefined, 0, avecPlace).seatAssignments).toEqual(AUTHORED_NPC_SEAT);
    expect(applyMutation(authored, undefined, 0, sansPlace).seatAssignments).toEqual({});
  });

  it('la mutation qui RETIRE le meuble emporte la place, dans la même application', () => {
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    const out = applyMutation(structuredClone(authored), { removedEntityIds: [PROP], flags: {} }, 0, CAT);
    expect(out.entities.map((e) => e.id)).not.toContain(PROP);
    expect(out.seatAssignments).toEqual({});
  });

  it('la mutation qui RETIRE le PNJ emporte sa place', () => {
    const authored = sceneWithAssignments(AUTHORED_NPC_SEAT);
    const out = applyMutation(structuredClone(authored), { removedEntityIds: ['pnj-1'], flags: {} }, 0, CAT);
    expect(out.seatAssignments).toEqual({});
  });

  it('un EMPLACEMENT que le groupe n’atteint pas perd sa place ; celui qu’il atteint la garde', () => {
    const authored = sceneWithAssignments({ [PROP]: { 'place-1': { kind: 'groupe', rang: 2 } } });
    expect(applyMutation(structuredClone(authored), undefined, 1, CAT).seatAssignments).toEqual({});
    expect(applyMutation(structuredClone(authored), undefined, 2, CAT).seatAssignments)
      .toEqual({ [PROP]: { 'place-1': { kind: 'groupe', rang: 2 } } });
  });

  it('un slot que le catalogue n’offre pas est élagué, les autres survivent', () => {
    const authored = sceneWithAssignments({ [PROP]: { 'place-1': NPC, plafond: { kind: 'entite', entityId: { id: 'pnj-2' } } } });
    expect(applyMutation(structuredClone(authored), undefined, 0, CAT).seatAssignments).toEqual({ [PROP]: { 'place-1': NPC } });
  });

  it('SANS groupe fourni, aucun élagage : la superposition reste NUE (comportement d’origine)', () => {
    const authored = sceneWithAssignments({ [PROP]: { 'place-1': NPC, plafond: { kind: 'entite', entityId: { id: 'pnj-2' } } } });
    const out = applyMutation(structuredClone(authored), { removedEntityIds: ['pnj-1'], flags: {} }, undefined, CAT);
    expect(out.seatAssignments).toEqual({ [PROP]: { 'place-1': NPC, plafond: { kind: 'entite', entityId: { id: 'pnj-2' } } } });
  });
});
