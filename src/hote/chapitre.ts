import { t } from '../i18n';
import { chapitreEnVue, type FenetreDuJeu, type Jeu } from '../noyau/index';
import { ligne, type Ligne } from './elements';
import { redigerLEntree, tonDeLEntree } from './journal';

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
  const objectifs = c.objectifs.flatMap(({ entree }, i) => {
    const texte = redigerLEntree(entree);
    return texte === null ? [] : [ligne(`chapitre/objectif/${i}`, texte, tonDeLEntree(entree))];
  });
  return [
    ...titre,
    ligne('chapitre/px', t('ecran.px', { px: c.px })),
    ligne('chapitre/chronique', t('chap.chronique')),
    ...(objectifs.length ? objectifs : [ligne('chapitre/sansObjectif', t('chap.chroniqueVide'))]),
    ligne('chapitre/tombes', t('chap.tombes')),
    ...(c.tombes.length ? c.tombes.map((nom, i) => ligne(`chapitre/tombe/${i}`, nom, 'echec')) : [ligne('chapitre/sansPerte', t('chap.tombesVide'))]),
    ligne('chapitre/lieux', t('chap.lieux')),
    ...(c.lieux.length ? c.lieux.map((lieu, i) => ligne(`chapitre/lieu/${i}`, lieu)) : [ligne('chapitre/sansLieu', t('chap.lieuxVide'))]),
  ];
}
