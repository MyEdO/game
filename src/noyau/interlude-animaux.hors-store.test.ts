import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { betesQuiPeuventLePorter } from '../engine/mountTravel';
import { peutTenter } from '../engine/skills';
import { ECHEC_SANS_JET } from '../engine/tests';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { testScene } from '../scenes/test-fixture';

const IMPREVU = 11;
const MALADE = 74;
const SOIN = { skill: { id: 'soin-aux-animaux' } };
const DRESSAGE_CHEVAL = { skill: { id: 'dressage', spec: 'cheval' } };

function bancAnimal(speciesId = 'humains-reiklander') {
  const ratier = createHero({
    idNeuf: idsDeTest, speciesId, careerId: 'ratier', label: 'Ratier', seed: 1,
  });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [ratier] } });
  banc.actions.lancerLaScene(testScene());
  const chien = banc.getState().possessions.find((p) => p.nature === 'bete' && 'id' in p.ref && p.ref.id === 'chien' && p.ownerId === ratier.id);
  expect(chien).toBeDefined();
  const ajouter = (id: string) => banc.actions.ajouterLaPossession({
    ownerId: ratier.id, nature: 'bete', ref: { id }, location: { kind: 'avec-son-proprietaire' }, items: [],
  });
  const possession = (uid: string) => banc.getState().possessions.find((p) => p.uid === uid);
  const evenement = (rang: number, de = 1, choisi?: string) => {
    banc.actions.ouvrirLInterlude(1);
    const etapes = draineEtapes(
      banc.getState, 20, (e) => e.table ? rang : de,
      (e) => choisi ?? e.options![0].key,
    );
    expect(banc.getState().interlude?.phase).toBe('activities');
    return etapes.filter((e) => e.kind === 'choixDeBeteDInterlude' || e.kind === 'testDeBeteDInterlude');
  };
  return { banc, ratier, chien: chien!.uid, ajouter, possession, evenement };
}

describe('Les bêtes possédées aux événements 4e (LDB 22 l.24, l.103)', () => {
  it('Imprévu est sans effet pour le Ratier qui n’a que son chien', () => {
    const { chien, evenement, possession } = bancAnimal();
    expect(evenement(IMPREVU)).toEqual([]);
    expect(possession(chien)?.destroyed ?? false).toBe(false);
  });

  /** LDB 22 l.24 ; LDB 09 l.200-204 ; LDB 85 l.112 */
  it('Imprévu épargne le chien que le Ratier halfling peut monter', () => {
    const { banc, ratier, chien, evenement, possession } = bancAnimal('halflings');
    banc.actions.apprendreLeTrait(chien, 'dresse-monture');
    expect(betesQuiPeuventLePorter(ratier, banc.getState().possessions).map((bete) => bete.uid)).toContain(chien);
    expect(evenement(IMPREVU, 100)).toEqual([]);
    expect(possession(chien)?.destroyed ?? false).toBe(false);
  });

  /** LDB 22 l.24 ; EDOC 07 l.25-29 */
  it.each([
    { id: 'cheval-de-monte', de: 1, perdue: false },
    { id: 'cheval-de-monte', de: 100, perdue: true },
    { id: 'poney', de: 100, perdue: true },
  ])('Imprévu avec la monture $id, dé $de', ({ id, de, perdue }) => {
    const { banc, ratier, chien, ajouter, evenement, possession } = bancAnimal();
    const cheval = ajouter(id);
    const h = banc.getState().party[0];
    banc.setState({ party: [{ ...h, skills: h.skills.map((s) => s.id === 'dressage' ? { ...s, spec: 'cheval' } : s) }] });
    expect(evenement(IMPREVU, de)).toMatchObject([{
      kind: 'testDeBeteDInterlude', actorId: ratier.id, teste: DRESSAGE_CHEVAL, difficulty: 'accessible',
    }]);
    expect(possession(cheval)?.destroyed ?? false).toBe(perdue);
    expect(possession(chien)?.destroyed ?? false).toBe(false);
  });

  it.each([
    { de: 1, mort: false },
    { de: 100, mort: true },
  ])('Animal domestique malade vise le chien choisi, dé $de', ({ de, mort }) => {
    const { banc, ratier, chien, ajouter, evenement, possession } = bancAnimal();
    const cheval = ajouter('cheval-de-monte');
    const h = banc.getState().party[0];
    const soigne = { ...h, skills: [...h.skills.filter((s) => s.id !== SOIN.skill.id), { id: SOIN.skill.id, characteristic: 'intelligence' as const, advances: 5 }] };
    expect(peutTenter(soigne, SOIN)).toBe(true);
    banc.setState({ party: [soigne] });
    const [choix, test] = evenement(MALADE, de, chien);
    expect(choix).toMatchObject({
      kind: 'choixDeBeteDInterlude', actorId: ratier.id, options: [{ key: chien }, { key: cheval }],
    });
    expect(test).toMatchObject({ kind: 'testDeBeteDInterlude', actorId: ratier.id, teste: SOIN, difficulty: 'intermediaire' });
    expect(possession(chien)?.destroyed ?? false).toBe(mort);
    expect(possession(cheval)?.destroyed ?? false).toBe(false);
  });

  it('Soin aux animaux absent : un échec sans dé tue le seul animal possédé', () => {
    const { banc, chien, evenement, possession } = bancAnimal();
    const h = banc.getState().party[0];
    banc.setState({ party: [{ ...h, skills: h.skills.filter((s) => s.id !== SOIN.skill.id) }] });
    expect(peutTenter(banc.getState().party[0], SOIN)).toBe(false);
    expect(evenement(MALADE)).toMatchObject([{
      kind: 'testDeBeteDInterlude', teste: SOIN, difficulty: 'intermediaire', result: ECHEC_SANS_JET,
    }]);
    expect(possession(chien)?.destroyed).toBe(true);
  });
});
