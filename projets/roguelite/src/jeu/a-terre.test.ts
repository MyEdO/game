import { beforeAll, describe, expect, it, vi } from 'vitest';
import { addCondition, COND } from '../../../../src/engine/conditions';
import { determinationDe, poserLaDetermination } from '../../../../src/engine/talentEffects';
import { MINUTES_PER_DAY, poserLesReglesDuRoguelite } from '../noyau';
import {
  agirDansLaSalle,
  aTerre,
  avancer,
  herosDuGroupe,
  nouvellePartie,
  partir,
  PROFILS,
  recrue,
  refusDeSeRelever,
  rentrer,
  seRelever,
  valide,
  type PartieDuRoguelite,
  type Heros,
  type Salle,
} from './index';
import { enRoute, recit } from './salles.testkit';
import { tombeDeTest } from '../../../../src/engine/combattantDeTest.testkit';
import { bonus, effectiveChar } from '../../../../src/engine/characteristics';
import { EVT } from '../../../../src/noyau';

beforeAll(() => poserLesReglesDuRoguelite());

const ROUTE: Salle[] = [{ type: 'tresor', ennemis: [], faite: false }];
const porteATerre = (h: Heros) => h.c.conditions.some((x) => x.id === COND.aTerre);

describe('À Terre à 0 Blessure, entre deux salles (LDB 18 l.15 ; LDB 17 l.61)', () => {
  it('à 0 Blessure, le héros est À Terre et non valide ; « Se relever » coûte 1 Détermination, rend 1 Blessure, le rend valide', () => {
    const e = enRoute(1, ROUTE);
    const h = herosDuGroupe(e)[1];
    tombeDeTest(h.c);
    poserLaDetermination(h.c, 2);
    expect(aTerre(h)).toBe(true);
    expect(valide(h)).toBe(false);
    expect(refusDeSeRelever(h)).toBeNull();
    seRelever(e, h.c.id);
    const apres = herosDuGroupe(e)[1];
    expect(determinationDe(apres.c)).toBe(1);
    expect(apres.c.wounds.current).toBe(1);
    expect(porteATerre(apres)).toBe(false);
    expect(valide(apres)).toBe(true);
  });

  it('sans Détermination, « Se relever » est refusé par le verdict du noyau et ne change rien', () => {
    const e = enRoute(2, ROUTE);
    const h = herosDuGroupe(e)[1];
    tombeDeTest(h.c);
    poserLaDetermination(h.c, 0);
    const raison = refusDeSeRelever(h);
    expect(raison).toBeTruthy();
    expect(seRelever(e, h.c.id)).toBe(raison);
    expect(h.c.wounds.current).toBe(0);
    expect(porteATerre(h)).toBe(true);
    expect(valide(h)).toBe(false);
  });
});

describe('les purges du retour et des jours passés épargnent un À Terre verrouillé (LDB 18 l.15)', () => {
  function partieAvecUnResteAuHameau(): { e: PartieDuRoguelite; resteAuHameau: string } {
    const e = nouvellePartie(3);
    const titulaires = e.roster.map((h) => h.c.id);
    const resteAuHameau = recrue(e, PROFILS[0]).c.id;
    expect(partir(e, 'reikwald', titulaires)).toBeNull();
    e.modifierContenu((contenu) => { contenu.expedition!.salles[0] = ROUTE[0]; });
    expect(avancer(e)).toBeNull();
    recit(agirDansLaSalle(e, 'passer'));
    return { e, resteAuHameau };
  }

  it('au retour, le héros du groupe à 0 Blessure reste À Terre ; celui qui a des Blessures se relève', () => {
    const { e } = partieAvecUnResteAuHameau();
    const [tombe, debout] = herosDuGroupe(e);
    try {
      tombeDeTest(tombe.c);
      addCondition(debout.c, COND.aTerre);
      const avant = e.etat.gameTime;
      rentrer(e, false);
      expect(e.etat.gameTime - avant).toBe(MINUTES_PER_DAY);
      const repris = e.heros(tombe.c.id)!;
      expect(repris.c.wounds.current).toBe(0);
      expect(porteATerre(repris)).toBe(true);
      expect(valide(repris)).toBe(false);
      expect(porteATerre(e.heros(debout.c.id)!)).toBe(false);
    } finally { e.session.partie.fermer(); }
  });

  it('la journée à l’auberge guérit le héros resté à 0 Blessure et lui permet de se relever (LDB 18 l.296)', () => {
    const { e, resteAuHameau } = partieAvecUnResteAuHameau();
    const reprises = vi.spyOn(e.session.partie, 'reprendre');
    try {
      const h = e.heros(resteAuHameau)!;
      tombeDeTest(h.c);
      expect(h.c.wounds.current).toBe(0);
      expect(porteATerre(h)).toBe(true);
      expect(valide(h)).toBe(false);
      const be = bonus(effectiveChar(h.c, 'endurance'));
      const max = h.c.wounds.max;
      const avant = e.etat.gameTime;
      rentrer(e, false);
      expect(e.etat.gameTime - avant).toBe(MINUTES_PER_DAY);
      const jets = reprises.mock.results.flatMap((r) => r.type === 'return' ? r.value.evenements : [])
        .flatMap((evenement) => {
          if (evenement.type !== 'emis' || evenement.evt !== EVT.TEST_JETE) return [];
          const { porteur, reference, issue } = evenement.payload;
          return porteur === resteAuHameau && reference.genre === 'competence' && reference.id === 'resistance' ? [issue] : [];
        });
      expect(jets).toHaveLength(1);
      const [jet] = jets;
      expect(jet.dr).not.toBeNull();
      const recuperationDeLaNuit = jet.reussi ? Math.max(0, jet.dr!) + be : 0;
      const repris = e.heros(resteAuHameau)!;
      expect(repris.c.wounds.current).toBe(Math.min(max, be + recuperationDeLaNuit));
      expect(porteATerre(repris)).toBe(false);
      expect(valide(repris)).toBe(true);
    } finally {
      reprises.mockRestore();
      e.session.partie.fermer();
    }
  });
});
