/**
 * LA PORTE DU BROUILLON ÉCRIT (#7426) : un brouillon de création lu d'un document (un export du roster, un brouillon
 * gardé par un hôte), avant de rejoindre la partie par `ouvrirLaCreation` ou le roster par `rosterImport`.
 */
import { z } from 'zod';
import {
  apercuDuHeros, champsDeChoix, pagesDeCreation, parserSousCatalogue, refusDeLEdition, refusDit, refusDuBrouillon, rubriquesDeLaPage,
  type CreatorDraft,
} from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { lireALaForme } from './formes';
import { FORMES, VERBES } from './verbes.generated';

/** Le brouillon écrit `brut` lu sous le catalogue `cat`, ou son écart, sans jamais lever : à la forme du paramètre
 *  `brouillon` d'`ouvrirLaCreation` (`lireALaForme`) ; ses choix à celle de la donnée (`champsDeChoix`), ses Compétences
 *  d'espèce à celle de `speciesSkillAdvances` ; puis le héros qu'il bâtit (`apercuDuHeros`) et chacune de ses pages
 *  (`rubriquesDeLaPage`), dont une levée se dit par le refus du brouillon (`refusDeLEdition`, `refusDuBrouillon`), à
 *  défaut par son message. Un brouillon refusé dont chaque page se rend est rendu : l'appelant juge. */
export function brouillonALaForme(brut: unknown, cat: Catalogue): { brouillon: CreatorDraft } | { ecart: string } {
  const lu = lireALaForme(brut, VERBES.ouvrirLaCreation[1].forme, 'brouillon', () => undefined, FORMES);
  if ('ecart' in lu) return { ecart: lu.ecart };
  const brouillon = lu.valeur as CreatorDraft;
  let refus: string | null = null;
  try {
    const { speciesPlus5: plus5, speciesPlus3: plus3 } = brouillon;
    const choix = parserSousCatalogue(z.object(champsDeChoix), { ...brouillon, speciesSkillAdvances: { plus5, plus3 } }, cat);
    if (!choix.success) {
      const [faute] = choix.error.issues;
      return { ecart: `${['brouillon', ...faute.path].join('.')} : ${faute.message}` };
    }
    refus = refusDit(refusDeLEdition(brouillon.procedure, cat) ?? refusDuBrouillon(brouillon, cat), cat);
    apercuDuHeros(brouillon, cat);
    for (const page of pagesDeCreation(brouillon, cat)) rubriquesDeLaPage(brouillon, page, undefined, cat);
    return { brouillon };
  } catch (err) {
    return { ecart: refus ?? (err as Error).message };
  }
}
