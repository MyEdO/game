/**
 * LA PORTE DU BROUILLON ÉCRIT (#7426) : un brouillon de création lu d'un document (un export du roster, un brouillon
 * gardé par un hôte), avant de rejoindre la partie par `ouvrirLaCreation` ou le roster par `rosterImport`.
 */
import { z } from 'zod';
import {
  apercuDuHeros, champsDeChoix, pagesDeCreation, parserSousCatalogue, parseRefKey, humanizeRefus, refusDeLEdition, refusDuBrouillon, rubriquesDeLaPage,
  type CreatorDraft,
} from '../noyau/index';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { idDe, refOuSpec } from '../data/schemas/grammaire/ref';
import { lireALaForme } from './formes';
import { FORMES, VERBES } from './verbes.generated';

/** Le brouillon écrit `brut` lu sous le catalogue `cat`, ou son écart, sans jamais lever : à la forme du paramètre
 *  `brouillon` d'`ouvrirLaCreation` (`lireALaForme`) ; ses choix à celle de la donnée (`champsDeChoix`), ses Compétences
 *  d'espèce à celle de `speciesSkillAdvances` ; les clés de ses Augmentations (`parseRefKey`), sa Classe ouverte, ses jets
 *  de carrière, ses astres et sa Motivation au catalogue ; puis le héros qu'il bâtit (`apercuDuHeros`) et chacune de ses pages
 *  (`rubriquesDeLaPage`), ou la seule page `enRoute.page` d'un brouillon en route, qui ne bâtit pas encore son héros.
 *  `ecart` : le fait technique ; `refus` : la phrase de jeu du brouillon à la forme (`refusDeLEdition`,
 *  `refusDuBrouillon`), `null` sans elle. Un brouillon refusé dont chaque page se rend est rendu : l'appelant juge. */
export function brouillonALaForme(brut: unknown, cat: Catalogue, enRoute?: { page: unknown }): { brouillon: CreatorDraft } | { ecart: string; refus: string | null } {
  const lu = lireALaForme(brut, VERBES.ouvrirLaCreation[1].forme, 'brouillon', () => undefined, FORMES);
  if ('ecart' in lu) return { ecart: lu.ecart, refus: null };
  const brouillon = lu.valeur as CreatorDraft;
  let refus: string | null = null;
  try {
    refus = humanizeRefus(refusDeLEdition(brouillon.procedure, cat) ?? refusDuBrouillon(brouillon, cat), cat);
  } catch {
    // sans phrase de jeu : l'écart se lit ci-dessous
  }
  try {
    const { speciesPlus5: plus5, speciesPlus3: plus3 } = brouillon;
    const signe = z.string().refine((id) => entreeDe('stars', id, cat), 'id absent du catalogue des signes astraux').optional();
    const demeure = z.object({ house: z.string().refine((id) => entreeDe('celestialHouses', id, cat), 'id absent du catalogue des demeures célestes'), sign: signe });
    const choix = parserSousCatalogue(z.object({
      ...champsDeChoix, motivation: z.string().refine((id) => !id || entreeDe('motivations', id, cat), 'id absent du catalogue des Motivations'), star: signe, starRoll: signe, ascendant: signe, dwellings: z.array(demeure).optional(),
      classeOuverte: idDe('classe').optional(), careerRolls: z.array(z.object({ id: idDe('career'), second: z.object({ id: idDe('career') }).optional() })), clesDesAugmentations: z.array(refOuSpec('skill')),
    }), { ...brouillon, speciesSkillAdvances: { plus5, plus3 }, clesDesAugmentations: Object.keys(brouillon.skillAdvances).map(parseRefKey) }, cat);
    if (!choix.success) {
      const [faute] = choix.error.issues;
      return { ecart: `${['brouillon', ...faute.path].join('.')} : ${faute.message}`, refus };
    }
    if (!enRoute) apercuDuHeros(brouillon, cat);
    for (const page of pagesDeCreation(brouillon, cat).filter((p) => !enRoute || p === enRoute.page)) rubriquesDeLaPage(brouillon, page, undefined, cat);
    return { brouillon };
  } catch (err) {
    return { ecart: (err as Error).message, refus };
  }
}
