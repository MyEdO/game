import { PREFERENCES, type PrefValue } from '../../../../src/noyau';
import { entreeDe } from '../entrees';
import { jouerUnReglage, zonesDesReglages } from '../../../../src/hote/reglages';
import { type MethodesDuPont, remettreLesSessions } from '../etat';

/** Les méthodes des réglages du joueur. */
export const METHODES_DES_REGLAGES = {
  /**
   * aucune
   *
   * @returns `{ preferences }` : la valeur effective de chaque préférence de confort, par id (`PREFERENCES`, surface
   * du noyau), dont `volume-<canal>` pour chaque canal du mixage ; avant ou après `demarrer`
   */
  preferences(_pont, json): { preferences: Record<string, PrefValue> } {
    entreeDe('preferences', json, []);
    return { preferences: Object.fromEntries(PREFERENCES.map((p) => [p.id, p.get()])) };
  },
  /**
   * aucune, ou `{ type, args }` : un geste des réglages, le `jeu` d'une valeur ou le formulaire d'une zone des
   * réglages : `{ type: 'preference', args: [id, valeur] }` règle une préférence de confort,
   * `{ type: 'regle', args: [id, valeur] }` surcharge une règle maison, `{ type: 'retablir', args: [id] }` la remet à
   * son défaut
   *
   * @returns `{ zones }` : les zones des réglages (`ZonesDesReglages`, `src/hote/reglages.ts`), avec ou sans partie
   * ouverte, le geste joué et persisté au stockage de l'hôte d'abord. Les préférences et les règles maison du
   * stockage sont lues à la création du pont, les préférences reposées par `ouvrir` et `charger`. Une règle maison
   * réglée vaut pour les parties que le pont ouvre ensuite et se compose dans le catalogue de la partie ouverte ; la
   * zone des règles montre celles de la partie ouverte, sinon celles du joueur. Refusé (`validation`) sur un geste, un id ou une valeur que la
   * table des préférences ou le registre des règles refuse ; refusé (`regle`) avec la raison du noyau quand un
   * combat verrouille les règles maison (`reglesMaisonMutables`).
   */
  reglages(pont, json) {
    const e = entreeDe('reglages', json, (e) => ('type' in e ? ['type', 'args'] : []));
    if ('type' in e) {
      // La reprise de la cadence entre à la file par la partie du pont (`enFile`), comme tout résultat qu'elle rend.
      ({ regles: pont.regles } = jouerUnReglage(pont.stockage, pont.regles, { type: e.type, args: e.args }, pont.ouverte?.partie ?? null));
      remettreLesSessions(pont);
    }
    return { zones: zonesDesReglages(pont.stockage, pont.regles, pont.ouverte?.partie.etat() ?? null) };
  },
} satisfies MethodesDuPont;
