/** La tranche jouée par un joueur, à l'hôte texte : un pilleur de tombes débarqué à la Playa dit son Ambition à Sigrun, part du
 *  Naufragé avec Berta et Otto Klug, fouille Pahuax avec eux, rentre, prend à la Palissade le contrat né de l'expédition, et
 *  lit à son carnet l'étape franchie. Le fichier de la partie, un geste par ligne, se rejoue au même monde. La graine est la
 *  première où l'expédition revient avec lui : tout lot qui ajoute un jet au monde décale les dés d'une graine fixe
 *  (MyEdO/game#7188). MyEdO/game#7024 ; MyEdO/game#7230 ; MyEdO/game#7939 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { fermerLesFenetres } from '../../../hotes/texte/hote.testkit';
import {
  empreinte,
  fermerLaPartie,
  jouerUnGeste,
  ligneDuFichier,
  lireLeFichier,
  nouvelEnteteDuFichier,
  rejouer,
  type PartieRejouee,
} from '../../../hotes/texte/partieTexte';
import {
  brouillonDeLaPartie,
  carnetEnVue,
  carriereSousLEdition,
  especesOffertes,
  humanizeRefus,
  idDeLieuSchema,
  paquetDuJeu,
  poursuitesEnVue,
  refusDuSiege,
  siteEnVue,
  withCareer,
  withSpecies,
} from '../../../src/noyau';
import { BANDAGES } from '../../../src/engine/healing';
import { placeDuHeros, positionDuGroupe } from '../../../src/noyau/compagnies';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import { cheminVers } from '../../../src/noyau/tourDeCampagne/conduite';
import { engagementDuPersonnage } from '../../../src/noyau/creation/engagement';
import { griefsDuMonde } from '../../../src/noyau/griefs';
import { catalogueDeLaPartie } from '../../../src/hote/contenu';
import { enScene } from '../../../src/hote/enScene';
import { RATION } from './skeggi.testkit';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { contenu, partie } from '../skeggi';

const [campagne] = contenu.campagnes;
const PAQUET = paquetDuJeu(campagne);
const CATALOGUE = catalogueDeLaPartie(contenu.scenarios);
const [PLAYA, TOUR, STOCKADE, NAUFRAGE, PAHUAX] = ['playa', 'tour-d-eriksson', 'stockade', 'cast-away', 'pahuax'];
/** Qui part avec lui, au Naufragé. */
const EXPEDITION = PAQUET.scenes.find((x) => x.id === 'skeggi-cast-away')!.entities.filter((e) => ['otto', 'berta'].includes(e.id));
/** Le contrat que la prise faite à la cité-temple ouvre à la Palissade. */
const CONTRAT = 'garde';
const AMBITION = { id: 'percer-le-secret', etape: 'percer-le-secret-site-atteint', reponse: 'r3' };
/** À qui il la dit. */
const SIGRUN = 'sigrun';
/** Ce qu'il emporte : de quoi manger, s'abriter et se faire panser jusqu'au retour. */
const PAQUETAGE = [[RATION, 72], ['tente', 1], [BANDAGES, 6], ['cataplasme-de-guerison', 3]].map(([id, n]) => ({ ref: { id }, n }));
/** Ses règles : le voyage sans Étapes, dont les hasards ont leurs suites et tuent un voyageur seul à presque toute graine. */
const REGLES = { 'voyage-etapes': false };
/** La première graine essayée, les graines essayées au plus, les tours d'une marche au plus et les tours de fouille au plus. */
const PREMIERE = 8;
const GRAINES = 10;
const TOURS = 16;
const FOUILLES = 4;

/** Le brouillon d'un pilleur de tombes de la partie à la graine `graine`, sous son édition et d'une espèce qui l'offre, levé d'une partie à part. */
function brouillonDuPilleur(graine: number) {
  const x = ouvrirAuDepartRetenu(partie)(graine);
  try {
    const cat = x.partie.etat().catalogue;
    const depart = brouillonDeLaPartie(graine, 0, cat);
    const carriere = carriereSousLEdition('pilleur-de-tombes' as never, cat)!;
    const espece = especesOffertes(depart, cat).find((e) => careersForSpecies(e, false, cat).some((c) => c.id === carriere))!;
    const d = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), carriere), 'presentation');
    if ('refus' in d) throw new Error(humanizeRefus(d.refus, cat));
    return d;
  } finally {
    x.partie.fermer();
  }
}

