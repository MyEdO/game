import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { ajouterLaPossession } from './possessionsFlow';
import { snapshotSave, lireSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import { possessionTotalEnc } from '../engine/possession';
import type { Possession } from '../engine/possession';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

type VehiculePossession = Extract<Possession, { nature: 'vehicule' }>;
type BetePossession = Extract<Possession, { nature: 'bete' }>;

const vehicule = (vehicleId: string, cargo: VehiculePossession['cargo']): Omit<VehiculePossession, 'uid'> => ({
  nature: 'vehicule', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [], vehicleId, cargo,
});

const bete = (creatureId: string, cargo: BetePossession['cargo']): Omit<BetePossession, 'uid'> => ({
  nature: 'bete', ownerId: 'h1', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: creatureId }, cargo,
});

/**
 * Scénario-étalon TERRESTRE (§5 spec, T1-c2, #616) : une charrette déposée à l'écurie (`au-lieu`) +
 * une mule chargée voyageant `avec-son-proprietaire` — porteurs terrestres seuls, aucune embarquée (récursion
 * triviale). Vérifie la CONSERVATION de `possessionTotalEnc` à travers un round-trip de sauvegarde
 * (snapshotSave → lireSave) — l'invariant de contenance survit la sérialisation.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

describe('scénario-étalon possessions — charrette + mule chargée (terrestre, §5)', () => {
  it('possessionTotalEnc survit à un round-trip snapshotSave → lireSave', () => {
    const charretteUid = ajouterLaPossession(get, set, { ...vehicule('charrette', [{ uid: 'lot-1', cargoId: 'cereales', enc: 15, basePriceGold: 3 }]), location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ecurie') } } });
    const muleUid = ajouterLaPossession(get, set, bete('mule', [{ uid: 'lot-2', cargoId: 'vin-eau-de-vie', enc: 4, basePriceGold: 8 }]));

    const before = get().possessions;
    const charretteBefore = before.find((p) => p.uid === charretteUid)!;
    const muleBefore = before.find((p) => p.uid === muleUid)!;
    const encCharretteBefore = possessionTotalEnc(charretteBefore, before);
    const encMuleBefore = possessionTotalEnc(muleBefore, before);
    expect(encCharretteBefore).toBe(25); // 10 (own, catalogue) + 15 (cargo) + 0 (items)
    expect(encMuleBefore).toBe(10); // 6 (own, Taille Moyenne, MDG 54 l.27-35) + 4 (cargo) + 0 (items)

    const save = snapshotSave(get(), '2512-01-01');
    const migrated = lireSave(JSON.stringify(save), null) as SaveGame;
    const after = migrated.data.possessions as Possession[];
    const charretteAfter = after.find((p) => p.uid === charretteUid)!;
    const muleAfter = after.find((p) => p.uid === muleUid)!;

    expect(possessionTotalEnc(charretteAfter, after)).toBe(encCharretteBefore);
    expect(possessionTotalEnc(muleAfter, after)).toBe(encMuleBefore);
    expect(charretteAfter.location).toEqual({ kind: 'au-lieu', ref: { lieu: lieuDeTest('ecurie') } });
    expect(muleAfter.location).toEqual({ kind: 'avec-son-proprietaire' });
  });
});
