/** Les quatre postes du premier départ en Lustrie. MyEdO/game#4947, #6497, #6507. */
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import {
  brouillonDeLaPartie, buildHero, carriereSousLEdition, carrieresOffertes, domainesEnVue, equiperDuPlan, especesOffertes, fabriqueLocale, lieuDuGroupe,
  makeRNG, rangeesDuTirageDEspece, refusDeRenvoyer, remettreEtPorter, withCareer, withSpecies,
  type Catalogue, type Combatant, type DotationResolue, type FabriqueDId, type Id, type Partie, type RNG, humanizeRefus,
} from '../../src/noyau';
import { COLONIE, RELAIS_DU_COMPTOIR } from './cote';

type Poste = 'front' | 'tireur' | 'soigneur' | 'eclaireur';
export const POSTES: readonly Poste[] = ['front', 'tireur', 'soigneur', 'eclaireur'];

/** Sélection du relais de départ, une colonne par origine du livre. Les poids sont le nombre de faces du d100
 *  affectées à la carrière dans la colonne, sans les autres carrières du livre. Lustria 82 l.39-114.
 *  Les cinq races de la table du jeu et les Nordiques se lisent sur les références du catalogue composé. */
export const COLONNES = ['humain', 'norse', 'nain', 'halfling', 'haut-elfe', 'elfe-sylvain'] as const;
type Colonne = (typeof COLONNES)[number];
type Carriere = { id: Id<'career'>; complement?: readonly DotationResolue[]; poids: Readonly<Partial<Record<Colonne, number>>> };
export const RELAIS: Record<Poste, readonly Carriere[]> = {
  front: [
    { id: 'garde', poids: { humain: 1, nain: 2, halfling: 1, 'haut-elfe': 2, 'elfe-sylvain': 2 } },
    { id: 'soldat', complement: [{ ref: { id: 'bouclier-targe' } }], poids: { humain: 4, norse: 8, nain: 3, halfling: 3, 'haut-elfe': 3, 'elfe-sylvain': 5 } },
    { id: 'tueur', poids: { nain: 5 } },
  ],
  tireur: [
    { id: 'chasseur', poids: { humain: 2, norse: 4, nain: 2, halfling: 2, 'haut-elfe': 3, 'elfe-sylvain': 9 } },
    { id: 'chasseur-de-primes', complement: [{ ref: { id: 'arbalete' } }, { ref: { id: 'carreau' }, n: 12 }], poids: { humain: 1, nain: 3, halfling: 1, 'haut-elfe': 2, 'elfe-sylvain': 2 } },
  ],
  soigneur: [
    { id: 'medecin', poids: { humain: 1, nain: 1, halfling: 2, 'haut-elfe': 2 } },
    { id: 'herboriste', poids: { humain: 1, norse: 3, halfling: 3, 'haut-elfe': 2, 'elfe-sylvain': 6 } },
    { id: 'nonne', poids: { humain: 1, norse: 1 } },
  ],
  eclaireur: [
    { id: 'eclaireur', poids: { humain: 1, norse: 3, nain: 1, halfling: 1, 'haut-elfe': 6, 'elfe-sylvain': 11 } },
    { id: 'voleur', poids: { humain: 2, norse: 4, nain: 2, halfling: 4 } },
    { id: 'ratier', poids: { humain: 2, norse: 1, nain: 1, halfling: 3 } },
  ],
};

/** Chaque poste conserve la distribution des races du noyau parmi celles qu'il admet, puis les proportions de
 *  sa colonne de Lustria. Un changement de livre ne peut pas offrir une carrière interdite à cette espèce. */
function tirer<T extends { poids: number }>(choix: T[], rng: RNG): T {
  let jet = rng.int(1, choix.reduce((n, c) => n + c.poids, 0));
  for (const c of choix) {
    jet -= c.poids;
    if (jet <= 0) return c;
  }
  throw new Error('Aucune recrue disponible pour ce poste en Lustrie.');
}

