import { maladieDeclaree } from '../../../../src/engine/passifsDeMaladie';
import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { dayIndex } from '../../../../src/noyau/index';
import { describe, expect, it } from 'vitest';
import { contractDisease } from '../../../../src/engine/disease';
import { enJours, MALADIES_DE_TEST } from '../../../../src/engine/maladie.testkit';
import { HEAL_SKILL, MINUTES_PER_DAY } from '../../../../src/noyau';
import { aubeApresNuits, maladies, souillure, type Combatant, type Epreuve } from '../noyau';
import { jouerLEpreuve } from '../noyau.testkit';
import { ecranDuHeros } from '../ui/fiche';
import {
  attendreUneSemaine,
  compagnieEpuisee,
  confierALHospice,
  EPREUVES,
  nouvellePartie,
  SEMAINE_DE_REPOS,
  type PartieDuRoguelite,
  type Heros,
} from './index';
import { poserLaBourse } from './bourse.testkit';
import { poserLeNiveau } from './hameau.testkit';
import { relireLaPartie } from './partie.testkit';
import { poserLeDataset } from '../../../../src/data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLesBlessures } from '../../../../src/engine/characteristics';

/** La compagnie épuisée : chacun sous la moitié de ses Blessures, la semaine d'attente s'ouvre. */
function epuisee(e: PartieDuRoguelite): void {
  for (const h of e.roster) poserLesBlessures(h.c, { ...h.c.wounds, current: 1 });
  expect(compagnieEpuisee(e)).toBe(true);
}
/** La maladie `id` contractée par le moteur, `incubation` jours d'incubation et `duree` jours de Durée. */
const contracter = (c: Combatant, id: string, incubation: number, duree: number) => { c.diseases = [contractDisease(id, { incubation: enJours(incubation), duration: enJours(duree) })!]; };
const joursRestants = (h: Heros) => h.c.diseases![0].minutesLeft / MINUTES_PER_DAY;

describe('l’horloge des maladies entre les expéditions', () => {
  it('une fièvre en incubation se déclare au hameau une fois ses jours passés, et la chronique le dit', () => {
    const e = nouvellePartie(5);
    const id = e.roster[0].c.id;
    contracter(e.heros(id)!.c, 'fievre-de-test', 5, 20);
    epuisee(e);
    expect(attendreUneSemaine(e)).toBeNull();
    expect(maladieDeclaree(e.heros(id)!.c.diseases![0])).toBe(true);
    expect(e.journal.join(' ')).toMatch(/Fièvre de test/);
  });

  it('une maladie au bout de sa Durée se résout dans la semaine : aucun Test de fin laissé en attente', () => {
    const e = nouvellePartie(9);
    const id = e.roster[0].c.id;
    contracter(e.heros(id)!.c, 'fievre-de-test', 0, 2);
    epuisee(e);
    expect(attendreUneSemaine(e)).toBeNull();
    expect((e.heros(id)!.c.diseases ?? []).filter((d) => d.endTestPending)).toEqual([]);
    expect(e.journal.join(' ')).toMatch(/Fièvre de test/);
  });

  it('à l’hospice, la maladie perd un jour de plus par journée complète veillée (LDB 09 l.265), le malade se repose et mange', () => {
    const base = nouvellePartie(6);
    const id = base.roster[0].c.id;
    contracter(base.heros(id)!.c, 'fievre-de-test', 0, 20);
    for (const h of base.roster) h.c.skills = h.c.skills.filter((s) => s.id !== HEAL_SKILL);
    poserLeNiveau(base, 'hospice', 2);
    poserLaBourse(base, 1000);
    epuisee(base);
    const temoin = relireLaPartie(base);
    const soigne = () => base.heros(id)!;
    const sansSoins = () => temoin.heros(id)!;
    soigne().c.traumas = [{ uid: 'plaie', id: 'plaie', label: 'Plaie', location: 'corps', needsSurgery: true } as never];
    expect(confierALHospice(base, id, 'chirurgie')).toBeNull();
    expect(soigne().sejour?.ou).toBe('hospice');
    const arrivee = base.etat.gameTime;
    const reste = joursRestants(soigne());
    const arriveeDuTemoin = temoin.etat.gameTime;
    const resteDuTemoin = joursRestants(sansSoins());
    const joursEcoules = (depuis: number, e: typeof base) => (e.etat.gameTime - depuis) / MINUTES_PER_DAY;
    const sortie = aubeApresNuits(arrivee, SEMAINE_DE_REPOS);
    const joursComplets = dayIndex(sortie) - Math.ceil(arrivee / MINUTES_PER_DAY);
    expect(attendreUneSemaine(base)).toBeNull();
    expect(attendreUneSemaine(temoin)).toBeNull();
    expect(joursRestants(sansSoins()), 'à l’auberge, sans veilleur').toBeCloseTo(resteDuTemoin - joursEcoules(arriveeDuTemoin, temoin));
    expect(joursRestants(soigne()), 'à l’hospice, veillé par les sœurs').toBeCloseTo(reste - joursEcoules(arrivee, base) - joursComplets);
    expect(soigne().c.wounds.current, 'les nuits de l’hospice récupèrent des Blessures').toBeGreaterThan(1);
    expect(soigne().c.hunger?.days ?? 0, 'les sœurs nourrissent leurs patients').toBe(0);
  });
});

