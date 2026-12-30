/** Les données de chaque onglet du personnage ouvert. */
import type { BaseDuPersonnage, DonneesDuCatalogue, OngletDAtelier } from '../../../hotes/pions/pageDAtelier';
import { t } from '../../../src/i18n';
import { refKey } from '../../../src/noyau';
import type { Aide } from '../aides';
import {
  aidesDeCreation,
  entreesDuCodex,
  accrocheDuProfil,
  divinitesOffertes,
  diviniteDuSuivi,
  sourcesDesModificateurs,
  sousTitreDOffice,
  carrieresOuvertes,
  competencesDuCatalogue,
  competencesDuPersonnage,
  especeDuPersonnage,
  especesDeCreation,
  especesDuProfil,
  ficheDeProfil,
  ficheDIndividuNomme,
  grilleDuPersonnage,
  libelleDe,
  mutationsDuCatalogue,
  specialisationLibre,
  specialisationsDe,
  niveauxDeLaCarriere,
  possessionsDuCatalogue,
  talentsDeCarriereDe,
  talentsDeCarriereNonPris,
  talentsDuCatalogue,
  talentsDuPersonnage,
  traitsDuCatalogue,
  catalogue,
  type Choix,
  type Parcours,
  type Statbloc,
} from '../atelier';
import { aFaireEnMagie, dieuDuPersonnage, dieux, domaineDuPersonnage, domainesDesArcanes, sortsDuPersonnage, sortsEcrits } from '../magie';
import { bourseDuPersonnage, possessionsDuPersonnage, refusDeTirerLaBourse, type PossessionDuPersonnage } from '../possessions';
import { gabaritsOfferts, gabaritsDuPersonnage } from '../gabarits';
import { traitsAProposer, traitsDAuteur } from '../traits';
import { SORTES_DE_PIECES, faitsDuSort } from '../../../src/hote/ficheDePnj';
import { arbre, arbreDesProfils, AUCUN_PROFIL, cleDAide, faitsDuCodex, parGroupe, parSousTitre, type CleDuCodex } from '../listes';
import type { Cadenas } from '../mesPnj';
import { type Mode, type Atelier, parcoursDe, brouillonSuivi, nomDe } from './tenue';

const MODES: [Mode, string, string][] = [
  ['profil', 'Bestiaire', 'Le profil d’une créature ou d’un PNJ du bestiaire, tel que le livre l’imprime ou varié.'],
  ['carriere', 'Carrière', 'Un profil du bestiaire qui gagne les Niveaux d’une ou de plusieurs carrières.'],
  ['heros', 'Comme un PJ', 'Un personnage tiré comme un PJ : espèce, carrière et tirages de création.'],
  ['statbloc', 'Saisi à la main', 'Un profil saisi à la main, champ par champ, copié d’un profil du bestiaire ou fait à partir de rien.'],
];

/** L'intertitre du bloc de chaque base dans l'onglet Origine : ce que ses champs y choisissent. MyEdO/game#6541 */
const TITRES_DU_BLOC_DE_BASE: Record<Mode, string> = { profil: 'Profil', carriere: 'Profil et carrière', heros: 'Espèce et carrière', statbloc: 'Profil' };

/** Les onglets de la saisie. MyEdO/game#5814, MyEdO/game#6541 */
export type Onglet = OngletDAtelier['onglet'];

/** Les colonnes du tableau des possessions de chaque Catégorie du Compendium, chacune un fait de leur fiche (`Groupe` :
 *  la seconde part de leur sous-titre) ; une autre Catégorie et les objets hors catalogue montrent l'Encombrement.
 *  MyEdO/game#5816 */
const COLONNES_DES_POSSESSIONS: Record<string, readonly string[]> = {
  'Armes de mêlée': ['Groupe', 'Dégâts', 'Allonge'], 'Armes à distance': ['Groupe', 'Dégâts', 'Portée'], Munitions: ['Groupe'],
  Armures: ['Emplacement', 'PA'], Équipement: ['Groupe', 'Enc'],
};

