import { describe, expect, it } from 'vitest';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { activityById } from '../engine/activities';
import { createHero } from '../engine/character';
import { effectiveChar } from '../engine/characteristics';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { profilDeLaBete, type Possession } from '../engine/possession';
import { peutTenter, testValue } from '../engine/skills';
import { isBestial } from '../engine/traits/dispatch';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { emptyScene } from './monde/scene';
import { projeterLaBete } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { preJetDActivite } from './verdictsDInterlude';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { etatInitialDuJeu } from './etat';
import { avecLaPosition } from './compagnies';

const SCENE = { ...emptyScene('altdorf-centre', 1, 1), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol'] }] };
const DISCIPLINES = [
  'dresse-divertir', 'dresse-dompte', 'dresse-garde', 'dresse-guerre', 'dresse-magie',
  'dresse-monture', 'dresse-rapporteur', 'dresse-revenir-a-la-maison', 'dresse-trait',
];
const CHIEN = { skill: { id: 'dressage', spec: 'chien' } };

function unRatier(careerId: string, progression: Combatant['progression']) {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, progression, label: 'Ratier', seed: 1 });
  expect(peutTenter(h, CHIEN)).toBe(true);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [h], ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
  banc.actions.lancerLaScene(SCENE);
  const chien = banc.getState().possessions.find((p): p is Extract<Possession, { nature: 'bete' }> => p.nature === 'bete' && 'id' in p.ref && p.ref.id === 'chien' && p.ownerId === h.id);
  expect(chien, 'la dotation de la carrière crée le chien').toBeDefined();
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  expect(banc.getState().interlude?.phase).toBe('activities');
  return { banc, h, chien: chien! };
}

