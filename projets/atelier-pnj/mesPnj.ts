/** Le document de l'Atelier des PNJ (version 7) : les PNJ gardés, chacun une entité personnage du schéma de Scène dans
 *  son enveloppe (notes, apparence et description), et les rencontres, chacune sa scène du
 *  schéma de Scène et la rencontre du noyau qu'on y lance ; gardé au stockage du navigateur, exporté et importé en
 *  fichier. Validé à sa frontière : l'enveloppe par son schéma, chaque entité par celui du noyau (`fautesDuPersonnage`),
 *  chaque scène par la porte du noyau (`parseSceneDeProjet`), un PNJ ou une rencontre fautif écarté avec sa faute ; un
 *  document des versions 2 à 6 converti (`conversion-v2.ts` à `conversion-v6.ts`) ;
 *  un brouillon de création illisible ou refusé, dit, laisse son PNJ gardé. MyEdO/game#5705, MyEdO/game#6549, MyEdO/game#7427 */
import { z } from 'zod';
import { areneDuCombat, RENCONTRE_DE_L_ARENE } from '../../src/hote/combat';
import { brouillonALaForme } from '../../src/hote/brouillonEcrit';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { ecrireLeTexte, lireLeTexte, retirerLaCle } from '../../src/lib/stockage';
import { entreeDe, etatCivilDuBrouillon, refusDeLEdition, humanizeRefus, refusDuBrouillon, toBrass, type CampDeLaRencontre } from '../../src/noyau';
import { aLaBourse, bourseDuPersonnage } from './possessions';
import {
  auNomFixe,
  etapeFermee,
  catalogue,
  duSexe,
  fauteLisible,
  fautesDuPersonnage,
  libelleDe,
  nomme,
  parseSceneDeProjet,
  physiqueEnUneLigne,
  ProjetRefuse,
  type BrouillonSuivi,
  type CreatorDraft,
  type Scene,
  type SceneEntity,
} from './atelier';
import { suiviALaDivinite } from './magie';
import { CLE_DU_PNJ_EN_COURS_V2, CLE_DU_STOCKAGE_V2, convertirLeDocumentV2 } from './conversion-v2';
import { CLE_DU_PNJ_EN_COURS_V3, CLE_DU_STOCKAGE_V3, convertirLeDocumentV3 } from './conversion-v3';
import { CLE_DU_PNJ_EN_COURS_V4, CLE_DU_STOCKAGE_V4, convertirLeDocumentV4 } from './conversion-v4';
import { CLE_DU_PNJ_EN_COURS_V5, CLE_DU_STOCKAGE_V5, convertirLeDocumentV5 } from './conversion-v5';
import { auxNomsDuJour, CLE_DU_PNJ_EN_COURS_V6, CLE_DU_STOCKAGE_V6, convertirLeDocumentV6 } from './conversion-v6';
import { LONGUEURS, SORTES_DE_DESCRIPTIONS, type Descriptions } from '../../src/hote/ficheDePnj';

/** Les deux camps d'une rencontre de l'atelier. */
export type CampDeLAtelier = Extract<CampDeLaRencontre, 'groupe' | 'ennemis'>;

/** La marque du document de l'atelier. */
export const FORMAT = 'atelier-des-pnj';
/** La clé du document au stockage du navigateur. */
export const CLE_DU_STOCKAGE = 'atelier-des-pnj-v7';
/** La clé du PNJ en cours au stockage du navigateur, repris au rechargement. MyEdO/game#5817 */
export const CLE_DU_PNJ_EN_COURS = 'atelier-des-pnj-v7-en-cours';
/** Les champs que « Un autre » ne tire pas, figés par leur cadenas. MyEdO/game#5817 ; MyEdO/game#6622 */
export const CADENAS = ['profil', 'carriere', 'classe', 'niveau', 'nom', 'genre', 'dieu'] as const;
export type Cadenas = (typeof CADENAS)[number];

