/**
 * L'infirmerie soigne les bêtes qui suivent le groupe (#6145) : patientes comme les membres, soignées par le Test que
 * le soigneur ouvre sur elles (`bestHealerFor`), un soin de Blessures par rencontre. LDB 09 l.521-528
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import { refusDeLActeALInfirmerie } from './acteDeSoin';
import { refusDeSoins } from './medicFlow';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };
const heros = (id: string, skills: string[]): Combatant => blessuresSurLeProfil({
  id, label: id, kind: 'heros', characteristics: { ...CHARS }, conditions: [], talents: [], weapons: [], advantage: elanFixe(0),
  skills: skills.map((s) => ({ id: s, advances: 30, characteristic: 'intelligence' as const })),
  pos: { x: 0, y: 0 }, wounds: blessuresDeBase(12), fortune: 0, resilience: 0, movement: 4,
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
} as Combatant) as Combatant;
/** Une bête dressée (Trait Dressé), donc un animal, à 3 Blessures. */
const chien = (ownerId: string): Possession & { nature: 'bete' } => ({
  uid: 'pos-chien', nature: 'bete', ownerId, label: 'Rex', location: { kind: 'avec-son-proprietaire' }, items: [], blessures: 3,
  ref: { custom: { type: 'statblock', label: 'Chien', char: { M: 6, 'capacite-de-combat': 35, force: 25, endurance: 25, initiative: 30, agilite: 35, intelligence: 15, 'force-mentale': 20, B: 10 }, traits: [{ id: 'dresse-dompte' }] } },
});
const blessuresDuChien = () => {
  const p = g().possessions.find((x) => x.uid === 'pos-chien');
  return p?.nature === 'bete' ? p.blessures : undefined;
};
/** Lance le soin posé, le jet tenu pour une réussite à +2 DR, et l'applique. */
function soignerAvecSucces(): void {
  g().jetLancer('soins');
  const ph = garanti(g().pendingHeal, 'soins', 'soin lancé');
  banc.setState({ pendingHeal: { ...ph, roll: 10, success: verdictFixe(true), sl: drFixe(2) } });
  g().jetValider('soins');
}
function poser(party: Combatant[]): void {
  banc.setState({ mode: 'exploration', battle: null, party, possessions: [chien(party[0].id)], pendingHeal: null, pendingSurgery: null, medic: null, journal: [] });
}

describe('infirmerie des bêtes (#6145, LDB 09 l.521-528)', () => {
  it('un soigneur à Soin aux animaux ouvre l’infirmerie sur la bête blessée et la soigne par Soin aux animaux', () => {
    poser([heros('doc', ['soin-aux-animaux'])]);
    g().ouvrirLeMedecin();
    expect(g().pendingHeal).toMatchObject({ healerId: 'doc', targetId: 'pos-chien', mode: 'blessures', test: 'soin-aux-animaux' });
    soignerAvecSucces();
    expect(blessuresDuChien(), 'les Blessures soignées sont écrites dans la possession').toBeGreaterThan(3);
  });

  it('un animal ne reçoit qu’un soin de Blessures après chaque rencontre (LDB 09 l.527)', () => {
    poser([heros('doc', ['soin-aux-animaux'])]);
    g().ouvrirLeMedecin('pos-chien');
    soignerAvecSucces();
    expect(refusDeLActeALInfirmerie(g(), 'blessures')).toBe(t('heal.raisonSoinDejaRecu'));
  });

  it('sans Guérison ni Soin aux animaux au groupe, le refus le dit', () => {
    poser([heros('doc', [])]);
    expect(refusDeSoins(g(), 'pos-chien')).toBe(t('medic.aucunSoigneurDAnimal'));
  });
});
