/** Le logement et le travail des compagnies. LDB 66 l.12-16 ; LDB 08 l.105-112 */
import { describe, expect, it } from 'vitest';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId, effectifDeLaCompagnie, reserveDuHeros } from './compagnies';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dayIndex, joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { coutDUnJour } from '../engine/trainDeVie';
import { sansLeSou } from './travailDesCompagnies';
import { logementDuLieu } from './lieuDeLaReserve';
import { placeById } from './worldMap';
import { applyOps } from '../engine/ops';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { faitsDe } from '../engine/faits';
import type { CompagnieDeDepart, WorldMap } from './worldMap';
import { CONQUERANTS, JEU, JEU_D_UN_JOUR, REGLAGE, RECRUTEURS, faitsDuTour, jeu, ordonnerAuSiege, poser, poserSous } from './tourDeCampagne.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import {
  lancerSur,
  rouvertAvec,
  ou,
  carteDuChemin,
  X,
  Y,
  aSous,
  BATEAU,
  logementDe,
  AUBERGE_PAYANTE,
  couchageAPrix,
  parXY,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

/** La chaîne X-Y de `carteDuChemin` (12 km), l'auberge payante au lieu `ou`, la compagnie de départ de la guilde en X
 *  sous les conquérants si `depart`. */
const carteAAuberge = (ou: string, depart: boolean): WorldMap => {
  const auberge = { id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('chambre', 20), couchageAPrix('commune', 8), couchageAPrix('repas', 3)] } };
  const compagnies: CompagnieDeDepart[] = [{ label: 'Guilde', profil: 'conquerants', faction: { id: GUILDE as never } }];
  return { ...carteDuChemin(12), places: carteDuChemin(12).places.map((p) => ({ ...p, ...(p.id === ou ? { services: [auberge] } : {}), ...(depart && p.id === X ? { compagnies } : {}) })) };
};

/** La carte `carte`, chacune de ses routes au fil d'un fleuve, en bateau de fixture seulement. */
const enBarge = (carte: WorldMap): WorldMap => ({ ...carte, routes: carte.routes.map((r) => ({ ...r, modes: [BATEAU], voie: { id: 'fluvial' }, sansCourant: true, provenances: { ...r.provenances, courant: { maison: 'Eau morte de fixture.' } } })) });

/** Le jeu dont le tour d'un jour résume ses rencontres. */
const jeuResume = jeu({ ...REGLAGE, duree: MINUTES_PER_DAY, rencontres: 'resumees' });

/** La carte `carte`, son lieu `lieu` sans tenant. */
const sansTenant = (carte: WorldMap, lieu: string): WorldMap =>
  ({ ...carte, places: carte.places.map(({ tenant, ...p }) => (p.id === lieu || !tenant ? p : { ...p, tenant })) });

/** Le premier membre de la compagnie `c` de la partie `o`. */
const premierMembre = (o: PartieAuGroupe, c: string): string => effectifDeLaCompagnie(o.partie.etat(), c)[0].id;

