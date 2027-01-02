/** Une campagne livrée : un paquet commité (`{<identité>, scenes, worldMap, narratif}`, `src/data/schemas/defs-scenes/projet.ts`)
 *  qu'un projet remet. À l'import, son IDENTITÉ est validée à la racine du paquet selon le schéma de projet
 *  (`campagneDuPaquet`) ; la jouer ou l'ouvrir dans l'éditeur fait passer le paquet entier par `parseProject` AU GESTE
 *  (#1692), jamais avant. */
import { z } from 'zod';
import type { IconId } from '../data/schemas/icons';
import { lireLeProjetProuve, parseProject, ProjetRefuse, type ProjectDoc, type ProjectIdentite } from './documentDeProjet';
import type { Scene } from './monde/scene';
import { projetDoc } from '../data/schemas/defs-scenes/projet';
import { enfantsDe } from '../data/schemas/grammaire/descente';
import { refuserSansProvenance } from '../data/schemas/grammaire/document';
import { metaDesChamps, nommerChamps } from '../data/schemas/grammaire/meta';
import { refineProse } from '../data/schemas/grammaire/prose';
import { noeudObjet, rapportDeFautes, validerFormeVivante } from '../data/schemas/validate';
import { garanti } from '../lib/garanti';
import { jugementsPartages } from '../lib/jugementsPartages';
import { memoParIdentiteEtDeps, parId } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { retenirLaFormeProuvee } from './validateScene/schema';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le paquet d'une campagne livrée tel que commité, NON PARSÉ : seul le compte de ses scènes se lit
 *  sans la porte (liste des campagnes). */
interface PaquetDuJeu {
  readonly scenes: readonly unknown[];
}

/** Une campagne livrée (embarquée au build, pas dans le localStorage) : son identité ; son paquet ne se lit que par
 *  `paquetDuJeu` et `paquetDisqueDuJeu`. #211 #4936 */
export interface BuiltinCampaign extends ProjectIdentite {
  /** L'icône est REQUISE sur une campagne exposée au picker (l'enveloppe la pose optionnelle). */
  icon: IconId;
  /** Nom du fichier du paquet (`<id>-projet.json`), tel que la liste du projet le déclare. */
  fichier: string;
}

/** Le paquet commité de chaque campagne livrée et le catalogue de son jeu (absent : la base), privés au module : aucun
 *  état ne peut partager un objet avec lui. #4936 ; MyEdO/game#5215 */
const PAQUETS = new WeakMap<BuiltinCampaign, { readonly paquet: PaquetDuJeu & Readonly<Record<string, unknown>>; readonly cat: Catalogue | undefined }>();

function paquetCommite(c: BuiltinCampaign) {
  const commite = PAQUETS.get(c);
  if (!commite) throw new Error(`campagne « ${c.id} » : aucun paquet livré, seule \`campagneDuPaquet\` fait une campagne livrée`);
  return commite;
}

/** Le paquet d'une campagne livrée passé par la porte `parseProject`, AU GESTE, sous le catalogue de son jeu, en copie : un
 *  refus lève `ProjetRefuse`, laissé à l'appelant. Sa première scène est l'entrée. #2097 */
export const paquetDuJeu = (c: BuiltinCampaign): ProjectDoc => structuredClone(prouver(c));

/** La scène `id` d'une campagne livrée, en copie, sous la même porte que son paquet (`paquetDuJeu`). */
export const sceneDuJeu = (c: BuiltinCampaign, id: string): Scene => structuredClone(garanti(parId(prouver(c).scenes, id), id, `scène de la campagne ${c.id}`));

function prouver(c: BuiltinCampaign): ProjectDoc {
  const { paquet, cat = catalogueDuProcessus() } = paquetCommite(c);
  return paquetProuve(c, [cat], () => {
    const partages = jugementsPartages(), cle = partages && JSON.stringify([cat, paquet]);
    if (cle && partages!.deja(cle)) return lireLeProjetProuve(paquet, cat);
    const doc = parseProject(paquet, cat);
    if (cle) partages!.retenir(cle);
    return doc;
  });
}
/** Le paquet de chaque campagne livrée que la porte a prouvé, privé au module : ni lui ni le paquet commité ne changent. Un paquet qu'un
 *  autre processus a prouvé sous le même catalogue ne se reprouve pas (`jugementsPartages`). MyEdO/game#5041 */
