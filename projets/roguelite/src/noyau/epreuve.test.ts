import { catalogueDuProcessus } from '../../../../src/data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { voiesTentables, combattreEnAuto, JEU_DU_ROGUELITE, type Epreuve, type IssueDEpreuve } from './index';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { jouerLEpreuve } from '../noyau.testkit';
import { EPREUVES } from '../jeu';
import { groupeDeTrois as groupe } from '../jeu/groupe.testkit';
import { hasCondition } from '../../../../src/engine/conditions';
import { poserLEtat } from '../../../../src/engine/poseDesEtats';
import { testValue } from '../../../../src/noyau';
import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { COND } from '../../../../src/engine/etatsNommes';

const { fouiller, desarmer } = EPREUVES.tresor.actions;
const FOUILLE = fouiller.epreuve;
const DESARMER = desarmer.epreuve;

/** Les Blessures que la branche d'échec de la table retire, lues sur la table. */
function blessuresDuPiege(ep: Epreuve): number {
  const echec = ep.flux.echec;
  if (echec.kind !== 'effet' || echec.effet.type !== 'ops') throw new Error('branche d’échec hors forme');
  const op = echec.effet.ops[0];
  if (op?.op !== 'wounds' || typeof op.amount !== 'number') throw new Error('op hors forme');
  return op.amount;
}
/** L'issue d'un Test résolu, ou l'échec du test. */
function resolue(r: IssueDEpreuve) {
  if (!('reussite' in r)) throw new Error(`Test non résolu : ${r.refus}`);
  return r;
}
/** La première graine de 1 à 60 où `jouer` rend l'issue `reussite`. */
function graineOu(reussite: boolean, jouer: (graine: number) => IssueDEpreuve): number {
  for (let g = 1; g <= 60; g++) { const r = jouer(g); if ('reussite' in r && r.reussite === reussite) return g; }
  throw new Error(`aucune graine ${reussite ? 'réussie' : 'ratée'}`);
}