/** Le titre du tableau des objets hors catalogue. */
const AUTRES_OBJETS = 'Autres objets';

/** Le libellé de chaque pièce de la bourse, sous son champ. MyEdO/game#5816 */
const PIECES_DE_LA_BOURSE: Record<(typeof SORTES_DE_PIECES)[number][0], [abrege: string, nom: string]> = { or: ['CO', 'Couronnes d’or'], argent: ['pa', 'Pistoles d’argent'], cuivre: ['s', 'Sous de cuivre'] };

/** La clé d'une possession dans ses attributs : son objet du catalogue, sinon son texte. */
export const cleDePossession = (p: Pick<PossessionDuPersonnage, 'id' | 'texte'>): string => (p.id ? `id:${p.id}` : `texte:${p.texte}`);

/** La possession que désigne la clé `cle` (`cleDePossession`). */
export const possessionDeCle = (cle: string): Pick<PossessionDuPersonnage, 'id' | 'texte'> => (cle.startsWith('id:') ? { id: cle.slice(3) } : { texte: cle.slice(6) });

/** La clé de « Aucun » dans les listes du Domaine et du Dieu. */
export const AUCUN = '(aucun)';

/** Les sortes d'entrées d'un statbloc que la page édite, leur titre, et les champs de chacune. */
export type SorteDuStatbloc = 'skills' | 'talents' | 'traits';
const SORTES_DU_STATBLOC: [SorteDuStatbloc, string, [string, string, 'nombre' | 'texte'][]][] = [
  ['skills', 'Compétences', [['spec', 'Spécialisation', 'texte'], ['value', 'Valeur', 'nombre']]],
  ['talents', 'Talents', [['spec', 'Spécialisation', 'texte'], ['times', 'Fois', 'nombre']]],
  ['traits', 'Traits', [['arg', 'Argument', 'texte'], ['value', 'Indice', 'nombre']]],
];

/** Les entrées de la sorte `sorte` du statbloc `sb`, champ par champ. */
export const entreesDu = (sb: Statbloc, sorte: SorteDuStatbloc): readonly Record<string, unknown>[] => (sb[sorte] ?? []) as readonly object[] as readonly Record<string, unknown>[];

/** Les sortes d'aides de création, et leur titre. */
const SORTES_D_AIDES: Record<Aide['sorte'], string> = { modele: 'Modèle de carrière', renfort: 'Renfort', role: 'Rôle de bête' };

/** Le titre de chaque cadenas, sur le champ qu'il fige. MyEdO/game#5817 */
const TITRES_DES_CADENAS: Record<Cadenas, string> = { profil: 'le profil ou l’espèce', carriere: 'la carrière', classe: 'la classe de la carrière', niveau: 'le Niveau', nom: 'le nom', genre: 'le genre', dieu: 'le dieu' };

/** Le cadenas du champ `cle` d'un personnage venu du hasard : figé, « Un autre » ne le tire pas (MyEdO/game#5817). */
const verrou = (e: Atelier, cle: Cadenas) => e.cadenas && { cle, titre: TITRES_DES_CADENAS[cle], fige: e.cadenas.has(cle) };

/** Le champ du Dieu (Béni, Invocation) : hors de la façon PJ, tout dieu (`dieux`, `auDieu`) ou `aucun` ; façon PJ, le
 *  dieu du brouillon suivi (`diviniteDuSuivi`) parmi ceux de sa carrière (`divinitesOffertes`), à cadenas, aucun champ
 *  si elle n'en offre pas. MyEdO/game#5816 ; MyEdO/game#6622 */
function champDuDieu(e: Atelier, aucun: Choix) {
  if (e.mode !== 'heros') return { liste: arbre([aucun, ...dieux()]), valeur: dieuDuPersonnage(e.ent) || AUCUN };
  const carriere = Object.keys(parcoursDe(e.ent))[0];
  const offerts = carriere ? divinitesOffertes(carriere) : [];
  return offerts.length && e.brouillon ? { liste: arbre(offerts), valeur: diviniteDuSuivi(e.brouillon) ?? '', verrou: verrou(e, 'dieu') } : undefined;
}

