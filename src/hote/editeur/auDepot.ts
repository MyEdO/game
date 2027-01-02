/** L'éditeur de campagne hors de toute partie : un projet du dépôt que sert le poste s'y ouvre, et s'y écrit. MyEdO/game#5004 */
import { ouvrirLEdition, projetDuDepot, projetEdite, texteAEnregistrer, type SessionDEdition } from '../../noyau/index';
import type { Depot } from '../compendiumAuDepot';
import { composerLeJeu } from '../catalogue';
import type { JeuOuvert } from '../partie';
import type { Livre } from '../../data/schemas/catalogue/composition';

/** Le dépôt où l'éditeur écrit : l'index et les chapitres de son `Source/`, et ses projets manuscrits, par leur id. */
export interface DepotDesProjets extends Pick<Depot, 'manifeste' | 'chapitre'> {
  /** Écrit `texte` à la place du projet `id` ; rend pourquoi il ne s'écrit pas, `null` s'il s'écrit. */
  ecrire(id: string, texte: string): Promise<string | null>;
  /** Le jeu du projet ouvert. */
  jeu: JeuOuvert<Livre>;
}

/** La session qui édite le projet `lu` au dépôt sous la composition `composition` de son jeu, `manifeste` l'index de son `Source/` et `gardes` les calques que l'hôte
 *  gardait pour lui ; ou le refus de la porte. */
export function editionDuDepot(lu: unknown, { composition }: Pick<JeuOuvert<Livre>, 'composition'>, manifeste: Depot['manifeste'], gardes: unknown): { ok: true; session: SessionDEdition } | { ok: false; refus: string } {
  const catalogue = composerLeJeu(composition);
  const passe = projetDuDepot(lu, catalogue);
  return passe.ok ? { ok: true, session: ouvrirLEdition(passe.valeur, { manifeste, gardes, duDepot: true, tester: true }, catalogue) } : passe;
}

/** Écrit au dépôt `depot` le projet édité de la session `s` ; rend pourquoi il ne s'écrit pas, `null` s'il s'écrit. */
export async function enregistrerAuDepot(s: SessionDEdition, depot: DepotDesProjets): Promise<string | null> {
  const texte = texteAEnregistrer(s);
  return texte.ok ? depot.ecrire(projetEdite(s).id, texte.valeur) : texte.refus;
}