/** Un PNJ gardé : son entité, ses notes ; ce que l'encadré imprime au-dessus de
 *  sa fiche, son sous-titre s'il l'écrit, sa description d'accroche et, si l'auteur les y met, son apparence et ses notes
 *  (MyEdO/game#5815), sa bourse s'il l'y met (MyEdO/game#5816, MyEdO/game#5817), les descriptions qu'il y imprime et les
 *  champs qu'il fige au hasard (MyEdO/game#5817) ; créé façon PJ, le brouillon que sa fiche suit et sa
 *  divinité à part (`BrouillonSuivi`). */
export interface PnjGarde extends Partial<BrouillonSuivi> {
  entite: SceneEntity; notes?: string; sousTitre?: string;
  apparence?: string; description?: string; apparenceDansLEncadre?: true; notesDansLEncadre?: true; bourseDansLEncadre?: true; descriptions?: Descriptions; cadenas?: Cadenas[];
}

/** Une rencontre gardée : son nom ; sa scène, et l'id de la rencontre de la scène
 *  qu'on lance, `null` tant qu'aucun PNJ n'y est enrôlé sur un plateau. MyEdO/game#6549 */
export interface RencontreGardee { nom: string; scene: Scene; combat: string | null }

/** L'enveloppe d'un PNJ, l'entité jugée à part. */
const enveloppeSchema = z.strictObject({
  entite: z.unknown(), notes: z.string().optional(), sousTitre: z.string().optional(),
  apparence: z.string().optional(), description: z.string().optional(), apparenceDansLEncadre: z.literal(true).optional(), notesDansLEncadre: z.literal(true).optional(),
  bourseDansLEncadre: z.literal(true).optional(), brouillon: z.unknown().optional(), divinite: z.string().optional(),
  descriptions: z.strictObject({ sortes: z.array(z.enum(SORTES_DE_DESCRIPTIONS.map(([k]) => k))), longueur: z.enum(LONGUEURS.map(([k]) => k)) }).optional(),
  cadenas: z.array(z.enum(CADENAS)).optional(),
});
/** Une rencontre, sa scène jugée à part. */
const rencontreSchema = z.strictObject({ nom: z.string().min(1), scene: z.unknown(), combat: z.string().nullable() });
/** Le document : sa marque, sa version, ses PNJ, ses rencontres. */
const documentSchema = z.strictObject({ format: z.literal(FORMAT), version: z.literal(7), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) });

/** Les PNJ et les rencontres qu'une lecture refuse, tels qu'écrits : le document les garde. MyEdO/game#7794 */
export interface Ecartes { pnj: readonly unknown[]; rencontres: readonly unknown[] }
/** Ce qu'une lecture du document garde, ce qu'elle écarte, et ce qu'elle dit : chaque écarté, chaque brouillon qui ne se
 *  reprend pas. */
export interface Lecture { pnj: PnjGarde[]; rencontres: RencontreGardee[]; ecartes: Ecartes; refus: string[] }

/** Le refus d'un export de l'atelier d'origine. */
export const REFUS_DE_LA_VERSION_1 = 'Ce fichier vient de l’ancien atelier : importez-le par « Fichiers et thème ».';

/** Ce que l'atelier dit du brouillon de `ent` qui ne se reprend pas, pour la raison `raison`, sans son point final,
 *  `null` s'il est illisible. MyEdO/game#7427 */
export const brouillonPerdu = (ent: SceneEntity, raison: string | null): string =>
  `${auNomFixe(ent).label ?? ent.id} : sa création pas à pas ne se reprend pas (${raison?.replace(/\.$/, '') ?? 'ses choix ne se lisent pas'}).`;

/** Le brouillon suivi que `ent` garde, lu de `brut` et de sa divinité `divinite`, ou la raison qui le refuse (`brouillonPerdu`) : la porte du
 *  brouillon écrit (`brouillonALaForme`), son édition et ses étapes (`refusDeLEdition`, `refusDuBrouillon`), puis
 *  l'espèce et la première carrière de `ent`, dont rien ne ferme les carrières suivantes
 *  (`etapeFermee`). MyEdO/game#7427 */
