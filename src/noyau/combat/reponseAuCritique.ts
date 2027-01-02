/**
 * LA RÉPONSE de la cible à sa Blessure critique : le petit prodige qu'elle paie avant le dé du Tableau, que son assaillant jette alors deux
 * fois pour en garder le moindre (`etapeDuCritique`). ADE3 84 l.11
 */
import { payerLeProdige, reponseAuCritique } from '../../engine/petitsProdiges';
import { touchActors } from '../combatOrParty';
import type { GardeDeSeverite, SeveriteAReposer } from '../pendings/critique';
import type { BuiltCascadeStep } from '../stepBrand';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { etapeDuCritique } from './deroulementDesCritiques';

/** La garde `deja` de la sévérité une fois imposé le plus bas des deux jets : un choix et lui s'annulent (`gardeDuCritique`). ADE3 84 l.11 */
const auPlusBasAvec = (deja: GardeDeSeverite | undefined): GardeDeSeverite | undefined => (deja && deja.mode !== 'auPlusBas' ? undefined : { mode: 'auPlusBas' });

const repondue = (charge: SeveriteAReposer): SeveriteAReposer => {
  const { critTwice, ...ctx } = charge.severite.ctx;
  const garde = auPlusBasAvec(critTwice);
  return { ...charge, severite: { ...charge.severite, ctx: { ...ctx, ...(garde ? { critTwice: garde } : {}) } } };
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['reponseAuCritique'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    reponseAuCritique: (get, set, step, porteur) => {
      const charge = step.severiteAReposer, { catalogue } = get();
      if (!charge) return;
      const prodige = porteur && step.chosen === 'oui' ? reponseAuCritique(porteur, catalogue) : undefined;
      if (porteur && prodige) {
        payerLeProdige(porteur, prodige.reponse);
        set(touchActors(get(), [porteur.id]));
      }
      const suivante = etapeDuCritique(get, prodige ? repondue(charge) : charge, catalogue);
      if (!suivante) return;
      const suite = step.meta?.apresSuite;
      if (!suite) return { insert: [suivante] };
      // eslint-disable-next-line murs/marques -- #1508 : porte de garde du seam — l'étape tirée reçoit la suite qu'elle fait attendre.
      return { insert: [{ ...suivante, meta: { ...suivante.meta, apresSuite: suite } } as BuiltCascadeStep], suite: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
