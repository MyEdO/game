import { reserveDuHeros } from '../../../../src/noyau/compagnies';
import { dayIndex } from '../../../../src/noyau/index';
import { projeterLesEtats } from '../../../../src/engine/conditions';
import { describe, expect, it } from 'vitest';
import {
  agirDansLaSalle, ameliorer, attendreUneSemaine, avancer, bourseDe, compagnieEpuisee, congedier, confierALHospice, enCouronnes, etablissementResolu, palierSuivant, partir, prierLesLarmes, PRIX_DES_LARMES, recruter, refusDeLHospice, refusDesLarmes, rentrer, SEMAINE_DE_REPOS,
  TAILLE_DU_GROUPE, TARIFS_DE_L_HOSPICE, type Coeur, type PartieDuRoguelite,
} from './index';
import { partieNeuve } from './salles.testkit';
import {
  articleDuCatalogue,
  aubeApresNuits,
  gesteDeLaisserPasserLeTemps,
  LOGEMENT_DE_L_HOSPICE,
  LOGEMENT_DU_RELAIS,
  MINUTES_PER_DAY,
  PA_PER_CO,
  saitSoigner,
  SORTES_DU_HAMEAU,
  toBrass,
  TROPHEE,
} from '../noyau';
import { relireLaPartie } from './partie.testkit';
import { jouerDesGestes } from './outils';
import { couronnes, poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { poserLeNiveau } from './hameau.testkit';
import { bonus, effectiveChar, poserLesBlessures } from '../../../../src/engine/characteristics';
import { contractDisease } from '../../../../src/engine/disease';
import { enJours, MALADIES_DE_TEST } from '../../../../src/engine/maladie.testkit';
import { t } from '../../../../src/i18n';
import { COND, DESIGNATIONS, limiteDeCritiques } from '../../../../src/noyau';
import { hasCondition } from '../../../../src/engine/conditions';
import { humanizeRefus } from '../noyau';
import { poserLInventaire } from '../../../../src/engine/items/pose';
import { poserLeDataset } from '../../../../src/data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/** Une partie riche, sous le cœur `coeur` (absent : celui du jeu), dont le quatrième héros est blessé. */
function avecUnBlesse(graine: number, coeur?: Coeur): { e: PartieDuRoguelite; id: string } {
  const e = partieNeuve(graine, coeur);
  poserLaBourse(e, 1000);
  const h = e.roster[3];
  poserLesBlessures(h.c, { ...h.c.wounds, current: 1 });
  return { e, id: h.c.id };
}

const lieu = (e: PartieDuRoguelite, id: string) => reserveDuHeros(e.etat, id)?.membre.lieu;
/** Le repos du relais, lu sur son établissement résolu dans la carte de la partie (`placeServices`). */
const reposDuRelais = (e: PartieDuRoguelite) => etablissementResolu(e, 'relais').rest;
const sansVivres = (e: PartieDuRoguelite) => {
  for (const { c } of e.roster) poserLInventaire(c, (c.items ?? []).filter((i) => i.trappingId !== 'ration'));
};

/** Le héros `id`, d'une plaie qui exige la Chirurgie, opéré à l'hospice puis laissé jusqu'à la veille de la dernière aube
 *  de son séjour : il lui reste une nuit. */
function opereALaVeilleDeSaSortie(e: PartieDuRoguelite, id: string): void {
  const h = e.heros(id)!.c;
  poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
  h.traumas = [{ uid: 'plaie', id: 'plaie', label: 'Plaie', location: 'corps', needsSurgery: true } as never];
  expect(confierALHospice(e, id, 'chirurgie')).toBeNull();
  const depuis = lieu(e, id)!.depuis;
  jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, aubeApresNuits(depuis, SEMAINE_DE_REPOS - 1) - s.gameTime)]);
  expect(e.heros(id)!.sejour).toEqual({ ou: 'hospice', reste: 1, total: SEMAINE_DE_REPOS });
}

