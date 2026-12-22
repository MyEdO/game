/** LA FIN DE SÉANCE d'un hôte : ses cases et ce qu'elles valent, en zones, sur la vue du noyau (`seanceEnVue`).
 *  MyEdO/game#5295, MyEdO/game#7160 */
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { catalogueDu, humanizeRefus, seanceEnVue, type Catalogue, type Jeu } from '../noyau/index';
import { boutonDeGeste, entite, formulaireDuNoyau, ligne, puce, type Bouton, type Entite, type ZoneDuKit } from './elements';

/**
 * @contrat Vue
 * La fin de séance ouverte, seule ou sous la clôture d'un chapitre.
 */
export interface ZonesDeLaSeance {
  /** chaque héros (`heros/<id>`) : son portrait, sa carrière, ce que la séance lui vaut (`gain/px`, `gain/destin`,
   *  `gain/determination`), puis une entité par champ d'historique que son édition lui ouvre (`motivation`,
   *  `ambitionShort`, `ambitionLong`) : sa Détermination à la Motivation, ce qu'il a écrit (`ecrit`, ou `absent`), ses
   *  cases, pressées quand elles sont cochées, leur gain au détail, et, son Ambition accomplie, le formulaire qui écrit la
   *  suivante. */
  'seance.heros': ZoneDuKit<Entite[]>;
  /** les cases du groupe, comme celles d'un héros. */
  'seance.groupe': ZoneDuKit<Bouton[]>;
}

type Seance = NonNullable<ReturnType<typeof seanceEnVue>>;
type Gain = Seance['groupe'][number]['gain'];

const texteDuGain = ({ genre, n }: Gain): string => (genre === 'px' ? t('ecran.px', { px: avecSigne(n) }) : t(`ecran.seance.gain.${genre}`, { n: avecSigne(n) }));
const caseEnBouton = (c: Seance['groupe'][number], detail: string, cat: Catalogue): Bouton => ({ ...boutonDeGeste(c.axe, c.libelle, c.geste, humanizeRefus(c.refus, cat), c.cochee), detail });

/** Les zones de la fin de séance ouverte ; aucune sans elle. */
export function zonesDeLaSeance(etat: Jeu & { readonly catalogue?: Catalogue }): Partial<ZonesDeLaSeance> {
  const s = seanceEnVue(etat);
  if (!s) return {};
  const cat = catalogueDu(etat);
  return {
    'seance.heros': s.heros.map((h) => entite(`heros/${h.id}`, h.nom, [
      { type: 'portrait', id: 'portrait', combattant: h.id },
      ...(h.carriere === null ? [] : [ligne('carriere', h.carriere)]),
      ligne('gain/px', texteDuGain({ genre: 'px', n: h.gains.px })),
      ...(['destin', 'determination'] as const).flatMap((genre) => (h.gains[genre] ? [ligne(`gain/${genre}`, texteDuGain({ genre, n: h.gains[genre] }))] : [])),
      ...h.champs.map((c) => entite(c.champ, t(`ecran.seance.${c.champ}`), [
        ...(c.champ === 'motivation' ? [puce('determination', t('ecran.fiche.determination'), t('ecran.seance.reserve', h.determination))] : []),
        c.ecrit === null ? ligne('absent', t(`ecran.seance.absent.${c.champ}`), 'ferme') : ligne('ecrit', c.ecrit),
        ...c.cases.map((x) => caseEnBouton(x, texteDuGain(x.gain), cat)),
        ...(c.suivante && c.champ !== 'motivation' ? [formulaireDuNoyau('suivante', t(`ecran.seance.nouvelle.${c.champ}`), { geste: c.suivante, refus: null }, [{
          type: 'saisieObjet', id: 'historique', nom: 'patch', libelle: '', ton: 'neutre', optionnel: false,
          champs: [{ type: 'saisieTexte', id: c.champ, nom: c.champ, libelle: t(`ecran.seance.nouvelle.${c.champ}`), valeur: '', ton: 'neutre', optionnel: false }],
        }], cat)] : []),
      ])),
    ])),
    'seance.groupe': s.groupe.map((c) => caseEnBouton(c, t('ecran.seance.aChaqueHeros', { gain: texteDuGain(c.gain) }), cat)),
  };
}
