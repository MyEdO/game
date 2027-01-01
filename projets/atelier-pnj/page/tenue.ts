/** Ce que la page de l'Atelier tient du personnage ouvert et du document, et ce qui l'ouvre ou change son parcours. */
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import type { BilanDeLaRencontre } from '../../../hotes/pions/pageDAtelier';
import {
  valeurDuPersonnage,
  aLIdentifiant,
  auProfil,
  divinitesOffertes,
  diviniteDuSuivi,
  sousTitreDOffice,
  carrieresOuvertes,
  dEspece,
  especesDeCreation,
  etapeFermee,
  faconPJ,
  ficheDuPersonnage,
  figureDuPersonnage,
  libelleDe,
  parcoursDuPersonnage,
  type BrouillonSuivi,
  type Parcours,
  type SceneEntity,
  type Statbloc,
} from '../atelier';
import { brouillonSuiviNeuf, suiviALaDivinite } from '../magie';
import { type AidesChoisies } from '../gabarits';
import { DESCRIPTIONS_D_OFFICE, type Descriptions } from '../../../src/hote/ficheDePnj';
import type { CampDeLAtelier, Cadenas, PnjGarde, Lecture, RencontreGardee } from '../mesPnj';
import { gestesDesRencontres } from '../gestesDesRencontres';

/** Les modes de création d'un PNJ, ses bases : chacune son libellé et sa glose. MyEdO/game#6541 */
export type Mode = 'profil' | 'carriere' | 'heros' | 'statbloc';

/** L'état de la page : l'entité du PNJ, et ce que le formulaire tient hors d'elle. */
export interface Etat {
  /** Un personnage est ouvert : `ent` et son enveloppe sont les siens. Il est gardé si Mes personnages tient son id. */
  ouvert: boolean;
  ent: SceneEntity;
  /** Le personnage tel qu'à l'ouverture de ses réglages, que « Annuler les changements » rend. */
  avant?: PnjGarde;
  /** Le personnage neuf ouvert, tel que son dernier tirage l'a laissé. MyEdO/game#7794 */
  ne?: PnjGarde;
  mode: Mode;
  /** Le profil du bestiaire repris en quittant la façon PJ. */
  profil: string;
  ignorer: boolean;
  /** Le tirage du PNJ courant : son id `pnj-<tirage>`, la graine de sa fiche façon PJ. */
  tirage: number;
  notes: string;
  /** L'apparence et la description d'accroche du PNJ, et ce que sa fiche en imprime (MyEdO/game#5815). */
  sousTitre: string;
  apparence: string;
  description: string;
  apparenceDansLEncadre: boolean;
  notesDansLEncadre: boolean;
  /** La bourse sur la fiche (MyEdO/game#5816, MyEdO/game#5817). */
  bourseDansLEncadre: boolean;
  /** Les descriptions que la fiche imprime (MyEdO/game#5817). */
  descriptions: Descriptions;
  /** Les champs que « Un autre » ne tire pas (MyEdO/game#5817) : ceux d'un personnage neuf venu du hasard, absents de
   *  tout autre. */
  cadenas?: Set<Cadenas>;
  mes: PnjGarde[];
  /** Les rencontres du document (MyEdO/game#6549). */
  rencontres: RencontreGardee[];
  recherche: string;
  /** Ce que « Garder en troupe » garde (MyEdO/game#5817). */
  troupe: { nombre: number; nomsDifferents: boolean; varies: boolean };
  /** Ce que dit le dernier combat de chaque rencontre, par son nom (MyEdO/game#5817, MyEdO/game#6541). */
  bilans: Map<string, BilanDeLaRencontre>;
  /** Les camps d'une rencontre jouée que dirige le joueur (MyEdO/game#6541). */
  aLaMain: Record<CampDeLAtelier, boolean>;
  /** Les rangs choisis dans Mes personnages, absents hors de la sélection. */
  choisis?: Set<number>;
  message: string;
  /** L'aide de création choisie (`<sorte>:<id>`), et le Niveau d'un modèle de carrière. */
  aide: string;
  niveauDAide: number;
  /** Le statbloc avant les aides appliquées, et ces aides : réappliquer une aide repart de lui. */
  aides?: { base: Statbloc; choisies: AidesChoisies };
  /** La Compétence ou le Talent choisi à l'ajout qui attend sa spécialisation (MyEdO/game#5815). */
  aSpecialiser?: { sorte: 'skills' | 'talents'; id: string };
  /** Le brouillon de création du PNJ créé façon PJ, tant que sa fiche le suit (MyEdO/game#5815). */
  brouillon?: BrouillonSuivi;
  /** Le premier profil du bestiaire, celui d'un personnage neuf. */
  readonly premier: string;
  /** Le texte du document tel que cet onglet l'a lu ou écrit la dernière fois, et ce que sa lecture écarte. */
  vu: string | null;
  ecartes: Lecture['ecartes'];
  /** Chaque graine d'un tirage. */
  readonly tirerUneGraine: () => number;
}