describe('l’Auberge relais', () => {
  it('installe tous les habitants gratuitement à la qualité du palier, également en bonne santé et sans bourse', () => {
    const e = partieNeuve(1);
    try {
      poserLaBourse(e, 0);
      for (const qualite of ['pietre', 'normale', 'grande'] as const) {
        expect(e.etat.party).toEqual([]);
        expect(couronnes(e.roster)).toBe(0);
        for (const h of [...e.roster, ...e.candidats]) {
          expect(h.sejour).toBeUndefined();
          expect(lieu(e, h.c.id)?.noeud).toEqual(LOGEMENT_DU_RELAIS);
        }
        expect(reposDuRelais(e)).toMatchObject({
          quality: qualite, couchages: [{ id: 'chambre', price: { brass: 0 } }, { id: 'repas', price: { brass: 0 } }],
        });
        if (qualite === 'grande') break;
        poserLesTrophees(e, 10);
        poserLaBourse(e, 1000);
        expect(ameliorer(e, 'relais')).toBeNull();
        poserLaBourse(e, 0);
      }
    } finally { e.session.partie.fermer(); }
  });

  it('agrandir à midi préserve la veille du malade et le nouveau palier après recharge (LDB 09 l.265)', () => {
    const e = partieNeuve(7);
    try {
      poserLaBourse(e, 1000);
      const soigneur = e.roster.find((h) => saitSoigner(h.c))!;
      const malade = e.roster.find((h) => h.c.id !== soigneur.c.id)!;
      const ids = [soigneur.c.id, malade.c.id];
      const arrivees = ids.map((id) => lieu(e, id)!.depuis);
      malade.c.diseases = [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!];
      const restant = () => e.heros(malade.c.id)!.c.diseases![0].minutesLeft;
      const minuit = (dayIndex(e.etat.gameTime) + 1) * MINUTES_PER_DAY;
      e.etat.avancerLHorloge(minuit - e.etat.gameTime);
      const bourse = bourseDe(e.roster);
      expect(ameliorer(e, 'relais')).toBe(t('refus.jetFerme.etapesDues'));
      expect(bourseDe(e.roster)).toEqual(bourse);
      expect(e.niveaux.relais).toBe(0);

      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY / 2)]);
      expect(e.etat.gameTime).toBe(minuit + MINUTES_PER_DAY / 2);
      const avant = restant();
      expect(ameliorer(e, 'relais')).toBeNull();
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY / 2)]);
      expect(restant()).toBe(avant - MINUTES_PER_DAY / 2 - MINUTES_PER_DAY);
      expect(ids.map((id) => lieu(e, id)!.depuis)).toEqual(arrivees);

      const relue = relireLaPartie(e);
      try {
        expect(ids.map((id) => lieu(relue, id))).toEqual(ids.map((id) => lieu(e, id)));
        const candidat = relue.candidats[0].c.id;
        const sejourAvant = lieu(e, candidat);
        expect(reposDuRelais(relue)?.quality).toBe('normale');
        expect(lieu(relue, candidat)).toEqual(sejourAvant);
        expect(recruter(relue, 0)).toBeNull();
        expect(lieu(relue, candidat)).toEqual(sejourAvant);
      } finally { relue.session.partie.fermer(); }
    } finally { e.session.partie.fermer(); }
  });

  it('sous la 4e, nourrit les candidats à minuit et les soigne à l’aube, même si l’un rejoint la compagnie entre les deux', () => {
    const e = partieNeuve(11, '4e');
    try {
      const candidats = e.candidats.slice(0, 2).map(({ c }) => {
        c.hunger = { days: 1, tests: 0, failures: 0 };
        poserLInventaire(c, (c.items ?? []).filter((i) => i.trappingId !== 'ration'));
        poserLesBlessures(c, { ...c.wounds, current: 1 });
        c.soinRencontreUtilise = true;
        return c.id;
      });
      const [recrute, voyageur] = candidats;
      const arrivee = lieu(e, recrute)!.depuis;
      expect(DESIGNATIONS.IdDeMembre.lire(e.etat)).not.toContain(recrute);
      expect(DESIGNATIONS.IdDeCombattant.lire(e.etat)).not.toContain(recrute);
      const minuit = (dayIndex(arrivee) + 1) * MINUTES_PER_DAY;
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, minuit - s.gameTime)]);
      for (const id of candidats) {
        expect(e.heros(id)!.c.hunger).toBeUndefined();
        expect(e.heros(id)!.c.wounds.current).toBe(1);
      }

      expect(recruter(e, 0)).toBeNull();
      expect(lieu(e, recrute)?.depuis).toBe(arrivee);
      expect(DESIGNATIONS.IdDeMembre.lire(e.etat)).toContain(recrute);
      expect(DESIGNATIONS.IdDeMembre.lire(e.etat)).not.toContain(voyageur);
      const aube = aubeApresNuits(minuit, 1);
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, aube - s.gameTime)]);
      for (const id of candidats) expect(e.heros(id)!.c.wounds.current).toBeGreaterThan(1);
    } finally { e.session.partie.fermer(); }
  });

  function uneSemaineALaube(palier: number, graine: number) {
    const { e, id } = avecUnBlesse(graine);
    try {
      poserLesTrophees(e, 10);
      for (let p = 0; p < palier; p++) expect(ameliorer(e, 'relais')).toBeNull();
      poserLaBourse(e, 0);
      sansVivres(e);
      for (const h of e.roster) poserLesBlessures(h.c, { ...h.c.wounds, current: 1 });
      const avant = e.etat.gameTime;
      expect(attendreUneSemaine(e)).toBeNull();
      expect(e.etat.gameTime - avant).toBe(SEMAINE_DE_REPOS * MINUTES_PER_DAY);
      expect(couronnes(e.roster)).toBe(0);
      expect(e.journal.join(' ')).not.toContain(t('refus.jetFerme.noteNonCouverte'));
      expect(e.roster.every((h) => (h.c.hunger?.days ?? 0) === 0)).toBe(true);
      return e.heros(id)!.c;
    } finally { e.session.partie.fermer(); }
  }

  it('nourrit et fait récupérer gratuitement pendant une semaine entière (LDB 18 l.294, l.335-341)', () => {
    const h = uneSemaineALaube(1, 3);
    const be = bonus(effectiveChar(h, 'endurance'));
    expect(h.wounds.current).toBeGreaterThanOrEqual(Math.min(h.wounds.max, 1 + SEMAINE_DE_REPOS * be));
  });

  it('seul le repas de qualité piètre peut exposer à la Courante galopante (LDB 66 l.5)', () => {
    const graines = Array.from({ length: 20 }, (_, i) => i + 1);
    const courante = (palier: number, graine: number) =>
      uneSemaineALaube(palier, graine).diseases?.some((d) => d.id === 'courante-galopante') ?? false;
    expect(graines.some((g) => courante(0, g))).toBe(true);
    for (const palier of [1, 2]) for (const graine of graines.slice(0, 5)) expect(courante(palier, graine)).toBe(false);
  }, 60_000);

  it('reprise en expédition : le membre resté à l’auberge mange et récupère, le voyageur vit sur son sac', () => {
    const { e, id } = avecUnBlesse(9);
    const voyageur = e.roster.find((x) => x.c.id !== id)!.c.id;
    expect(partir(e, 'reikwald', [voyageur])).toBeNull();
    e.modifierContenu((contenu) => {
      contenu.expedition!.salles[0] = { type: 'tresor', ennemis: [], faite: false, ouverte: true };
      contenu.expedition!.salles[1] = { type: 'tresor', ennemis: [], faite: false };
    });
    agirDansLaSalle(e, 'passer');
    const p = relireLaPartie(e);
    try {
      expect(p.engages.map((h) => h.c.id)).toEqual([voyageur]);
      expect(lieu(p, voyageur)).toBeUndefined();
      expect(lieu(p, id)?.noeud).toEqual(LOGEMENT_DU_RELAIS);
      sansVivres(p);
      const avant = p.etat.gameTime;
      expect(avancer(p)).toBeNull();
      expect(p.etat.gameTime - avant).toBe(MINUTES_PER_DAY);
      expect(p.heros(voyageur)!.c.hunger?.days).toBe(1);
      expect(p.heros(id)!.c.hunger?.days ?? 0).toBe(0);
      expect(p.heros(id)!.c.wounds.current).toBeGreaterThan(1);
      rentrer(p, false);
      expect(lieu(p, voyageur)?.noeud).toEqual(LOGEMENT_DU_RELAIS);
    } finally { p.session.partie.fermer(); e.session.partie.fermer(); }
  });

  it('l’épreuve qui finit à l’aube rend le patient à l’auberge à la fin de son séjour', () => {
    const { e, id } = avecUnBlesse(7);
    try {
      poserLeNiveau(e, 'hospice', 2);
      opereALaVeilleDeSaSortie(e, id);
      const heure = e.etat.gameTime;
      const aube = aubeApresNuits(heure, 1);
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, aube - heure - 1)]);
      expect(e.etat.gameTime).toBe(aube - 1);
      expect(lieu(e, id)?.noeud).toEqual(LOGEMENT_DE_L_HOSPICE);

      const testeur = e.roster.find((x) => x.c.id !== id)!.c.id;
      expect(partir(e, 'reikwald', [testeur])).toBeNull();
      e.modifierContenu((contenu) => {
        contenu.expedition!.salles[0] = { type: 'tresor', ennemis: [], faite: false, ouverte: true };
      });
      expect(agirDansLaSalle(e, 'fouiller', testeur)).toHaveProperty('epreuve');
      expect(e.etat.gameTime).toBe(aube);
      expect(lieu(e, id)).toEqual({ noeud: LOGEMENT_DU_RELAIS, depuis: aube });
      expect(reposDuRelais(e)?.quality).toBe('pietre');
      expect(e.heros(id)!.sejour).toBeUndefined();
    } finally { e.session.partie.fermer(); }
  });

  it('reprise à l’hospice : le patient rejoint l’auberge du palier exactement après sa dernière aube payée', () => {
    const { e, id } = avecUnBlesse(7);
    poserLeNiveau(e, 'hospice', 2);
    opereALaVeilleDeSaSortie(e, id);
    const p = relireLaPartie(e);
    try {
      expect(lieu(p, id)?.noeud).toEqual(LOGEMENT_DE_L_HOSPICE);
      expect(ameliorer(p, 'relais')).toBeNull();
      sansVivres(p);
      for (const h of p.roster) { poserLesBlessures(h.c, { ...h.c.wounds, current: 1 }); projeterLesEtats(h.c, []); }
      const avant = p.etat.gameTime;
      expect(attendreUneSemaine(p)).toBeNull();
      expect(p.etat.gameTime - avant).toBe(SEMAINE_DE_REPOS * MINUTES_PER_DAY);
      expect(lieu(p, id)).toEqual({ noeud: LOGEMENT_DU_RELAIS, depuis: aubeApresNuits(avant, 1) });
      expect(reposDuRelais(p)?.quality).toBe('normale');
      expect(p.heros(id)!.sejour).toBeUndefined();
      expect(p.heros(id)!.c.hunger?.days ?? 0).toBe(0);
      expect(p.heros(id)!.c.wounds.current).toBeGreaterThan(1);
    } finally { p.session.partie.fermer(); e.session.partie.fermer(); }
  });
});