/** Les données du seul onglet ouvert pour le PNJ en cours. MyEdO/game#5815, MyEdO/game#6541 */
export function saisie(e: Atelier, onglet: Onglet, reserves: ReadonlySet<string>): OngletDAtelier {
  const ent = e.ent;
  const sb = ent.statblock;
  switch (onglet) {
    case 'origine': {
      const base: BaseDuPersonnage = { titre: TITRES_DU_BLOC_DE_BASE[e.mode] };
      if (e.mode !== 'heros') base.profil = {
        liste: arbreDesProfils(), valeur: ent.creature?.id ?? (ent.statblock ? AUCUN_PROFIL : e.profil),
        verrou: verrou(e, 'profil'), accroche: ent.creature && accrocheDuProfil(ent.creature.id),
      };
      const espece = e.mode === 'heros' ? ent.heros?.species.id : especeDuPersonnage(ent);
      if (e.mode === 'carriere') {
        const especes = especesDuProfil(ent);
        base.espece = especes.length ? { liste: arbre(especes), valeur: espece }
          : 'Ce profil ne désigne aucune espèce du catalogue : ses carrières s’ouvrent en ignorant les restrictions de race.';
      }
      if (e.mode === 'heros') base.espece = { liste: arbre(especesDeCreation()), valeur: espece, verrou: verrou(e, 'profil') };
      if (e.mode === 'carriere' || e.mode === 'heros') {
        const etapes = Object.entries(parcoursDe(ent));
        const ouvertesApres = (avant: Parcours) => {
          const deLaRace = new Set(carrieresOuvertes(espece, false, avant).map((o) => o.id));
          return carrieresOuvertes(espece, e.ignorer, avant).map((o) => (deLaRace.has(o.id) ? o : { ...o, label: `${o.label} (hors race)` }));
        };
        base.parcours = {
          ignorer: e.ignorer, ajout: !!ouvertesApres(parcoursDe(ent)).length, tirage: e.mode === 'heros',
          verrous: (['carriere', 'classe', 'niveau'] as const).flatMap((k) => verrou(e, k) ?? []),
          talents: e.mode === 'carriere' ? talentsDeCarriereDe(ent) : undefined,
          etapes: etapes.map(([id, niveau], rang) => {
            const ouvertes = ouvertesApres(Object.fromEntries(etapes.slice(0, rang)));
            return {
              id, niveau, carrieres: arbre(ouvertes.some((o) => o.id === id) ? ouvertes : [{ id, label: libelleDe('careers', id) }, ...ouvertes], parGroupe('careers')),
              niveaux: arbre(niveauxDeLaCarriere(id).map((n) => ({ id: String(n.niveau), label: `${n.niveau} · ${n.label}` }))),
            };
          }),
        };
      }
      return {
        onglet, modes: MODES, mode: e.mode, aReprendre: !!brouillonSuivi(e), profil: base, aides: aides(e), gabarits: gabarits(e),
        variation: e.mode !== 'heros' ? [ficheDIndividuNomme(ent) ? t('ecran.editeur.combat.tirageDuNomme') : undefined, !!ent.combat?.randomChars] : undefined,
      };
    }
    case 'identite': return { onglet, identite: {
      nom: ent.label ?? '', nomParDefaut: nomDe(ent), genre: ent.appearance?.sex ?? '', peuple: peuple(e),
      nomFige: verrou(e, 'nom'), genreFige: verrou(e, 'genre'), sousTitre: e.sousTitre, sousTitreParDefaut: sousTitreDOffice(ent),
      apparence: e.apparence, description: e.description, notes: e.notes,
    } };
    case 'caracteristiques': return {
      onglet, grille: grille(e),
      ...(sb ? { statbloc: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[0]) } : { competences: competences(e) }),
    };
    case 'talents': return {
      onglet, carriere: talentsDeCarriere(e),
      ...(sb ? { statbloc: { talents: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[1]), traits: sorteDuStatbloc(sb, SORTES_DU_STATBLOC[2]) } } : { talents: talents(e), traits: traits(e) }),
      mutations: liste('Mutations', 'Ajouter une mutation', 'mutation', 'mutations', ent.mutations ?? [], mutationsDuCatalogue(), parGroupe('mutations'), (id) => libelleDe('mutations', id)),
    };
    case 'equipement': return { onglet, possessions: possessions(e), bourse: bourse(e) };
    case 'magie': return { onglet, magie: magie(e, reserves) };
  }
}