/** L'état de la page, et la page des rencontres qui le partage. */
export interface Atelier extends Etat {
  readonly pageDesRencontres: ReturnType<typeof gestesDesRencontres>;
}

/** Le parcours de `ent` : celui de sa fiche de héros, ou le sien. */
export const parcoursDe = parcoursDuPersonnage;

/** Le nom que la fiche du noyau donne à `ent`, son identifiant s'il est refusé. */
export const nomDe = (ent: SceneEntity): string => {
  const r = ficheDuPersonnage(ent);
  return 'fiche' in r ? r.fiche.nom : ent.label ?? ent.id;
};

/** Le sous-titre de `p` dans Mes personnages : le sien, sinon celui d'office. */
const sousTitreDe = (p: PnjGarde): string => p.sousTitre || sousTitreDOffice(p.entite);

/** Ce que Mes personnages montre de `p` : sa figure, son nom, son sous-titre et sa valeur. Un réglage enregistré
 *  remplace l'objet, donc le recalcule. */
export const presenter = memoParIdentite((p: PnjGarde) => {
  const valeur = valeurDuPersonnage(p.entite);
  return { id: p.entite.id, nom: nomDe(p.entite), sousTitre: sousTitreDe(p), figure: figureDuPersonnage(p.entite), valeur: valeur === undefined ? '' : Math.round(valeur).toLocaleString('fr-FR') };
});

/** Le brouillon du PNJ créé façon PJ que sa fiche suit, `undefined` hors façon PJ ou sans brouillon. */
export const brouillonSuivi = (e: Atelier): BrouillonSuivi | undefined => (e.mode === 'heros' && e.ent.heros ? e.brouillon : undefined);

/** Un brouillon neuf pour le PNJ créé façon PJ, sur la graine `graine` (`brouillonSuiviNeuf`) : PNJ ou Personnage
 *  Joueur comme celui qu'il suit, sinon PNJ important. MyEdO/game#7427 */
export function suiviNeuf(e: Atelier, espece: string, carriere: string, graine: number, divinite?: string): BrouillonSuivi {
  const tenu = brouillonSuivi(e);
  return brouillonSuiviNeuf(espece, carriere, graine, tenu ? tenu.brouillon.pnj : { important: true }, divinite);
}

/** Le parcours `p` écrit dans le mode courant : le PNJ de carrière le porte ; la façon PJ en refait sa fiche, du
 *  brouillon qu'elle suit à la divinité `divinite` si son espèce et sa première carrière restent et que `graine` ne
 *  demande pas un brouillon neuf tiré sur elle (`suiviNeuf`). MyEdO/game#7427 */