describe('jouerLEpreuve — la cache piégée jouée par le noyau', () => {
  it('rejoue la même issue à graine fixe', () => {
    const seul = () => [groupe()[1]];
    for (const g of [1, 7]) expect(jouerLEpreuve(seul(), FOUILLE, g)).toEqual(jouerLEpreuve(seul(), FOUILLE, g));
  });

  it('sur un Test raté, la lame retire 4 Blessures au seul testeur', () => {
    const avant = groupe();
    const blessuresAvant = new Map(avant.map((c) => [c.id, c.wounds.current]));
    const r = resolue(jouerLEpreuve(avant, FOUILLE, graineOu(false, (g) => jouerLEpreuve(groupe(), FOUILLE, g))));
    expect(r.reussite).toBe(false);
    expect(blessuresAvant.has(r.testeur)).toBe(true);
    const blessuresAttendues = new Map([...blessuresAvant].map(([id, pb]) => [id, pb - (id === r.testeur ? 4 : 0)]));
    expect(new Map(r.groupe.map((c) => [c.id, c.wounds.current]))).toEqual(blessuresAttendues);
  });

  it('un héros seul : il jette, et le piège ne frappe que lui, même à 2 Blessures', () => {
    const seul = () => { const c = groupe()[2]; poserLesBlessures(c, { ...c.wounds, current: 2 }); return [c]; };
    const r = resolue(jouerLEpreuve(seul(), FOUILLE, graineOu(false, (g) => jouerLEpreuve(seul(), FOUILLE, g))));
    expect(r.testeur).toBe(seul()[0].id);
    expect(r.groupe).toHaveLength(1);
    expect(r.groupe[0].wounds.current).toBe(Math.max(0, 2 - blessuresDuPiege(FOUILLE)));
  });

  it('réussite : le héros revient tel qu’il est parti', () => {
    const seul = () => [groupe()[1]];
    const r = resolue(jouerLEpreuve(seul(), FOUILLE, graineOu(true, (g) => jouerLEpreuve(seul(), FOUILLE, g))));
    expect(r.dr).toBeGreaterThanOrEqual(0);
    expect(r.groupe).toEqual(seul());
  });

  it('un combat joué après l’épreuve démarre propre : seules les Blessures de la victime et l’état de leur perte ont changé (CRB 038 l.17, l.31)', () => {
    const seul = () => [groupe()[0]];
    const rendu = jouerLEpreuve(seul(), FOUILLE, graineOu(false, (g) => jouerLEpreuve(seul(), FOUILLE, g))).groupe;
    const temoin = seul().map((c, i) => ({ ...c, wounds: rendu[i].wounds, plaieOuverte: rendu[i].plaieOuverte, soinRencontreUtilise: rendu[i].soinRencontreUtilise }));
    expect(combattreEnAuto(rendu, ['gobelin'], 3, composerLeJeu(JEU_DU_ROGUELITE.composition))).toEqual(combattreEnAuto(temoin, ['gobelin'], 3, composerLeJeu(JEU_DU_ROGUELITE.composition)));
  });

  it('désarmer : chaque héros jette la meilleure des voies qu’il peut tenter, qui n’en tente aucune ne la tente pas (LDB 09 l.30 ; EDOC 050 l.9)', () => {
    const [soldat, chasseur] = groupe();
    expect(voiesTentables(soldat, DESARMER.flux)).toEqual([]);
    expect(voiesTentables(soldat, FOUILLE.flux).map((v) => v.skill?.id)).toEqual(['perception']);
    expect(jouerLEpreuve([chasseur], DESARMER, 1)).toMatchObject({ testeur: chasseur.id, competence: 'Piégeage' });
    const crocheteur = groupe()[0];
    crocheteur.skills.push({ id: 'crochetage', characteristic: 'dexterite', advances: 20 });
    expect(voiesTentables(crocheteur, DESARMER.flux).map((v) => v.skill?.id)).toEqual(['crochetage']);
    expect(jouerLEpreuve([crocheteur], DESARMER, 1)).toMatchObject({ testeur: crocheteur.id, competence: 'Crochetage' });
    const lesDeux = groupe()[1];
    lesDeux.skills.push({ id: 'crochetage', characteristic: 'dexterite', advances: 60 });
    expect(testValue(lesDeux, { skill: { id: 'crochetage' } })).toBeGreaterThan(testValue(lesDeux, { skill: { id: 'piegeage' } }));
    expect(jouerLEpreuve([lesDeux], DESARMER, 1)).toMatchObject({ testeur: lesDeux.id, competence: 'Crochetage' });
  });

  it('un héros à États qui ouvrent leurs Tests (Hémorragique, Empoisonné, Brisé) tente l’épreuve : le Test est résolu', () => {
    for (const [etat, n] of [[COND.hemorragique, 1], [COND.empoisonne, 2], [COND.brise, 2]] as const) {
      const c = groupe()[1]; poserLEtat(c, etat, n, catalogueDuProcessus(), { auteur: null });
      for (const g of [1, 3, 4]) expect(jouerLEpreuve([c], DESARMER, g)).toMatchObject({ testeur: c.id, reussite: expect.any(Boolean) });
    }
  });

  it('l’épreuve dure le Round de son Test : un héros Empoisonné n’en joue qu’un Test de Résistance (LDB 13 l.13)', () => {
    for (const g of [1, 2, 3, 4]) {
      const c = groupe()[1]; poserLEtat(c, COND.empoisonne, 2, catalogueDuProcessus(), { auteur: null });
      const r = jouerLEpreuve([c], DESARMER, g);
      expect(r, r.journal.join(' | ')).toMatchObject({ testeur: c.id });
      expect(r.journal.filter((l) => l.includes('Test de Résistance')), r.journal.join(' | ')).toHaveLength(1);
    }
  });

  it('un héros hors d’action avant le jet : l’épreuve rend le refus et le groupe tel que le noyau le laisse', () => {
    const inconscient = groupe()[1]; poserLEtat(inconscient, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    const r = jouerLEpreuve([inconscient], DESARMER, 1);
    expect(r).toMatchObject({ refus: `${inconscient.label} : hors d'action, le Test n'est pas joué.` });
    expect(r.groupe, 'déjà hors de combat, il entre constaté (#5347)').toEqual([{ ...inconscient, slainNotified: true }]);
  });

  it('un héros qui saigne jette d’abord : le temps de l’action court après le Test (#2689)', () => {
    const saigne = groupe()[1]; poserLesBlessures(saigne, { ...saigne.wounds, current: 2 }); poserLEtat(saigne, COND.hemorragique, 2, catalogueDuProcessus(), { auteur: null });
    for (const g of [1, 2, 3]) {
      const issue = jouerLEpreuve([saigne], DESARMER, g);
      expect(issue).toHaveProperty('reussite');
      expect(hasCondition(issue.groupe[0], COND.inconscient)).toBe(true);
    }
  });
});
