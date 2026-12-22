/**
 * LA PROCÉDURE DU ROSTER d'un hôte (#3041), sur le `Stockage` qu'il fournit : charger, montrer, ajouter, retirer,
 * mettre à jour, engager un héros, l'exporter en fichier, en importer un. La forme et ses transformations sont celles du noyau
 * (`noyau/persistance/roster.ts`). Chaque jeu a son roster, sous ses clés (`RosterDuJeu`), jugé sous le catalogue du jeu
 * que chaque geste reçoit : un jeu ne lit ni n'écrit jamais le roster d'un autre (MyEdO/game#5218). Tout chargement qui
 * retire ou élague le roster stocké écrit son TÉMOIN dans le même `Stockage` (#1463 LD.1), quel que soit le geste qui
 * charge ; `prendreLesTemoinsDuRoster` le consomme. Sans roster (`null`), ou un stockage qui lève : le roster est vide,
 * l'écriture ne se fait pas.
 */
import {
  humanizeRefus,
  cumulerLesRetraits, ecrireLeRoster, engagement, idDeRosterDuHeros, lireLesRetraits, lireLeRoster,
  nommerLesRetraits, refusDEngagement, rosterAvecLeHeros, rosterExport, rosterImport, type Combatant, type CreatorDraft,
  FORMAT_EXPORT_HEROS, type EntreeDeLEngagement, type FabriqueDuRoster, type RetraitsDElagage, type RosterEntry,
} from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { fileSlug } from '../lib/normalize';
import type { IdDeHerosDuRoster } from '../lib/idDeHerosDuRoster';
import { estObjet } from '../lib/objet.mjs';
import { lireLeTexte, retirerLaCle, type Stockage } from '../lib/stockage';
import { brouillonALaForme } from './brouillonEcrit';
import { prendreLeTemoin, temoigner, type FormeDeTemoin } from './temoin';
import type { JeuQuiSauvegarde } from './sauvegardes';

/** Le roster d'un jeu dans le stockage de son hôte : ce stockage, et le jeu, dont l'`id` porte les clés du roster. */
export interface RosterDuJeu {
  readonly stockage: Stockage;
  readonly jeu: Pick<JeuQuiSauvegarde, 'id'>;
}

/** La clé de stockage du roster `r` (#3041). */
const cleDuRoster = (r: RosterDuJeu): string => `wfrp4.roster.${r.jeu.id}`;
const cleDesTemoins = (r: RosterDuJeu): string => `wfrp4.roster.${r.jeu.id}.temoins`;

/** Les retraits constatés par les chargements du roster, cumulés jusqu'à leur prise : `retire` : un roster d'un
 *  autre format, ou illisible, est sorti du stockage ; `elagage` : les ids élagués de ses héros (#1463 LD.1). */
export interface TemoinsDuRoster {
  retire: boolean;
  elagage: RetraitsDElagage | null;
}

const TEMOINS_DU_ROSTER: FormeDeTemoin<TemoinsDuRoster> = {
  lire: (v) => {
    if (v === null || typeof v !== 'object') return null;
    const t = v as Partial<Record<keyof TemoinsDuRoster, unknown>>;
    return { retire: t.retire === true, elagage: lireLesRetraits(t.elagage) };
  },
  cumuler: (avant, nouveau) => ({
    retire: !!avant?.retire || nouveau.retire,
    elagage: cumulerLesRetraits(avant?.elagage ?? null, nouveau.elagage),
  }),
};

/** Le roster `r`, lu sous le catalogue `cat` de son jeu ; ce que son chargement retire ou élague est témoigné
 *  (`TemoinsDuRoster`). */