describe('l’engagement au relais', () => {
  it('la compagnie épuisée et sans le sou engage sans frais un groupe entier, et peut repartir', () => {
    const e = partieNeuve(3);
    for (const h of e.roster) poserLesBlessures(h.c, { ...h.c.wounds, current: 0 });
    poserLaBourse(e, 0);
    expect(compagnieEpuisee(e)).toBe(true);
    const anciens = new Map(e.roster.map((h) => [h.c.id, toBrass(bourseDe([h]))]));
    expect(couronnes(e.roster)).toBe(0);
    let dotations = 0;
    for (let k = 0; k < TAILLE_DU_GROUPE; k++) {
      const candidat = e.candidats[0];
      dotations += toBrass(bourseDe([candidat]));
      expect(recruter(e, 0)).toBeNull();
      expect(lieu(e, candidat.c.id)?.noeud).toEqual(LOGEMENT_DU_RELAIS);
    }
    for (const [id, bourse] of anciens) expect(toBrass(bourseDe([e.heros(id)!]))).toBe(bourse);
    expect(toBrass(bourseDe(e.roster))).toBe(dotations);
    const groupe = e.roster.filter((h) => !anciens.has(h.c.id)).map((h) => h.c.id);
    expect(groupe).toHaveLength(TAILLE_DU_GROUPE);
    expect(partir(e, 'reikwald', groupe)).toBeNull();
  });

  it('refuse un candidat déjà parti', () => {
    const e = partieNeuve(3);
    expect(recruter(e, e.candidats.length)).toBe('Candidat parti.');
  });
});