const paquetProuve = memoParIdentiteEtDeps<BuiltinCampaign, ProjectDoc>();

/** Ce qu'une campagne livrée pose dans une partie neuve : ses scènes et leur narratif, la première pour entrée, et sa carte ; la porte les a prouvés (`retenirLaFormeProuvee`). */
export function campagneEnPartie(c: BuiltinCampaign) {
  const doc = paquetDuJeu(c), { id, scenes, worldMap, narratif } = doc;
  retenirLaFormeProuvee(doc, paquetCommite(c).cat ?? catalogueDuProcessus());
  return { campaignDoc: { scenes, startSceneId: scenes[0].id, narratif, projet: { id } }, worldMap };
}

/** Le paquet d'une campagne livrée en forme DISQUE (`projetSchema`), en copie : ce que lit le Compendium (`PaquetLu`). @internal */
export function paquetDisqueDuJeu(c: BuiltinCampaign): PaquetDuJeu & Record<string, unknown> {
  return structuredClone(paquetCommite(c).paquet);
}

const CLES_IDENTITE_DU_PAQUET = [
  'type', 'id', 'label', 'icon', 'versionContenu', 'desc', 'auteur', 'source', 'maison', 'descRef',
] as const satisfies readonly (keyof ProjectIdentite | 'descRef')[];

const noeudProjet = noeudObjet(projetDoc.schema);
if (!(noeudProjet instanceof z.ZodObject)) throw new Error('Le schéma du projet ne porte aucun objet racine.');
const enfantsDuProjet = enfantsDe(noeudProjet);
const metaDuProjet = metaDesChamps(noeudProjet, { exigees: true });
const noeudsDIdentite = tableTotale(CLES_IDENTITE_DU_PAQUET, cle => {
  const noeud = enfantsDuProjet.find(enfant => enfant.cle === cle)?.noeud;
  if (!(noeud instanceof z.ZodType)) throw new Error(`Le schéma du projet ne porte pas le champ « ${cle} ».`);
  return noeud;
});
const identiteDuPaquetSchema = nommerChamps(
  z.strictObject({ ...noeudsDIdentite, icon: noeudsDIdentite.icon.nonoptional() })
    .superRefine((valeur, ctx) => refuserSansProvenance(valeur, ctx, 'de l’entrée'))
    .check(refineProse({ type: projetDoc.type, exigeProse: projetDoc.exiges.includes('desc') })),
  tableTotale(CLES_IDENTITE_DU_PAQUET, cle => metaDuProjet[cle]),
);

/** La campagne livrée du paquet `paquet`, commité sous le nom `fichier` : à l'import, seuls les nœuds d'identité du
 *  projet sont validés, sous `cat`, le catalogue de son jeu (absent : la base), un refus lève `ProjetRefuse` qui nomme `fichier`. L'adresse de la description sert au contrôle
 *  de la prose et le paquet original est gardé, privé, avec `cat`, pour la lecture au geste. */
export function campagneDuPaquet(paquet: PaquetDuJeu & Readonly<Record<string, unknown>>, fichier: string, cat?: Catalogue): BuiltinCampaign {
  const projection: Partial<Record<(typeof CLES_IDENTITE_DU_PAQUET)[number], unknown>> = {};
  for (const cle of CLES_IDENTITE_DU_PAQUET) {
    const valeur = paquet[cle];
    if (valeur !== undefined) projection[cle] = valeur;
  }
  const refus = validerFormeVivante(identiteDuPaquetSchema, projection, cat ?? catalogueDuProcessus());
  if (refus) throw new ProjetRefuse(refus.cause, refus.fautes, rapportDeFautes(fichier, refus.fautes));

  const { descRef: _descRef, ...identite } = projection as ProjectIdentite & { icon: IconId; descRef?: unknown };
  const campagne: BuiltinCampaign = { ...identite, fichier };
  PAQUETS.set(campagne, { paquet, cat });
  return campagne;
}