/** Les entrées de la sorte `sorte` du statbloc `sb`, chacune retirable et ses champs saisis, et la liste qui en ajoute
 *  une. */
function sorteDuStatbloc(sb: Statbloc, [sorte, titreDeLaSorte, champs]: (typeof SORTES_DU_STATBLOC)[number]) {
  const offerts: Record<SorteDuStatbloc, Choix[]> = { skills: competencesDuCatalogue(), talents: talentsDuCatalogue(), traits: traitsDuCatalogue() };
  return {
    sorte, titre: titreDeLaSorte, offerts: arbre(offerts[sorte]),
    entrees: entreesDu(sb, sorte).map((x) => ({
      nom: libelleDe(sorte, String(x.id)), champs: champs.map(([cle, libelle, nature]) => ({ cle, libelle, nature, valeur: x[cle] })),
    })),
  };
}

/** La grille des Caractéristiques du PNJ (`grilleDuPersonnage`) : Profil, Augm., Modif., Total sur M, chaque
 *  Caractéristique (son nom au survol, « * » si sa carrière la fait progresser) et B ; le profil saisi d'un statbloc,
 *  les augmentations saisies d'un PNJ façon PJ ; ses Blessures calculées ou saisies. MyEdO/game#5815 */
function grille(e: Atelier): DonneesDuCatalogue<'grille'> | undefined {
  const g = grilleDuPersonnage(e.ent);
  if (!g) return undefined;
  const sb = e.ent.statblock;
  return [[
    { cle: 'M', libelle: 'Mouvement', total: g.mouvement, ...(sb ? { saisie: 'profil', profil: sb.char.M ?? undefined } : {}) },
    ...g.caracteristiques.map((x) => sb ? { ...x, saisie: 'profil' as const, profil: sb.char[x.cle] ?? undefined } : { ...x, saisie: 'augm' as const }),
    { cle: 'B', libelle: 'Blessures', total: g.blessures, ...(typeof sb?.char.B === 'number' ? { saisie: 'profil', profil: sb.char.B } : {}) },
  ], sourcesDesModificateurs(e.ent), sb ? sb.char.B === undefined : undefined];
}

/** Les choix spécialisés d'un Talent ou d'une Compétence à ajouter ou à modifier. MyEdO/game#5815 */
function ajout(e: Atelier, sorte: 'skills' | 'talents', offerts: readonly Choix[]) {
  const id = e.aSpecialiser?.sorte === sorte ? e.aSpecialiser.id : undefined;
  return { offerts: arbre(offerts), ...(id === undefined ? {} : { attendu: { id, options: arbre(specialisationsDe(sorte, id)!), libre: specialisationLibre(sorte, id) } }) };
}

function designation(sorte: 'skills' | 'talents', x: { id: string; spec?: string; prediction?: string; deLAuteur: boolean }) {
  const predit = x.prediction !== undefined;
  const specs = !x.deLAuteur ? undefined : predit ? [] : specialisationsDe(sorte, x.id);
  return {
    cle: refKey(x.id, x.spec),
    ...(specs ? { specialisation: { nom: libelleDe(sorte, x.id), options: arbre(specs), valeur: x.prediction ?? x.spec ?? '', libre: predit || specialisationLibre(sorte, x.id) } } : {}),
  };
}

