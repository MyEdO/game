import { t } from '../i18n';
import { chapitreEnVue, type ChapterRecap, type FenetreDuJeu, type Jeu } from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { entite, ligne, type Entite, type Ligne } from './elements';

/** L'objectif soldé `o` du bilan, au nom du héros qui le portait. */
export const texteDeLObjectif = ({ texte, porteur }: ChapterRecap['objectifs'][number]): string => (porteur ? t('chap.objectifDe', { porteur, texte }) : texte);

/** Texte de campagne dans le corps commun de la fenêtre. Ses gestes restent ceux du noyau. */
export function textesDuChapitre(etat: Jeu, cle: FenetreDuJeu['cle']): Ligne[] {
  const c = chapitreEnVue(etat, cle);
  if (!c) return [];
  if (c.genre === 'invite') return [ligne('chapitre/invite', c.texte)];
  const titre = [ligne('chapitre/titre', c.titre), ...(c.sousTitre ? [ligne('chapitre/sousTitre', c.sousTitre)] : [])];
  if (c.genre === 'debut') return [
    ...(c.surtitre ? [ligne('chapitre/surtitre', c.surtitre)] : []),
    ...(c.chapitre ? [ligne('chapitre/numero', c.chapitre)] : []),
    ...titre,
    ligne('chapitre/recit', c.texte),
  ];
  const objectifs = c.objectifs.map((o, i) => ligne(`chapitre/objectif/${i}`, texteDeLObjectif(o), 'reussite'));
  return [
    ...titre,
    { ...ligne('chapitre/px', t('ecran.px', { px: c.px })), gain: avecSigne(c.px) },
    ligne('chapitre/chronique', t('chap.chronique')),
    ...(objectifs.length ? objectifs : [ligne('chapitre/sansObjectif', t('chap.chroniqueVide'))]),
    ligne('chapitre/tombes', t('chap.tombes')),
    ...(c.tombes.length ? c.tombes.map((nom, i) => ligne(`chapitre/tombe/${i}`, nom, 'echec')) : [ligne('chapitre/sansPerte', t('chap.tombesVide'))]),
    ligne('chapitre/lieux', t('chap.lieux')),
    ...(c.lieux.length ? c.lieux.map((lieu, i) => ligne(`chapitre/lieu/${i}`, lieu)) : [ligne('chapitre/sansLieu', t('chap.lieuxVide'))]),
  ];
}

/**
 * Le chapitre qui se clôt.
 */
export interface ZonesDuChapitre {
  /** sa campagne, nommée du titre de son ouverture, son tome en ligne (`tome`). */
  'chapitre.campagne': Entite[];
}

/** Les zones du chapitre que clôt la fenêtre `cle` ; aucune hors d'elle, ou quand la campagne ne s'est ouverte sur aucun
 *  titre. */
export function zonesDuChapitre(etat: Jeu, cle: FenetreDuJeu['cle'] | undefined): Partial<ZonesDuChapitre> {
  const c = cle && chapitreEnVue(etat, cle);
  if (!c || c.genre !== 'bilan' || !c.campagne) return {};
  return { 'chapitre.campagne': [entite('campagne', c.campagne.titre, c.campagne.sousTitre ? [ligne('tome', c.campagne.sousTitre.texte)] : [])] };
}
