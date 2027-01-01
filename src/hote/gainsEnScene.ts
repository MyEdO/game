/**
 * LES GAINS EN SCÈNE (MyEdO/game#7875) : ce que le groupe vient de gagner, une image et un nombre par chose, au bout d'une
 * bataille (`recitEnScene`) comme d'une fouille (`trouvailleEnScene`, `fouilleEnScene`).
 */
import {
  catalogueDu, desEgaux, entreeDe, estUnBien, estUnGain, faitsDe, fouilleAuJournal, fromBrass, iconeDeLObjet, itemLabel, membresDeLaCompagnieDuGroupe, nomEnVue, rangeeDeSite, toBrass,
  type Catalogue, type DeDeFouille, type Designe, type ItemInstance, type Jeu, type LigneDuJournal,
} from '../noyau/index';
import { t } from '../i18n';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Argent = ReturnType<typeof fromBrass>;

/** Une chose gagnée : son image, son `nombre` ou son `argent`, son nom ; `precieux` : elle se vend au cours d'un marché. */
export interface GainEnScene { id: string; nom: string; icone: string; precieux: boolean; nombre?: number; argent?: Argent }

/** L'argent gagné, aucun gain sans lui. */
export const gainDArgent = (argent: Argent): GainEnScene[] =>
  (toBrass(argent) > 0 ? [{ id: 'argent', nom: t('ecran.gain.argent'), icone: 'ressource/bourse', precieux: false, argent }] : []);

/** L'objet `trapping` se vend-il au cours d'un marché (`TrappingData.valeurDeRevente`) ? */
export const auCoursDuMarche = (trapping: string | undefined, cat: Catalogue): boolean => typeof entreeDe('trappings', trapping, cat)?.valeurDeRevente === 'object';

/** Les objets `objets`, un gain par nom. */
export function gainsDObjets(objets: readonly ItemInstance[], cat: Catalogue): GainEnScene[] {
  const parNom = new Map<string, GainEnScene>();
  for (const i of objets) {
    const nom = itemLabel(i, cat), deja = parNom.get(nom);
    parNom.set(nom, { id: `objet/${nom}`, nom, icone: iconeDeLObjet(i, cat), precieux: auCoursDuMarche(i.trappingId, cat), nombre: (deja?.nombre ?? 0) + (i.qty ?? 1) });
  }
  return [...parNom.values()];
}

const entreeDeLaLigne = (l: LigneDuJournal) => (l.de === 'journal' ? l.entree : l.evenement.entree);

/** La ligne `l` du journal dit-elle un bien entré ou sorti ? */
export const ditUnBien = (l: LigneDuJournal): boolean => faitsDe([entreeDeLaLigne(l)]).some(estUnBien);

/** Le héros qui a trouvé, et ce qu'il a trouvé. */
export interface Trouvaille { par: { id: string; nom: string }; gains: GainEnScene[] }

/** Ce que le groupe a trouvé et le héros qui l'a trouvé : les biens des siens que disent les lignes `journal`, ce que les siens se passent de
 *  l'un à l'autre déduit ; `null` sans gain. */
export function trouvailleEnScene(s: Partie, journal: readonly LigneDuJournal[]): Trouvaille | null {
  const siens = new Set(membresDeLaCompagnieDuGroupe(s).map((h) => h.id));
  const biens = faitsDe(journal.map(entreeDeLaLigne)).filter(estUnBien).filter((f) => siens.has(f.cible));
  const par = biens.find(estUnGain)?.cible;
  const qui = par === undefined ? null : nomEnVue(s, par);
  if (par === undefined || qui === null) return null;
  const cat = catalogueDu(s);
  const objets = new Map<string, GainEnScene>();
  let laiton = 0;
  for (const f of biens) {
    if (f.genre === 'argent') { laiton += f.valeur; continue; }
    if ('possession' in f.objet) continue;
    const trapping = 'trapping' in f.objet ? f.objet.trapping : undefined;
    const nom = 'trapping' in f.objet ? f.objet.nom : f.objet.custom;
    objets.set(nom, { id: `objet/${nom}`, nom, icone: iconeDeLObjet({ trappingId: trapping }, cat), precieux: auCoursDuMarche(trapping, cat), nombre: (objets.get(nom)?.nombre ?? 0) + f.valeur });
  }
  const gains = [...[...objets.values()].filter((g) => g.nombre! > 0).sort((a, b) => Number(b.precieux) - Number(a.precieux)), ...gainDArgent(fromBrass(Math.max(0, laiton)))];
  return gains.length ? { par: { id: par, nom: qui }, gains } : null;
}

/** La main de dés d'une fouille : chaque dé, qui l'a jeté, s'il est l'un des égaux qui disent le lieu, et ce que vaut leur somme. */
export interface MainEnScene { des: readonly (DeDeFouille & { egal: boolean })[]; gain: GainEnScene }

/** La dernière fouille de la compagnie du groupe que disent les lignes `journal` (fait `fouille`, jusqu'au fait du tour suivant) : son lieu,
 *  ce qu'il était devenu, en un nom, dans les mots de sa table, ceux de sa fouille vaine quand elle ne rapporte rien, sur sa gravure, la main de dés qui l'a dit, et sa trouvaille ; `null` : elle n'a rien fouillé. */
export function fouilleEnScene(s: Partie, journal: readonly LigneDuJournal[]): { lieu: Designe; titre: string; dits: string[]; gravure: string | null; main: MainEnScene | null; trouvaille: Trouvaille | null } | null {
  const fouille = fouilleAuJournal(journal.map(entreeDeLaLigne), s.compagnieDuGroupe);
  if (!fouille) return null;
  const { fait: { lieu, rangee, main }, debut, fin } = fouille;
  const cat = catalogueDu(s), { desc, vaine, gravure } = rangeeDeSite(rangee.id, cat) ?? {}, trouvaille = trouvailleEnScene(s, journal.slice(debut, fin));
  const ramasse = main && main.des.length ? { des: main.des.map((d, i) => ({ ...d, egal: i < desEgaux(main.des) && desEgaux(main.des) > 1 })), gain: { id: `objet/${main.objet.nom}`, nom: main.objet.nom, icone: iconeDeLObjet({ trappingId: main.objet.id }, cat), precieux: true, nombre: main.n } } : null;
  return { lieu, titre: rangee.nom, dits: [...(desc ? [desc] : []), ...(trouvaille || ramasse?.gain ? [] : [...(vaine ? [vaine] : []), t('ecran.gain.rien')])], gravure: gravure ?? null, main: ramasse, trouvaille };
}

/** Les lignes du journal de `s` qui disent la fouille de la compagnie du groupe au tour que le monde vient de jouer, aucune sans elle. PUR. */
export function fouilleDuTourJoue({ journal, reperesDuJournal, compagnieDuGroupe, tourDeCampagne }: Partie): LigneDuJournal[] {
  const fouille = tourDeCampagne && fouilleAuJournal(journal, compagnieDuGroupe, tourDeCampagne.numero - 1);
  if (!fouille) return [];
  const { heure } = reperesDuJournal[fouille.debut];
  return journal.slice(fouille.debut, fouille.fin).flatMap((entree, i) => (reperesDuJournal[fouille.debut + i].heure === heure ? [{ de: 'journal', entree, heure }] : []));
}
