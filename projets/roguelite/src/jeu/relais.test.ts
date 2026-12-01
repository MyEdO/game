import { beforeAll, describe, expect, it } from 'vitest';
import {
  agirDansLaSalle, ameliorer, attendreUneSemaine, avancer, bourseDe, compagnieEpuisee, congedier, confierALHospice,
  nouvellePartie, partir, PRIX_DU_SOIN_PAR_BLESSURE, prixDuSoin, recruter, rentrer, SEMAINE_DE_REPOS,
  soignerAuTemple, TAILLE_DU_GROUPE, type PartieDuRoguelite,
} from './index';
import {
  aubeApresNuits, dayIndex, formatMoney, gesteDeLaisserPasserLeTemps, ID_DE_L_AUBERGE, ID_DE_L_HOSPICE, makeRNG, MINUTES_PER_DAY, PA_PER_CO,
  poserLesReglesDuRoguelite, saitSoigner, toBrass,
} from '../noyau';
import { relireLaPartie } from './partie.testkit';
import { jouerDesGestes } from './outils';
import { couronnes, poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { bonus, effectiveChar } from '../../../../src/engine/characteristics';
import { contractDisease } from '../../../../src/engine/disease';
import { t } from '../../../../src/i18n';
import { DESIGNATIONS, reserveDuHeros } from '../../../../src/noyau';

beforeAll(() => poserLesReglesDuRoguelite());

/** Une partie riche dont le quatrième héros est blessé. */
function avecUnBlesse(graine: number): { e: PartieDuRoguelite; id: string } {
  const e = nouvellePartie(graine);
  poserLaBourse(e, 1000);
  const h = e.roster[3];
  h.c.wounds.current = 1;
  return { e, id: h.c.id };
}

const lieu = (e: PartieDuRoguelite, id: string) => reserveDuHeros(e.etat, id)?.membre.lieu;
const sansVivres = (e: PartieDuRoguelite) => {
  for (const { c } of e.roster) c.items = (c.items ?? []).filter((i) => i.trappingId !== 'ration');
};

describe('l’Auberge relais', () => {
  it('installe tous les habitants gratuitement à la qualité du palier, également en bonne santé et sans bourse', () => {
    const e = nouvellePartie(1);
    try {
      poserLaBourse(e, 0);
      for (const qualite of ['pietre', 'normale', 'grande'] as const) {
        expect(e.etat.party).toEqual([]);
        expect(couronnes(e.roster)).toBe(0);
        for (const h of [...e.roster, ...e.candidats]) {
          expect(h.sejour).toBeUndefined();
          expect(lieu(e, h.c.id)?.scene.id).toBe(ID_DE_L_AUBERGE);
          expect(lieu(e, h.c.id)?.scene.rest).toMatchObject({
            quality: qualite, offres: [{ id: 'chambre', prix: { brass: 0 } }, { id: 'repas', prix: { brass: 0 } }],
          });
        }
        if (qualite === 'grande') break;
        poserLesTrophees(e, 10);
        poserLaBourse(e, 1000);
        expect(ameliorer(e, 'relais')).toBeNull();
        poserLaBourse(e, 0);
      }
    } finally { e.session.partie.fermer(); }
  });

  it('agrandir à midi préserve la veille du malade et le nouveau palier après recharge (LDB 09 l.265)', () => {
    const e = nouvellePartie(7);
    try {
      poserLaBourse(e, 1000);
      const soigneur = e.roster.find((h) => saitSoigner(h.c))!;
      const malade = e.roster.find((h) => h.c.id !== soigneur.c.id)!;
      const ids = [soigneur.c.id, malade.c.id];
      const arrivees = ids.map((id) => lieu(e, id)!.depuis);
      malade.c.diseases = [contractDisease('infection-mineure', makeRNG(1), { incubation: 0, duration: 6 })!];
      const restant = () => e.heros(malade.c.id)!.c.diseases![0].minutesLeft;
      const minuit = (dayIndex(e.etat.gameTime) + 1) * MINUTES_PER_DAY;
      e.etat.avancerLHorloge(minuit - e.etat.gameTime);
      const bourse = bourseDe(e.roster);
      expect(ameliorer(e, 'relais')).toBe(t('jet.ferme.etapesDues'));
      expect(bourseDe(e.roster)).toEqual(bourse);
      expect(e.batiments.relais).toBe(0);

      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY / 2)]);
      expect(e.etat.gameTime).toBe(minuit + MINUTES_PER_DAY / 2);
      const avant = restant();
      expect(ameliorer(e, 'relais')).toBeNull();
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY / 2)]);
      expect(restant()).toBe(avant - 2 * MINUTES_PER_DAY);
      expect(ids.map((id) => lieu(e, id)!.depuis)).toEqual(arrivees);

      const relue = relireLaPartie(e);
      try {
        expect(ids.map((id) => lieu(relue, id))).toEqual(ids.map((id) => lieu(e, id)));
        const candidat = relue.candidats[0].c.id;
        const sejourAvant = lieu(e, candidat);
        expect(sejourAvant?.scene.rest?.quality).toBe('normale');
        expect(lieu(relue, candidat)).toEqual(sejourAvant);
        expect(recruter(relue, 0)).toBeNull();
        expect(lieu(relue, candidat)).toEqual(sejourAvant);
      } finally { relue.session.partie.fermer(); }
    } finally { e.session.partie.fermer(); }
  });

  it('nourrit les candidats à minuit et les soigne à l’aube, même si l’un rejoint la compagnie entre les deux', () => {
    const e = nouvellePartie(7);
    try {
      const candidats = e.candidats.slice(0, 2).map(({ c }) => {
        c.hunger = { days: 1, tests: 0, failures: 0 };
        c.items = (c.items ?? []).filter((i) => i.trappingId !== 'ration');
        c.wounds.current = 1;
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
      for (const h of e.roster) h.c.wounds.current = 1;
      const avant = e.etat.gameTime;
      expect(attendreUneSemaine(e)).toBeNull();
      expect(e.etat.gameTime - avant).toBe(SEMAINE_DE_REPOS * MINUTES_PER_DAY);
      expect(couronnes(e.roster)).toBe(0);
      expect(e.journal.join(' ')).not.toContain(t('jet.ferme.noteNonCouverte'));
      expect(e.roster.every((h) => (h.c.hunger?.days ?? 0) === 0)).toBe(true);
      return e.heros(id)!.c;
    } finally { e.session.partie.fermer(); }
  }

  it('nourrit et fait récupérer gratuitement pendant une semaine entière (LDB 18 l.296, l.337-343)', () => {
    const h = uneSemaineALaube(1, 2);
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
    const { e, id } = avecUnBlesse(7);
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
      expect(lieu(p, id)?.scene.id).toBe(ID_DE_L_AUBERGE);
      sansVivres(p);
      const avant = p.etat.gameTime;
      expect(avancer(p)).toBeNull();
      expect(p.etat.gameTime - avant).toBe(MINUTES_PER_DAY);
      expect(p.heros(voyageur)!.c.hunger?.days).toBe(1);
      expect(p.heros(id)!.c.hunger?.days ?? 0).toBe(0);
      expect(p.heros(id)!.c.wounds.current).toBeGreaterThan(1);
      rentrer(p, false);
      expect(lieu(p, voyageur)?.scene.id).toBe(ID_DE_L_AUBERGE);
    } finally { p.session.partie.fermer(); e.session.partie.fermer(); }
  });

  it('l’épreuve qui finit à l’aube rend le patient à l’auberge à la fin de son séjour', () => {
    const { e, id } = avecUnBlesse(7);
    try {
      e.batiments.temple = 2;
      e.heros(id)!.c.traumas = [{ id: 'plaie', label: 'Plaie', needsSurgery: true } as never];
      expect(confierALHospice(e, id, 'operer')).toBeNull();
      e.modifierLeSuivi(id, (suivi) => { suivi.sejour!.reste = 1; });
      const heure = e.etat.gameTime;
      const aube = aubeApresNuits(heure, 1);
      jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, aube - heure - 1)]);
      expect(e.etat.gameTime).toBe(aube - 1);
      expect(lieu(e, id)?.scene.id).toBe(ID_DE_L_HOSPICE);

      const testeur = e.roster.find((x) => x.c.id !== id)!.c.id;
      expect(partir(e, 'reikwald', [testeur])).toBeNull();
      e.modifierContenu((contenu) => {
        contenu.expedition!.salles[0] = { type: 'tresor', ennemis: [], faite: false, ouverte: true };
      });
      expect(agirDansLaSalle(e, 'fouiller', testeur)).toHaveProperty('epreuve');
      expect(e.etat.gameTime).toBe(aube);
      expect(lieu(e, id)).toMatchObject({ scene: { id: ID_DE_L_AUBERGE, rest: { quality: 'pietre' } }, depuis: aube });
      expect(e.heros(id)!.sejour).toBeUndefined();
    } finally { e.session.partie.fermer(); }
  });

  it('reprise à l’hospice : le patient rejoint l’auberge du palier exactement après sa dernière aube payée', () => {
    const { e, id } = avecUnBlesse(7);
    e.batiments.temple = 2;
    e.heros(id)!.c.traumas = [{ id: 'plaie', label: 'Plaie', needsSurgery: true } as never];
    expect(confierALHospice(e, id, 'operer')).toBeNull();
    e.modifierLeSuivi(id, (suivi) => { suivi.sejour!.reste = 1; });
    const p = relireLaPartie(e);
    try {
      expect(lieu(p, id)?.scene.id).toBe(ID_DE_L_HOSPICE);
      expect(ameliorer(p, 'relais')).toBeNull();
      sansVivres(p);
      for (const h of p.roster) h.c.wounds.current = 1;
      const avant = p.etat.gameTime;
      expect(attendreUneSemaine(p)).toBeNull();
      expect(p.etat.gameTime - avant).toBe(SEMAINE_DE_REPOS * MINUTES_PER_DAY);
      expect(lieu(p, id)).toMatchObject({ scene: { id: ID_DE_L_AUBERGE, rest: { quality: 'normale' } }, depuis: aubeApresNuits(avant, 1) });
      expect(p.heros(id)!.sejour).toBeUndefined();
      expect(p.heros(id)!.c.hunger?.days ?? 0).toBe(0);
      expect(p.heros(id)!.c.wounds.current).toBeGreaterThan(1);
    } finally { p.session.partie.fermer(); e.session.partie.fermer(); }
  });
});

