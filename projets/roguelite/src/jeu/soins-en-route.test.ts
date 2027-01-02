import { catalogueDuProcessus } from '../../../../src/data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { poserLEtat } from '../../../../src/engine/poseDesEtats';
import { HEAL_SKILL } from '../../../../src/noyau';
import { soignerUnCompagnon } from '../noyau';
import {
  agirDansLaSalle,
  avancer,
  avancerEnAuto,
  herosDuGroupe,
  refusDuPatient,
  refusDuSoigneur,
  soignerEnRoute,
  PROFILS,
  SOIN_EN_ROUTE,
  type PartieDuRoguelite,
  type Heros,
  type Salle,
  type CombatDeSalle,
} from './index';
import { jouerLeResultat } from '../../../../src/hote/jouerLeJeu';
import type { Coeur } from '../noyau';
import { blessures, enRoute, recit } from './salles.testkit';
import { duProfil } from './groupe.testkit';
import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { COND } from '../../../../src/engine/etatsNommes';

const MEDECIN = PROFILS.find((p) => p.id === 'medecin')!;
const du = (e: PartieDuRoguelite, id: string, n = 0): Heros => herosDuGroupe(e).filter(duProfil(e, id))[n];
const DEJA_SOIGNE = 'A déjà reçu son soin de Blessures (une fois par rencontre)';
/** Une embuscade d'un snotling, une cache, puis une autre embuscade d'un snotling. */
const ROUTE: Salle[] = [
  { type: 'combat', ennemis: ['snotling'], faite: false },
  { type: 'tresor', ennemis: [], faite: false },
  { type: 'combat', ennemis: ['snotling'], faite: false },
];
const route = (graine: number, renforts: string[], coeur?: Coeur) => enRoute(graine, ROUTE, renforts, coeur);
/** Le héros du groupe qui peut soigner le `patient` (`refusDuPatient`) : le meilleur en Guérison. */
const soigneurDe = (e: PartieDuRoguelite, patient: Heros): Heros => herosDuGroupe(e).find((h) => !refusDuPatient(h, patient, e))!;

