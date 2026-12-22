/** Le convertisseur du document de l'Atelier des PNJ de la version 3, où le brouillon d'un PNJ créé façon PJ compte les
 *  relances de ses Talents d'espèce (`talentRerolls`), en version 4, où il garde leurs jets tombés
 *  (`CreatorDraft.jetsDesTalents`) : appelé par le chargement sur une clé de la version 3 et par l'import d'un fichier de
 *  la version 3 ; la conversion de la version 2 en prend celle du brouillon. Chaque jet se recalcule de la graine, au flux
 *  de son adresse et de son rang (`fluxDeCreation`) ; un brouillon aux Talents non tirés (`talentsRolled` faux) n'en garde
 *  aucun.
 *  À retirer le 2027-06-22. MyEdO/game#6123 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { fluxDeCreation, newDraft, parAdresse, rollDice, tableDeTalents, tiragesDeTalentAFaire, withSpecies, type CreatorDraft } from '../../src/noyau';
import { catalogue } from './atelier';

/** La clé du document de la version 3 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V3 = 'atelier-des-pnj-v3';
/** La clé du PNJ en cours de la version 3 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V3 = 'atelier-des-pnj-v3-en-cours';

/** Un PNJ de la version 3 créé façon PJ, ce que la conversion en lit. */
const pnjV3 = z.looseObject({
  entite: z.looseObject({ heros: z.looseObject({ species: z.looseObject({ id: z.string() }) }) }),
  brouillon: z.looseObject({ seed: z.number().int(), speciesTalentChoices: z.record(z.string(), z.unknown()).optional(), talentRerolls: parAdresse(z.number().int().nonnegative()), talentsRolled: z.boolean().optional() }),
});

/** Le PNJ `x` d'un document de la version 3, les jets de ses Talents d'espèce à son brouillon ; tel quel s'il n'en a pas,
 *  ou si la conversion ne le lit pas : la lecture le juge ensuite (`lireUnPnj`). */
export function auxJetsDesTalents(x: unknown): unknown {
  const lu = pnjV3.safeParse(x);
  if (!lu.success) return x;
  const { entite, brouillon: { talentRerolls = {}, talentsRolled = true, ...brouillon } } = lu.data;
  const cat = catalogue();
  const neuf = withSpecies(newDraft(brouillon.seed, cat), entite.heros.species.id, cat);
  const choisi = { ...neuf, speciesTalentChoices: (brouillon.speciesTalentChoices ?? {}) as CreatorDraft['speciesTalentChoices'] };
  const jetsDesTalents = Object.fromEntries((talentsRolled ? tiragesDeTalentAFaire(choisi, cat) : []).map(({ adresse, table }) => [
    adresse,
    Array.from({ length: (talentRerolls[adresse] ?? 0) + 1 }, (_, rang) => rollDice(tableDeTalents(table, cat).die, fluxDeCreation(brouillon.seed, 'talents', adresse, rang))),
  ]));
  return { ...lu.data, brouillon: { ...brouillon, jetsDesTalents } };
}

/** Le document de la version 3 `brut` en version 4, chacun de ses PNJ converti (`auxJetsDesTalents`), à lire
 *  (`lireLeDocument`). */
export const convertirLeDocumentV3 = (brut: unknown): unknown =>
  estObjet(brut) ? { ...brut, version: 4, ...(Array.isArray(brut.pnj) && { pnj: brut.pnj.map(auxJetsDesTalents) }) } : brut;
