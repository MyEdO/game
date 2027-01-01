/**
 * Les projets de campagne livrés du jeu de rôle (`listerProjetsLivres`, sous `jeu-de-role/`), chacun apparié à SA
 * campagne du registre par l'`id` du document : `[chemin relatif, campagne, texte du disque]`.
 */
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { campagnes } from '../campagnes';
import { campagneDuPaquet, paquetDuJeu, type BuiltinCampaign } from '../../../src/noyau/index';
import { type ProjectDoc } from '../../../src/noyau/documentDeProjet';
import { gelerLaConstante } from '../../../src/lib/gelerProfond';
import { memoParIdentite, memoParValeur } from '../../../src/lib/memoParIdentite';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { dossierDesProjetsLivres, lireLaComposition, listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';

export const campagnesLivrees: ReadonlyArray<readonly [string, BuiltinCampaign, string]> = listerProjetsLivres().filter((rel) => rel.startsWith('jeu-de-role/')).map((rel) => {
  const texte = readFileSync(join(dossierDesProjetsLivres(), rel), 'utf8');
  const id = (JSON.parse(texte) as { id: string }).id;
  const campagne = campagnes.find((c) => c.id === id);
  if (!campagne) throw new Error(`${rel} : aucune campagne du jeu d’id « ${id} »`);
  return [rel, campagne, texte] as const;
});

/** Le catalogue sous lequel la porte juge le paquet livré `rel` : la base et la composition de son projet (`lireLaComposition`).
 *  MyEdO/game#5215 */
export const catalogueDuPaquet = (rel: string) => composerLeJeu({ regles: {}, ...lireLaComposition(join(dossierDesProjetsLivres(), rel)) });

/** Les paquets livrés que lit `lire` (`lireProjetLivre`), chacun passé par la porte sous son catalogue et gelé : un même worker
 *  ne le juge qu'une fois. Le document lu est gelé avant la porte, qui n'y écrit donc rien. #8108 */
export const paquetsJuges = memoParIdentite((lire: (rel: string) => unknown) =>
  memoParValeur((rel: string): ProjectDoc => gelerLaConstante(paquetDuJeu(campagneDuPaquet(gelerLaConstante(lire(rel) as Parameters<typeof campagneDuPaquet>[0]), basename(rel), catalogueDuPaquet(rel))))));