function competences(e: Atelier): DonneesDuCatalogue<'competences'> {
  const noms = new Map(grilleDuPersonnage(e.ent)?.caracteristiques.map((x) => [x.cle, x.libelle]));
  const lignes = competencesDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('skills', x), nomDeLaCaracteristique: noms.get(x.caracteristique) ?? '' }));
  return [lignes, ajout(e, 'skills', competencesDuCatalogue())];
}

function talents(e: Atelier): DonneesDuCatalogue<'talents'> {
  const lignes = talentsDuPersonnage(e.ent).map((x) => ({ ...x, ...designation('talents', x) }));
  return [lignes, ajout(e, 'talents', talentsDuCatalogue())];
}

function traits(e: Atelier): DonneesDuCatalogue<'traits'> | undefined {
  if (e.ent.heros) return undefined;
  return [traitsDAuteur(e.ent).map((x) => {
    const specs = specialisationsDe('traits', x.id);
    return specs ? { ...x, precisions: { options: arbre(specs), libre: specialisationLibre('traits', x.id) } } : x;
  }), arbre(traitsDuCatalogue()), traitsAProposer(e.ent)];
}

function talentsDeCarriere(e: Atelier): DonneesDuCatalogue<'talentsDeCarriere'> | undefined {
  if (e.mode !== 'carriere' && e.mode !== 'heros') return undefined;
  return [talentsDeCarriereNonPris(e.ent).map((n) => ({
    ...n, titre: `${libelleDe('careers', n.carriere)} ${n.niveau}. ${n.libelle}`,
  }))];
}

/** Les carrières du parcours jusqu'au niveau atteint et les aides appliquées. MyEdO/game#5815 */
function peuple(e: Atelier): DonneesDuCatalogue<'peuple'> | undefined {
  if (e.mode !== 'profil' && e.mode !== 'statbloc') return undefined;
  const duProfil = especesDuProfil(e.ent);
  return [arbre(duProfil.length ? duProfil : especesDeCreation()), especeDuPersonnage(e.ent) ?? ''];
}

function aides(e: Atelier): DonneesDuCatalogue<'aides'> | undefined {
  if (!ficheDeProfil(e.ent)) return undefined;
  const toutes = aidesDeCreation();
  const choisie = toutes.find((a) => cleDAide(a) === e.aide);
  const offertes = arbre(toutes.map((a) => ({ id: cleDAide(a), label: a.label })), (id) => [SORTES_D_AIDES[id.split(':')[0] as Aide['sorte']]]);
  return [offertes, e.aide, choisie?.sorte === 'modele'
    ? { choix: arbre([1, 2, 3, 4].map((n) => ({ id: String(n), label: String(n) }))), valeur: e.niveauDAide } : undefined];
}

/** CRB 113 ; MyEdO/game#6005, #6541 */
function gabarits(e: Atelier): DonneesDuCatalogue<'gabarits'> | undefined {
  if (!ficheDeProfil(e.ent)) return undefined;
  const offerts = gabaritsOfferts(e.ent);
  const liste = gabaritsDuPersonnage(e.ent).map((g) => ({ ...g, choix: g.choix.map((c) => ({ ...c, valeurs: arbre(c.valeurs) })) }));
  return [liste, arbre(offerts, (id) => [offerts.find((o) => o.id === id)?.group])];
}