export function chargerLeRoster(r: RosterDuJeu | null, cat: Catalogue): RosterEntry[] {
  if (!r) return [];
  const brut = lireLeTexte(r.stockage, cleDuRoster(r));
  if (!brut) return [];
  const lu = lireLeRoster(brut, cat);
  if (!lu) {
    retirerLaCle(r.stockage, cleDuRoster(r));
    temoigner(r.stockage, cleDesTemoins(r), TEMOINS_DU_ROSTER, { retire: true, elagage: null });
    return [];
  }
  if (lu.retraits) {
    ecrire(r, lu.heros);
    temoigner(r.stockage, cleDesTemoins(r), TEMOINS_DU_ROSTER, { retire: false, elagage: lu.retraits });
  }
  return lu.heros;
}

/** Les témoins cumulés du roster `r`, RETIRÉS du stockage : `null` sans retrait depuis la dernière prise. */
export function prendreLesTemoinsDuRoster(r: RosterDuJeu | null): TemoinsDuRoster | null {
  return r && prendreLeTemoin(r.stockage, cleDesTemoins(r), TEMOINS_DU_ROSTER);
}

/** Ce que disent les témoins `temoins` du roster : ses héros élagués, sinon son retrait ; `null` sans témoin. */
export function avisDuRoster(temoins: TemoinsDuRoster | null): string | null {
  if (temoins?.elagage) return t('picker.roster.elague', { liste: nommerLesRetraits(temoins.elagage) });
  return temoins?.retire ? t('picker.roster.retire') : null;
}

/** Le roster qu'un écran montre : ses entrées, et l'avis de ce que leur chargement a retiré (`null` : rien). */
export interface RosterMontre {
  heros: readonly RosterEntry[];
  avis: string | null;
}

/** Le roster `r` à montrer, lu sous le catalogue `cat` de son jeu : ses entrées, et l'avis des témoins de son
 *  chargement (`avisDuRoster`), pris ; sans témoin neuf, l'avis `dit` jusque-là reste. */
export function rosterAMontrer(r: RosterDuJeu | null, cat: Catalogue, dit: string | null): RosterMontre {
  const heros = chargerLeRoster(r, cat);
  return { heros, avis: avisDuRoster(prendreLesTemoinsDuRoster(r)) ?? dit };
}

/** Ajoute `entry` au roster `r`, lu sous le catalogue `cat` de son jeu, en remplaçant l'entrée du même héros. */
export function ajouterAuRoster(r: RosterDuJeu | null, cat: Catalogue, entry: RosterEntry): void {
  ecrire(r, [...chargerLeRoster(r, cat).filter((e) => e.hero.id !== entry.hero.id), entry]);
}

/** ENGAGE le brouillon `d` dans le groupe de `etat` (#3059) : refusé par `refusDEngagement`, rendu `{ refus }` sans
 *  rien écrire ; sinon son entrée (`engagement`) entre au roster `r`, lu sous le catalogue de `etat`, sous l'id
 *  `idDeLEntree` et aux ids de `idDuRoster`, l'entropie de la plateforme (#2907) : le roster traverse parties, sessions et
 *  sièges. L'`entree` rendue (`EntreeDeLEngagement`, surface du noyau) est celle où le noyau fait entrer le brouillon
 *  (`intentionDEngagement`) : ajouté avec sa Richesse sous l'id de son entrée, ou, en édition, en place du héros
 *  `heroId`, qui garde son id. Le héros édité garde son entrée de roster (`idDeRosterDuHeros`), ou reçoit `idDeLEntree`. */
export function engagerLeHeros(
  r: RosterDuJeu | null,
  etat: Parameters<typeof refusDEngagement>[0] & { catalogue: Catalogue },
  d: CreatorDraft,
  idDuRoster: FabriqueDuRoster,
  idDeLEntree: IdDeHerosDuRoster,
  heroId?: string,
): { refus: string } | { entree: Extract<EntreeDeLEngagement, { idDeLEntree: unknown }> } {
  const refus = refusDEngagement(etat, d, { heroId });
  if (refus) return { refus: humanizeRefus(refus, etat.catalogue) };
  const edite = heroId === undefined ? undefined : etat.party.find((h) => h.id === heroId);
  const entree = engagement(d, idDuRoster, (edite && idDeRosterDuHeros(chargerLeRoster(r, etat.catalogue), edite, etat.catalogue)) ?? idDeLEntree, etat.catalogue);
  ajouterAuRoster(r, etat.catalogue, entree);
  return { entree: { idDeLEntree: entree.hero.id, heroId } };
}

