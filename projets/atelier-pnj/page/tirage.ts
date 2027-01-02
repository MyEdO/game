/** Le personnage tiré au hasard, celui de « Quel PNJ ? » et l'aide de création appliquée. */
import { t } from '../../../src/i18n';
import { makeRNG, newDraft, parseRefKey, recrueDeLaCarriere } from '../../../src/noyau';
import type { Aide } from '../aides';
import {
  aidesDeCreation,
  classeDeLaCarriere,
  profilDeLEspece,
  type Figes,
  auNomFixe,
  auProfil,
  diviniteDuSuivi,
  carrieresOuvertes,
  dEspece,
  identifie,
  especeDuPersonnage,
  especesDeCreation,
  especesDuProfil,
  ficheDIndividuNomme,
  leve,
  niveauxDeLaCarriere,
  personnageDuProfil,
  varie,
  catalogue,
  type Parcours,
} from '../atelier';
import { tirageDuHasard } from '../magie';
import { appliquerLesAides, statblocDe, type AidesChoisies } from '../gabarits';
import { auxTraitsPrecises } from '../traits';
import { cleDAide } from '../listes';
import type { Cadenas } from '../mesPnj';
import { type Atelier, parcoursDe, aUnIdLibre, auParcours, type Etat } from './tenue';
import { nouveau } from './garde';

/** Le début de la ligne de notes qu'écrit un modèle de carrière appliqué. */
const PREFIXE_DU_MODELE = 'Modèle de carrière ';

/** La ligne de notes du modèle de carrière `m` : sa bourse, en dés à tirer à la table, et ses possessions hors du
 *  catalogue. */
const noteDuModele = (m: Extract<Aide, { sorte: 'modele' }>): string =>
  `${PREFIXE_DU_MODELE}${m.label} : bourse ${t(`money.${m.bourse.piece}`, { n: `${m.bourse.des}d10`, s: 's' })}${m.horsCatalogue.length ? ` ; possessions : ${m.horsCatalogue.join(', ')}` : ''}`;

/** Le PNJ courant, neuf, tiré par le noyau (`tirageDuHasard`) hors des champs figés par leur cadenas `c`, son profil
 *  varié, ses Traits au choix précisés, son nom tiré ; son mode, ses options d'impression, son apparence et sa bourse gardés. MyEdO/game#5817 */
export function tirerAuHasard(e: Atelier, c: ReadonlySet<Cadenas>): void {
  const graine = e.tirerUneGraine();
  const etapes = Object.entries(parcoursDe(e.ent));
  const [carriere, niveau] = etapes[etapes.length - 1] ?? [];
  const espece = e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent);
  const classe = c.has('classe') && carriere ? classeDeLaCarriere(carriere) : undefined;
  const divinite = c.has('dieu') && e.brouillon ? diviniteDuSuivi(e.brouillon) : undefined;
  const figes: Figes = {
    ...(c.has('profil') && espece ? { espece } : {}), ...(c.has('carriere') && carriere ? { carriere } : {}), ...(classe ? { classe } : {}), ...(divinite ? { divinite } : {}),
  };
  const tire = tirageDuHasard(graine, figes);
  const niveaux = niveauxDeLaCarriere(tire.carriere).map((n) => n.niveau);
  const ouverteDEmblee = niveaux[0] === 1;
  const parcours = {
    ...(ouverteDEmblee ? {} : Object.fromEntries(etapes.slice(0, -1))),
    [tire.carriere]: Math.min(Math.max(c.has('niveau') && niveau ? niveau : tire.niveau, niveaux[0]), niveaux[niveaux.length - 1]),
  };
  const { label: nom, appearance } = e.ent;
  aUnIdLibre(e);
  Object.assign(e, { aides: undefined, aSpecialiser: undefined, notes: '', sousTitre: '', description: '' });
  if (e.mode === 'heros') auParcours(e, parcours, { espece: tire.espece, divinite: ouverteDEmblee ? tire.divinite : undefined, graine });
  else {
    const tenu = c.has('profil') ? { profil: e.ent.creature?.id ?? e.profil, espece: tire.espece } : auBestiaire(e, tire.espece, tire.carriere);
    Object.assign(e, deCarriere(e.ent.id, tenu.profil, tenu.espece, parcours, graine));
  }
  e.ent = identifie(auxTraitsPrecises(e.ent, makeRNG(graine)), c.has('genre') && appearance?.sex ? appearance.sex : tire.sexe, graine, c.has('nom') ? nom : undefined);
}

