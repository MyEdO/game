/** Passage des gestes des primitives à la configuration de la compagnie. MyEdO/game#5236 */
import type { Jeu } from '../../src/hote/elements';
import { COEURS_DE_REGLES } from '../../src/hote/partie';

export interface Catalogue {
  batiments: readonly string[];
  onglets: readonly string[];
  emplacements: readonly string[];
  soins: object;
  rangs: object;
  actions: object;
  caracteristiques: readonly string[];
}

type Cles<T> = Extract<keyof T, string>;
type Cible<C extends Catalogue> =
  | { genre: 'carac'; id: C['caracteristiques'][number] }
  | { genre: 'competence'; ref: { id: string; spec?: string } };

export type Gestes<C extends Catalogue> = {
  batiment: (etablissement: C['batiments'][number], client?: string) => void;
  ameliorer: (etablissement: C['batiments'][number]) => void;
  heros: (id: string, onglet: C['onglets'][number] | null) => void;
  onglet: (onglet: C['onglets'][number]) => void;
  emplacement: (emplacement: C['emplacements'][number]) => void;
  hospice: (id: string, soin: Cles<C['soins']>) => void;
  rang: (id: string, rang: Cles<C['rangs']>) => void;
  action: (action: Cles<C['actions']>) => void;
  pas: (id: string, cible: Cible<C>) => void;
  recruter: (indice: number) => void;
  talent: (id: string, indice: number) => void;
  voie: (id: string, indice: number) => void;
  consigne: (id: string, consigne: string | null) => void;
  /** La confirmation d'une partie neuve, sous le cœur de règles `coeur` s'il est choisi. MyEdO/game#7000 */
  reset: (coeur?: Extract<Jeu, { coeur: unknown }>['coeur']) => void;
} & Record<'arme' | 'armure' | 'provision' | 'sort' | 'utiliser' | 'prier', (id: string, cle: string) => void>
  & Record<'larmes' | 'client' | 'plan' | 'niveau' | 'relever' | 'congedier' | 'congedier-ok' | 'preparer' | 'choisir' | 'soigneur' | 'tenter', (id: string) => void>
  & Record<'chronique' | 'ouvrir-depart' | 'fermer-panneau' | 'congedier-non' | 'partir' | 'avancer' | 'revoir' | 'rentrer' | 'attendre' | 'fermer'
    | 'relire' | 'reglages' | 'passer-tutoriel' | 'reset-ok', () => void>;

type Champs = Readonly<Record<string, string | undefined>>;
export const appartient = <T extends object>(table: T, cle: string): cle is Cles<T> => Object.prototype.hasOwnProperty.call(table, cle);
function indice(s?: string) {
  if (s === undefined || !/^\d+$/.test(s)) return;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : undefined;
}

/** Le contrat des clics reste chez l'hôte. Un attribut absent ou une clé inconnue du projet n'envoie aucun ordre. */
export function gestesDAventure<const C extends Catalogue>(c: C, gestes: Gestes<C>) {
  return ({ a, id, client, i, k, g, s }: Champs): void => {
    if (!a || !appartient(gestes, a)) return;
    switch (a) {
      case 'batiment':
      case 'ameliorer': {
        const b = c.batiments.find((x) => x === id);
        if (b) gestes[a](b, client);
        return;
      }
      case 'heros':
      case 'onglet': {
        const onglet = c.onglets.find((x) => x === k);
        if (a === 'heros') {
          if (id && (!k || onglet)) gestes.heros(id, onglet ?? null);
        } else if (onglet) gestes.onglet(onglet);
        return;
      }
      case 'emplacement': {
        const emplacement = c.emplacements.find((x) => x === k);
        if (emplacement) gestes.emplacement(emplacement);
        return;
      }
      case 'hospice': if (id && k && appartient(c.soins, k)) gestes.hospice(id, k); return;
      case 'rang': if (id && k && appartient(c.rangs, k)) gestes.rang(id, k); return;
      case 'action': if (k && appartient(c.actions, k)) gestes.action(k); return;
      case 'pas': {
        if (!id || !k) return;
        if (g === 'competence') gestes.pas(id, { genre: 'competence', ref: { id: k, ...(s ? { spec: s } : {}) } });
        if (g === 'carac') {
          const cle = c.caracteristiques.find((x) => x === k);
          if (cle) gestes.pas(id, { genre: 'carac', id: cle });
        }
        return;
      }
      case 'recruter':
      case 'talent':
      case 'voie': {
        const n = indice(a === 'voie' ? k : i);
        if (n === undefined) return;
        if (a === 'recruter') gestes.recruter(n);
        else if (id) gestes[a](id, n);
        return;
      }
      case 'consigne': if (id) gestes.consigne(id, k || null); return;
      case 'reset': gestes.reset(COEURS_DE_REGLES.find((c) => c === k)); return;
      case 'arme': case 'armure': case 'provision': case 'sort': case 'utiliser': case 'prier':
        if (id && k) gestes[a](id, k);
        return;
      case 'larmes': case 'client': case 'plan': case 'niveau': case 'relever': case 'congedier': case 'congedier-ok':
      case 'preparer': case 'choisir': case 'soigneur': case 'tenter':
        if (id) gestes[a](id);
        return;
      default: gestes[a]();
    }
  };
}
