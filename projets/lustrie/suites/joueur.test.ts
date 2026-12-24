/** La tranche jouée par un joueur, à l'hôte texte : un garde débarqué à la Playa choisit son Ambition, part aux gages des
 *  Défricheurs, visite Pahuax avec eux, rentre, prend au Stockade le contrat né de l'expédition, et lit à son carnet l'étape
 *  franchie. Le fichier de la partie, un geste par ligne, se rejoue au même monde. La graine est la première où
 *  l'expédition revient avec lui : tout lot qui ajoute un jet au monde décale les dés d'une graine fixe (MyEdO/game#7188).
 *  MyEdO/game#7024 ; MyEdO/game#7230 */
import { describe, expect, it } from 'vitest';
import { fermerLesFenetres } from '../../../hotes/texte/hote.testkit';
import { RENDRE_LA_VISITE } from '../../../hotes/texte/outils';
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
  careersForSpecies,
  carnetEnVue,
  carriereSousLEdition,
  especesOffertes,
  humanizeRefus,
  idDeLieuSchema,
  poursuitesEnVue,
  refusDuSiege,
  siteEnVue,
  withCareer,
  withSpecies,
} from '../../../src/noyau';
import { COND, pionsPortes } from '../../../src/engine/conditions';
import { BANDAGES } from '../../../src/engine/healing';
import { compagnieParId, effectifDeLaCompagnie, membresDebout, placeDuHeros, positionDuGroupe } from '../../../src/noyau/compagnies';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import { cheminVers } from '../../../src/noyau/tourDeCampagne';
import { placesOffertes } from '../../../src/noyau/creation/engagement';
import { catalogueDeLaPartie } from '../../../src/hote/contenu';
import type { Geste } from '../../../src/hote/geste';
import { RATION } from '../colons';
import { contenu, partie } from '../skeggi';

const [campagne] = contenu.campagnes;
const CATALOGUE = catalogueDeLaPartie(contenu.scenarios);
const [PLAYA, STOCKADE, PAHUAX] = ['playa', 'stockade', 'pahuax'];
const EMPLOYEUR = 'defricheurs-du-cap';
/** Le contrat que la prise faite à la cité-temple ouvre au Stockade. */
const CONTRAT = 'garde';
/** L'espèce du garde, la plus discrète des siennes : une cité-temple gardée se fouille à couvert (Lustria 84 l.50). */
const ESPECE = 'elfes-sylvains';
const AMBITION = { id: 'tresor-de-pahuax', etape: 'site-atteint' };
/** Ce qu'il emporte : de quoi manger, s'abriter et se faire panser jusqu'au retour. */
const PAQUETAGE = [[RATION, 12], ['tente', 1], [BANDAGES, 6], ['cataplasme-de-guerison', 3]].map(([id, n]) => ({ ref: { id }, n }));
/** Ses règles : le voyage sans Étapes, dont les hasards ont leurs suites et tuent un voyageur seul à presque toute graine. */
const REGLES = { 'voyage-etapes': false };
/** La première graine essayée, les graines essayées au plus, et les tours d'une expédition au plus. */
const PREMIERE = 3;
const GRAINES = 10;
const TOURS = 16;
/** Les expéditions qu'il suit au plus, et l'Exténuation où il rentre : une défense manquée en coûte un pion et un jour. */
const EXPEDITIONS = 6;
const EXTENUATION = 3;

/** Le brouillon d'un garde de la partie, sous son édition et de l'espèce `ESPECE`, levé d'une partie à part. */
function brouillonDuGarde() {
  const x = partie.ouvrir(1);
  try {
    const cat = x.partie.etat().catalogue;
    const depart = brouillonDeLaPartie(7, 0, cat);
    const carriere = carriereSousLEdition('garde' as never, cat)!;
    const espece = especesOffertes(depart, cat).find((e) => e.id === ESPECE && careersForSpecies(e, false, cat).some((c) => c.id === carriere))!;
    const d = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), carriere), 'presentation');
    if ('refus' in d) throw new Error(humanizeRefus(d.refus, cat));
    return d;
  } finally {
    x.partie.fermer();
  }
}

