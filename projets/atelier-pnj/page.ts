/** Configuration de l'Atelier des PNJ. Les gestes modifient l'entité par la façade (`atelier.ts`).
 *  Le noyau fournit la fiche du personnage ou ses fautes. Le projet garde les PNJ, les rencontres
 *  et leur scène, et fournit à l'hôte les données de saisie, d'impression et de placement.
 *  MyEdO/game#5705, MyEdO/game#5706, MyEdO/game#5814, MyEdO/game#5817, MyEdO/game#6541, MyEdO/game#6549 */
import { pageDAtelier, type ProjetDAtelier } from '../../hotes/pions/pageDAtelier';
import { newDraft } from '../../src/noyau';
import { memeJsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { aidesDeCreation, auNomFixe, fautesDuPersonnage, partieDeCreation, personnageDuProfil, profilsDuBestiaire, catalogue } from './atelier';
import { DESCRIPTIONS_D_OFFICE, LONGUEURS, SORTES_DE_DESCRIPTIONS, SANS_COMPLEMENT, sortesDecrites } from '../../src/hote/ficheDePnj';
import { arbreDesPnj, cleDAide } from './listes';
import { aLIdentiteDe, chargerLePnjEnCours, chargerMesPnj, garderLePnjEnCours, texteDeMesPnj } from './mesPnj';
import { garderLesCreations, lireLesCreations } from './creationsLaissees';
import { gestesDesRencontres } from './gestesDesRencontres';
import { type Onglet, saisie } from './page/saisie';
import { type Etat, type Atelier, presenter, ouvrir, rangOuvert, aUnIdLibre, nomDe, brouillonSuivi } from './page/tenue';
import { enregistrer, vises, courant, garderLaCreation, importer, reprendre, selection } from './page/garde';
import { pnjDe } from './page/tirage';
import {
  ficheEnSceneDe,
  encadreDe,
  ficheDeLaListe,
  personnagesMontres,
  SEUIL_DU_FILTRE,
  rencontre,
  exporter,
  exporterPourFoundry,
} from './page/fiches';
import { jouer } from './page/gestes';

const ONGLETS: [Onglet, string][] = [['identite', 'Identité'], ['caracteristiques', 'Caractéristiques'], ['talents', 'Talents et traits'], ['equipement', 'Possessions'], ['magie', 'Magie'], ['origine', 'Origine']];

/** Le projet de l'atelier, chaque graine tirée par `tirerUneGraine`. */
export function projetDeLAtelier(tirerUneGraine: () => number): ProjetDAtelier {
  const premier = profilsDuBestiaire()[0].id;
  const offreDePnj = arbreDesPnj();
  const lu = chargerMesPnj();
  const etat: Etat = {
    premier, tirerUneGraine, vu: texteDeMesPnj(), ecartes: lu.ecartes,
    ouvert: false, ent: personnageDuProfil(premier, 'pnj-0'), mode: 'profil', profil: premier, ignorer: false, tirage: 0,
    notes: '', sousTitre: '', apparence: '', description: '', apparenceDansLEncadre: false, notesDansLEncadre: false, bourseDansLEncadre: false,
    descriptions: DESCRIPTIONS_D_OFFICE, mes: lu.pnj, rencontres: lu.rencontres, recherche: '', troupe: { nombre: 5, nomsDifferents: true, varies: true }, bilans: new Map(), aLaMain: { groupe: true, ennemis: false },
    message: '', aide: cleDAide(aidesDeCreation()[0]), niveauDAide: 1,
  };

  const e: Atelier = Object.assign(etat, { pageDesRencontres: gestesDesRencontres(etat, {
    tirerUneGraine, enregistrer: () => enregistrer(e), vises: (choisies) => vises(e, choisies), offre: offreDePnj, neuf: (cle) => pnjDe(e, cle).ent,
    mien: (p) => ({ cle: p.entite.id, nom: presenter(p).nom, precision: presenter(p).sousTitre }),
    membre: (entite) => ({ ...presenter({ entite }), lire: (objet) => ficheEnSceneDe({ entite }, objet) }),
  }) });

  const { pnj: enCours, ne, refus: ditDuPnjEnCours } = chargerLePnjEnCours();
  e.message = [...new Set([...lu.refus, ...ditDuPnjEnCours])].join('\n');
  if (enCours) {
    ouvrir(e, enCours);
    e.ne = ne ?? enCours;
    const garde = e.mes[rangOuvert(e)];
    if (garde && !memeJsonCanonique(garde, { ...enCours, entite: auNomFixe(enCours.entite) })) aUnIdLibre(e);
  }

  return {
    pageDesRencontres: e.pageDesRencontres,
    onglets: ONGLETS,
    donnees() {
      const p = courant(e);
      return {
        personnages: e.mes.length, rencontres: e.rencontres.length, message: e.message,
        fiche: e.ouvert ? {
          ...presenter(p), neuve: rangOuvert(e) < 0, duHasard: !!e.cadenas, modifiee: !!e.avant && !memeJsonCanonique(e.avant, p), lire: (objet) => ficheEnSceneDe(p, objet),
        } : undefined,
      };
    },
    options() {
      const encadre = encadreDe(courant(e));
      const decrites = 'fautes' in encadre ? [] : sortesDecrites(encadre.fiche, encadre.complements ?? SANS_COMPLEMENT);
      return {
        apparence: e.apparence ? e.apparenceDansLEncadre : undefined, notes: e.notes ? e.notesDansLEncadre : undefined, bourse: e.bourseDansLEncadre,
        longueur: e.descriptions.longueur, longueurs: LONGUEURS,
        sortes: SORTES_DE_DESCRIPTIONS.flatMap(([k, n]) => (decrites.includes(k) ? [[k, n, e.descriptions.sortes.includes(k)]] : [])),
      };
    },
    saisie: (onglet, reserves) => saisie(e, onglet, reserves), saisir: (a, saisie) => jouer(e, a, saisie),
    memoriser() {
      const p = e.ouvert ? e.mes[rangOuvert(e)] ?? courant(e) : undefined;
      if (!p || !fautesDuPersonnage(p.entite).length) garderLePnjEnCours(p, rangOuvert(e) < 0 ? e.ne : undefined);
    },
    message: (texte) => { e.message = texte; },
    fiche: ficheDeLaListe,
    personnages: () => ({
      offre: offreDePnj, total: e.mes.length,
      neuf: e.ouvert && rangOuvert(e) < 0 ? presenter(courant(e)) : undefined,
      lignes: personnagesMontres(e), choisis: e.choisis?.size,
      recherche: e.mes.length < SEUIL_DU_FILTRE ? undefined : e.recherche,
    }),
    aSupprimer: (choisies) => vises(e, choisies).map((p) => nomDe(p.entite)),
    troupe: () => e.troupe,
    creation(sorte) {
      const graine = tirerUneGraine();
      const suivi = sorte === 'reprise' ? brouillonSuivi(e) : undefined;
      const avant = suivi && { ...suivi, brouillon: aLIdentiteDe(suivi.brouillon, auNomFixe(e.ent)) };
      return {
        partie: partieDeCreation(graine),
        brouillon: avant?.brouillon ?? { ...newDraft(graine, catalogue()), ...(sorte === 'pnj' ? { pnj: {} } : {}) },
        garder: (rendu) => garderLaCreation(e, rendu, avant),
      };
    },
    laissees: { lire: lireLesCreations, garder: garderLesCreations },
    rencontre: (nom) => rencontre(e, nom), importer: (texte) => importer(e, texte), exporter: (quoi) => exporter(e, quoi), exporterPourFoundry: () => exporterPourFoundry(e), reprendre: () => reprendre(e),
    fiches: (choisies) => (choisies ? selection(e) : e.ouvert ? [courant(e)] : []).map(encadreDe),
  };
}
export const demarrer = pageDAtelier(projetDeLAtelier);
if (import.meta.main) demarrer();