function lireLeSuivi(ent: SceneEntity, brut: unknown, divinite: string | undefined): BrouillonSuivi | { raison: string | null } {
  if (!ent.heros) return { raison: 'ce PNJ n’est pas créé façon PJ' };
  const lu = brouillonALaForme(brut, catalogue());
  if ('ecart' in lu) return { raison: lu.refus };
  const refus = humanizeRefus(refusDeLEdition(lu.brouillon.procedure, catalogue()) ?? refusDuBrouillon(lu.brouillon, catalogue()), catalogue());
  if (refus !== null) return { raison: refus };
  const { species, carrieres } = ent.heros;
  if (lu.brouillon.speciesId !== species.id) return { raison: 'son brouillon est d’une autre espèce que sa fiche' };
  if (lu.brouillon.careerId !== Object.keys(carrieres)[0]) return { raison: 'son brouillon est d’une autre carrière que sa fiche' };
  const fermee = etapeFermee(species.id, carrieres);
  if (fermee) return { raison: `${libelleDe('careers', fermee.id)} : ${fermee.raison}` };
  return suiviALaDivinite(lu.brouillon, divinite);
}

/** Le PNJ `x`, `rang`-ième du document, admis, sans son brouillon et le disant (`dit`) si celui-ci ne se reprend pas
 *  (`lireLeSuivi`) ; ou le refus qui l'écarte. */
function lireUnPnj(x: unknown, rang: number): { pnj: PnjGarde; dit?: string } | { refus: string } {
  const env = enveloppeSchema.safeParse(x);
  if (!env.success) return { refus: `PNJ ${rang} : ${env.error.issues[0].message}` };
  const fautes = fautesDuPersonnage(env.data.entite);
  if (fautes.length || (env.data.entite as { kind?: unknown }).kind !== 'personnage') {
    return { refus: `PNJ ${rang} : ${fautes.map(fauteLisible).join(' ; ') || 'ce n’est pas un personnage'}` };
  }
  const { brouillon: brut, divinite, ...enveloppe } = env.data;
  const entite = env.data.entite as SceneEntity;
  const pnj = { ...enveloppe, entite };
  if (brut === undefined) return { pnj };
  const suivi = lireLeSuivi(entite, brut, divinite);
  return 'raison' in suivi ? { pnj, dit: brouillonPerdu(entite, suivi.raison) } : { pnj: { ...pnj, ...suivi } };
}

/** La rencontre neuve `nom` : l'arène vide en plein jour (`areneDuCombat`), et sa rencontre. MyEdO/game#6549 */
export const rencontreNeuve = (nom: string): RencontreGardee =>
  ({ nom, scene: areneDuCombat({ effectif: 0, adversaires: [], lumiere: 'jour' }), combat: RENCONTRE_DE_L_ARENE });

/** Les rencontres `bruts` admises, et le refus de chaque écartée : d'un nom déjà pris, d'une scène que la porte du noyau
 *  refuse sous le catalogue de l'atelier, ou dont la rencontre à lancer n'est pas dans sa scène. MyEdO/game#6549 */
export function lireLesRencontres(bruts: readonly unknown[]): { rencontres: RencontreGardee[]; ecartees: unknown[]; refus: string[] } {
  const lues: { rencontres: RencontreGardee[]; ecartees: unknown[]; refus: string[] } = { rencontres: [], ecartees: [], refus: [] };
  const ecarter = (x: unknown, raison: string): void => { lues.ecartees.push(x); lues.refus.push(raison); };
  bruts.forEach((x, i) => {
    const r = rencontreSchema.safeParse(x);
    if (!r.success) return ecarter(x, `Rencontre ${i + 1} : ${r.error.issues[0].message}`);
    const { nom, combat } = r.data;
    if (lues.rencontres.some((l) => l.nom === nom)) return ecarter(x, `Rencontre « ${nom} » : ce nom est déjà celui d’une autre rencontre`);
    let scene: Scene;
    try {
      scene = parseSceneDeProjet(r.data.scene, catalogue());
    } catch (err) {
      if (!(err instanceof ProjetRefuse)) throw err;
      return ecarter(x, `Rencontre « ${nom} » : ${err.message}`);
    }
    if (combat !== null && !scene.encounters.some((enc) => enc.id === combat)) return ecarter(x, `Rencontre « ${nom} » : la rencontre « ${combat} » n’est pas dans sa scène`);
    lues.rencontres.push({ nom, scene, combat });
  });
  return lues;
}