describe('l’engagement au relais', () => {
  it('la compagnie épuisée et sans le sou engage sans frais un groupe entier, et peut repartir', () => {
    const e = nouvellePartie(3);
    for (const h of e.roster) h.c.wounds.current = 0;
    poserLaBourse(e, 0);
    expect(compagnieEpuisee(e)).toBe(true);
    const anciens = new Map(e.roster.map((h) => [h.c.id, toBrass(bourseDe([h]))]));
    expect(couronnes(e.roster)).toBe(0);
    let dotations = 0;
    for (let k = 0; k < TAILLE_DU_GROUPE; k++) {
      const candidat = e.candidats[0];
      dotations += toBrass(bourseDe([candidat]));
      expect(recruter(e, 0)).toBeNull();
      expect(lieu(e, candidat.c.id)?.scene.id).toBe(ID_DE_L_AUBERGE);
    }
    for (const [id, bourse] of anciens) expect(toBrass(bourseDe([e.heros(id)!]))).toBe(bourse);
    expect(toBrass(bourseDe(e.roster))).toBe(dotations);
    const groupe = e.roster.filter((h) => !anciens.has(h.c.id)).map((h) => h.c.id);
    expect(groupe).toHaveLength(TAILLE_DU_GROUPE);
    expect(partir(e, 'reikwald', groupe)).toBeNull();
  });

  it('refuse un candidat déjà parti', () => {
    const e = nouvellePartie(3);
    expect(recruter(e, e.candidats.length)).toBe('Candidat parti.');
  });
});

