/**
 * LES TRAVAUX DE DÉFENSE ET L'HUMEUR D'UN LIEU (MyEdO/game#7672) : des hommes d'un lieu clos quittent leur poste pour un travail, y font
 * leurs journées et y reviennent ; un travail fini sert à qui défend le lieu ; la corvée fâche les habitants, une semaine calme,
 * le Guet dans les rues ou une indemnité les apaisent ; émeutiers, les hommes refusent de servir. EERC 102 à 109
 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { nombreDHommes, presenceDuGuet } from '../engine/effectifs';
import { PA_PER_SC, toBrass } from '../engine/money';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import { draineCascade } from './cascade.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { gardeDuLieu, hommesDuLieuEntier, refusDAffecter, type Affectation } from './garde';
import { refusDIndemniser } from './humeurDesLieux';
import { puissanceDesTravaux } from './travauxDuLieu';
import { ravitaillementApporte } from './recoltes';
import { fretDuLieu } from './etatsDesLieux';
import { joursParSemaine } from '../engine/clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  RESUMEES,
  SOLDAT,
  auLieu,
  deJours,
  donnerLAssaut,
  enSaison,
  faits,
  fermer,
  garnison,
  groupeDe,
  guet,
  milice,
  noms,
  partie,
  puissancesDeLAssaut,
  sousLesFactionsDeTest,
  tenue,
  tour,
} from '../bancDeLaGarde.testkit';
import { A, B, C, D, REGLAGE, jeu, jouerLesOps, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';

sousLesFactionsDeTest();

const DOUVES = 'remplir-les-douves', PORTES = 'condamner-les-portes', FAUBOURGS = 'raser-les-faubourgs';
const POPULARITE = 'popularite';
const equipe = (o: PartieAuGroupe, lieu: IdDeLieu, travail: string) => nombreDHommes(o.partie.etat().postesDesLieux[lieu]?.travaux?.[travail]?.equipe);
const journees = (o: PartieAuGroupe, lieu: IdDeLieu, travail: string) => o.partie.etat().postesDesLieux[lieu]?.travaux?.[travail]?.journees;
const popularite = (o: PartieAuGroupe, lieu: IdDeLieu) => o.partie.etat().postesDesLieux[lieu]?.jauges?.[POPULARITE];
type Bout = Affectation['de'];
const poste = (lieu: IdDeLieu, p: 'garnison' | 'guet' | 'milice' = 'milice'): Bout => ({ lieu, poste: p });
const au = (travail: string, lieu: IdDeLieu = A, p: 'garnison' | 'guet' | 'milice' = 'milice'): Bout => ({ lieu, poste: p, travail: travail as never });
const affecter = (o: PartieAuGroupe, nombre: number, de: Bout, vers: Bout) => auSiege(o, 'affecterDesHommes', [groupeDe(o), { profil: SOLDAT, nombre, de, vers }]);
const refus = (o: PartieAuGroupe, nombre: number, de: Bout, vers: Bout, s: Jeu = o.partie.etat()) => refusDAffecter(s as never, groupeDe(o), { profil: SOLDAT, nombre, de, vers })?.motif;

describe('les travaux de défense d’un lieu clos (EERC 103 l.13)', () => {
  it('des hommes y vont de leur poste, y font une journée par jour et y reviennent ; fini, le travail compte au siège', () => {
    const o = tenue(milice(80, guet(4, garnison(10))));
    fermer(o, () => {
      affecter(o, 80, poste(A), au(DOUVES));
      affecter(o, 2, poste(A, 'guet'), au(PORTES, A, 'guet'));
      expect([auLieu(o, A, 'milice'), equipe(o, A, DOUVES), equipe(o, A, PORTES)]).toEqual([0, 80, 2]);
      expect(presenceDuGuet(o.partie.etat().worldMap!.places.find((p) => p.id === A), o.partie.etat().catalogue), 'le Guet au travail ne patrouille plus').toBe(-1);
      expect(nombreDHommes(hommesDuLieuEntier(o.partie.etat(), A))).toBe(94);
      tour(o, groupeDe(o));
      expect([journees(o, A, DOUVES), puissanceDesTravaux(o.partie.etat(), A)]).toEqual([80, 0]);
      tour(o, groupeDe(o));
      expect([journees(o, A, DOUVES), equipe(o, A, DOUVES), auLieu(o, A, 'milice')]).toEqual([150, 0, 80]);
      expect([journees(o, A, PORTES), equipe(o, A, PORTES)], 'l’autre travail continue').toEqual([4, 2]);
      expect(puissanceDesTravaux(o.partie.etat(), A)).toBe(4);
      expect(faits(o, 'travail-fini')).toMatchObject([{ lieu: { id: A }, travail: { id: DOUVES } }]);
      expect(refus(o, 1, poste(A), au(DOUVES))).toBe('travailFini');
    });
  });

  it('un lieu ouvert n’en a pas ; une équipe pleine, un autre poste et des hommes absents sont refusés', () => {
    const o = tenue(milice(120, guet(4, garnison(10))));
    fermer(o, () => {
      expect(refus(o, 1, poste(B), au(DOUVES, B))).toBe('lieuOuvert');
      expect(refus(o, 101, poste(A), au(PORTES))).toBe('equipeComplete');
      affecter(o, 90, poste(A), au(PORTES));
      expect([refus(o, 10, poste(A), au(PORTES)), refus(o, 11, poste(A), au(PORTES))]).toEqual([undefined, 'equipeComplete']);
      expect(refus(o, 1, poste(A, 'garnison'), au(PORTES)), 'chaque poste ses hommes').toBe('miliceAuLieu');
      expect(refus(o, 1, au(PORTES), { poste: 'milice' })).toBe('miliceAuLieu');
      expect(refus(o, 1, poste(B), au(PORTES))).toBe('miliceAuLieu');
      expect(refus(o, 91, au(PORTES), poste(A))).toBe('hommesManquants');
      affecter(o, 40, au(PORTES), au(DOUVES));
      affecter(o, 40, au(DOUVES), poste(A));
      expect([equipe(o, A, PORTES), equipe(o, A, DOUVES), auLieu(o, A, 'milice')]).toEqual([50, 0, 70]);
    });
  });

  it('un lieu attaqué arrête ses travaux : ses équipes le défendent, et qui en revient y retourne ; la sauvegarde les garde', () => {
    const o = enSaison(partie({ [D]: milice(20, garnison(30)) }, { enceintes: [D] }), 'ete');
    fermer(o, () => {
      const l = poserSous(o, 'Ligue', noms(1, 'l'), D, LIGUE, undefined);
      jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: D } }, tenant: { compagnie: { id: groupeDe(o) } } } as never, { op: 'changerDeFaction', compagnie: { id: groupeDe(o) }, faction: { id: GUILDE } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: D } } } as never);
      o.partie.etat().ouvrirLeLieu();
      affecter(o, 20, poste(D), au(DOUVES, D));
      expect(nombreDHommes(gardeDuLieu(o.partie.etat(), D)?.effectif), 'au travail, ils comptent dans la garde').toBe(50);
      const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-24T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      const inconnu = JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-24T00:00:00.000Z')).split(`"${DOUVES}":`).join('"travail-inconnu":');
      expect(typeof lireSave(inconnu, null), 'un travail que le catalogue ignore').toBe('string');
      const r = rouvrirLaSauvegarde(lue, RESUMEES, () => {});
      expect(r.partie.etat().postesDesLieux).toEqual(o.partie.etat().postesDesLieux);
      r.partie.fermer();
      expect(ordonnerAuSiege(o, groupeDe(o), { verbe: 'tenir' }).issue).toBe('appliquee');
      donnerLAssaut(o, l);
      const survivants = auLieu(o, D, 'milice') + equipe(o, D, DOUVES);
      expect([survivants > 0 && survivants <= 20, equipe(o, D, DOUVES)]).toEqual([true, survivants]);
    });
  });

  it('fini, un travail ajoute sa Puissance à qui défend le lieu, et à lui seul', () => {
    const puissances = (journees: number) => {
      const o = enSaison(partie({ [D]: garnison(20) }, { enceintes: [D] }), 'ete', RESUMEES, () => ({ [D]: { travaux: { [PORTES]: { journees } } } }));
      return puissancesDeLAssaut(o, poserSous(o, 'Ligue', noms(15, 'l'), D, LIGUE, undefined));
    };
    const [sans, avec] = [puissances(299), puissances(300)];
    expect(sans).toHaveLength(2);
    expect(avec.map((n, i) => n - sans[i]).sort((a, b) => a - b)).toEqual([0, 10]);
  });

  it('une faction menacée met sa milice aux travaux, et la rappelle quand la menace passe', () => {
    const sous = jeu({ ...REGLAGE, duree: 30, rencontres: 'resumees' });
    const o = enSaison(partie({ [D]: milice(130, garnison(5)), [B]: milice(10) }, { sous, enceintes: [D] }), 'ete', sous);
    fermer(o, () => {
      const l = poserSous(o, 'Ligue', noms(2, 'l'), C, LIGUE, undefined);
      expect(ordonnerAuSiege(o, l, { verbe: 'deplacer', route: 'route-2' as never, vers: { lieu: D }, mode: 'pied' }).issue).toBe('appliquee');
      tour(o);
      expect([equipe(o, D, PORTES), equipe(o, D, DOUVES), auLieu(o, D, 'milice')], 'les portes d’abord, cent bras au plus').toEqual([100, 30, 0]);
      expect(auLieu(o, B, 'milice'), 'un lieu ouvert ne travaille pas').toBe(10);
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: l }, faction: { id: GUILDE } } as never);
      tour(o);
      expect([equipe(o, D, PORTES), equipe(o, D, DOUVES), auLieu(o, D, 'milice')]).toEqual([0, 0, 130]);
    });
  });
});

describe('les récoltes d’une colonie (Lustria 86 l.30 ; Lustria 88 l.19)', () => {
  const ABATTAGE = 'abattage', CHASSE = 'chasse';
  /** Le banc où le groupe tient A, une colonie ouverte de quatre-vingts miliciens. */
  const colonie = () => {
    const o = enSaison(partie({ [A]: milice(80) }, { sous: deJours(1), lieux: { [A]: { croissance: { id: 'colonie' as never } } } }), 'ete', deJours(1));
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never);
    o.partie.etat().ouvrirLeLieu();
    return o;
  };
  const boisDe = (o: PartieAuGroupe) => fretDuLieu(o.partie.etat(), A, 'bois-mer' as never);

  it('l’abattage rend son Bois au lieu, recommence, et n’est ni corvée ni affaire de saison', () => {
    const o = colonie();
    fermer(o, () => {
      affecter(o, 80, poste(A), au(ABATTAGE));
      tour(o, groupeDe(o));
      expect([boisDe(o), journees(o, A, ABATTAGE), equipe(o, A, ABATTAGE)]).toEqual([0, 80, 80]);
      tour(o, groupeDe(o));
      expect([boisDe(o), journees(o, A, ABATTAGE), equipe(o, A, ABATTAGE)]).toEqual([10, 64, 80]);
      expect(popularite(o, A)?.notes ?? []).toEqual([]);
    });
  });

  it('la chasse nourrit le lieu tant que l’équipe y est, une fois par équipe pleine', () => {
    const o = colonie();
    fermer(o, () => {
      const parSemaine = joursParSemaine(catalogueDuProcessus()), bras = Math.ceil(96 / parSemaine);
      affecter(o, bras * 2 - 1, poste(A), au(CHASSE));
      expect(ravitaillementApporte(o.partie.etat())[A]).toBe(1);
      affecter(o, 1, poste(A), au(CHASSE));
      expect(ravitaillementApporte(o.partie.etat())[A]).toBe(2);
      affecter(o, bras * 2, au(CHASSE), poste(A));
      expect(ravitaillementApporte(o.partie.etat())[A]).toBeUndefined();
    });
  });

  it('hors d’une colonie, une récolte se refuse', () => {
    const o = tenue(milice(80, guet(4)));
    fermer(o, () => expect(refus(o, 1, poste(A), au(CHASSE))).toBe('horsDeLaColonie'));
  });
});