/** Le document lu dans `texte` (`lireLeBrut`) ; un texte illisible est refusé. */
export function lireLeDocument(texte: string): Lecture | { erreur: string } {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { erreur: 'Ce fichier n’est pas un document de l’atelier.' };
  }
  return lireLeBrut(brut);
}

/** Le document brut `lu` admis : ses PNJ et ses rencontres, et ce que sa lecture dit ; aux noms du jour
 *  (`auxNomsDuJour`) puis, des versions 2 à 6, mené de version en version (`convertirLeDocumentV2` à `convertirLeDocumentV6`) ;
 *  d'un autre format ou de la version 1, refusé entier. */
export function lireLeBrut(lu: unknown): Lecture | { erreur: string } {
  const tete = z.looseObject({ format: z.literal(FORMAT), version: z.number() }).safeParse(lu);
  if (!tete.success) return { erreur: 'Ce fichier n’est pas un document de l’atelier.' };
  if (tete.data.version === 1) return { erreur: REFUS_DE_LA_VERSION_1 };
  const lecture: { pnj: PnjGarde[]; ecartes: { pnj: unknown[]; rencontres: unknown[] }; refus: string[] } = { pnj: [], ecartes: { pnj: [], rencontres: [] }, refus: [] };
  let { version } = tete.data;
  let brut: unknown = auxNomsDuJour(tete.data, version < 7);
  for (const [de, convertir] of [[2, convertirLeDocumentV2], [3, convertirLeDocumentV3], [4, convertirLeDocumentV4], [5, convertirLeDocumentV5], [6, convertirLeDocumentV6]] as const) {
    if (version !== de) continue;
    const converti = convertir(brut);
    if ('erreur' in converti) return converti;
    lecture.refus.push(...converti.refus);
    lecture.ecartes.pnj.push(...converti.ecartes?.pnj ?? []);
    lecture.ecartes.rencontres.push(...converti.ecartes?.rencontres ?? []);
    brut = converti.document;
    version = de + 1;
  }
  const doc = documentSchema.safeParse(brut);
  if (!doc.success) return { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
  doc.data.pnj.forEach((x, i) => {
    const p = lireUnPnj(x, i + 1);
    if ('refus' in p) {
      lecture.ecartes.pnj.push(x);
      return void lecture.refus.push(p.refus);
    }
    lecture.pnj.push(p.pnj);
    if (p.dit) lecture.refus.push(p.dit);
  });
  const { rencontres, ecartees, refus } = lireLesRencontres(doc.data.rencontres);
  return { pnj: lecture.pnj, rencontres, ecartes: { pnj: lecture.ecartes.pnj, rencontres: [...lecture.ecartes.rencontres, ...ecartees] }, refus: [...lecture.refus, ...refus] };
}

const AUCUN_ECARTE: Ecartes = { pnj: [], rencontres: [] };
/** Le document des PNJ `pnj` et des rencontres `rencontres`, suivis des `ecartes`, en texte. */
export const ecrireLeDocument = (pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], ecartes = AUCUN_ECARTE): string =>
  JSON.stringify({ format: FORMAT, version: 7, pnj: [...pnj, ...ecartes.pnj], rencontres: [...rencontres, ...ecartes.rencontres] }, null, 1);

/** Un convertisseur d'une version du document : le document brut de la version suivante, ce que la conversion dit et ce
 *  qu'elle écarte, ou l'erreur qui le refuse entier. */
export type Conversion = { document: unknown; refus: string[]; ecartes?: Ecartes } | { erreur: string };

/** Garde les PNJ `pnj`, les rencontres `rencontres` et les `ecartes` sous la clé `cle` au stockage du navigateur ; faux
 *  si le stockage est absent ou refuse. */