describe('la compagnie pilotée loge où elle s’arrête (MyEdO/game#5906, LDB 66 l.12-16)', () => {
  it('posée à un lieu à auberge, elle y loge ; partie, elle n’y paie aucune nuit ; arrivée à un lieu sans hébergement, elle n’est pas logée et rien n’est débité', () => {
    const o = lancerSur(carteAAuberge(X, true), JEU_D_UN_JOUR);
    const c = garanti(o.partie.etat().compagnies.find((x) => x.label === 'Guilde'), 'Guilde', 'compagnie de départ').id;
    const m = premierMembre(o, c);
    expect(reserveDuHeros(o.partie.etat(), m)?.membre.lieu?.noeud, 'logé à la pose').toEqual({ lieu: X, etablissement: AUBERGE_PAYANTE });
    const r = rouvertAvec(o, aSous(100), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(ou(r, c), 'arrivée en Y').toBe(Y);
      expect(logementDe(r, m), 'aucune nuit payée au lieu quitté ni à Y').toEqual({ lieu: null, bourse: 100 });
      resoudreAuSiege(r);
      expect(logementDe(r, m), 'Y sans hébergement : aucun débit').toEqual({ lieu: null, bourse: 100 });
    } finally {
      r.partie.fermer();
    }
  });

  // LDB 51 l.178 : en bateau, le passage de 12 km au pont, 2 sous de cuivre par km.
  it.each([['à pied', (carte: WorldMap) => carte, 0], ['en bateau', enBarge, 12 * 2]] as const)('arrivée %s à un lieu à auberge que nul ne tient, elle y loge dès la minute de son arrivée : la nuit qui suit y est payée et dormie, et tenant, elle y reste (MyEdO/game#6083)', (_, route, passage) => {
    const o = lancerSur(route(sansTenant(carteAAuberge(Y, false), Y)), JEU_D_UN_JOUR);
    const c = poser(o, 'Guilde', 'ga', X, GUILDE);
    const r = rouvertAvec(o, aSous(100), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(ou(r, c), 'arrivée en Y').toBe(Y);
      expect(logementDe(r, 'ga'), 'logé à l’arrivée, la salle commune et le repas de sa première nuit payés').toEqual({ lieu: { lieu: Y, etablissement: AUBERGE_PAYANTE }, bourse: 100 - passage - 8 - 3 });
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre' && f.numero === 2), 'elle tient').toMatchObject([{ vers: null }]);
      expect(logementDe(r, 'ga'), 'la nuit suivante payée, toujours logée').toEqual({ lieu: { lieu: Y, etablissement: AUBERGE_PAYANTE }, bourse: 100 - passage - 2 * (8 + 3) });
    } finally {
      r.partie.fermer();
    }
  });
});

it('l’ordre d’aller par les eaux éprouve l’Aquaphobe de la compagnie : réussi, il est donné ; raté, il se ferme ; à pied, rien (VDM 61 l.21)', () => {
  const ordonne = (route: (carte: WorldMap) => WorldMap, mode: string, de: number) => {
    const o = lancerSur(route(carteDuChemin(12)), JEU_D_UN_JOUR);
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const { catalogue } = o.partie.etat();
    const rangee = catalogue['tables.json'].flatMap((x) => ('entries' in x ? x.entries : [])).find((r) => r.id === 'marque-feu-aquaphobe')!;
    const r = rouvertAvec(o, (h) => {
      const marque = structuredClone(aSous(100)(h));
      applyOps(marque, rangee.ops as never, { idNeuf: idsDeTest, auteurId: null, catalogue, now: 0, label: 'Marque', source: { kind: 'rangee', id: 'marque-feu-aquaphobe' } });
      return marque;
    }, JEU_D_UN_JOUR);
    try {
      const etat = () => r.partie.etat();
      lesDesA(1, de, () => { ordonnerAuSiege(r, c, parXY(Y, undefined, mode)); draineLeTour(r, 20, () => de); });
      return [etat().tourDeCampagne!.ordres[c]?.verbe, refusDOrdonner(etat(), c, parXY(Y, undefined, mode))?.motif];
    } finally {
      r.partie.fermer();
    }
  };
  expect(ordonne((carte) => carte, 'pied', 100)).toEqual(['deplacer', undefined]);
  expect(ordonne(enBarge, BATEAU, 1)).toEqual(['deplacer', undefined]);
  expect(ordonne(enBarge, BATEAU, 100)).toEqual([undefined, 'nEntrePas']);
});

/** La carte de `carteAAuberge`, l'auberge payante en X, agglomération (`taille` 2), la compagnie de départ de la guilde en X
 *  si `depart`. */
const carteDuTravail = (depart: boolean): WorldMap => {
  const carte = carteAAuberge(X, depart);
  return { ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, taille: 2 } : p)) };
};

/** La carte de `carteAAuberge`, l'auberge payante en Y, X agglomération (`taille` 2) sans établissement, la compagnie de
 *  départ de la guilde en X. */
const carteSansAuberge = (): WorldMap => {
  const carte = carteAAuberge(Y, true);
  return { ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, taille: 2 } : p)) };
};

