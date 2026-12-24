/**
 * #5927 manque 3 — la mort suspendue (op `deathWard`, drapeau `mortSuspendue`) : les trois sources des morts sans
 * nouveaux Dégâts la lisent (`inDeathCondition`, `bleedDeathRoll`, `fateSaveOrDie`). ISS 14 l.31
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { bleedDeathRoll, COND, inDeathCondition, poserLEtat } from './conditions';
import { fateSaveOrDie } from './fortune';
import { campDuJet } from './journal';
import { nomDe } from './nom';
import { t } from '../i18n';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { deFixe, desDuTest } from './dice.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Applique } from './faits';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();

/** À 0 PB, Inconscient, Hémorragique, plus de Critiques que son BE (LDB 18 l.34), un Point de Destin. */
function mourant(): Combatant {
  const c = combattantDeTest({ id: 'm', label: 'Mourant', fate: 1, criticalWounds: 9, wounds: blessuresDeBase(10, 0) });
  poserLEtat(c, COND.inconscient, 1, cat, { auteur: null });
  poserLEtat(c, COND.hemorragique, 1, cat, { auteur: null });
  return c;
}

/** `c` sous l'op `deathWard` d'un sort de 3 Rounds. */
function sousLeSort(c: Combatant): Combatant {
  applyOps(c, [{ op: 'deathWard' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Sort de fixture', defaultDurationRounds: 3 });
  return c;
}

describe('mort suspendue — les sources des morts sans nouveaux Dégâts', () => {
  it('mort lente : `inDeathCondition` est vraie sans le sort, fausse sous le sort', () => {
    expect(inDeathCondition(mourant(), cat)).toBe(true);
    expect(inDeathCondition(sousLeSort(mourant()), cat)).toBe(false);
  });

  it('saignement : un d100 de 5 contre 10 tue sans le sort ; sous le sort, aucun mort', () => {
    expect(bleedDeathRoll(mourant(), deFixe(5), cat).died).toBe(true);
    const c = sousLeSort(mourant());
    expect(bleedDeathRoll(c, deFixe(5), cat)).toEqual({ died: false, log: [
      { sorte: 'jet', camp: campDuJet(nomDe(c), { libelle: t('cond.deDAgonie') }, { roll: 5, target: 10 }), reussi: true, contexte: { id: 'hemorragie', suspendue: true } },
    ] });
    expect(c.dead).toBeFalsy();
  });

  it('`fateSaveOrDie` (kill, maladie, entretien) : suspendue, le Destin intact et le seul fait dit ; sans le sort, un PNJ dépense d’office, un héros attend son choix (LDB 17 l.29)', () => {
    const sauf = sousLeSort(mourant());
    const a: Applique = [];
    expect(fateSaveOrDie(sauf, { genre: 'effet' }, null, false, a)).toBe(true);
    expect([sauf.dead ?? false, sauf.fate]).toEqual([false, 1]);
    expect(a.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte))).toEqual(['mortSuspendue']);

    const pnj: Combatant = { ...mourant(), kind: 'ennemi' };
    expect([fateSaveOrDie(pnj, { genre: 'effet' }, null, false, []), pnj.fate, pnj.mortEnSuspens]).toEqual([true, 0, undefined]);

    const temoin: Combatant = { ...mourant(), kind: 'heros' };
    const attente: Applique = [];
    expect(fateSaveOrDie(temoin, { genre: 'effet' }, 'tueur', false, attente)).toBe(true);
    expect(fateSaveOrDie(temoin, { genre: 'noyade' }, null, false, attente)).toBe(true);
    expect([temoin.fate, temoin.dead ?? false, temoin.mortEnSuspens, attente]).toEqual([1, false, { cause: { genre: 'effet' }, auteur: 'tueur' }, []]);
    temoin.fate = 0;
    const fin: Applique = [];
    expect(fateSaveOrDie(temoin, { genre: 'effet' }, null, false, fin)).toBe(false);
    expect([temoin.dead, fin.map((e) => (e.sorte === 'fait' ? e.fait.genre : e.sorte))]).toEqual([true, ['mort']]);
  });

  it('op `kill` sous le sort : le porteur vit', () => {
    const c = sousLeSort(mourant());
    applyOps(c, [{ op: 'kill' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Fin' });
    expect([c.dead ?? false, c.fate]).toEqual([false, 1]);
  });
});