describe('le renvoi au relais', () => {
  it('retire le héros sans rien rapporter : sa bourse va par tête au reste de la compagnie', () => {
    const e = nouvellePartie(5);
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
  /** Une partie riche, l'hospice au palier `palier`, le quatrième héros à `pb` Blessures. */
  function aLHospice(palier: number, pb: number): { e: PartieDuRoguelite; id: string } {
    const { e, id } = avecUnBlesse(4);
    poserLesTrophees(e, 10);
    for (let p = 0; p < palier; p++) expect(ameliorer(e, 'temple')).toBeNull();
    poserLaBourse(e, 1000);
    e.roster[3].c.wounds.current = pb;
    return { e, id };
  }

  it('se paie au tarif du palier par Blessure que le soin rend', () => {
    for (const palier of [1, 2]) {
      const { e, id } = aLHospice(palier, 3);
      const h = e.roster[3];
      const prix = PRIX_DU_SOIN_PAR_BLESSURE[palier]! * (h.c.wounds.max - 3);
      expect(toBrass(prixDuSoin(e, h)!)).toBe(prix * PA_PER_CO);
      expect(soignerAuTemple(e, id)).toBeNull();
      expect(e.heros(id)!.c.wounds.current).toBe(e.heros(id)!.c.wounds.max);
      expect(1000 - couronnes(e.roster)).toBe(prix);
    }
  });

  it('est gratuit au dernier palier', () => {
    const { e, id } = aLHospice(3, 0);
    expect(toBrass(prixDuSoin(e, e.roster[3])!)).toBe(0);
    expect(soignerAuTemple(e, id)).toBeNull();
    expect(couronnes(e.roster)).toBe(1000);
  });

  it('au dernier palier, le soin rend un point de Destin au héros qui n’en a plus ; qui en a garde les siens', () => {
    const { e, id } = aLHospice(3, 0);
    const h = e.roster[3];
    h.c.fate = 0;
    expect(soignerAuTemple(e, id)).toBeNull();
    expect(e.heros(id)!.c.fate).toBe(1);
    const autre = aLHospice(3, 0);
    const avant = autre.e.roster[3].c.fate;
    expect(avant).toBeGreaterThan(0);
    expect(soignerAuTemple(autre.e, autre.id)).toBeNull();
    expect(autre.e.roster[3].c.fate).toBe(avant);
  });

  it('les soins immédiats du premier palier gardent leur tarif à côté du repos gratuit', () => {
    const { e, id } = aLHospice(1, 0);
    expect(toBrass(prixDuSoin(e, e.heros(id)!)!)).toBeGreaterThan(0);
    expect(lieu(e, id)?.scene.rest?.offres?.every((o) => toBrass({ gold: 0, silver: 0, brass: 0, ...o.prix }) === 0)).toBe(true);
  });

  it('un soin que les bourses de la compagnie ne couvrent pas est refusé, sans rien débiter ni soigner', () => {
    const { e, id } = aLHospice(1, 3);
    poserLaBourse(e, toBrass(prixDuSoin(e, e.heros(id)!)!) / PA_PER_CO - 1);
    const bourses = e.roster.map((x) => couronnes([x]));
    expect(soignerAuTemple(e, id)).toBe(`Il faut ${formatMoney(prixDuSoin(e, e.heros(id)!)!)}.`);
    expect(e.roster.map((x) => couronnes([x]))).toEqual(bourses);
    expect(e.heros(id)!.c.wounds.current).toBe(3);
  });

  it('un soin couvert se paie par la cotisation de toute la compagnie quand la bourse du blessé n’y suffit pas', () => {
    const { e, id } = aLHospice(1, 3);
    poserLaBourse(e, 0);
    const prix = toBrass(prixDuSoin(e, e.heros(id)!)!) / PA_PER_CO;
    poserLaBourse(e, prix, e.roster.filter((x) => x.c.id !== id));
    expect(soignerAuTemple(e, id)).toBeNull();
    expect(couronnes(e.roster)).toBe(0);
    expect(e.heros(id)!.c.wounds.current).toBe(e.heros(id)!.c.wounds.max);
  });
});