/** La note d'un jour à l'auberge payante : la salle commune et le repas. LDB 66 l.12-16 */
const NOTE_DU_JOUR = 8 + 3;

/** Le jour de jeu de la partie `o`. */
const jourDe = (o: PartieAuGroupe): number => dayIndex(o.partie.etat().gameTime);

/** Les sous de cuivre crédités au membre `id` par les faits d'argent du journal de `o`. */
const revenusAuJournal = (o: PartieAuGroupe, id: string): number[] =>
  o.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === id && e.source?.libelle !== t('pf.richesseDeDepart') ? [e.fait.valeur] : []));

/** Le jeu `j` dont les conquérants n'ont aucun `ordres` : l'IA les tient, sans cible. */
const sansCible = (j: JeuOuvert): JeuOuvert => {
  const { ordres: _ordres, ...sedentaires } = CONQUERANTS;
  return { ...j, profilsDeCompagnie: { ...j.profilsDeCompagnie, conquerants: sedentaires } };
};

/** La Guilde de départ de la partie `o`, et son premier membre. */
const guildeDe = (o: PartieAuGroupe): { c: string; m: string } => {
  const c = garanti(o.partie.etat().compagnies.find((x) => x.label === 'Guilde'), 'Guilde', 'compagnie de départ').id;
  return { c, m: premierMembre(o, c) };
};