const garder = (cle: string, pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], ecartes?: Ecartes): boolean =>
  ecrireLeTexte(stockageWeb('localStorage'), cle, ecrireLeDocument(pnj, rencontres, ecartes));

/** La clé où se garde le texte illisible de la clé `cle`. MyEdO/game#7794 */
export const cleDeLIllisible = (cle: string): string => `${cle}-illisible`;

/** Le document gardé sous la clé `cle` au stockage du navigateur (`stockageWeb`), et ce que sa lecture dit ; sans lui,
 *  celui de la première des clés `anciennes` qui en porte un, converti, réécrit sous `cle` et retiré de la sienne si la
 *  conversion n'a rien refusé ; vide sans stockage ni document. Illisible, son texte se garde à part (`cleDeLIllisible`). */
function charger(cle: string, ...anciennes: string[]): Lecture {
  const stockage = stockageWeb('localStorage');
  const tenue = [cle, ...anciennes].find((k) => lireLeTexte(stockage, k) !== null);
  const vide = { pnj: [], rencontres: [], ecartes: AUCUN_ECARTE };
  if (tenue === undefined) return { ...vide, refus: [] };
  const texte = lireLeTexte(stockage, tenue)!;
  const lu = lireLeDocument(texte);
  if ('erreur' in lu) {
    ecrireLeTexte(stockage, cleDeLIllisible(tenue), texte);
    return { ...vide, refus: [lu.erreur] };
  }
  if (tenue !== cle && garder(cle, lu.pnj, lu.rencontres, lu.ecartes) && !lu.refus.length) retirerLaCle(stockage, tenue);
  return lu;
}

/** Les PNJ et les rencontres gardés au stockage du navigateur, et le refus de chaque écarté. */
export const chargerMesPnj = (): Lecture => charger(CLE_DU_STOCKAGE, CLE_DU_STOCKAGE_V6, CLE_DU_STOCKAGE_V5, CLE_DU_STOCKAGE_V4, CLE_DU_STOCKAGE_V3, CLE_DU_STOCKAGE_V2);
/** Garde les PNJ `pnj`, les rencontres `rencontres` et les `ecartes` au stockage du navigateur ; faux si le stockage est
 *  absent ou refuse. */
export const garderMesPnj = (pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], ecartes: Ecartes): boolean => garder(CLE_DU_STOCKAGE, pnj, rencontres, ecartes);
/** Le texte du document au stockage du navigateur, que chaque onglet de l'atelier réécrit. MyEdO/game#7794 */
export const texteDeMesPnj = (): string | null => lireLeTexte(stockageWeb('localStorage'), CLE_DU_STOCKAGE);
/** Le PNJ en cours gardé au stockage du navigateur, absent s'il n'y en a pas, neuf tel qu'il est né (`ne`), et ce que sa
 *  lecture dit. MyEdO/game#5817, MyEdO/game#7794 */
export function chargerLePnjEnCours(): { pnj?: PnjGarde; ne?: PnjGarde; refus: string[] } {
  const { pnj: [pnj, ne], refus } = charger(CLE_DU_PNJ_EN_COURS, CLE_DU_PNJ_EN_COURS_V6, CLE_DU_PNJ_EN_COURS_V5, CLE_DU_PNJ_EN_COURS_V4, CLE_DU_PNJ_EN_COURS_V3, CLE_DU_PNJ_EN_COURS_V2);
  return { pnj, ne, refus };
}
/** Garde le PNJ en cours `p` et, neuf, tel qu'il est né (`ne`), ou qu'il n'y en a pas, au stockage du navigateur.
 *  MyEdO/game#5817, MyEdO/game#7794 */
export const garderLePnjEnCours = (p?: PnjGarde, ne?: PnjGarde): boolean => garder(CLE_DU_PNJ_EN_COURS, [p, ne].filter((x) => x !== undefined), []);

/** Le début de la ligne des notes qui tient la Motivation du brouillon. MyEdO/game#7427 */
const LIGNE_DE_LA_MOTIVATION = 'Motivation : ';
const motivationEnNote = (d: CreatorDraft): string => entreeDe('motivations', d.motivation, catalogue())?.label ?? '';