function candidat(partie: Pick<Partie, 'leverLeBrouillon'>, cat: Catalogue, graine: number, rang: number, poste: Poste, tirage?: RNG) {
  const depart = brouillonDeLaPartie(graine, rang, cat);
  const rng = tirage ?? makeRNG(depart.seed);
  const especes = especesOffertes(depart, cat);
  const origines = rangeesDuTirageDEspece(depart, cat).flatMap(({ min, max, ids }) => {
    const espece = especes.find((sp) => sp.id === ids[0]);
    if (!espece) return [];
    const colonne = COLONNES.find((c) => c === espece.refCareer?.id) ?? COLONNES.find((c) => c === espece.refChar.id);
    const offertes = carrieresOffertes(withSpecies(depart, espece.id), cat);
    const carrieres = RELAIS[poste].flatMap(({ id, poids, complement }) => {
      const faces = colonne && poids[colonne];
      const sousLEdition = carriereSousLEdition(id, cat);
      return faces && sousLEdition && offertes.some((c) => c.id === sousLEdition) ? [{ id: sousLEdition, poids: faces, complement }] : [];
    });
    return carrieres.length ? [{ espece, carrieres, poids: max - min + 1 }] : [];
  });
  const { espece, carrieres } = tirer(origines, rng);
  const { id: carriere, complement = [] } = tirer(carrieres, rng);
  const d = partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id, cat), carriere), 'presentation');
  if ('refus' in d) throw new Error(`${carriere} en Lustrie : ${humanizeRefus(d.refus, cat)}`);
  // Valeurs d'adaptation : la targe du Soldat, l'arbalète de départ du Chasseur de primes (#4947)
  // et quatre rations pour l'expédition, en plus de la dotation de création et des pièces manquantes du plan.
  const ids = fabriqueLocale('apercu-colon');
  const apercu = buildHero(d, ids, undefined, cat);
  const dotations: DotationResolue[] = [{ ref: { id: RATION }, n: 4 }, ...complement.filter(({ ref }) =>
    !apercu.items?.some((i) => i.trappingId === ref.id))];
  dotations.push(...equiperDuPlan(remettreEtPorter(apercu, dotations, ids, cat), ids, cat).remise);
  return { brouillon: d, initialisation: { designations: [], dotations } };
}

export function colons(partie: Pick<Partie, 'leverLeBrouillon'>, idNeuf: FabriqueDId, cat: Catalogue, graine: number): Combatant[] {
  const rng = makeRNG(graine);
  return POSTES.map((poste, rang) => {
    const { brouillon, initialisation } = candidat(partie, cat, graine, rang, poste, rng);
    return remettreEtPorter(buildHero(brouillon, idNeuf, undefined, cat), initialisation.dotations, idNeuf, cat);
  });
}

export const METIERS: Record<Poste, string> = {
  front: 'Ligne de front', tireur: 'Tireur', soigneur: 'Soigneur', eclaireur: 'Éclaireur',
};

/** Seule une place libre ou un héros mort autorise un remplacement au relais. Un mort cède sa place
 *  au nouveau héros par le geste de succession du noyau, sans supprimer sa bourse. MyEdO/game#6507 */
export function recrues(o: PartieDeLHote) {
  const s = o.partie.etat();
  const lieu = lieuDuGroupe(s);
  if (lieu?.id !== COLONIE || s.interlude || s.travelPlan || s.battle || s.party.filter((h) => !h.dead).length >= s.tailleDuGroupe) return [];
  const sortant = s.party.find((h) => h.dead);
  const sorte: string = RELAIS_DU_COMPTOIR;
  const bati = lieu.services?.find((x) => x.kind.id === sorte);
  const relais = bati && domainesEnVue(s).find((d) => d.ici)?.etablissements.find((e) => e.id === bati.id);
  // Adaptation de #4947 (la mort ne termine pas la partie). Après une déroute totale,
  // une seule recrue peut prendre la relève au comptoir même sans relais en fonction.
  const secours = s.party.every((h) => h.dead);
  const indisponible = !relais ? 'Bâtissez un relais pour recruter.' : relais.vacant ? 'Le relais est vacant.'
    : humanizeRefus(relais.refus, s.catalogue);
  const refus = (secours ? null : indisponible) ?? (sortant ? humanizeRefus(refusDeRenvoyer(s, sortant.id), s.catalogue) : null);
  return POSTES.map((poste) => ({
    id: 'recruter/' + poste, titre: 'Recruter · ' + METIERS[poste], refus,
    jouer: () => {
      // Le rang du futur id est sauvé. Consulter les offres ou recharger ne relance aucun dé.
      const choix = candidat(o.partie, s.catalogue, s.suiteDesBrouillons.graine, s.prochainId, poste);
      return sortant ? { type: NOM_DE_VERBE.remplacerLeHeros, args: [sortant.id, choix] }
        : { type: NOM_DE_VERBE.recruterLeHeros, args: [choix] };
    },
  }));
}

export const RATION = 'ration';
