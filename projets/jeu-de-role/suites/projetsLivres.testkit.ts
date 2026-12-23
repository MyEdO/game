/**
 * Les projets de campagne livrés du jeu de rôle (`listerProjetsLivres`, sous `jeu-de-role/`), chacun apparié à SA
 * campagne du registre par l'`id` du document : `[chemin relatif, campagne, texte du disque]`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { campagnes } from '../campagnes';
import { type BuiltinCampaign } from '../../../src/noyau/index';
import { composerLeJeu } from '../../../src/hote/catalogue';
import type { Catalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { lireLeLivre } from '../../../scripts/source/projetLivre.mjs';
import { dossierDesProjetsLivres, listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';

export const campagnesLivrees: ReadonlyArray<readonly [string, BuiltinCampaign, string]> = listerProjetsLivres().filter((rel) => rel.startsWith('jeu-de-role/')).map((rel) => {
  const texte = readFileSync(join(dossierDesProjetsLivres(), rel), 'utf8');
  const id = (JSON.parse(texte) as { id: string }).id;
  const campagne = campagnes.find((c) => c.id === id);
  if (!campagne) throw new Error(`${rel} : aucune campagne du jeu d’id « ${id} »`);
  return [rel, campagne, texte] as const;
});

const LIVRES = new Map(await Promise.all(listerProjetsLivres().map(async (rel) => [rel, await lireLeLivre(join(dossierDesProjetsLivres(), rel))] as const)));

/** Le catalogue sous lequel la porte juge le paquet livré `rel` : la base et le livre de son projet (`lireLeLivre`).
 *  MyEdO/game#5215 */
export const catalogueDuPaquet = (rel: string): Catalogue => composerLeJeu({ regles: {}, livre: LIVRES.get(rel)! });
