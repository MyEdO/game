/** Les améliorations d'un véhicule possédé à sa fiche : celles qu'il porte, puis celles que l'atelier du lieu lui pose ou que le groupe
 *  pose lui-même. EW 20 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { difficultyText, formatMoney, humanizeRefus, type dossierDuBien } from '../noyau';
import { boutonDeGeste, entite, ligne, puce, type Element, type Entite } from './elements';

type Bien = Pick<NonNullable<ReturnType<typeof dossierDuBien>>, 'ameliorations' | 'atelier'>;

/** Le cadre des améliorations de `b`, ses `posees` décrites ; aucun cadre sans amélioration, posée ou offerte, hors un `navire`. */
export const ameliorationsDuBien = (b: Bien, navire: boolean, posees: Element[], cat: Catalogue): Entite[] => (navire || posees.length || b.atelier.length ? [entite('ameliorations', t('ecran.bien.ameliorations'), [
  ...(posees.length ? posees : [ligne('vide', t('ecran.bien.aucune'))]),
  ...b.atelier.map((x) => entite('pose/' + x.id, x.nom, [
    puce('prix', t('ecran.escale.cout'), formatMoney(x.prix)), puce('jours', t('ecran.bien.jours'), x.jours),
    boutonDeGeste('poser/' + x.id, t('ecran.escale.poser', { nom: x.nom }), x.geste, humanizeRefus(x.refus, cat)),
    ...(x.parLeGroupe ? [
      ligne('test', t('ecran.bien.poseParLeGroupe', { competence: refLabel('skills', x.parLeGroupe.competence, undefined, cat), difficulte: difficultyText(x.parLeGroupe.difficulty, undefined, cat), dr: x.parLeGroupe.dr })),
      puce('pieces', t('ecran.bien.pieces'), formatMoney(x.parLeGroupe.prix)),
      boutonDeGeste('poserSoiMeme/' + x.id, t('ecran.bien.poserSoiMeme', { nom: x.nom }), x.parLeGroupe.geste, humanizeRefus(x.parLeGroupe.refus, cat)),
    ] : []),
  ])),
])] : []);