/** Retire du roster `r`, lu sous le catalogue `cat` de son jeu, l'entrée du héros `heroId`. */
export function retirerDuRoster(r: RosterDuJeu | null, cat: Catalogue, heroId: string): void {
  ecrire(r, chargerLeRoster(r, cat).filter((e) => e.hero.id !== heroId));
}

/** Un fichier qu'un hôte remet au joueur : son nom, son texte. */
export interface FichierARemettre {
  nom: string;
  texte: string;
}

/** Le fichier d'export du héros `heroId` du roster `r`, lu sous le catalogue `cat` de son jeu (`rosterExport`), nommé
 *  de son nom ; `null` si le roster ne le porte pas. */
export function fichierDuHeros(r: RosterDuJeu | null, cat: Catalogue, heroId: string): FichierARemettre | null {
  const entree = chargerLeRoster(r, cat).find((e) => e.hero.id === heroId);
  return entree ? { nom: `wfrp4-perso-${fileSlug(entree.hero.label)}.json`, texte: rosterExport(entree) } : null;
}

/** Importe au roster `r` le héros du fichier d'export `texte`, jugé sous le catalogue `cat` de son jeu : le brouillon
 *  d'un fichier au format du jour (`FORMAT_EXPORT_HEROS`) passe sa porte (`brouillonALaForme`), qui refuse par sa phrase de jeu, à défaut comme un fichier invalide, puis le fichier
 *  (`rosterImport`), en remplaçant l'entrée du même héros : `{ refus }`, l'erreur d'un fichier refusé, rien n'étant
 *  écrit ; sinon `{ avis }`, ce que l'élagage a retiré du héros importé, `null` s'il entre entier. */
export function importerAuRoster(r: RosterDuJeu | null, cat: Catalogue, texte: string): { refus: string } | { avis: string | null } {
  let doc: unknown = null;
  try {
    doc = JSON.parse(texte);
  } catch {
    // illisible : `rosterImport` le refuse de sa raison
  }
  if (estObjet(doc) && doc.version === FORMAT_EXPORT_HEROS && doc.draft) {
    const porte = brouillonALaForme(doc.draft, cat);
    if ('ecart' in porte) return { refus: porte.refus ?? humanizeRefus({ motif: 'personnageIllisible' }, cat) };
  }
  const lu = rosterImport(texte, cat);
  if (!lu.entry) return { refus: humanizeRefus(lu.error, cat) };
  ajouterAuRoster(r, cat, lu.entry);
  return { avis: lu.retraits ? t('picker.import.elague', { liste: nommerLesRetraits(lu.retraits) }) : null };
}

/** Met à jour l'entrée du héros `hero` DÉJÀ au roster `r`, lu sous le catalogue `cat` de son jeu
 *  (`rosterAvecLeHeros`) ; un héros absent n'y entre pas. Le service `persisterLeHeros` d'un hôte qui a un stockage
 *  (`EntreesDeLaPartie`). */
export function mettreAJourLeRoster(r: RosterDuJeu | null, cat: Catalogue, hero: Combatant): void {
  const heros = rosterAvecLeHeros(chargerLeRoster(r, cat), hero);
  if (heros) ecrire(r, heros);
}

function ecrire(r: RosterDuJeu | null, heros: RosterEntry[]): void {
  try {
    r?.stockage.setItem(cleDuRoster(r), ecrireLeRoster(heros));
  } catch {
    // quota plein / stockage indisponible : on ne casse pas la création pour ça
  }
}