/** `notes` où la ligne qui commence par `prefixe` porte `texte` : remplacée à sa place, ajoutée à la fin si elle manque,
 *  retirée si `texte` est vide. */
function aLaLigne(notes: string, prefixe: string, texte: string): string {
  const lignes = notes ? notes.split('\n') : [];
  const i = lignes.findIndex((l) => l.startsWith(prefixe));
  lignes.splice(i < 0 ? lignes.length : i, i < 0 ? 0 : 1, ...(texte ? [prefixe + texte] : []));
  return lignes.join('\n');
}

/** Le brouillon `d` au sexe et au nom de `ent`, que l'atelier a pu changer : la création reprise s'ouvre sur le personnage
 *  montré. MyEdO/game#7427 */
export const aLIdentiteDe = (d: CreatorDraft, ent: SceneEntity): CreatorDraft =>
  ({ ...d, label: ent.label ?? d.label, apparence: { ...d.apparence, sex: ent.appearance?.sex ?? d.apparence.sex } });

/** Le personnage `ent`, sous l'enveloppe `enveloppe`, à l'identité du brouillon `apres` : son sexe, son nom, son physique
 *  (l'apparence de l'encadré), sa bourse tirée, sa motivation (`LIGNE_DE_LA_MOTIVATION`). Neuf (`avant`
 *  absent), tout ce que le brouillon en porte ; repris, chaque trait changé entre `avant` et `apres`, les autres
 *  laissés : le physique d'`avant` remplacé où l'apparence le tient, sinon le neuf à la suite ; la bourse, si `ent` n'en
 *  écrit pas d'autre que celle d'`avant` ; l'encadré reçoit l'apparence ou la bourse qui naît. MyEdO/game#7427 */
export function identiteDuBrouillon(ent: SceneEntity, enveloppe: Omit<PnjGarde, 'entite'>, avant: CreatorDraft | undefined, apres: CreatorDraft): PnjGarde {
  /** Le trait `lire` d'`apres`, s'il est à écrire. */
  const change = <T>(lire: (d: CreatorDraft) => T): { v: T } | undefined => {
    const v = lire(apres);
    return avant && JSON.stringify(lire(avant)) === JSON.stringify(v) ? undefined : { v };
  };
  const bourseDe = (d: CreatorDraft) => etatCivilDuBrouillon(d, catalogue()).bourse ?? undefined;
  const [sexe, nom, physique, bourse] = [change((d) => d.apparence.sex), change((d) => d.label.trim()), change(physiqueEnUneLigne), change(bourseDe)];
  let entite = nomme(sexe ? duSexe(ent, sexe.v) : ent, nom?.v ?? ent.label ?? apres.label);
  const { apparence = '', apparenceDansLEncadre, bourseDansLEncadre, notes: tenues = '', ...reste } = enveloppe;
  const { ecrite } = bourseDuPersonnage(ent);
  const tiree = avant && bourseDe(avant);
  if (bourse && (!ecrite || (tiree && toBrass(tiree) === toBrass(ecrite)))) entite = aLaBourse(entite, bourse.v);
  const segment = avant && physiqueEnUneLigne(avant);
  const suite = (v: string) => (v && apparence ? `${apparence}${/\p{P}\s*$/u.test(apparence) ? ' ' : ', '}${v}` : v || apparence);
  const ligne = physique ? (segment && apparence.includes(segment) ? apparence.replace(segment, () => physique.v) : suite(physique.v)) : apparence;
  const motivation = change(motivationEnNote);
  const notes = motivation ? aLaLigne(tenues, LIGNE_DE_LA_MOTIVATION, motivation.v) : tenues;
  return {
    ...reste, entite, ...(notes ? { notes } : {}), ...(ligne ? { apparence: ligne } : {}),
    ...(apparenceDansLEncadre || (!apparence && ligne) ? { apparenceDansLEncadre: true } : {}),
    ...(bourseDansLEncadre || (!ecrite && bourse?.v) ? { bourseDansLEncadre: true } : {}),
  };
}
