/**
 * Les chances que disent le soin en route et l'aperçu d'un achat sont celles que le dé rend au héros, son Avantage et ses
 * modificateurs de DR compris (#6791). CRB 021 l.5 ; CRB 024 l.50-54 ; CRB 042 l.93
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLEtat } from '../../../../src/engine/poseDesEtats';
import { cibleDuJetDeCombat, cibleDuTest } from '../../../../src/engine/tests';
import { creerPartie, etatInitialDuJeu, gesteDeSoins, testValue, type Catalogue, type Combatant, type Intention } from '../../../../src/noyau';
import { imposerLesD100 } from '../../../../src/noyau/battleRng.testkit';
import { soinTenu } from '../../../../src/noyau/soin.testkit';
import { frequenceDuDe } from '../../../../src/noyau/frequenceDuDe.testkit';
import { effetEnCombat, maniement, nomDeCompetence, viseeDuSoin } from '../noyau';
import * as J from './index';
import { duProfil } from './groupe.testkit';
import { poserLeNiveau } from './hameau.testkit';
import { devant } from './salles.testkit';
import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { COND } from '../../../../src/engine/etatsNommes';

afterEach(() => { vi.restoreAllMocks(); });

/** Les chances, en pour cent, du soin que l'infirmerie ouvre sur `patient` : ses cent d100, chacun lancé par son flux. */
function frequenceDuSoin(soigneur: Combatant, patient: Combatant, cat: Catalogue): number {
  return Array.from({ length: 100 }, (_, i) => {
    const partie = creerPartie({ ...etatInitialDuJeu(), party: structuredClone([soigneur, patient]) }, {
      graine: 1, catalogue: cat, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {},
    });
    try {
      const { geste, refus } = gesteDeSoins(partie.etat(), patient.id);
      expect(refus).toBeNull();
      partie.envoyer({ type: geste.verbe, args: geste.args } as Intention);
      imposerLesD100(i + 1);
      partie.etat().fenetreValider('infirmerie');
      partie.etat().jetLancer('cascade', soinTenu(partie.etat())!.etape!.id);
      const soin = soinTenu(partie.etat())!;
      expect(soin.healerId).toBe(soigneur.id);
      expect(soin.roll).not.toBeNull();
      return soin.success;
    } finally { vi.restoreAllMocks(); partie.fermer(); }
  }).filter(Boolean).length;
}

describe('les chances dites sont celles du dé', () => {
  it.each([
    ['nu', false, 0],
    ['Exténué', false, 2],
    ['porteur de Pansement de fortune', true, 0],
    ['porteur du Talent et Exténué', true, 1],
  ] as const)('le soin en route, soigneur %s', (_nom, talent, extenue) => {
    const e = devant('camp', 2, ['medecin']);
    const cat = e.etat.catalogue;
    const [patient] = J.herosDuGroupe(e).filter((h) => !duProfil(e, 'medecin')(h));
    const soigneur = J.herosDuGroupe(e).find(duProfil(e, 'medecin'))!;
    poserLesBlessures(patient.c, { ...patient.c.wounds, current: 2 });
    soigneur.c.talents = talent ? [{ talentId: 'pansement-de-fortune', times: 1 }] : [];
    if (extenue) poserLEtat(soigneur.c, COND.extenue, extenue, cat);
    const v = viseeDuSoin(soigneur.c, patient.c, { ...e.etat, party: [soigneur.c, patient.c] });
    if ('refus' in v) throw new Error(v.refus);
    expect(v.chances).toBe(frequenceDuSoin(soigneur.c, patient.c, cat));
  });

  it('l’aperçu d’un achat, avant et après : arme tenue et Compétences de combat, porteur de Menaçant et Exténué', () => {
    const e = J.nouvellePartie(3);
    poserLeNiveau(e, 'salle', 1);
    const cat = e.etat.catalogue;
    const h = e.roster.find(duProfil(e, 'soldat'))!;
    h.c.xp = 900;
    h.c.talents.push({ talentId: 'menacant', times: 1 });
    poserLEtat(h.c, COND.extenue, 1, cat);
    const arme = J.panoplie(h).main!.id!;
    const achat = { genre: 'carac', id: 'force' } as const;
    const effet = effetEnCombat(h.c, achat, [arme], e.etat)!;
    const ligne = (label: string) => effet.tests.find((t) => t.label === label)!;
    const intimidation = { skill: { id: 'intimidation' as const } };
    const mesurer = (c: Combatant) => {
      const m = maniement(c, arme, cat);
      return {
        attaque: frequenceDuDe(c, m.designe, cibleDuJetDeCombat(m.attaque), cat),
        intimidation: frequenceDuDe(c, intimidation, cibleDuTest(testValue(c, intimidation, undefined, cat)), cat),
      };
    };
    const valeurAvant = testValue(h.c, intimidation, undefined, cat);
    const avant = mesurer(h.c);
    expect(J.acheterUnPas(e, h.c.id, achat).refus).toBeNull();
    const apres = mesurer(e.heros(h.c.id)!.c);
    expect(effet.tests.find((t) => t.attaque)!.chances).toEqual({ avant: avant.attaque, apres: apres.attaque });
    expect(ligne(nomDeCompetence(intimidation.skill, cat)).chances).toEqual({ avant: avant.intimidation, apres: apres.intimidation });
    expect(avant.intimidation).toBeGreaterThan(valeurAvant);
  });
});