describe('l’humeur des habitants (EERC 108)', () => {
  it('la corvée et les faubourgs rasés la font baisser au terme de la semaine ; le calme revenu, elle s’oublie', () => {
    const o = tenue(milice(500, guet(4)), deJours(7));
    fermer(o, () => {
      tour(o, groupeDe(o));
      expect(popularite(o, A), 'nul ne se plaint sans raison').toBeUndefined();
      affecter(o, 500, poste(A), au(FAUBOURGS));
      tour(o, groupeDe(o));
      expect([journees(o, A, FAUBOURGS), popularite(o, A)?.notes ?? []]).toEqual([1000, expect.arrayContaining(['corvee-des-habitants', 'faubourgs-rases'])]);
      tour(o, groupeDe(o));
      const apres = popularite(o, A)!.score;
      expect(apres).toBeLessThan(75 + 10);
      expect(apres).toBeGreaterThanOrEqual(75 - 40 + 1);
      for (let i = 0; i < 60 && popularite(o, A); i++) tour(o, groupeDe(o));
      expect(popularite(o, A)).toBeUndefined();
    });
  });

  it('au lieu que le groupe commande, un joueur voit tomber les dés de l’humeur', () => {
    const o = tenue(milice(20, guet(4)), deJours(1), 1);
    fermer(o, () => {
      affecter(o, 20, poste(A), au(PORTES));
      const vus = new Set<string>();
      for (let i = 0; i < 9; i++) {
        expect(ordonnerAuSiege(o, groupeDe(o), { verbe: 'tenir' }).issue).toBe('appliquee');
        resoudreAuSiege(o);
        draineCascade(() => {
          const s = o.partie.etat();
          for (const e of s.pendingCascade?.participants ?? []) if (e.kind === 'echeance-de-jauge') vus.add(`${e.meta?.lieu} ${e.meta?.facteurDeJauge}`);
          return s;
        });
      }
      expect([...vus]).toContain(`${A} corvee-des-habitants`);
    });
  });

  it('aux émeutes, la milice au travail rentre chez elle ', () => {
    const sous = deJours(7);
    const notes = ['faubourgs-rases', 'corvee-des-habitants'];
    const o = enSaison(partie({ [D]: milice(20, garnison(30)) }, { sous, enceintes: [D] }), 'ete', sous,
      (depuis) => ({ [D]: { travaux: { [FAUBOURGS]: { journees: 0, equipe: { milice: [{ id: SOLDAT, count: 10 }] } } }, jauges: { [POPULARITE]: { score: 27, notes, depuis } } } }));
    fermer(o, () => {
      resoudreAuSiege(o);
      expect(o.partie.etat().pendingCascade, 'aucun joueur ne commande le lieu : ses dés se jouent d’office').toBeNull();
      expect(popularite(o, D)!.score).toBeLessThan(26);
      expect([equipe(o, D, FAUBOURGS), auLieu(o, D, 'milice')]).toEqual([0, 30]);
      expect(faits(o, 'humeur-du-lieu')).toMatchObject([{ lieu: { id: D }, palier: { id: expect.stringMatching(/emeutes|pillages/) } }]);
    });
  });

  it('une indemnité se paie une fois par semaine, une pistole par homme ; sans plainte ni bourse, elle est refusée', () => {
    const o = tenue(milice(20, guet(4)), deJours(1), 24 * PA_PER_SC);
    fermer(o, () => {
      const motif = () => refusDIndemniser(o.partie.etat(), groupeDe(o))?.motif;
      const bourse = () => o.partie.etat().party.flatMap((h) => h.items ?? []).reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0);
      expect(motif()).toBe('habitantsCalmes');
      affecter(o, 20, poste(A), au(PORTES));
      tour(o, groupeDe(o));
      expect(motif()).toBeUndefined();
      const avant = bourse();
      auSiege(o, 'indemniserLesHabitants', [groupeDe(o)]);
      expect(avant - bourse()).toBe(24 * PA_PER_SC);
      expect(popularite(o, A)?.notes).toContain('indemnisation');
      expect(motif()).toBe('dejaIndemnises');
    });
  });

  it('aux émeutes la milice refuse de servir, aux pillages le Guet aussi ; ceux qui travaillaient rentrent', () => {
    const o = tenue(milice(20, guet(4, garnison(3))));
    fermer(o, () => {
      const a = (score: number): Jeu => ({ ...o.partie.etat(), postesDesLieux: { [A]: { jauges: { [POPULARITE]: { score } } } } });
      const Armes = (score: number) => nombreDHommes(gardeDuLieu({ ...a(score), tenants: {} } as never, A)?.effectif);
      expect([75, 26, 25, 11, 10, 0].map(Armes)).toEqual([27, 27, 7, 7, 3, 3]);
      expect(refus(o, 1, poste(A), au(DOUVES), a(20))).toBe('posteRefuseDeServir');
      expect(refus(o, 1, poste(A, 'guet'), au(DOUVES, A, 'guet'), a(20))).toBeUndefined();
      expect(refus(o, 1, poste(A, 'guet'), { poste: 'garnison' }, a(5))).toBe('posteRefuseDeServir');
    });
  });
});
