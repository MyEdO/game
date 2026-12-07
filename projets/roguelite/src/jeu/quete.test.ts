import { beforeAll, describe, expect, it } from 'vitest';
import { drapeauDuBoss, poserLesReglesDuRoguelite } from '../noyau';
import {
  acheterUneProvision,
  agirDansLaSalle,
  ameliorer,
  avancerEnAuto,
  ETABLISSEMENTS,
  constater,
  disponible,
  etapeCourante,
  faitDeLEcran,
  nouvellePartie,
  partir,
  passerLeTutoriel,
  provisionsEnVente,
  rentrer,
  TAILLE_DU_GROUPE,
  tutorielEnCours,
  type EcranDeQuete,
  type IdEtablissement,
  type PartieDuRoguelite,
} from './index';
import { poserLaBourse, poserLesTrophees } from './bourse.testkit';

beforeAll(() => poserLesReglesDuRoguelite());

const quete = (e: PartieDuRoguelite) => etapeCourante(e)?.id ?? null;
const groupe = (e: PartieDuRoguelite) => e.roster.filter(disponible).slice(0, TAILLE_DU_GROUPE).map((h) => h.c.id);
const ouvrir = (e: PartieDuRoguelite, ecran: EcranDeQuete) => constater(e, faitDeLEcran(ecran));
const METIER = 'La compagnie connaît le métier';
const noteDuMetier = (e: PartieDuRoguelite) => e.journal.filter((l) => l.includes(METIER)).length;
/** Améliore l'établissement `id`, l'or et les trophées de son palier posés d'abord. */
function batir(e: PartieDuRoguelite, id: IdEtablissement): void {
  poserLaBourse(e, 10000);
  poserLesTrophees(e, 50);
  expect(ameliorer(e, id)).toBeNull();
}

describe('la quête d’une partie neuve : le tutoriel, puis les routes jusqu’à l’Autel (#5129, #5213)', () => {
  it('le tutoriel mène du hameau à la première expédition, puis à la ruine relevée, jusqu’au premier maître', () => {
    const e = nouvellePartie(3);
    expect([quete(e), etapeCourante(e)!.titre, etapeCourante(e)!.mene]).toEqual(['auberge', 'Le hameau en ruine', 'relais']);
    ouvrir(e, 'relais');
    expect(quete(e)).toBe('forge');
    ouvrir(e, 'forge');
    expect(quete(e)).toBe('route');
    ouvrir(e, 'cartographe');
    expect(quete(e), 'ouvrir le Cartographe ne prépare pas le départ').toBe('route');
    ouvrir(e, 'depart');
    expect([quete(e), etapeCourante(e)!.mene]).toEqual(['vivres', 'depart']);
    expect(acheterUneProvision(e, groupe(e)[0], 'ration')).toBeNull();
    expect(quete(e)).toBe('partir');
    expect(partir(e, 'reikwald', groupe(e))).toBeNull();
    expect(quete(e)).toBe('salle');
    while (e.expedition && !e.expedition.salles.some((s) => s.faite)) {
      const salle = e.expedition.salles[e.expedition.index];
      if (salle.ouverte) agirDansLaSalle(e, salle.type === 'camp' ? 'reposer' : 'passer');
      else avancerEnAuto(e);
    }
    if (e.expedition) {
      expect(quete(e)).toBe('rentrer');
      rentrer(e, false);
    }
    expect([quete(e), tutorielEnCours(e), noteDuMetier(e)]).toEqual(['batir', true, 0]);
    batir(e, 'hospice');
    expect([quete(e), tutorielEnCours(e), noteDuMetier(e)]).toEqual(['maitre-reikwald', false, 1]);
  });

  it('chaque écran se constate au hameau, par son Flow de fait', () => {
    const e = nouvellePartie(9);
    const ecrans: EcranDeQuete[] = [...ETABLISSEMENTS.map((b) => b.id), 'depart'];
    for (const ecran of ecrans) ouvrir(e, ecran);
    expect(ecrans.filter((ecran) => !e.etat.flags[faitDeLEcran(ecran)])).toEqual([]);
  });

  it('les réglages passent le tutoriel : la quête reprend aux routes, sans la note du métier', () => {
    const e = nouvellePartie(5);
    expect(tutorielEnCours(e)).toBe(true);
    passerLeTutoriel(e);
    expect([tutorielEnCours(e), quete(e), noteDuMetier(e)]).toEqual([false, 'maitre-reikwald', 0]);
  });
});

describe('une étape soldée hors ordre (#5129, #5213)', () => {
  it('partir sans avoir préparé le départ solde « Choisir une route » et « Emporter des vivres »', () => {
    const e = nouvellePartie(4);
    ouvrir(e, 'relais'); ouvrir(e, 'forge');
    expect(partir(e, 'reikwald', groupe(e))).toBeNull();
    expect(quete(e)).toBe('salle');
  });

  it('la ruine relevée avant son tour quitte la pile, l’étape en cours reste la suivante dans l’ordre', () => {
    const e = nouvellePartie(7);
    ouvrir(e, 'relais'); ouvrir(e, 'forge');
    batir(e, 'hospice');
    expect(quete(e)).toBe('route');
    expect(e.etat.objectives.some((o) => o.id === 'batir')).toBe(false);
    ouvrir(e, 'depart');
    const [id] = groupe(e);
    expect(acheterUneProvision(e, id, provisionsEnVente(e)[0].id)).toBeNull();
    expect(quete(e), 'un remède n’est pas un vivre').toBe('vivres');
    expect(acheterUneProvision(e, id, 'ration')).toBeNull();
    expect(quete(e)).toBe('partir');
  });
});

describe('la quête des routes (#5129)', () => {
  it('chaque route fermée s’ouvre au Cartographe, puis son maître se vainc ; l’Autel abattu, plus d’étape', () => {
    const e = nouvellePartie(6);
    passerLeTutoriel(e);
    const suite: (string | null)[] = [];
    for (const d of ['reikwald', 'tertres', 'hardes', 'autel']) {
      suite.push(quete(e));
      if (d !== 'reikwald') { batir(e, 'cartographe'); suite.push(quete(e)); }
      constater(e, drapeauDuBoss(d));
    }
    suite.push(quete(e));
    expect(suite).toEqual(['maitre-reikwald', 'ouvrir-tertres', 'maitre-tertres', 'ouvrir-hardes', 'maitre-hardes', 'ouvrir-autel', 'maitre-autel', null]);
  });

  it('le tutoriel est la première quête, l’Autel la dernière', () => {
    const e = nouvellePartie(8);
    expect(etapeCourante(e)!.quete).toBe('Relever Grisefosse');
    passerLeTutoriel(e);
    expect(etapeCourante(e)!.quete).toBe('Lisière du Reikwald');
    for (let palier = 1; palier <= 3; palier++) batir(e, 'cartographe');
    for (const d of ['reikwald', 'tertres', 'hardes']) constater(e, drapeauDuBoss(d));
    expect(etapeCourante(e)!.quete).toBe('Abattre l’Autel du Chaos');
  });
});