/** L'espèce `espece` d'un PNJ de la carrière `carriere` et le profil du bestiaire qui la désigne ; sans lui, la première
 *  espèce ouverte à la carrière qu'un profil désigne ; sans elle, `espece` au premier profil du bestiaire. */
function auBestiaire(e: Atelier, espece: string, carriere: string): { espece: string; profil: string } {
  const ouvertes = especesDeCreation().map((s) => s.id).filter((id) => carrieresOuvertes(id, false).some((x) => x.id === carriere));
  for (const id of [espece, ...ouvertes]) {
    const profil = profilDeLEspece(id);
    if (profil) return { espece: id, profil };
  }
  return { espece, profil: e.premier };
}

/** Le PNJ de carrière d'id `id` : le profil `profil` du bestiaire, d'espèce `espece`, au parcours `parcours`, varié sur
 *  la graine `graine`. */
const deCarriere = (id: string, profil: string, espece: string, parcours: Parcours, graine: number): Pick<Etat, 'ent' | 'mode' | 'profil'> =>
  ({ mode: 'carriere', profil, ent: varie(auProfil(dEspece(personnageDuProfil(profil, id), espece), profil, parcours), true, graine) });

/** L'aide de création choisie appliquée au PNJ `de`, qui passe en Statbloc : son statbloc d'avant les aides gardé pour
 *  la réappliquer, et la note du modèle de carrière (`noteDuModele`) à la place de la précédente. */
export function aide(de: Pick<Etat, 'ent' | 'aide' | 'niveauDAide' | 'aides' | 'notes'>): Pick<Etat, 'ent' | 'mode' | 'aides' | 'notes'> {
  const choisie = aidesDeCreation().find((x) => cleDAide(x) === de.aide)!;
  const base = de.aides?.base ?? statblocDe(de.ent);
  const choisies: AidesChoisies = { ...de.aides?.choisies, [choisie.sorte]: { id: choisie.id, niveau: de.niveauDAide } };
  const { ent, modele } = appliquerLesAides(auNomFixe(de.ent), base, choisies);
  const notes = modele ? [...de.notes.split('\n').filter((l) => l && !l.startsWith(PREFIXE_DU_MODELE)), noteDuModele(modele)].join('\n') : de.notes;
  return { ent, mode: 'statbloc', aides: { base, choisies }, notes };
}

/** Le PNJ neuf d'id `ident` de l'entrée `cle` de « Quel PNJ ? » (`arbreDesPnj`), sexe et nom tirés, et ce que la page
 *  tient de lui hors de son entité ; le personnage ouvert n'en sait rien : le profil
 *  du bestiaire, nommé tel quel s'il est un individu nommé ou n'est d'aucune espèce ; le Niveau de carrière, d'une
 *  espèce tirée parmi celles qui l'offrent (`recrueDeLaCarriere`, `auBestiaire`) ; le modèle de carrière au Niveau 1, sur
 *  le premier profil du bestiaire.
 *  MyEdO/game#6554 */
export function pnjDe(e: Atelier, cle: string, ident = 'pnj-0'): Partial<Etat> & Pick<Etat, 'ent'> {
  const graine = e.tirerUneGraine();
  const { id: source, spec: id } = parseRefKey(cle);
  const sexe = makeRNG(graine).int(0, 1) ? 'F' : 'M';
  if (id === undefined || source === 'profil') {
    const profil = id ?? e.premier;
    const brut = personnageDuProfil(profil, ident);
    const ent = especesDuProfil(brut).length && !ficheDIndividuNomme(brut) ? identifie(brut, sexe, graine) : brut;
    return id === undefined ? { profil, aide: cle, ...aide({ ent, aide: cle, niveauDAide: 1, notes: '' }) } : { profil, ent };
  }
  const { speciesId: tiree } = leve(recrueDeLaCarriere(newDraft(graine, catalogue()), id), 'career');
  const { espece, profil } = auBestiaire(e, tiree, id);
  const pris = deCarriere(ident, profil, espece, { [id]: Number(source) }, graine);
  return { ...pris, ent: identifie(pris.ent, sexe, graine) };
}

/** Ouvre le PNJ neuf (`nouveau`) de l'entrée `cle` de « Quel PNJ ? » (`pnjDe`). */
export function prendre(e: Atelier, cle: string): void {
  nouveau(e);
  Object.assign(e, pnjDe(e, cle, e.ent.id));
}
