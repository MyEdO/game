/** Le convertisseur du document de l'Atelier des PNJ de la version 6, où l'entité, le brouillon et la scène gardent leurs
 *  anciens noms de champ, en document brut de la version 7, à ceux du jour : appelé par la lecture du document
 *  (`lireLeBrut`). `auxNomsDuJour` passe avant toute conversion d'une version antérieure, qui juge l'entité et la scène
 *  par le noyau du jour. À retirer le 2027-06-27. MyEdO/game#1463 */
import { z } from 'zod';
import { estObjet } from '../../src/lib/objet.mjs';
import { entreeDe } from '../../src/noyau';
import { catalogue } from './atelier';
import { FORMAT, type Conversion } from './mesPnj';

/** La clé du document de la version 6 au stockage du navigateur. */
export const CLE_DU_STOCKAGE_V6 = 'atelier-des-pnj-v6';
/** La clé du PNJ en cours de la version 6 au stockage du navigateur. */
export const CLE_DU_PNJ_EN_COURS_V6 = 'atelier-des-pnj-v6-en-cours';

type Objet = Record<string, unknown>;
type Noms = Readonly<Record<string, string | ((porteur: Objet) => string)>>;

/** Le nom du jour de chaque champ d'une entité ou d'une scène, selon son porteur quand deux notions partageaient l'ancien. */
const NOMS: Noms = {
  alignement: 'align', allonge: 'reach', ammo: 'munitions', apparence: 'appearance', archetype: 'merchantArchetype', bonusSL: 'drAjoutes',
  choices: 'choix', cible: 'target', competence: 'skill', competences: 'skills', cond: 'when', day: 'jour', days: 'jours',
  difficulte: 'difficulty', factor: 'facteur', fret: 'cargo', groups: 'groupes', hauteur: 'hauteurM', hour: 'heure', level: 'niveau',
  levels: 'niveaux', location: 'localisation', maladie: 'disease', month: 'mois', mouvement: 'movement', nombre: 'count', onFailure: 'enCasDEchec',
  pourcent: 'pct', prix: 'price', profile: 'profilDuToit', qty: 'count', qualites: 'qualities', quality: 'qualiteDuRepos', quand: 'when',
  qui: 'who', radiusMeters: 'radiusM', rayonM: 'radiusM', regle: 'rule', requireSL: 'drRequis', roleId: 'role', sl: 'dr', sort: 'spell',
  sorts: 'spells', text: 'texte', threshold: 'seuil', valeur: 'value', weeks: 'semaines', winds: 'ventsDeMagie', wounds: 'blessures', year: 'annee',
  condition: (x) => (x.kind === 'si' ? 'condition' : 'etat'),
  domaine: (x) => (x.type === 'chasser' ? 'terresGardees' : 'domain'),
  largeur: (x) => (x.type === 'partiesDuChantier' ? 'longueurM' : 'largeurM'),
};
/** Le nom du jour des champs que la version 7 a aussi écrits sous l'ancien : le texte d'un Talent qui prédit une mort
 *  (MyEdO/game#1621), le camp d'un membre de rencontre (MyEdO/game#5210). */
const NOMS_DE_LA_VERSION_7: Noms = {
  spec: (x) => (typeof x.id === 'string' && entreeDe('talents', x.id, catalogue())?.destinee ? 'prediction' : 'spec'),
  side: (x) => (estObjet(x.entityId) ? 'camp' : 'side'),
};
/** Le camp du jour de chaque côté d'un membre de rencontre. MyEdO/game#5210 */
const CAMPS: Readonly<Record<string, string>> = { allie: 'groupe', ennemi: 'ennemis' };
/** Le nom du jour de chaque champ du brouillon. */
const NOMS_DU_BROUILLON: Noms = { eyes: 'yeux', hair: 'cheveux' };

/** `v`, chaque champ à son nom du jour (`noms`), à toute profondeur et à son rang. */
function renomme(v: unknown, noms: Noms): unknown {
  if (Array.isArray(v)) return v.map((x) => renomme(x, noms));
  if (!estObjet(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => {
    const nom = Object.prototype.hasOwnProperty.call(noms, k) ? noms[k] : k;
    const duJour = typeof nom === 'function' ? nom(v) : nom;
    return [duJour, k === 'side' && duJour === 'camp' ? CAMPS[String(x)] ?? x : renomme(x, noms)];
  }));
}

/** Le document `brut` d'une version d'avant la 7, ou de la 7 (`NOMS_DE_LA_VERSION_7`) : l'entité et le brouillon de chaque
 *  PNJ et la scène de chaque rencontre aux noms du jour, le reste tel quel. */
export function auxNomsDuJour(brut: Objet, avantLa7: boolean): Objet {
  const noms = { ...(avantLa7 ? NOMS : {}), ...NOMS_DE_LA_VERSION_7 };
  const chacun = (cle: string, champs: Readonly<Record<string, Noms>>) =>
    (Array.isArray(brut[cle]) ? { [cle]: brut[cle].map((x: unknown) => (estObjet(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Object.prototype.hasOwnProperty.call(champs, k) ? renomme(v, champs[k]) : v])) : x)) } : {});
  return { ...brut, ...chacun('pnj', { entite: noms, ...(avantLa7 ? { brouillon: NOMS_DU_BROUILLON } : {}) }), ...chacun('rencontres', { scene: noms }) };
}

/** Le document de la version 6 `brut`, déjà aux noms du jour (`auxNomsDuJour`), en document brut de la version 7 ; un
 *  document qui n'est pas de la version 6 est refusé entier. */
export function convertirLeDocumentV6(brut: unknown): Conversion {
  const doc = z.strictObject({ format: z.literal(FORMAT), version: z.literal(6), pnj: z.array(z.unknown()), rencontres: z.array(z.unknown()) }).safeParse(brut);
  return doc.success ? { document: { ...doc.data, version: 7 }, refus: [] } : { erreur: `Document de l’atelier illisible : ${doc.error.issues[0].message}` };
}