export function auParcours(e: Atelier, p: Parcours, { espece, divinite, graine }: { espece?: string; divinite?: string; graine?: number } = {}): void {
  if (e.mode === 'heros') {
    const sp = espece ?? e.ent.heros?.species.id ?? especesDeCreation()[0].id;
    const parcours = Object.keys(p).length ? p : { [carrieresOuvertes(sp, e.ignorer)[0].id]: 1 };
    const [premiere] = Object.keys(parcours);
    const tenu = graine === undefined ? brouillonSuivi(e)?.brouillon : undefined;
    try {
      const suivi = tenu?.speciesId === sp && tenu.careerId === premiere ? suiviALaDivinite(tenu, divinite) : suiviNeuf(e, sp, premiere, graine ?? e.tirage, divinite);
      e.ent = faconPJ(e.ent, suivi, parcours);
      e.brouillon = suivi;
    } catch {
      const fermee = etapeFermee(sp, parcours);
      e.message = `Fiche refusée : ${fermee ? `${libelleDe('careers', fermee.id)}, ${fermee.raison}` : 'ces choix ne font pas un personnage complet'}.`;
    }
  } else {
    e.ent = auProfil(espece ? dEspece(e.ent, espece) : e.ent, e.ent.creature?.id ?? e.profil, e.mode === 'carriere' ? p : undefined);
  }
}

/** Les ids des PNJ gardés. */
export const pris = (e: Atelier): Set<string> => new Set(e.mes.map((m) => m.entite.id));

/** Le rang du personnage ouvert dans Mes personnages, -1 s'il est neuf ou si rien n'est ouvert. */
export const rangOuvert = (e: Atelier): number => (e.ouvert ? e.mes.findIndex((m) => m.entite.id === e.ent.id) : -1);

/** Le PNJ ouvert : son entité, son mode, ses notes et, créé façon PJ, le brouillon que sa fiche suit. */
export function ouvrir(e: Atelier, p: PnjGarde): void {
  e.ouvert = true;
  e.ent = p.entite;
  e.brouillon = p.brouillon && { brouillon: p.brouillon, ...(p.divinite === undefined ? {} : { divinite: p.divinite }) };
  e.mode = p.entite.heros ? 'heros' : p.entite.carrieres ? 'carriere' : p.entite.statblock ? 'statbloc' : 'profil';
  if (p.entite.creature) e.profil = p.entite.creature.id;
  e.aides = undefined;
  e.aSpecialiser = undefined;
  e.notes = p.notes ?? '';
  e.sousTitre = p.sousTitre ?? '';
  e.apparence = p.apparence ?? '';
  e.description = p.description ?? '';
  e.apparenceDansLEncadre = !!p.apparenceDansLEncadre;
  e.notesDansLEncadre = !!p.notesDansLEncadre;
  e.bourseDansLEncadre = !!p.bourseDansLEncadre;
  e.descriptions = p.descriptions ?? DESCRIPTIONS_D_OFFICE;
  e.cadenas = p.cadenas && rangOuvert(e) < 0 ? new Set(p.cadenas) : undefined;
}

/** Le PNJ courant sous un id libre dans Mes personnages et autre que le sien, au tirage suivant. */
export function aUnIdLibre(e: Atelier): void {
  const ids = pris(e).add(e.ent.id);
  do e.tirage += 1; while (ids.has(`pnj-${e.tirage}`));
  e.ent = aLIdentifiant(e.ent, `pnj-${e.tirage}`);
}

/** La divinité du PNJ courant, si la carrière `carriere` l'offre (`divinitesOffertes`) ; si `figee`, seulement celle
 *  que fige son cadenas. MyEdO/game#6622 */
export const diviniteGardee = (e: Atelier, carriere: string | undefined, figee: boolean): string | undefined => {
  const dieu = (!figee || e.cadenas?.has('dieu')) && e.mode === 'heros' && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
  return dieu !== undefined && carriere !== undefined && divinitesOffertes(carriere, e.brouillon!.brouillon.speciesId).some((d) => d.id === dieu) ? dieu : undefined;
};