describe('nul ne loge chez l’ennemi (MyEdO/game#6364)', () => {
  it.each([
    ['à l’auberge', carteDuTravail(false), { lieu: X, etablissement: AUBERGE_PAYANTE }],
    ['chez l’habitant', { ...carteSansAuberge(), places: carteSansAuberge().places.map(({ compagnies: _c, ...p }) => p) }, { lieu: X }],
  ] as const)('%s d’un lieu de sa faction, elle loge ; la même place tenue par un hostile ne la loge pas, et elle n’y est pas « sans le sou »', (_ou, carte, logement) => {
    for (const [faction, attendu] of [[GUILDE, logement], [LIGUE, undefined]] as const) {
      const o = lancerSur({ ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, tenant: { faction: { id: faction } } } : p)) }, JEU_D_UN_JOUR);
      const r = rouvertAvec({ partie: (poser(o, 'Guilde', 'ga', X, GUILDE), o.partie) }, aSous(0), JEU_D_UN_JOUR);
      try {
        const s = r.partie.etat();
        const c = garanti(s.compagnies.find((x) => x.label === 'Guilde'), 'Guilde', 'compagnie').id;
        expect(logementDuLieu(s, placeById(s.worldMap!, X)!, c), faction).toEqual(attendu);
        expect(sansLeSou(s, c), faction).toBe(attendu !== undefined);
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('entrée chez l’ennemi, elle n’y loge pas avant de l’avoir pris ; le lieu pris la loge, et met dehors la compagnie qu’il logeait', () => {
    const carte = carteAAuberge(Y, false);
    const o = lancerSur({ ...carte, places: carte.places.map((p) => ({ ...p, taille: 2 })) }, jeuResume);
    const guilde = poserSous(o, 'Guilde', ['ga', 'gb', 'gc'], X, GUILDE, 'conquerants');
    const ligue = poser(o, 'Ligue', 'la', Y, LIGUE);
    const r = rouvertAvec(o, aSous(240), jeuResume);
    try {
      resoudreAuSiege(r);
      expect(faitsDuTour(r).some((f) => f.genre === 'prise' && f.lieu.id === Y), 'Y pris').toBe(true);
      const loges = (c: string) => garanti(compagnieParId(r.partie.etat(), c), c, 'compagnie').reserve.filter((m) => !m.heros.dead).map((m) => m.lieu?.noeud);
      expect(new Set(loges(guilde).map((l) => l?.lieu)), 'le vainqueur logé').toEqual(new Set([Y]));
      if (compagnieParId(r.partie.etat(), ligue)) expect(loges(ligue).filter((l) => l !== undefined), 'le vaincu dehors').toEqual([]);
    } finally {
      r.partie.fermer();
    }
  });
});

describe('une compagnie sans le sou s’arrête et travaille (MyEdO/game#5906, LDB 08 l.105-112)', () => {
  it('fauchée en agglomération, sans cible, elle tient et se met au travail à la semaine courante ; sa semaine au travail ne paie aucune nuit, la loge et la crédite de ses Revenus ; la save la rouvre au travail (MyEdO/game#6083)', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    let r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre'), 'sans cible, elle tient').toMatchObject([{ numero: 1, vers: null }]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      const avant = logementDe(r, m).bourse;
      while (jourDe(r) < (S + 1) * J - 1) resoudreAuSiege(r);
      expect(logementDe(r, m), 'la semaine au travail ne paie aucune nuit ni pitance, et loge').toEqual({ lieu: { lieu: X, etablissement: AUBERGE_PAYANTE }, bourse: avant });
      expect(revenusAuJournal(r, m), 'aucun Revenus avant la fin de la semaine').toEqual([]);
      resoudreAuSiege(r);
      const revenus = revenusAuJournal(r, m);
      expect(revenus, 'un Revenus de la semaine').toHaveLength(1);
      expect(revenus[0]).toBeGreaterThan(0);
      expect(logementDe(r, m).bourse, 'crédité à sa bourse').toBe(avant + revenus[0]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'la semaine payée').toEqual({ semaine: S + 1, depuis: { [m]: S } });
      r = rouvertAvec(r, (h) => h, sansCible(JEU_D_UN_JOUR));
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'la save rouverte au travail').toEqual({ semaine: S + 1, depuis: { [m]: S } });
      const save = snapshotSave(r.partie.etat(), '2026-12-04T00:00:00.000Z');
      const compagnies = save.data.compagnies!.map((x) => (x.id === c ? { ...x, travail: { semaine: S + 2, depuis: { [m]: -1 } } } : x));
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies } }), null), 'une semaine de travail de membre négative refusée').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
    }
  });

  it('en agglomération, sans cible, ses bourses couvrant une nuit de logement sans couvrir sa semaine, elle tient sans se mettre au travail', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR), sansCible(JEU_D_UN_JOUR));
    try {
      expect(NOTE_DU_JOUR, 'sa bourse ne couvre pas la semaine').toBeLessThan(J * NOTE_DU_JOUR);
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre'), 'sans cible, elle tient').toMatchObject([{ numero: 1, vers: null }]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('sans le sou mais une cible à conquérir, elle part sans se mettre au travail', () => {
    const o = lancerSur(carteDuTravail(true), JEU_D_UN_JOUR);
    const { c } = guildeDe(o);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(faitsDuTour(r).find((f) => f.genre === 'depart'), 'partie conquérir Y').toMatchObject({ numero: 1, vers: { id: Y } });
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('au travail, une cible à conquérir ne la fait repartir qu’au premier jour de la semaine qui suit sa semaine travaillée, Revenus touchés, sans travail, même sans le sou', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const fauchee = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU_D_UN_JOUR));
    const S = semaineCourante(fauchee.partie.etat());
    resoudreAuSiege(fauchee);
    const r = rouvertAvec(fauchee, (h) => h, JEU_D_UN_JOUR);
    try {
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      const tours: { jour: number; bourse: number; travail: boolean }[] = [];
      for (let n = 0; n < 60 && ou(r, c) === X; n++) {
        tours.push({ jour: jourDe(r), bourse: logementDe(r, m).bourse, travail: compagnieParId(r.partie.etat(), c)?.travail !== undefined });
        resoudreAuSiege(r);
      }
      const depart = tours.length - 1;
      expect(tours[depart].jour, 'elle part au premier jour de la semaine qui suit sa semaine travaillée').toBe((S + 1) * J);
      expect(tours.every((x) => x.travail), 'au travail jusqu’à son départ, retenue malgré sa cible').toBe(true);
      const revenus = revenusAuJournal(r, m);
      expect(revenus, 'les seuls Revenus de sa semaine travaillée : son départ ne touche pas sa bourse (MyEdO/game#7129)').toEqual([expect.any(Number)]);
      expect(revenus[0], 'un gain').toBeGreaterThan(0);
      expect(tours[depart].bourse, 'crédités à sa bourse').toBe(tours[depart - 1].bourse + revenus[0]);
      expect(faitsDuTour(r).find((f) => f.genre === 'depart'), 'partie conquérir Y au tour de la borne, le tour 1 joué fauchée').toMatchObject({ numero: depart + 2, vers: { id: Y } });
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'partie, elle ne travaille plus').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('quatre tours d’une semaine valent quatre fois `joursParSemaine` tours d’un jour : mêmes semaines payées, aucune nuit débitée (MyEdO/game#7009, LDB 08 l.105-112)', () => {
    /** Les tours de `jours` jours chacun joués jusqu'à quatre semaines : les semaines payées depuis la mise au travail, et
     *  les sorties de bourse du membre. */
    const auTravail = (jours: (J: number) => number) => {
      const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
      const { c, m } = guildeDe(o);
      const J = joursParSemaine(o.partie.etat().catalogue);
      const jeuDuTour = sansCible(jeu({ ...REGLAGE, duree: jours(J) * MINUTES_PER_DAY }));
      const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), jeuDuTour);
      try {
        const S = semaineCourante(r.partie.etat());
        for (let n = 0; n < (4 * J) / jours(J); n++) resoudreAuSiege(r);
        const nuits = r.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === m && e.fait.valeur < 0 ? [e.fait.valeur] : []));
        return { semaines: garanti(compagnieParId(r.partie.etat(), c)?.travail, c, 'travail de la guilde').semaine - S, nuits };
      } finally {
        r.partie.fermer();
      }
    };
    const parSemaine = auTravail((J) => J);
    expect(parSemaine, 'quatre semaines payées, aucune nuit débitée').toEqual({ semaines: 4, nuits: [] });
    expect(auTravail(() => 1)).toEqual(parSemaine);
  });

  it('sous un tour de 8 h, la dernière nuit d’une semaine au travail n’est pas débitée après ses Revenus : sa bourse ne bouge que de ses Revenus', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU));
    try {
      const S = semaineCourante(r.partie.etat());
      while (jourDe(r) < (S + 1) * J + 1) resoudreAuSiege(r);
      const variations: { jour: number; minute: number; delta: number }[] = [];
      while (jourDe(r) < (S + 3) * J + 1 && ou(r, c) === X) {
        const avant = logementDe(r, m).bourse;
        resoudreAuSiege(r);
        const delta = logementDe(r, m).bourse - avant;
        if (delta !== 0) variations.push({ jour: jourDe(r) % J, minute: r.partie.etat().gameTime % MINUTES_PER_DAY, delta });
      }
      expect(ou(r, c), 'au travail deux semaines').toBe(X);
      expect(variations.map(({ jour, minute }) => ({ jour, minute })), 'sa bourse ne bouge qu’à minuit du premier jour de chaque semaine').toEqual([{ jour: 0, minute: 0 }, { jour: 0, minute: 0 }]);
      expect(variations.every(({ delta }) => delta > 0), 'de ses Revenus, jamais d’une nuit').toBe(true);
    } finally {
      r.partie.fermer();
    }
  });

  it('la recrue entrée en cours de semaine au travail y travaille dès le tour suivant : logée, sans nuit débitée, elle touche les Revenus de cette semaine (MyEdO/game#6083)', () => {
    const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
    const jeuDu = (periode: number): JeuOuvert => ({ ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode } } });
    const o = lancerSur(carteDuTravail(false), jeuDu(MINUTES_PER_DAY));
    const c = poserSous(o, 'Guilde', ['ga'], X, GUILDE, 'recruteurs');
    const J = joursParSemaine(o.partie.etat().catalogue);
    const S = semaineCourante(o.partie.etat());
    const entree = (S + 1) * J + 3;
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), jeuDu(entree * MINUTES_PER_DAY - o.partie.etat().gameTime));
    try {
      while (effectifDeLaCompagnie(r.partie.etat(), c).length < 2) resoudreAuSiege(r);
      expect(jourDe(r), 'entrée en cours de semaine au travail').toBe(entree);
      const recrue = garanti(effectifDeLaCompagnie(r.partie.etat(), c).find((h) => h.id !== 'ga'), c, 'recrue du pilote').id;
      resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'au tour suivant, elle travaille dès sa semaine d’entrée').toEqual({ ga: S, [recrue]: S + 1 });
      const arrivee = logementDe(r, recrue).bourse;
      while (jourDe(r) < (S + 2) * J - 1) resoudreAuSiege(r);
      expect(logementDe(r, recrue), 'logée sa semaine d’entrée, sans nuit débitée').toEqual({ lieu: { lieu: X, etablissement: AUBERGE_PAYANTE }, bourse: arrivee });
      expect(revenusAuJournal(r, recrue), 'aucun Revenus avant la fin de la semaine').toEqual([]);
      resoudreAuSiege(r);
      const revenus = revenusAuJournal(r, recrue);
      expect(revenus, 'un Revenus de sa semaine d’entrée').toHaveLength(1);
      expect(logementDe(r, recrue).bourse).toBe(arrivee + revenus[0]);
    } finally {
      r.partie.fermer();
    }
  });

  it('à une agglomération sans auberge, elle loge au lieu même ; ses bourses ne couvrant pas un jour de son gîte et de son couvert, elle se met au travail à la semaine courante (LDB 57 l.36, MyEdO/game#6083)', () => {
    const o = lancerSur(carteSansAuberge(), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    expect(reserveDuHeros(o.partie.etat(), m)?.membre.lieu?.noeud, 'logée au lieu à la pose').toEqual({ lieu: X });
    const r = rouvertAvec(o, aSous(0), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      expect(sansLeSou(r.partie.etat(), c), 'sans le sou au lieu habité').toBe(true);
      resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      expect(logementDe(r, m).lieu, 'logée au lieu').toEqual({ lieu: X });
    } finally {
      r.partie.fermer();
    }
  });

  it('à une agglomération sans auberge, ses bourses couvrant son gîte et son couvert, chaque membre en paie chaque jour le coût de son Statut tenu et y mange (LDB 57 l.36, MyEdO/game#6083)', () => {
    const o = lancerSur(carteSansAuberge(), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const r = rouvertAvec(o, aSous(100), sansCible(JEU_D_UN_JOUR));
    try {
      expect(sansLeSou(r.partie.etat(), c), 'sa bourse couvre un jour').toBe(false);
      resoudreAuSiege(r);
      const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
      expect(logementDe(r, m), 'un jour de gîte et de couvert payé, toujours logée').toEqual({ lieu: { lieu: X }, bourse: 100 - coutDUnJour(h) });
      expect(h.hunger?.days ?? 0, 'nourrie').toBe(0);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it.each([['payes', 0, false], [undefined, 1, true]] as const)('hors de toute agglomération, sous un gîte et un couvert « %s » au réglage du tour, ses membres sans provisions finissent le jour à %s jour de faim, payés de leur bourse au coût de leur Statut tenu, et campent : %s (LDB 57 l.36 ; LDB 09 l.552)', (giteEtCouvert, faim, campent) => {
    const jeuDuTour = sansCible(jeu({ ...REGLAGE, duree: MINUTES_PER_DAY, giteEtCouvert }));
    const o = lancerSur(carteAAuberge(Y, true), jeuDuTour);
    const { m } = guildeDe(o);
    const r = rouvertAvec(o, aSous(100), jeuDuTour);
    try {
      resoudreAuSiege(r);
      const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
      expect({ faim: h.hunger?.days ?? 0, ...logementDe(r, m) }).toEqual({ faim, lieu: null, bourse: giteEtCouvert ? 100 - coutDUnJour(h) : 100 });
      expect(r.partie.etat().journal.some((e) => JSON.stringify(e).includes('survie-en-exterieur')), 'un Test de camp').toBe(campent);
    } finally {
      r.partie.fermer();
    }
  });

  it('en agglomération, un membre riche dont la bourse couvre la note de tous et un membre sans le sou : la compagnie se met au travail, chacun y est logé et nourri, personne ne meurt de faim (LDB 08 l.107 ; LDB 66 l.12-16 ; MyEdO/game#7129)', () => {
    const o = lancerSur(carteDuTravail(false), sansCible(JEU_D_UN_JOUR));
    const c = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, 'conquerants');
    const r = rouvertAvec(o, (h) => aSous(h.id === 'ga' ? 100 * NOTE_DU_JOUR : 0)(h), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      expect(sansLeSou(r.partie.etat(), c), 'un membre vivant ne couvre pas sa note').toBe(true);
      for (let i = 0; i < 10; i++) resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'au travail dès la semaine courante, chacun').toEqual({ ga: S, gb: S });
      for (const m of ['ga', 'gb']) {
        const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
        expect({ vivant: !h.dead, faim: h.hunger?.days ?? 0, lieu: logementDe(r, m).lieu }, `${m} logé et nourri`).toEqual({ vivant: true, faim: 0, lieu: { lieu: X, etablissement: AUBERGE_PAYANTE } });
      }
    } finally {
      r.partie.fermer();
    }
  });

  it('au travail, le membre à gages ne prend que ses gages, que lui paie le membre riche, jamais des Revenus (LDB 75 l.5 ; LDB 08 l.105-112 ; MyEdO/game#7129)', () => {
    const { ordres: _ordres, ...aDeux } = RECRUTEURS;
    const jeuADeux: JeuOuvert = { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, conquerants: aDeux } };
    const o = lancerSur(carteDuTravail(false), jeuADeux);
    const c = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, 'conquerants');
    const S = semaineCourante(o.partie.etat());
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, (h) => (h.id === 'ga' ? aSous(100_000)(h) : { ...aSous(0)(h), gages: { payeeJusqua: S } }), jeuADeux);
    try {
      const avant = r.partie.etat().journal.length;
      for (let i = 0; i < 2 * J; i++) {
        resoudreAuSiege(r);
        draineLeTour(r);
      }
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'prémisse : chacun au travail').toEqual({ ga: S, gb: S });
      const faits = faitsDe(r.partie.etat().journal.slice(avant)).filter((f) => f.cible === 'gb' && (f.genre === 'gages' || f.genre === 'argent'));
      const gages = faits.filter((f) => f.genre === 'gages').map((f) => f.valeur);
      expect(gages.length, 'prémisse : ses gages payés chaque semaine').toBeGreaterThan(1);
      expect(faits.filter((f) => f.genre === 'argent').map((f) => f.valeur), 'chaque somme reçue, ses gages seuls').toEqual(gages);
    } finally {
      r.partie.fermer();
    }
  });

  it('la recrue que le pilote engage à une compagnie posée loge aussitôt à l’hébergement de son lieu', () => {
    const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
    const jeuDuRecrutement: JeuOuvert = { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode: MINUTES_PER_DAY } } };
    const o = lancerSur(carteDuTravail(false), jeuDuRecrutement);
    const c = poserSous(o, 'Guilde', ['ga'], X, GUILDE, 'recruteurs');
    const r = rouvertAvec(o, (h) => withBourseMoney({ ...h, movement: 4 }, { gold: 5, silver: 0, brass: 0 }, idsDeTest), jeuDuRecrutement);
    try {
      resoudreAuSiege(r);
      const recrue = garanti(effectifDeLaCompagnie(r.partie.etat(), c).find((h) => h.id !== 'ga'), c, 'recrue du pilote');
      const { membre } = garanti(reserveDuHeros(r.partie.etat(), recrue.id), recrue.id, 'recrue');
      expect([membre.lieu, ...membre.sejoursPasses ?? []].map((l) => l?.noeud), 'logée à l’auberge du lieu').toContainEqual({ lieu: X, etablissement: AUBERGE_PAYANTE });
    } finally {
      r.partie.fermer();
    }
  });
});