describe('Dressage d’un animal possédé (LDB 23 l.130 ; CRB 048 l.49)', () => {
  it.each([
    { career: 'ratier', progression: undefined, activite: 'dressage' },
    { career: 'ratier-5e', progression: '5e', activite: 'dressage-5e' },
  ] as const)('applique et sauvegarde la discipline du $career', ({ career, progression, activite }) => {
    const { banc, h, chien } = unRatier(career, progression);
    const { getState, actions } = banc;
    const restantes = getState().interlude?.perHero[h.id].left ?? 0;
    const disciplines = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.filter((v) => v.refus === null).map((v) => v.valeur).sort();
    const poses = () => getState().possessions.find((p) => p.uid === chien.uid);

    actions.fenetreChoisir('interlude', 'activite', activite, h.id);
    expect(disciplines()).toEqual([]);
    actions.fenetreChoisir('interlude', 'animal', chien.uid, h.id);
    expect(disciplines()).toEqual(DISCIPLINES);

    const cibles = { animalUid: chien.uid, disciplineId: 'dresse-garde' };
    expect(preJetDActivite(getState(), h.id, activityById(activite)!, cibles)).toMatchObject({
      test: CHIEN, difficulty: 'accessible', value: testValue(h, CHIEN),
    });
    expect(modificateurDeDifficulte('accessible', '4e')).toBe(20);
    pratiquer(getState, h.id, activite, cibles);
    expect(getState().pendingActivity).toMatchObject({ teste: CHIEN, difficulty: 'accessible', dressage: cibles });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 1);
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);
    expect(poses()).toMatchObject({ uid: chien.uid, learnedTraits: ['dresse-garde'] });

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const sauve = poses();
    expect(sauve?.nature).toBe('bete');
    if (sauve?.nature !== 'bete') throw new Error('La sauvegarde a perdu le chien');
    expect(profilDeLaBete(sauve).traits).toContainEqual({ id: 'dresse-garde' });
    expect(disciplines()).toEqual(DISCIPLINES.filter((d) => d !== cibles.disciplineId));
    pratiquer(getState, h.id, activite, cibles);
    expect(getState().pendingActivity).toBeNull();
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);

    pratiquer(getState, h.id, activite, { ...cibles, disciplineId: 'dresse-rapporteur' });
    expect(getState().pendingActivity).toMatchObject({ teste: CHIEN, dressage: { disciplineId: 'dresse-rapporteur' } });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 100);
    expect(getState().pendingActivity).toMatchObject({ roll: 100, success: false });
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 2);
    expect(poses()).toMatchObject({ learnedTraits: ['dresse-garde'] });
  });

  it('refuse Dressage (Cheval) sur le chien et vérifie propriétaire, présence, vie et trait inné', () => {
    const { banc, h, chien } = unRatier('ratier', undefined);
    const { getState, actions, setState } = banc;
    const cibles = { animalUid: chien.uid, disciplineId: 'dresse-garde' };
    const cheval = { ...h, skills: h.skills.map((s) => s.id === 'dressage' ? { ...s, spec: 'cheval' } : s) };
    setState({ party: [cheval] });
    actions.fenetreChoisir('interlude', 'activite', 'dressage', h.id);
    const animal = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', h.id).valeurs;
    expect(animal()).toContainEqual(expect.objectContaining({ valeur: chien.uid, refus: expect.objectContaining({ motif: 'nonTentable', quoi: { skill: { id: 'dressage', spec: 'chien' } } }) }));
    pratiquer(getState, h.id, 'dressage', cibles);
    expect(getState().pendingActivity).toBeNull();

    const etranger = { ...chien, uid: 'etranger', ownerId: 'autre' };
    const ailleurs = { ...chien, uid: 'ailleurs', location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ailleurs') } } } as const;
    const mort = { ...chien, uid: 'mort', destroyed: true };
    const inne: Extract<Possession, { nature: 'bete' }> = {
      ...chien, uid: 'inne',
      ref: { custom: { type: 'statblock', label: 'Chien', char: {}, specialisationDeDressage: 'chien', traits: [{ id: 'dresse-garde' }] } },
    };
    setState({ party: [h], possessions: [chien, etranger, ailleurs, mort, inne] });
    expect(animal()?.map((a) => a.valeur)).toEqual([chien.uid, inne.uid]);
    actions.fenetreChoisir('interlude', 'animal', inne.uid, h.id);
    expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.map((d) => d.valeur))
      .not.toContain(cibles.disciplineId);
    pratiquer(getState, h.id, 'dressage', cibles);
    setState({ possessions: [chien, etranger, ailleurs, mort, inne].map((p) => ({ ...p, destroyed: true })) });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 1);
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(3);
    expect(getState().possessions.find((p) => p.uid === chien.uid)).not.toHaveProperty('learnedTraits');
  });

  /** LDB 85 l.106, l.110 ; CRB 115 l.338, l.354 */
  it('fige le 2d10 de Dompté et applique le profil de Guerre aux apparitions suivantes', () => {
    const { banc, h, chien } = unRatier('ratier', undefined);
    const { getState, actions } = banc;
    const pose = () => {
      const bete = getState().possessions.find((p) => p.uid === chien.uid);
      if (bete?.nature !== 'bete') throw new Error('Le chien n’est plus au registre');
      return bete;
    };
    const projeter = () => projeterLaBete(pose(), { x: 0, y: 0 });
    const base = projeter();
    const dompte = { animalUid: chien.uid, disciplineId: 'dresse-dompte' };
    const dresser = (disciplineId: string, resultat: number) => {
      pratiquer(getState, h.id, 'dressage', { animalUid: chien.uid, disciplineId });
      expect(getState().pendingActivity).toMatchObject({ dressage: { disciplineId } });
      actions.jetLancer('activite');
      actions.jetImposerLeResultat('activite', resultat);
      const graine = battleRng().graine();
      actions.jetValider('activite');
      expect(battleRng().graine()).toBe(graine);
    };

    dresser(dompte.disciplineId, 100);
    expect(getState().pendingCascade).toBeNull();
    expect(pose().learnedTraits).toBeUndefined();

    dresser(dompte.disciplineId, 1);
    expect(pose().learnedTraits).toBeUndefined();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const desAttendus = makeRNG(battleRng().graine());
    const bonus = desAttendus.int(1, 10) + desAttendus.int(1, 10);
    expect(draineEtapes(getState)).toMatchObject([{ kind: 'bonusDeDressage', de: { spec: { n: 2, sides: 10 } } }]);
    expect(battleRng().graine()).toBe(desAttendus.graine());
    expect(pose()).toMatchObject({ learnedTraits: ['dresse-dompte'], valeursDesTraitsAppris: { 'dresse-dompte': bonus } });

    const graineAvantRefus = battleRng().graine();
    pratiquer(getState, h.id, 'dressage', dompte);
    expect(getState().pendingActivity).toBeNull();
    expect(getState().pendingCascade).toBeNull();
    expect(battleRng().graine()).toBe(graineAvantRefus);

    dresser('dresse-guerre', 1);
    expect(getState().pendingCascade).toBeNull();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const apres = projeter();
    expect(isBestial(base.traits)).toBe(true);
    expect(isBestial(apres.traits)).toBe(false);
    expect(effectiveChar(apres, 'sociabilite')).toBe(effectiveChar(base, 'sociabilite') + bonus);
    expect(effectiveChar(apres, 'capacite-de-combat')).toBe(effectiveChar(base, 'capacite-de-combat') + 10);
    expect(effectiveChar(projeter(), 'sociabilite')).toBe(effectiveChar(apres, 'sociabilite'));
  });

  it('préserve la CC imprimée d’une monture qui porte déjà Guerre', () => {
    const { chien } = unRatier('ratier', undefined);
    const p = { ...chien, ref: { id: 'cheval-de-guerre-leger' } };
    const natif = projeterLaBete(p, undefined);
    const double = projeterLaBete({ ...p, learnedTraits: ['dresse-guerre'] }, undefined);
    expect((natif.traits ?? []).filter((t) => t.id === 'dresse-guerre')).toHaveLength(1);
    expect((double.traits ?? []).filter((t) => t.id === 'dresse-guerre')).toHaveLength(1);
    expect(effectiveChar(double, 'capacite-de-combat')).toBe(effectiveChar(natif, 'capacite-de-combat'));
  });
});
