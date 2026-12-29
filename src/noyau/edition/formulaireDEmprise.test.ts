/** Ce que l'Atelier des villes règle d'une emprise. MyEdO/game#7949 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { creerEmprise } from '../monde/bati/tracerEmprise';
import { ecritureDEmprise, empriseNeuve } from './formulaireDEmprise';

describe('ecritureDEmprise', () => {
  it('penche une maison, et refuse un champ que le formulaire n’offre pas', () => {
    const cat = catalogueDuProcessus(), repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 };
    const maison = creerEmprise('logis', [{ x: 4, y: 4 }, { x: 9, y: 4 }, { x: 9, y: 8 }, { x: 4, y: 8 }], repere, empriseNeuve(cat));
    const droite = ecritureDEmprise(maison, ['batisseur', 'devers'], { lacet: 0, auFaiteM: 1.5 }, cat, 2);
    if (!droite.ok) throw new Error(JSON.stringify(droite.refus));
    expect(ecritureDEmprise(droite.valeur, ['batisseur', 'devers', 'auFaiteM'], 0.4, cat, 2)).toMatchObject({ valeur: { batisseur: { devers: { lacet: 0, auFaiteM: 0.4 } } } });
    expect(ecritureDEmprise(maison, ['batisseur', 'type'], 'cloture', cat, 2)).not.toHaveProperty('valeur');
  });
});