describe('la Guérison entre deux salles', () => {
  it('le soigneur choisi soigne le blessé choisi par l’infirmerie du noyau ; seul le blessé change', () => {
    let soigne = false;
    for (let g = 1; g <= 20 && !soigne; g++) {
      const e = route(g, [MEDECIN.id]);
      poserLesBlessures(du(e, 'soldat').c, { ...du(e, 'soldat').c.wounds, current: 2 });
      const avant = blessures(e);
      const r = recit(soignerEnRoute(e, soigneurDe(e, du(e, 'soldat')).c.id, du(e, 'soldat').c.id));
      expect(r.titre).toBe(SOIN_EN_ROUTE.titre);
      for (const [id, w] of blessures(e)) if (id !== du(e, 'soldat').c.id) expect(w, id).toBe(avant.get(id));
      expect(e.expedition!.index).toBe(0);
      soigne = du(e, 'soldat').c.wounds.current > 2;
    }
    expect(soigne).toBe(true);
  });

  it('sous la 4e, un jet de Guérison par patient après un combat, refusé jusqu’au combat suivant, réarmé après lui (LDB 09 l.260)', () => {
    for (const graine of [1, 2, 4]) {
      const e = route(graine, [MEDECIN.id], '4e');
      const soldat = () => du(e, 'soldat');
      expect(recit(avancerEnAuto(e)!).combat?.issue, `graine ${graine}`).toBe('victoire');
      poserLesBlessures(soldat().c, { ...soldat().c.wounds, current: 2 });
      const { id } = soigneurDe(e, soldat()).c;
      const soigneur = () => herosDuGroupe(e).find((h) => h.c.id === id)!;
      recit(soignerEnRoute(e, soigneur().c.id, soldat().c.id));
      poserLesBlessures(soldat().c, { ...soldat().c.wounds, current: 2 });
      expect(refusDuPatient(soigneur(), soldat(), e)).toBe(DEJA_SOIGNE);
      expect(soignerEnRoute(e, soigneur().c.id, soldat().c.id)).toBe(DEJA_SOIGNE);

      expect(avancer(e)).toBeNull();
      recit(agirDansLaSalle(e, 'passer'));
      expect(refusDuPatient(soigneur(), soldat(), e)).toBe(DEJA_SOIGNE);
      // Indemne, il ne reçoit aucun soin au combat suivant.
      poserLesBlessures(soldat().c, { ...soldat().c.wounds, current: soldat().c.wounds.max });

      expect(recit(avancerEnAuto(e)!).combat?.issue, `graine ${graine}`).toBe('victoire');
      poserLesBlessures(soldat().c, { ...soldat().c.wounds, current: 2 });
      expect(refusDuPatient(soigneur(), soldat(), e)).toBeNull();
      recit(soignerEnRoute(e, soigneur().c.id, soldat().c.id));
      poserLesBlessures(soldat().c, { ...soldat().c.wounds, current: 2 });
      expect(refusDuPatient(soigneur(), soldat(), e)).toBe(DEJA_SOIGNE);
    }
  }, 60_000);

  it('le soin en route rend la main sans automate en attente : le combat entré ensuite se pilote à sa cadence', () => {
    const e = route(2, [MEDECIN.id]);
    poserLesBlessures(du(e, 'soldat').c, { ...du(e, 'soldat').c.wounds, current: 2 });
    expect('refus' in soignerUnCompagnon(e.session, soigneurDe(e, du(e, 'soldat')).c, du(e, 'soldat').c)).toBe(false);
    const combat = avancer(e);
    expect(combat && 'solder' in combat).toBe(true);
    jouerLeResultat({ ...e.session, lignes: 0, jour: null }, (combat as CombatDeSalle).entree, null);
    expect(e.session.partie.etat().pendingCascade, 'l’Initiative du combat attend un automate perdu').toBeNull();
  });

  it('le noyau rend le soigneur, le patient et l’acte qu’il a joués', () => {
    const e = route(2, [MEDECIN.id]);
    poserLesBlessures(du(e, 'soldat').c, { ...du(e, 'soldat').c.wounds, current: 2 });
    const soigneur = soigneurDe(e, du(e, 'soldat'));
    const r = soignerUnCompagnon(e.session, soigneur.c, du(e, 'soldat').c);
    expect('refus' in r ? r.refus : [r.soigneur, r.patient, r.acte]).toEqual([soigneur.c.id, du(e, 'soldat').c.id, 'blessures']);
  });

  it('deux soigneurs : le noyau confie le soin au meilleur en Guérison ; choisir l’autre est refusé sans jet', () => {
    const e = route(3, [MEDECIN.id, MEDECIN.id]);
    const [a, b] = [du(e, 'medecin', 0), du(e, 'medecin', 1)];
    poserLesBlessures(a.c, { ...a.c.wounds, current: 2 }); poserLesBlessures(b.c, { ...b.c.wounds, current: 2 });
    const refuses = [soignerEnRoute(e, a.c.id, b.c.id), soignerEnRoute(e, b.c.id, a.c.id)].filter((r): r is string => typeof r === 'string');
    expect(refuses).toHaveLength(1);
    expect(refuses[0]).toMatch(/ est meilleur·e en Guérison : à lui ou à elle de soigner\.$/);
  });

  it('un patient meilleur en Guérison que son soigneur : la liste le refuse comme le noyau, sans jet', () => {
    const e = route(6, [MEDECIN.id, MEDECIN.id]);
    const [soigneur, patient] = [du(e, 'medecin', 0), du(e, 'medecin', 1)];
    poserLesBlessures(patient.c, { ...patient.c.wounds, current: 2 });
    patient.c.skills.find((s) => s.id === HEAL_SKILL)!.advances += 40;
    const refus = refusDuPatient(soigneur, patient, e);
    expect(refus).toBe(`${patient.c.label} est meilleur·e en Guérison : à lui ou à elle de soigner.`);
    expect(soignerEnRoute(e, soigneur.c.id, patient.c.id)).toBe(refus);
    expect(du(e, 'medecin', 1).c.wounds.current).toBe(2);
  });

  it('refus : qui n’a pas Guérison ne soigne pas ; un soigneur hors de combat non plus ; rien ne se joue', () => {
    const e = route(4, [MEDECIN.id]);
    const soldat = du(e, 'soldat');
    const medecin = du(e, 'medecin');
    poserLesBlessures(soldat.c, { ...soldat.c.wounds, current: 2 });
    expect(refusDuSoigneur(e, soldat)).toBe('Ne sait pas tenter la Guérison.');
    expect(soignerEnRoute(e, soldat.c.id, medecin.c.id)).toBe('Ne sait pas tenter la Guérison.');
    poserLesBlessures(medecin.c, { ...medecin.c.wounds, current: 2 });
    expect(soignerEnRoute(e, medecin.c.id, medecin.c.id)).toBe('Le soigneur soigne un autre héros.');
    poserLesBlessures(medecin.c, { ...medecin.c.wounds, current: medecin.c.wounds.max });
    poserLEtat(medecin.c, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    expect(soignerEnRoute(e, medecin.c.id, soldat.c.id)).toBe('Hors de combat.');
    expect(du(e, 'soldat').c.wounds.current).toBe(2);
  });

  it('un soigneur sans autre héros à soigner n’en est pas un : seul blessé, il ne se propose pas', () => {
    const e = route(5, [MEDECIN.id]);
    for (const h of herosDuGroupe(e)) poserLesBlessures(h.c, { ...h.c.wounds, current: h.c.wounds.max });
    const soldat = du(e, 'soldat');
    poserLesBlessures(soldat.c, { ...soldat.c.wounds, current: 2 });
    const soigneur = soigneurDe(e, soldat);
    poserLesBlessures(soldat.c, { ...soldat.c.wounds, current: soldat.c.wounds.max });
    poserLesBlessures(soigneur.c, { ...soigneur.c.wounds, current: 2 });
    expect(refusDuSoigneur(e, soigneur)).toBe('Personne à soigner.');
    poserLesBlessures(soldat.c, { ...soldat.c.wounds, current: 2 });
    expect(refusDuSoigneur(e, soigneur)).toBeNull();
  });
});
