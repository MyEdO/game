/** Les faits qu'une fiche dit d'une chose (son prix, sa portée, sa durée), chacun à son dessin. */
import { puce, type Puce } from './elements';
import { t } from '../i18n';

/** Le dessin d'un fait, par son libellé. */
const DESSINS: Readonly<Record<string, string>> = {
  NI: 'magie/puissance',
  PA: 'mecanique/protection',
  [t('codex.fiche.prix')]: 'ressource/bourse',
  [t('codex.fiche.enc2')]: 'objet/sac',
  [t('codex.fiche.contenu')]: 'marchand/ballot',
  [t('codex.fiche.litres')]: 'objet/flacon',
  [t('codex.fiche.lot')]: 'marchand/ballot',
  [t('codex.fiche.disponibilite')]: 'marchand/panier',
  [t('codex.fiche.emplacement')]: 'objet/tenue',
  [t('codex.fiche.degats')]: 'journal/degats',
  [t('codex.fiche.niveauDIncantation')]: 'magie/puissance',
  [t('codex.fiche.portee')]: 'magie/portee',
  [t('codex.fiche.porteeMinimale')]: 'magie/portee',
  [t('codex.fiche.allonge')]: 'objet/lance',
  [t('codex.fiche.cible')]: 'magie/zone',
  [t('codex.fiche.duree')]: 'temps/heure',
  [t('codex.fiche.vents')]: 'nautique/vent',
  [t('codex.fiche.pxDApprentissage')]: 'ressource/experience',
  [t('codex.fiche.qualites')]: 'interface/etoile',
  [t('codex.fiche.dates')]: 'temps/calendrier',
  [t('crea.vue.nomClassique')]: 'objet/plume',
  [t('crea.vue.dansLeCiel')]: 'interface/oeil',
  [t('crea.vue.maxi')]: 'mecanique/enchainement',
  [t('codex.fiche.max')]: 'mecanique/enchainement',
  [t('crea.vue.tests')]: 'navigation/des',
  [t('codex.fiche.test')]: 'navigation/des',
  [t('codex.fiche.specialisations')]: 'navigation/memoriser',
  [t('codex.fiche.acces')]: 'interface/cle',
  [t('ecran.progression.statut')]: 'objet/insigne',
  [t('codex.fiche.statut')]: 'objet/insigne',
  [t('ecran.bourse')]: 'ressource/bourse',
  [t('crea.page.star')]: 'interface/etoile',
  [t('crea.vue.age')]: 'temps/calendrier',
  [t('crea.vue.taille')]: 'outil-de-carte/hauteur',
  [t('crea.vue.yeux')]: 'interface/oeil',
  [t('crea.vue.cheveux')]: 'objet/peigne',
  [t('crea.vue.motivation')]: 'feu/flamme',
  [t('crea.vue.destinee')]: 'objet/sablier',
  [t('ecran.progression.niveau')]: 'interface/chevron-droit',
  [t('crea.choix.lieuxServices.cout')]: 'ressource/bourse',
  [t('crea.choix.lieuxServices.depart')]: 'marchand/pieces',
  [t('crea.choix.lieuxServices.sommet')]: 'marchand/pieces',
  [t('crea.vue.auxDes')]: 'navigation/des',
  [t('crea.vue.plafondParCompetence')]: 'mecanique/enchainement',
  [t('crea.vue.augmentationsDeRace')]: 'mecanique/modificateur',
  [t('ecran.progression.augmentations')]: 'mecanique/modificateur',
};

/** Le dessin du fait `libelle`, absent sans lui. */
export const dessinDuFait = (libelle: string): string | undefined => DESSINS[libelle] as string | undefined;
/** Le fait `libelle` de valeur `valeur`, à son dessin quand il en a un. */
export const fait = (id: string, libelle: string, valeur: string | null): Puce => {
  const icone = dessinDuFait(libelle);
  return icone ? { ...puce(id, libelle, valeur), icone } : puce(id, libelle, valeur);
};