describe('le renvoi au relais', () => {
  it('retire le héros sans rien rapporter : sa bourse va par tête au reste de la compagnie', () => {
    const e = partieNeuve(5);
    const [h, ...reste] = e.roster;
    poserLaBourse(e, 30, [h]);
    const avant = reste.map((x) => toBrass(bourseDe([x])));
    expect(congedier(e, h.c.id)).toBeNull();
    expect(e.roster.map((m) => m.c.id)).not.toContain(h.c.id);
    expect(e.roster.map((x) => toBrass(bourseDe([x])))).toEqual(avant.map((sous) => sous + 10 * PA_PER_CO));
  });

  it('refuse le dernier héros et celui en expédition', () => {
    const { e, id } = avecUnBlesse(6);
    expect(partir(e, 'reikwald', [id])).toBeNull();
    expect(congedier(e, id)).toMatch(/en expédition/);
    rentrer(e, false);
    for (const h of e.roster.slice(1)) expect(congedier(e, h.c.id)).toBeNull();
    expect(congedier(e, e.roster[0].c.id)).toBe('Le dernier héros de la compagnie ne se renvoie pas.');
    expect(e.roster).toHaveLength(1);
  });
});

describe('le soin de l’hospice', () => {
  /** Une partie riche sous la 4e, l'hospice au palier `palier`, le quatrième héros à `pb` Blessures. LDB 18 l.34 */
  function aLHospice(palier: number, pb: number, graine = 4): { e: PartieDuRoguelite; id: string } {
    const { e, id } = avecUnBlesse(graine, '4e');
    poserLesTrophees(e, 10);
    for (let p = 0; p < palier; p++) expect(ameliorer(e, 'hospice')).toBeNull();
    poserLaBourse(e, 1000);
    poserLesBlessures(e.roster[3].c, { ...e.roster[3].c.wounds, current: pb });
    return { e, id };
  }

  it('la sœur soigne les Blessures du héros resté au hameau, et la compagnie paie l’acte au tarif du palier', () => {
    for (const palier of [1, 2]) {
      const { e, id } = aLHospice(palier, 3);
      try {
        expect(e.etat.party).toEqual([]);
        expect(confierALHospice(e, id, 'blessures')).toBeNull();
        expect(1000 - couronnes(e.roster)).toBe(TARIFS_DE_L_HOSPICE.blessures[palier]);
        expect(e.journal[0]).toContain('Sœur de Shallya');
      } finally { e.session.partie.fermer(); }
    }
  });

  it('est gratuit au dernier palier', () => {
    const { e, id } = aLHospice(3, 0);
    try {
      expect(confierALHospice(e, id, 'blessures')).toBeNull();
      expect(couronnes(e.roster)).toBe(1000);
    } finally { e.session.partie.fermer(); }
  });

  it('un acte que les bourses de la compagnie ne couvrent pas est refusé par le noyau, sans rien débiter ni soigner', () => {
    const { e, id } = aLHospice(1, 3);
    try {
      poserLaBourse(e, TARIFS_DE_L_HOSPICE.blessures[1] - 1);
      const bourses = e.roster.map((x) => couronnes([x]));
      const refus = humanizeRefus({ motif: 'bourseInsuffisante', cout: enCouronnes(TARIFS_DE_L_HOSPICE.blessures[1]!) });
      expect(refusDeLHospice(e, e.heros(id)!, 'blessures')).toBe(refus);
      expect(confierALHospice(e, id, 'blessures')).toBe(refus);
      expect(e.roster.map((x) => couronnes([x]))).toEqual(bourses);
      expect(e.heros(id)!.c.wounds.current).toBe(3);
    } finally { e.session.partie.fermer(); }
  });

  it('un acte couvert se paie par la cotisation de toute la compagnie quand la bourse du blessé n’y suffit pas', () => {
    const { e, id } = aLHospice(1, 3);
    try {
      poserLaBourse(e, 0);
      poserLaBourse(e, TARIFS_DE_L_HOSPICE.blessures[1], e.roster.filter((x) => x.c.id !== id));
      expect(confierALHospice(e, id, 'blessures')).toBeNull();
      expect(couronnes(e.roster)).toBe(0);
    } finally { e.session.partie.fermer(); }
  });

  it('un acte que l’état du héros ne demande pas est refusé avant tout débit', () => {
    const { e, id } = aLHospice(1, 3);
    try {
      expect(refusDeLHospice(e, e.heros(id)!, 'hemorragique')).toBeTruthy();
      expect(confierALHospice(e, id, 'hemorragique')).toBe(refusDeLHospice(e, e.heros(id)!, 'hemorragique'));
      expect(couronnes(e.roster)).toBe(1000);
    } finally { e.session.partie.fermer(); }
  });

  /** Le héros, Blessures pleines, porte une plaie que seule l'opération répare ; le chirurgien de l'hospice l'opère. */
  function operer(palier: number, graine?: number) {
    const { e, id } = aLHospice(palier, 3, graine);
    const h = e.heros(id)!.c;
    poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
    h.traumas = [{ uid: 'plaie', id: 'plaie', label: 'Plaie', location: 'corps', needsSurgery: true } as never];
    return { e, id, refus: confierALHospice(e, id, 'chirurgie') };
  }

  it('le chirurgien mène l’opération jusqu’à la plaie réparée, puis arrête l’Hémorragie qui reste', () => {
    const { e, id, refus } = operer(2, 2);
    try {
      expect(refus).toBeNull();
      const opere = e.heros(id)!.c;
      expect(e.journal.join(' '), 'le chirurgien opère, pas la sœur').toMatch(/Chirurgien (opère|achève l'opération)/);
      expect(opere.traumas?.some((x) => x.needsSurgery), 'la plaie réparée').toBe(false);
      expect(hasCondition(opere, COND.hemorragique), 'aucune Hémorragie laissée au séjour').toBe(false);
      expect(e.heros(id)!.sejour?.ou).toBe('hospice');
    } finally { e.session.partie.fermer(); }
  });

  it('opéré, le héros est soigné entre deux passes, le chirurgien n’abandonne qu’au seuil des Blessures critiques, et il séjourne une semaine à l’hospice', () => {
    const { e, id, refus } = operer(2, 13);
    try {
      expect(refus).toBeNull();
      const opere = e.heros(id)!.c;
      expect(opere.dead).toBeFalsy();
      expect(e.journal.join(' '), 'le chirurgien arrête l’Hémorragie entre deux passes').toMatch(/retire \d+ État Hémorragique/);
      expect(e.journal.join(' '), 'l’opération abandonnée').toContain(t('medic.interrupted', { healer: 'Chirurgien' }));
      expect(opere.traumas, 'la plaie d’origine reste à opérer').toContainEqual(expect.objectContaining({ label: 'Plaie', location: 'corps', needsSurgery: true }));
      expect(opere.criticalWounds ?? 0, 'au seuil des Blessures critiques (LDB 18 l.34)').toBeGreaterThanOrEqual(limiteDeCritiques(opere));
      const soinsEntreLesPasses = (1000 - couronnes(e.roster) - TARIFS_DE_L_HOSPICE.chirurgie[2]!) / TARIFS_DE_L_HOSPICE.hemorragique[2]!;
      expect(Number.isInteger(soinsEntreLesPasses) && soinsEntreLesPasses > 0, 'l’opération, puis chaque soin entre deux passes à son tarif').toBe(true);
      expect(lieu(e, id)?.noeud).toEqual(LOGEMENT_DE_L_HOSPICE);
      expect(e.heros(id)!.sejour).toEqual({ ou: 'hospice', reste: SEMAINE_DE_REPOS, total: SEMAINE_DE_REPOS });
      expect(refusDeLHospice(e, e.heros(id)!, 'chirurgie'), 'le héros en séjour se fait réopérer').toBeNull();
    } finally { e.session.partie.fermer(); }
  });

  it('les Larmes de Shallya : la sœur prie sur le héros, la compagnie paie la prière, le héros revient à l’auberge', () => {
    const { e, id } = aLHospice(2, 3);
    try {
      e.heros(id)!.c.traumas = [{ uid: 't1', traumaId: 'dechirure-autre-mineure', label: 'Déchirure musculaire (Mineure)', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 23, recoveryTotal: 25 }];
      expect(prierLesLarmes(e, id)).toBeNull();
      expect(1000 - couronnes(e.roster)).toBe(PRIX_DES_LARMES[2]);
      expect(e.journal[0]).toContain('Larmes de Shallya');
      expect(e.etat.party).toEqual([]);
      expect(lieu(e, id)?.noeud).toEqual(LOGEMENT_DU_RELAIS);
    } finally { e.session.partie.fermer(); }
  });

  it('des Larmes que les bourses de la compagnie ne couvrent pas sont refusées avant la prière, sans débit (MyEdO/game#5468)', () => {
    const { e, id } = aLHospice(2, 3);
    try {
      e.heros(id)!.c.traumas = [{ uid: 't1', traumaId: 'dechirure-autre-mineure', label: 'Déchirure musculaire (Mineure)', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 23, recoveryTotal: 25 }];
      poserLaBourse(e, PRIX_DES_LARMES[2]! - 1);
      const refus = humanizeRefus({ motif: 'bourseInsuffisante', cout: enCouronnes(PRIX_DES_LARMES[2]!) });
      expect(refusDesLarmes(e, e.heros(id)!)).toBe(refus);
      expect(prierLesLarmes(e, id)).toBe(refus);
      expect(couronnes(e.roster)).toBe(PRIX_DES_LARMES[2]! - 1);
      expect(e.heros(id)!.c.traumas).toHaveLength(1);
    } finally { e.session.partie.fermer(); }
  });
});

describe('bâtir au hameau (le `prix` du palier, MyEdO/game#5468)', () => {
  it('les bourses de toute la compagnie paient le palier ; un palier qu’elles ne couvrent pas est refusé sans débit ni chantier', () => {
    const e = partieNeuve(4);
    try {
      poserLesTrophees(e, 10);
      const cout = palierSuivant(e, 'hospice')!.cout;
      poserLaBourse(e, cout - 1);
      expect(ameliorer(e, 'hospice')).toBe(humanizeRefus({ motif: 'bourseInsuffisante', cout: enCouronnes(cout) }));
      expect([couronnes(e.roster), e.niveaux.hospice]).toEqual([cout - 1, 0]);
      expect(e.etat.party, 'au hameau, personne n’est engagé : la compagnie paie seule').toEqual([]);
      poserLaBourse(e, cout + 1);
      expect(ameliorer(e, 'hospice')).toBeNull();
      expect([couronnes(e.roster), e.niveaux.hospice]).toEqual([1, 1]);
    } finally { e.session.partie.fermer(); }
  });

  it('l’offre qui développe le relais prend l’or et les trophées du palier tout ou rien ; le niveau monté, la chambre se lit à l’établissement (MyEdO/game#5479)', () => {
    const e = partieNeuve(4);
    try {
      poserLesTrophees(e, 10);
      poserLaBourse(e, 1000);
      expect(ameliorer(e, 'relais')).toBeNull();
      const { cout, trophees } = palierSuivant(e, 'relais')!;
      expect(trophees).toBeGreaterThan(0);
      poserLesTrophees(e, trophees - 1);
      poserLaBourse(e, cout);
      expect(ameliorer(e, 'relais')).toBe(t('refus.paiementEnObjetsRefuse', { objet: articleDuCatalogue(TROPHEE).label, n: trophees, stock: trophees - 1 }));
      expect([couronnes(e.roster), e.trophees, e.niveaux.relais, reposDuRelais(e)?.quality]).toEqual([cout, trophees - 1, 1, 'normale']);
      poserLesTrophees(e, trophees);
      expect(ameliorer(e, 'relais')).toBeNull();
      expect([couronnes(e.roster), e.trophees, e.niveaux.relais, reposDuRelais(e)?.quality]).toEqual([0, 0, 2, 'grande']);
      expect(ameliorer(e, 'relais')).toBe(t('refus.etablissementAcheve', { qui: SORTES_DU_HAMEAU.relais.label }));
    } finally { e.session.partie.fermer(); }
  });
});