describe('« Je te renie ! » sans choix : le roguelite ne gère pas la Résilience (MyEdO/game#4947)', () => {
  /** Graine 5 : le Test du seuil échoue, le noyau ouvre « Je te renie ! » (Résilience 2). */
  it('une épreuve qui fait déborder la Corruption et rate le Test du seuil laisse venir la mutation, Résilience intacte', () => {
    const heros = nouvellePartie(7).roster[0].c;
    heros.corruption = souillure(heros).seuil;
    heros.resilience = 2;
    const fouille = EPREUVES.tresor.actions.fouiller.epreuve;
    const corrompt = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'corruption', amount: 1 }] } } as Epreuve['flux']['echec'];
    const autel: Epreuve = { label: 'Autel profané', flux: { ...fouille.flux, reussite: corrompt, echec: corrompt } };
    const r = jouerLEpreuve([heros], autel, 5);
    expect(r.journal, 'le Test du seuil, joué en fenêtre, a sa ligne (MyEdO/game#6864)').toEqual([
      `${heros.label} — Test de Perception Difficile (−2 DR) : 69/19, échec (DR −5, Échec Stupéfiant).`,
      'Le groupe : Autel profané (Autel profané).',
      `${heros.label} — Test de Résistance (Seuil de Corruption) Intermédiaire (+0 DR) : 78/34, échec (DR −4).`,
      `${heros.label} : +1 Point de Corruption (total 6).`,
      `${heros.label} : la Corruption déborde son seuil — Test de Résistance.`,
      `${heros.label} : -3 Points de Corruption (total 3).`,
      `${heros.label} mute : Langue pendante.`,
    ]);
    expect(r.groupe[0].mutations).toHaveLength(1);
    expect(r.groupe[0].resilience).toBe(2);
  });
});

describe('la fiche montre la Corruption et les maladies', () => {
  it('la Corruption face au seuil du noyau, la maladie, sa phase et ses jours', () => {
    const e = nouvellePartie(8);
    const h = e.roster[0];
    h.c.corruption = 3;
    contracter(h.c, 'fievre-de-test', 4, 20);
    const fiche = rendre(ecranDuHeros({ e, congediement: null }, h.c.id, null));
    const [m] = maladies(h.c);
    expect(fiche).toContain(`Corruption 3 / ${souillure(h.c).seuil}`);
    expect(fiche).toContain(`${m.label} · incubation · 4 j`);
  });

  it('les Poux durent jusqu’à leur traitement, et leur incubation se décompte (LDB 20 l.13 ; MSR 53 l.23)', () => {
    const e = nouvellePartie(8);
    const h = e.roster[0];
    const surLaFiche = () => rendre(ecranDuHeros({ e, congediement: null }, h.c.id, null));
    h.c.diseases = [contractDisease('vermine-de-test', { incubation: enJours(1) })!];
    const [m] = maladies(h.c);
    expect(surLaFiche()).toContain(`${m.label} · incubation · 1 j`);
    h.c.diseases = [contractDisease('vermine-de-test', { incubation: 'instant' })!];
    expect(surLaFiche()).toContain(`${m.label} · déclarée · jusqu’au traitement`);
  });

  it('guérie, la maladie qui garde un symptôme jusqu’à la perte de sa Localisation se dit guérie, sans jours (LDB 20 l.170)', () => {
    const e = nouvellePartie(8);
    const h = e.roster[0];
    contracter(h.c, 'fievre-de-test', 4, 20);
    h.c.diseases![0].phase = 'sequelle';
    const [m] = maladies(h.c);
    expect(rendre(ecranDuHeros({ e, congediement: null }, h.c.id, null))).toContain(`${m.label} · guérie`);
    expect(m.reste).toBeUndefined();
  });
});