/** Les possessions groupées par catégorie du Compendium, les objets hors catalogue à part. MyEdO/game#5816 */
function possessions(e: Atelier): DonneesDuCatalogue<'possessions'> {
  const rayons = new Map<string, PossessionDuPersonnage[]>();
  for (const p of possessionsDuPersonnage(e.ent)) {
    const categorie = p.id ? parSousTitre('trappings')(p.id)[0] ?? AUTRES_OBJETS : AUTRES_OBJETS;
    rayons.set(categorie, [...(rayons.get(categorie) ?? []), p]);
  }
  const ordre = [...Object.keys(COLONNES_DES_POSSESSIONS), AUTRES_OBJETS];
  const ranges = [...rayons].sort(([a], [b]) => (ordre.indexOf(a) + 1 || ordre.length) - (ordre.indexOf(b) + 1 || ordre.length)).map(([categorie, liste]) => {
    const colonnes = COLONNES_DES_POSSESSIONS[categorie] ?? ['Enc'];
    const fait = ({ id }: PossessionDuPersonnage, c: string) => {
      const v = !id ? undefined : c === 'Groupe' ? parSousTitre('trappings')(id)[1] : faitsDuCodex('trappings', id)[c];
      return !v ? [] : c === 'Groupe' || c === 'Emplacement' ? [v] : [`${c === 'Enc' ? 'Encombrement' : c} ${v}`];
    };
    return {
      titre: categorie,
      lignes: liste.map((p) => ({
        cle: cleDePossession(p), libelle: p.libelle, faits: colonnes.flatMap((c) => fait(p, c)).join(' · '), nombre: p.nombre, retirable: !!p.id || p.deLAuteur,
      })),
    };
  });
  return [ranges, arbre(possessionsDuCatalogue(), parSousTitre('trappings'))];
}

function bourse(e: Atelier): DonneesDuCatalogue<'bourse'> {
  const { ecrite, fiche } = bourseDuPersonnage(e.ent);
  const pieces = SORTES_DE_PIECES.map(([sorte, cle]) => {
    const [abr, nom] = PIECES_DE_LA_BOURSE[sorte];
    return { sorte, cle, abr, nom, valeur: ecrite ? String(ecrite[cle]) : '', attente: String(fiche[cle]) };
  });
  return [pieces, refusDeTirerLaBourse(e.ent)];
}

/** Les sorts connus et la réserve de chaque liste ouverte par le profil. MyEdO/game#5816 */
function magie(e: Atelier, reserves: ReadonlySet<string>) {
  const aucun = { id: AUCUN, label: 'Aucun' };
  const ecrits = sortsEcrits(e.ent);
  const { listes, autres } = sortsDuPersonnage(e.ent);
  const rayon = (titre: string, ids: readonly string[]) => ({
    titre,
    lignes: ids.map((id) => ({
      cle: id, libelle: libelleDe('spells', id), faits: faitsDuSort({ categorie: 'spells', id }, catalogue()).map((f) => f.join(' ')).join(' · '), retirable: !!ecrits?.includes(id),
    })),
  });
  const ajout = (id: string) => {
    const ni = faitsDuCodex('spells', id).NI;
    return { id, libelle: `${libelleDe('spells', id)}${ni ? ` · NI ${ni}` : ''}` };
  };
  return {
    domaines: arbre([aucun, ...domainesDesArcanes()]), domaine: domaineDuPersonnage(e.ent) || AUCUN, dieu: champDuDieu(e, aucun),
    aFaire: aFaireEnMagie(e.ent), tenus: [...listes.map((l) => rayon(l.libelle, l.connus)), rayon('Autres sorts', autres)],
    reserves: ecrits ? listes.filter((l) => l.reserve.length).map((l) => ({ ...l, ouverte: reserves.has(l.cle), sorts: l.reserve.map(ajout) })) : [],
    offerts: ecrits ? arbre(entreesDuCodex('spells'), parSousTitre('spells')) : undefined,
  };
}

function liste(titreDeLaListe: string, attente: string, sorte: string, codex: CleDuCodex, tenus: readonly string[], offerts: readonly Choix[], chemin: (id: string) => readonly (string | undefined)[], libelle: (id: string) => string): DonneesDuCatalogue<'liste'> {
  return [titreDeLaListe, attente, sorte, codex, tenus.map((id) => ({ id, libelle: libelle(id) })), arbre(offerts.filter((o) => !tenus.includes(o.id)), chemin)];
}