/** La partie jouée à la graine `graine` par le garde `brouillon` ; lève quand l'expédition ne le ramène pas. */
function jouerLaTranche(graine: number, brouillon: ReturnType<typeof brouillonDuGarde>): { r: PartieRejouee; h: string } {
  const r = rejouer(CATALOGUE, contenu.campagnes, contenu, nouvelEnteteDuFichier(CATALOGUE, contenu.campagnes, { campagne: campagne.id, graine, cadence: 'auto', regles: REGLES }), []);
  const etat = () => r.partie.etat();
  let garde: string | undefined;
  const jouer = (type: string, ...args: unknown[]) => {
    jouerUnGeste(r, { type, args });
    fermerLesFenetres(r);
    if (garde !== undefined && placeDuHeros(etat(), garde)?.heros.dead) throw new Error('le garde est mort');
  };
  const tour = () => {
    const { compagnieDuGroupe, lieuOuvert } = etat();
    if (positionDuGroupe(etat())?.lieu && !lieuOuvert && effectifDeLaCompagnie(etat(), compagnieDuGroupe).some((h) => !h.dead)) jouerUnGeste(r, { type: 'ouvrirLeLieu', args: [] });
    jouer('resoudreLeTour');
  };
  const contrat = () => contratsOuverts(etat(), idDeLieuSchema.parse(STOCKADE)).find(({ offre }) => offre.id === CONTRAT);
  const allerA = (vers: string) => {
    const { compagnieDuGroupe } = etat();
    for (const { route, vers: pas, mode } of cheminVers(etat(), compagnieDuGroupe, positionDuGroupe(etat())!.lieu, idDeLieuSchema.parse(vers), undefined)) {
      jouer('ordonner', compagnieDuGroupe, { verbe: 'deplacer', route: route.id, vers: { lieu: pas }, mode });
      tour();
    }
    expect(positionDuGroupe(etat())!.lieu).toBe(vers);
  };
  try {
    jouer('recruterLeHeros', { brouillon, initialisation: { designations: [], dotations: PAQUETAGE } });
    const h = etat().party[0].id;
    garde = h;
    expect(positionDuGroupe(etat())!.lieu, 'débarqué à la Playa').toBe(PLAYA);
    jouer('fixerLAmbition', AMBITION.id, h);
    jouer('mettreEnReserve', h);
    const { engagement } = placesOffertes(etat()).find((p) => p.id === h && compagnieParId(etat(), p.engagement.args[1])?.faction === EMPLOYEUR)!;
    jouerUnGeste(r, engagement as unknown as Geste);
    const [, employeur] = engagement.args;

    const ouverts = (fouilles: ReturnType<typeof poursuitesEnVue>) => fouilles.flatMap((f) => f.gestes)
      .filter(({ geste, refus }) => !refus && !refusDuSiege(etat(), { type: geste.verbe, args: geste.args }));
    const fouillesDuGarde = () => (contrat() || pionsPortes(placeDuHeros(etat(), h)!.heros, COND.extenue) >= EXTENUATION ? [] : siteEnVue(etat())?.fouilles ?? []);
    for (let visites = 0, aPahuax = false; !aPahuax || !contrat(); visites++) {
      if (visites === EXPEDITIONS) throw new Error('aucun contrat né de l’expédition');
      for (let n = 0; n < TOURS && !r.affaire; n++) tour();
      if (!r.affaire || !('visite' in r.affaire)) throw new Error('aucune visite');
      const ici = r.affaire.visite === PAHUAX;
      aPahuax ||= ici;
      jouer('entrerAuSite');
      for (;;) {
        const [suite] = ouverts([...poursuitesEnVue(etat()), ...(ici ? fouillesDuGarde() : [])]);
        if (!suite) break;
        jouer(suite.geste.verbe, ...suite.geste.args);
      }
      jouer('quitterLeSite');
      jouer(RENDRE_LA_VISITE);
    }
    for (let n = 0; n < TOURS && compagnieParId(etat(), employeur)?.position?.lieu !== PLAYA; n++) tour();
    jouer('changerDeCompagnie', h, etat().compagnieDuGroupe);
    for (let n = 0; n < TOURS && !membresDebout(etat(), etat().compagnieDuGroupe).length; n++) tour();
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

/** La première partie, de la graine `PREMIERE` en montant, où l'expédition ramène le garde. MyEdO/game#7188 */
function laTrancheJouee() {
  const brouillon = brouillonDuGarde();
  let cause: unknown;
  for (let graine = PREMIERE; graine < PREMIERE + GRAINES; graine++) {
    try { return jouerLaTranche(graine, brouillon); } catch (e) { cause = e; }
  }
  throw new Error(`Aucune des ${GRAINES} graines ne ramène le garde.`, { cause });
}

describe('la tranche jouée par un joueur (MyEdO/game#7024)', () => {
  it('le garde débarque, part avec les Défricheurs, visite Pahuax, rentre et prend le contrat né de l’expédition : son carnet dit l’étape franchie ; le fichier se rejoue au même monde', () => {
    const { r, h } = laTrancheJouee();
    try {
      const { objectifs } = carnetEnVue(r.partie.etat());
      const ambition = objectifs.find((o) => o.nature === 'ambition' && o.ambition.id === AMBITION.id);
      expect(ambition, 'l’Ambition du garde au carnet').toMatchObject({ porteur: { id: h }, etapes: expect.arrayContaining([expect.objectContaining({ etape: expect.objectContaining({ id: AMBITION.etape }), franchie: true })]) });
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
