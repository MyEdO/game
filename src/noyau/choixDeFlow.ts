/**
 * Les options d'un nœud `choix`, communes à ses deux exécuteurs (`resolveFlowChoice` en combat, `ouvrirLeChoixDuFlow` en
 * scène) : celles qui s'ouvrent au décideur, l'étape qui les offre, celle qu'il a prise.
 */
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { libelleDElan } from '../engine/elan';
import { formatMoney } from '../engine/money';
import { metaDuPrix, refusDuPrix, resoudreLePrix, type MetaDuPrix, type PrixResolu } from './bourseFlow';
import type { CascadeStep } from './pendings';

export type NoeudDeChoix = Extract<Flow, { kind: 'choix' }>;
export type OptionDuNoeud = NoeudDeChoix['options'][number];

/** L'option prise telle que l'étape la porte, sérialisable : son prix résolu à l'offre (`prixDeLEtape`).
 *  MyEdO/game#5468 ; MyEdO/game#5480 */
export type OptionPortee = Pick<OptionDuNoeud, 'id' | 'flow'> & { coutEnAvantage?: number } & MetaDuPrix;

/** Une option qui s'ouvre, son prix résolu. */
export interface OptionOuverte { option: OptionDuNoeud; prix?: PrixResolu }

/** Les réponses « Oui », qui joue `flow`, et « Non » d'un choix dont l'invite porte la question. */
export const ouiOuNon = (flow: Flow | undefined, sinon?: Flow): OptionDuNoeud[] => [
  { id: 'oui', label: t('valeur.oui'), ...(flow ? { flow } : {}) },
  { id: 'non', label: t('valeur.non'), ...(sinon ? { flow: sinon } : {}) },
];

/** Les options de `noeud` qui s'ouvrent au décideur : celles que retient `ouverte`, dont les payeurs couvrent le `prix`
 *  (`refusDuPrix`, le décideur payant un prix `heros`). MyEdO/game#5468 */
export const optionsOuvertes = (s: Parameters<typeof resoudreLePrix>[0] & Parameters<typeof refusDuPrix>[0], noeud: NoeudDeChoix, decideurId: string | undefined, ouverte: (o: OptionDuNoeud) => boolean): OptionOuverte[] =>
  noeud.options.filter(ouverte).flatMap((option) => {
    if (!option.prix) return [{ option }];
    const prix = resoudreLePrix(s, option.prix, decideurId);
    return refusDuPrix(s, prix) ? [] : [{ option, prix }];
  });

/** Ce que l'étape offre pour `ouvertes`, chaque libellé disant son coût, et ce qu'elle en porte à son applier. */
export function offreDesOptions(ouvertes: readonly OptionOuverte[], cat: Catalogue) {
  return {
    options: ouvertes.map(({ option: { id, label, coutEnAvantage: cout }, prix }) => {
      const couts = [cout != null ? libelleDElan('cout', { cout }, cat) : undefined, prix && formatMoney(prix.montant)].filter(Boolean).join(t('opt.auCout.separateur'));
      return { key: id, label: couts ? t('opt.auCout', { reponse: label, cout: couts }) : dataLabel(label) };
    }),
    optionsDuChoix: ouvertes.map(({ option: { id, flow, coutEnAvantage }, prix }): OptionPortee => ({
      id, ...(flow ? { flow } : {}), ...(typeof coutEnAvantage === 'number' ? { coutEnAvantage } : {}), ...(prix ? metaDuPrix(prix) : {}),
    })),
  };
}

/** L'option que l'étape `step` a retenue. */
export const optionPrise = (step: Pick<CascadeStep, 'chosen' | 'meta'>): OptionPortee | undefined => step.meta?.optionsDuChoix?.find((o) => o.id === step.chosen);