/** La partie jouée à la graine `graine` par le pilleur `brouillon` ; lève quand l'expédition ne le ramène pas. */
function jouerLaTranche(graine: number, brouillon: ReturnType<typeof brouillonDuPilleur>): { r: PartieRejouee; h: string } {
  const r = rejouer(CATALOGUE, contenu.campagnes, contenu, nouvelEnteteDuFichier(CATALOGUE, contenu.campagnes, { campagne: campagne.id, graine, cadence: 'auto', regles: REGLES }), []);
  const etat = () => r.partie.etat();
  let pilleur: string | undefined;
  const jouer = (type: string, ...args: unknown[]) => {
    jouerUnGeste(r, { type, args });
    fermerLesFenetres(r);
    if (pilleur !== undefined && placeDuHeros(etat(), pilleur)?.heros.dead) throw new Error('le pilleur est mort');
  };
  const lieu = () => positionDuGroupe(etat())?.lieu;
  /** Les gestes ouverts, chaque fouille par le mieux placé des siens. */
  const ouverts = (fouilles: ReturnType<typeof poursuitesEnVue>) => fouilles.flatMap((f) => [...f.gestes].sort((a, b) => (b.test?.chances ?? 0) - (a.test?.chances ?? 0)))
    .filter(({ geste, refus }) => !refus && !refusDuSiege(etat(), { type: geste.verbe, args: geste.args }));
  /** Un des siens porte un objet pris à la cité-temple : le contrat que la prise ouvre tient tant qu'il le garde. */
  const butin = () => griefsDuMonde(etat()).some((g) => etat().party.some((m) => m.id === g.porteur));
  /** Le groupe entre au site et y fouille jusqu'à sa prise. */
  const fouiller = () => {
    jouer('entrerAuSite');
    for (;;) {
      const [suite] = ouverts([...poursuitesEnVue(etat()), ...(butin() ? [] : siteEnVue(etat())?.fouilles ?? [])]);
      if (!suite) break;
      jouer(suite.geste.verbe, ...suite.geste.args);
    }
    jouer('quitterLeSite');
  };
  const tour = () => {
    if (lieu() && !etat().lieuOuvert) jouerUnGeste(r, { type: 'ouvrirLeLieu', args: [] });
    jouer('resoudreLeTour');
  };
  const allerA = (vers: string) => {
    const { compagnieDuGroupe } = etat();
    for (const { route, vers: pas, mode } of cheminVers(etat(), compagnieDuGroupe, lieu()!, idDeLieuSchema.parse(vers), undefined)) {
      jouer('ordonner', compagnieDuGroupe, { verbe: 'deplacer', route: route.id, vers: { lieu: pas }, mode });
      for (let n = 0; n < TOURS && lieu() !== pas; n++) tour();
    }
    expect(lieu()).toBe(vers);
  };
  /** Il aborde Sigrun au pied de la tour et lui dit ce qu'il est venu faire. */
  const direSonAmbition = () => {
    const { jeu } = enScene(etat())!.porteurs.find((p) => p.id === SIGRUN)! as { jeu: { type: string; args: unknown[] } };
    jouer(jeu.type, ...jeu.args);
    jouer('fenetreChoisir', 'dialogue', 'reponse', AMBITION.reponse);
  };
  const contrat = () => contratsOuverts(etat(), idDeLieuSchema.parse(STOCKADE)).find(({ offre }) => offre.id === CONTRAT);
  try {
    jouer('recruterLeHeros', { brouillon, initialisation: { designations: [], dotations: PAQUETAGE } });
    const h = etat().party[0].id;
    pilleur = h;
    expect(lieu(), 'débarqué à la Playa').toBe(PLAYA);
    allerA(TOUR);
    direSonAmbition();
    allerA(NAUFRAGE);
    for (const personne of EXPEDITION) jouer('recruterLeHeros', engagementDuPersonnage(personne, etat().catalogue));
    allerA(PAHUAX);
    for (let n = 0; n < FOUILLES && !butin(); n++) {
      if (n) tour();
      fouiller();
    }
    if (!butin()) throw new Error('aucun butin de l’expédition');
    allerA(STOCKADE);
    const offert = contrat();
    if (!offert) throw new Error('le contrat né de l’expédition s’est refermé');
    jouer('prendreLOffre', offert.etablissement.id, offert.offre.id, etat().compagnieDuGroupe);
    return { r, h };
  } catch (cause) {
    fermerLaPartie(r);
    throw cause;
  }
}

/** La première partie, de la graine `PREMIERE` en montant, où l'expédition ramène le pilleur. MyEdO/game#7188 */
function laTrancheJouee() {
  let cause: unknown;
  for (let graine = PREMIERE; graine < PREMIERE + GRAINES; graine++) {
    try { return jouerLaTranche(graine, brouillonDuPilleur(graine)); } catch (e) { cause = e; }
  }
  throw new Error(`Aucune des ${GRAINES} graines ne ramène le pilleur.`, { cause });
}

describe('la tranche jouée par un joueur (MyEdO/game#7024)', () => {
  it('le pilleur débarque, part avec Berta et Otto Klug, fouille Pahuax, rentre et prend le contrat né de l’expédition : son carnet dit l’étape franchie ; le fichier se rejoue au même monde', () => {
    const { r, h } = laTrancheJouee();
    try {
      const { objectifs } = carnetEnVue(r.partie.etat());
      const ambition = objectifs.find((o) => o.nature === 'ambition' && o.ambition.id === AMBITION.id);
      expect(ambition, 'l’Ambition du pilleur au carnet').toMatchObject({ porteur: { id: h }, etapes: expect.arrayContaining([expect.objectContaining({ etape: expect.objectContaining({ id: AMBITION.etape }), franchie: true })]) });
      expect(objectifs.some((o) => o.nature === 'objectif' && o.poseur), 'le contrat au carnet').toBe(true);

      const texte = [r.entete, ...r.gestes].map(ligneDuFichier).join('');
      const { entete, gestes } = lireLeFichier(CATALOGUE, contenu.campagnes, texte);
      const rejouee = rejouer(CATALOGUE, contenu.campagnes, contenu, entete, gestes);
      try {
        expect([empreinte(rejouee.partie.etat()), rejouee.journal]).toEqual([empreinte(r.partie.etat()), r.journal]);
      } finally {
        fermerLaPartie(rejouee);
      }
    } finally {
      fermerLaPartie(r);
    }
  }, 600_000);
});
