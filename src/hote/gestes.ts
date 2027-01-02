/**
 * LES GESTES DE LA FENÊTRE QUI TIENT LA MAIN (#2928), communs aux hôtes qui la dessinent : son titre, son étape, et
 * chacun de ses gestes (`fenetreDuJeu`) avec son libellé (`libelleDuGeste`) et chacun
 * de ses arguments (`VERBES`) prêt à saisir. Le flux d'un geste de jet et l'id que la fenêtre désigne (`pid`) sont posés
 * d'office (`argumentsPosesDuGeste`) ; un autre argument est saisi d'après le réglage que le
 * noyau nomme pour son verbe et ce paramètre, ou pour le premier argument libre (`reglages.ts` : la valeur courante, les
 * valeurs ouvertes, les bornes), sinon d'après sa
 * forme (`formes.ts`) : un choix parmi les valeurs qu'elle énumère (littéraux, booléen, `null`, ids que l'état désigne),
 * un nombre, une chaîne, un objet champ par champ, ou, pour une forme qui n'en dit pas plus (tableau, dictionnaire,
 * union d'objets), un texte JSON. Aucune règle ne se calcule ici : chaque valeur vient d'un lecteur du noyau ou du type.
 */
import {
  DESIGNATIONS,
  FERMETURES_DITES,
  REGLAGES_DE_L_ATTAQUE,
  REGLAGES_DE_L_INCANTATION,
  VERBE_DE_CHOIX,
  VERBE_DE_REGLAGE,
  argumentsPosesDuGeste,
  effetDuGeste,
  reglagesDesChoix,
  cleDuGeste,
  declarationDuChoixNomme,
  declarationDuReglageNomme,
  documentEnVue,
  fenetreDAttaque,
  fenetreDIncantation,
  fenetreDeDefense,
  fenetreDuSoin,
  fenetreDeLaChanson,
  fenetreDeLEffort,
  fenetreDeManoeuvre,
  fenetreDesParticipants,
  fenetreDesRangees,
  fenetreDuButin,
  fenetreDeDetermination,
  fenetreDuJeu,
  deCompteParLeGeste,
  fermeturesDeLaFenetre,
  libelleDeLaFenetre,
  libelleDeLaFermeture,
  libelleDuLitteral,
  libelleDuGeste,
  libelleDuParametre,
  libelleDuReglage,
  porteurParId,
  lieuEnVue,
  voyageEnVue,
  verbeDeJetDe,
  viseUneRangee,
  reglagesDesElements,
  REGLAGES_DU_BUTIN,
  VERBES_DE_LA_DETERMINATION,
  reposEnVue,
  sequenceAbandonOf,
  stepInteraction,
  VERBES_D_INTERACTION,
  catalogueDu,
  type Designation,
  type FlowKey,
  type FenetreDuJeu,
  type GesteDuJeu,
  type Jeu,
  type Reglage,
  type ValeurDuReglage,
  humanizeRefus,
  fenetreDesSoinsDuRound,
  REGLAGES_DES_SOINS_DU_ROUND,
} from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { proprietaireDeLaFenetre, type EtatPourLaProjection, type ProprietaireDeLaFenetre } from './formesDeLaProjection';
import { CHOIX_EN_BOUTONS, type Valeur } from './elements';
import type { Forme, ParametreDeVerbe } from './formes';
import { parametresDeLAxe } from './geste';
import { redigerLeDocument } from './document';
import { NOM_DE_VERBE } from './verbes.generated';
import { VERBES } from './verbes.generated';

/** Le nom du paramètre qui reçoit l'id que la fenêtre désigne (`argumentsPosesDuGeste`). */
const PARAMETRE_DESIGNE = 'pid';

/** Les paramètres `parametres` d'un réglage ou d'un choix : la rangée (`pid`) requise quand il en vise une (`deRangee`),
 *  ôtée sinon. */
const selonLaRangee = (parametres: readonly ParametreDeVerbe[] | null, deRangee: boolean): readonly ParametreDeVerbe[] =>
  (parametres ?? []).flatMap((p) => (p.nom !== PARAMETRE_DESIGNE ? [p] : deRangee ? [{ ...p, optionnel: false }] : []));

/** Les paramètres d'un geste (`VERBES`, ceux de son axe pour un réglage de jet ou un choix de fenêtre :
 *  `parametresDeLAxe`), hors la rangée (`pid`) d'un geste de jet qui n'en vise aucune (`viseUneRangee`) ou joue sa
 *  rangée omise (`toutes`), ou d'un réglage ou d'un choix de la fenêtre entière ; la rangée qu'un réglage ou un choix de
 *  rangée vise est requise. */
export function parametresDuGeste(g: GesteDuJeu): readonly ParametreDeVerbe[] {
  if (g.axe) {
    return selonLaRangee(parametresDeLAxe(VERBE_DE_CHOIX, g.fenetre, g.axe), !!g.fenetre && declarationDuChoixNomme(g.fenetre, g.axe)?.portee === 'rangee');
  }
  if (g.reglage) {
    return selonLaRangee(parametresDeLAxe(VERBE_DE_REGLAGE, g.flux, g.reglage), !!g.flux && declarationDuReglageNomme(g.flux, g.reglage)?.portee === 'rangee');
  }
  const deJet = verbeDeJetDe(g.verbe);
  const sansRangee = !!deJet && !!g.flux && (!!g.toutes || !viseUneRangee(deJet));
  return (VERBES[g.verbe] ?? []).filter((p) => !(sansRangee && p.nom === PARAMETRE_DESIGNE));
}

/** Un argument d'un geste : `fixe`, posé par la fenêtre (`valeur`) ; `choix` parmi `valeurs`, chacune ce qu'elle vaut,
 *  son libellé et ce qui la refuse ; `selection`, une liste (forme `tableau`) que chacune des `valeurs` pose en entier ;
 *  `nombre`, entre ses
 *  `bornes` quand le réglage en pose ; `texte`, une chaîne ; `multiligne`, une chaîne sur plusieurs lignes ; `objet`,
 *  ses `champs` saisis chacun ; `json`, une valeur JSON. `valeur` est la valeur courante que le réglage dit (`null` sans réglage). */
export interface ArgumentDuGeste {
  nom: string;
  optionnel: boolean;
  saisie: 'fixe' | 'choix' | 'selection' | 'nombre' | 'texte' | 'multiligne' | 'objet' | 'json';
  libelle: string | null;
  valeur: unknown;
  valeurs: Omit<Valeur, 'presse'>[] | null;
  bornes: Reglage['bornes'];
  note: string | null;
  champs: ArgumentDuGeste[] | null;
}

/** Un geste de la fenêtre : son identité (`cleDuGeste`), son verbe, son libellé (`libelleDuGeste`), ses arguments, et
 *  son rendu : `bouton` (aucun argument à dire),
 *  `choix` (un seul argument à dire, un choix, nommé par `aChoisir` : chaque valeur se joue d'un clic), `liste` (le même
 *  choix, en liste), `selection` (le même, sur une liste : chaque valeur pose la liste entière), `formulaire` (les arguments saisis, puis le bouton). Un argument est à dire quand il est requis,
 *  ou optionnel avec des valeurs nommées : aucune valeur que le noyau nomme ne reste sans saisie. `attendu` : le geste que le drive de la fenêtre
 *  joue maintenant (`drive`, le jet puis sa clôture, ou son issue). `ouvert` : faux pour un geste qu'une fenêtre lue règle
 *  (`LECTEURS`) et qu'elle ne nomme pas maintenant, ou que le flux de jet qui le joue ferme maintenant
 *  (`fermeturesDeLaFenetre`) sans attendre de décision (`FERMETURES_DITES`), ou dont un argument requis se choisit parmi
 *  aucune valeur qu'aucun refus ne ferme ; un hôte ne le dessine pas. `raison` : ce
 *  qui ferme ce verbe de jet, en mots du joueur ; un verbe ouvert qui la porte se dessine refusé. `reglage` : un verbe
 *  qu'une fenêtre lue règle (`LECTEURS`), ou un réglage de jet (`jetRegler`) ou un choix de fenêtre (`fenetreChoisir`)
 *  qui ne clôt pas la fenêtre (`effetDuGeste`) : une option du coup plutôt qu'un pas de sa séquence. */
export interface GesteDeLaFenetre {
  cle: string;
  verbe: string;
  libelle: string;
  arguments: ArgumentDuGeste[];
  rendu: 'bouton' | 'choix' | 'liste' | 'selection' | 'formulaire';
  aChoisir: string | null;
  attendu: boolean;
  /** La rangée que vise ce geste, quand la fenêtre en joue plusieurs. */
  rangee?: string;
  ouvert: boolean;
  raison: string | null;
  reglage: boolean;
}

/** La disposition d'une séquence jouée en route (`voyageEnVue`) : la scène du voyage. */
const DISPOSITION_DU_VOYAGE = 'voyage';

/** La fenêtre qui tient la main, prête à dessiner : sa disposition (la clé de la fenêtre, `<clé>/<jet>` pour l'étape
 *  d'un jet, `voyage` pour une autre étape d'une séquence jouée en route), son titre (celui de la séquence, la naissance du familier à
 *  chacun de ses choix), son étape de séquence, qui tient la main, ses gestes. */
export interface FenetreADessiner {
  disposition: string;
  titre: string;
  etape: string | null;
  proprietaire: ProprietaireDeLaFenetre;
  gestes: GesteDeLaFenetre[];
}

/** Les réglages du flux de jet `flux` (`jetRegler`) : ceux de `reglages`, tous sans liste. */
const duFlux = (flux: FlowKey, reglages?: readonly string[]) => (g: GesteDuJeu): boolean =>
  g.verbe === VERBE_DE_REGLAGE && g.flux === flux && (!reglages || reglages.includes(g.reglage ?? ''));
/** Les gestes des verbes `verbes`. */
const parmi = (verbes: readonly string[]) => (g: GesteDuJeu): boolean => verbes.includes(g.verbe);
/** Les choix de la fenêtre ouverte (`fenetreChoisir`). */
const sesChoix = (g: GesteDuJeu): boolean => g.verbe === VERBE_DE_CHOIX;

/** Les réglages des flux de jet dont la lecture `lecture` nomme un réglage : elle règle le flux entier, et un réglage
 *  qu'elle ne nomme pas maintenant ne s'offre pas. */
const fluxNommes = (lecture: object) => {
  const flux = new Set(reglagesDesElements(lecture).map((r) => r.geste.flux));
  return (g: GesteDuJeu): boolean => g.verbe === VERBE_DE_REGLAGE && flux.has(g.flux);
};

/** Les fenêtres lues qui règlent des gestes : chacune, sa lecture et les gestes qu'elle règle (`fluxNommes` sans
 *  `regle`). */
const LECTEURS: readonly { lire: (s: Jeu) => object | null; regle?: (g: GesteDuJeu) => boolean }[] = [
  { lire: fenetreDAttaque, regle: duFlux('cascade', REGLAGES_DE_L_ATTAQUE) },
  { lire: fenetreDeDefense, regle: duFlux('cascade', ['reaction', 'armeDeParade', 'porteBouclier', 'riposte']) },
  // La fenêtre d'incantation règle tous les réglages de son étape, les cibles supplémentaires se désignant sur la carte,
  // que la carte tient (`carte`), sauf les jets sur le Tableau, un réglage qu'elle ne nomme pas.
  { lire: fenetreDIncantation, regle: duFlux('cascade', REGLAGES_DE_L_INCANTATION.filter((r) => r !== 'jetsDeTable')) },
  { lire: fenetreDuSoin },
  { lire: fenetreDeLaChanson, regle: duFlux('cascade', ['chanson']) },
  { lire: fenetreDeLEffort, regle: duFlux('cascade', ['effort']) },
  { lire: fenetreDeManoeuvre, regle: duFlux('cascade', ['virage', 'distance']) },
  // Les participants d'un Test de groupe se retiennent parmi les membres qui peuvent y participer (#6561), sur la voie
  // retenue parmi celles du Test (LDB 12 l.195).
  { lire: fenetreDesParticipants, regle: duFlux('cascade', ['participants', 'voie']) },
  { lire: fenetreDesRangees, regle: duFlux('cascadeEnBande', ['voie', 'arme']) },
  { lire: (s: Jeu & { readonly catalogue?: Catalogue }) => fenetreDuButin(s, catalogueDu(s)), regle: parmi(REGLAGES_DU_BUTIN) },
  { lire: fenetreDeDetermination, regle: parmi(VERBES_DE_LA_DETERMINATION) },
  { lire: fenetreDesSoinsDuRound, regle: parmi(REGLAGES_DES_SOINS_DU_ROUND) },
  // Le repos règle la nuit de ses dormeurs sur leurs cartes (`reposEnVue`) : il ne nomme aucun réglage, la fenêtre ne redit
  // pas ses choix.
  { lire: reposEnVue, regle: sesChoix },
  // Le départ en préparation porte ses achats et l'argent qu'il garde sur leurs lignes (`departEnVue`).
  { lire: (s) => s.preparation, regle: sesChoix },
];

/** Les réglages de la fenêtre `fenetre` : ceux que nomment les fenêtres lues ouvertes, l'étape de séquence courante et
 *  ses choix qu'aucune d'elles ne règle (`reglagesDesChoix`), et les gestes que ces fenêtres règlent. */
function reglagesDeLaFenetre(etat: EtatPourLaProjection, fenetre: NonNullable<ReturnType<typeof fenetreDuJeu>>): { reglages: Reglage[]; regle: (g: GesteDuJeu) => boolean } {
  const { etape } = fenetre;
  const parEtape = etape ? VERBES_D_INTERACTION[stepInteraction(etape)].reglage?.(etape) : undefined;
  const ouverts = LECTEURS.flatMap((l) => {
    const lecture = l.lire(etat);
    return lecture === null ? [] : [{ lecture, regle: l.regle ?? fluxNommes(lecture) }];
  });
  const regle = (g: GesteDuJeu): boolean => ouverts.some((l) => l.regle(g));
  return {
    reglages: [...ouverts.flatMap((l) => reglagesDesElements(l.lecture)), ...(parEtape ? [parEtape] : []), ...reglagesDesChoix(etat, fenetre.gestes.filter((g) => !regle(g)), etat.catalogue)],
    regle,
  };
}

/** Les valeurs que la forme `f` de l'argument `nom` énumère, chacune nommée ; `null` : la forme n'en énumère pas, ou
 *  l'une n'a pas de nom. */
function valeursDeLaForme(etat: Jeu, nom: string, f: Forme): ValeurDuReglage[] | null {
  const nommer = (valeur: string | number | boolean | null, libelle: string | null): ValeurDuReglage[] | null => (libelle === null ? null : [{ valeur, libelle, refus: null }]);
  switch (f.genre) {
    case 'litteral': return nommer(f.valeur, libelleDuLitteral(f.valeur, nom));
    case 'null': return nommer(null, libelleDuLitteral(null));
    case 'booleen': return [...nommer(true, libelleDuLitteral(true))!, ...nommer(false, libelleDuLitteral(false))!];
    case 'chaine': {
      const designation: Designation | null = f.designe && f.designe.cle in DESIGNATIONS ? DESIGNATIONS[f.designe.cle as keyof typeof DESIGNATIONS] : null;
      if (!designation) return null;
      const nomDe = designation.nom(etat);
      const valeurs = designation.lire(etat).map((id) => nommer(id, nomDe(id)));
      return valeurs.every((v) => v !== null) ? valeurs.flat() : null;
    }
    case 'union': {
      const membres = f.membres.map((m) => valeursDeLaForme(etat, nom, m));
      return membres.every((m) => m !== null) ? membres.flat() : null;
    }
    default: return null;
  }
}

/** La saisie d'une forme qui n'énumère pas ses valeurs. */
const SAISIE_DE_LA_FORME: Partial<Record<Forme['genre'], ArgumentDuGeste['saisie']>> = { nombre: 'nombre', chaine: 'texte' };

/** Ce qui nomme la valeur d'un réglage de jet : son libellé (`libelleDuReglage`), et le nom de ses valeurs littérales
 *  (`libelleDuLitteral`), celui du réglage. */
interface ValeurDuJetRegle { libelle: string; nom: string }

/** L'argument du paramètre (ou du champ) `p` du verbe `verbe`, saisi d'après le réglage `reglage` quand il en a un ;
 *  son libellé, celui du réglage, sinon celui de la valeur d'un réglage de jet (`regle`), sinon celui du paramètre
 *  (`libelleDuParametre`). */
function argument(etat: Jeu & { readonly catalogue?: Catalogue }, verbe: string, p: { nom: string; optionnel: boolean; forme: Forme }, reglage: Reglage | undefined, regle?: ValeurDuJetRegle): ArgumentDuGeste {
  const libelle = reglage?.libelle ?? regle?.libelle ?? libelleDuParametre(verbe, p.nom);
  const base = { nom: p.nom, optionnel: p.optionnel, libelle, valeur: reglage?.courant ?? null, bornes: reglage?.bornes ?? null, note: reglage?.note ?? null, champs: null };
  const valeurs = (reglage?.valeurs ?? (reglage?.bornes ? null : valeursDeLaForme(etat, regle?.nom ?? p.nom, p.forme)))
    ?.map((v) => ({ ...v, refus: humanizeRefus(v.refus, catalogueDu(etat)) }));
  if (valeurs) return { ...base, saisie: p.forme.genre === 'tableau' ? 'selection' : 'choix', valeurs };
  if (p.forme.genre === 'objet') return { ...base, saisie: 'objet', valeurs: null, champs: p.forme.champs.map((c) => argument(etat, verbe, c, undefined)) };
  return { ...base, saisie: SAISIE_DE_LA_FORME[p.forme.genre] ?? 'json', valeurs: null };
}

/** Le rendu d'un geste, d'après les arguments qu'il fait dire, et l'argument de son choix. */
export function renduDe(args: readonly ArgumentDuGeste[]): Pick<GesteDeLaFenetre, 'rendu' | 'aChoisir'> {
  const aDire = args.filter((a) => a.saisie !== 'fixe' && (!a.optionnel || a.saisie === 'choix' || a.saisie === 'selection'));
  if (!aDire.length) return { rendu: 'bouton', aChoisir: null };
  const [seul] = aDire;
  if (aDire.length === 1 && seul.saisie === 'selection') return { rendu: 'selection', aChoisir: seul.nom };
  if (aDire.length === 1 && seul.saisie === 'choix') return { rendu: seul.valeurs!.length > CHOIX_EN_BOUTONS ? 'liste' : 'choix', aChoisir: seul.nom };
  return { rendu: 'formulaire', aChoisir: null };
}

/** Le geste que le drive de la fenêtre joue maintenant (`FenetreDuJeu.drive`), par son identité : le premier que son jet
 *  n'a pas fermé (`fermeturesDeLaFenetre`) — le jet tant qu'il reste à tomber, la clôture ensuite. */
function gesteAttendu(drive: readonly GesteDuJeu[] | undefined, fermetures: ReadonlyMap<string, unknown>): string | null {
  const g = drive?.find((d) => !fermetures.get(cleDuGeste(d)));
  return g ? cleDuGeste(g) : null;
}

/** Le geste `g` influence-t-il le jet d'une rangée, sans changer la rangée due : tout verbe de jet qui en vise une, hors
 *  son lancer et le résultat imposé, et tout réglage de rangée d'une bande ? */
const influenceUneRangee = (g: GesteDuJeu): boolean => {
  if (g.flux === 'cascadeEnBande' && g.reglage) return declarationDuReglageNomme(g.flux, g.reglage)?.portee === 'rangee';
  const verbe = verbeDeJetDe(g.verbe);
  return !!verbe && !!g.flux && !g.toutes && viseUneRangee(verbe) && verbe !== 'lancer' && verbe !== 'imposerLeResultat';
};

/**
 * La fenêtre qui tient la main, prête à dessiner, l'influence de chaque rangée qui se joue comprise ; `null` : rien ne
 * tient la main.
 *
 * La fenêtre qui tient la main est une modale, une situation hors modale, ou une surface partagée qui se valide ou se
 * ferme (la défaite, l'échoppe, la carte du monde, un document, l'interlude…, `SURFACES_A_ISSUE`,
 * `src/noyau/combatAuto.ts`), dont les seuls gestes sont sa validation et sa sortie. Les gestes d'une fenêtre sont des
 * verbes de la partie, joués par `jouer` : ce sont les gestes de `projection.fenetre.gestes` (`fenetreDuJeu`), réglages
 * de jet (`jetRegler`, `REGLAGES_DU_JET`, `src/noyau/reglagesDuJet.ts`) et choix de fenêtre
 * compris, chacun ouvert dessiné en élément de la zone `fenetre.gestes`. Un geste
 * est un verbe, et pour un verbe de jet (`jetLancer`, `jetRelancer`…) le flux qu'il vise, son premier argument, que la
 * fenêtre pose ; son identité est sa clé (`cle`, `cleDuGeste` : `jetLancer@cascade`, `jetRegler@cascade#localisation`
 * pour un réglage, `fenetreValider@debutDuRound` ou `fenetreFermer@cascade` pour la validation ou la sortie d'une
 * fenêtre, `fenetreChoisir@destin#issue` pour un choix de fenêtre (`fenetreChoisir`, `CHOIX_DES_FENETRES`,
 * `src/noyau/choixDesFenetres.ts`), ou le nom du verbe). Un choix de rangée (`portee: 'rangee'`, l'Activité de chaque
 * héros de la semaine en mer) prend en dernier argument le héros qu'il vise (`pid`), saisi parmi les héros auxquels il
 * ouvre une valeur. Chaque verbe de la partie et ses paramètres viennent du registre dérivé du noyau
 * (`src/hote/verbes.generated.ts`, produit par `scripts/gen-verbes.mjs`): aucun hôte n'en
 * nomme un.
 */
export function fenetreADessiner(etat: EtatPourLaProjection): FenetreADessiner | null {
  const fenetre = fenetreDuJeu(etat);
  if (!fenetre) return null;
  const { reglages: lus, regle } = reglagesDeLaFenetre(etat, fenetre);
  const reglages = new Map<string, Reglage[]>();
  for (const r of lus) reglages.set(cleDuGeste(r.geste), [...(reglages.get(cleDuGeste(r.geste)) ?? []), r]);
  const deLaBande = fenetre.gestes.find((g) => g.toutes && g.flux === 'cascadeEnBande');
  const deLaRangee = (f: FenetreDuJeu, seules: readonly GesteDuJeu[], due: boolean): GesteDeLaFenetre[] => {
    const fermetures = fermeturesDeLaFenetre(etat, f);
    const attendu = !due ? null : deLaBande ? cleDuGeste(deLaBande) : gesteAttendu(f.drive, fermetures);
    return seules.map((g): GesteDeLaFenetre => {
      const { verbe } = g;
      const cle = cleDuGeste(g);
      const poses: Readonly<Record<string, string | undefined>> = argumentsPosesDuGeste(f, g);
      const duVerbe = (reglages.get(cle) ?? []).filter((r) => r.rangee === undefined || r.rangee === f.pid);
      const lu = duVerbe.find((r) => r.parametre === undefined);
      // L'argument libre d'un réglage de jet est sa valeur, nommée par le réglage.
      const valeurRegle = g.flux && g.reglage ? { libelle: libelleDuReglage(g.flux, g.reglage, catalogueDu(etat)), nom: g.reglage } : undefined;
      let libre = lu;
      const args = parametresDuGeste(g).map((p): ArgumentDuGeste => {
        const pose = poses[p.nom];
        if (pose !== undefined) return { nom: p.nom, optionnel: p.optionnel, saisie: 'fixe', libelle: null, valeur: pose, valeurs: null, bornes: null, note: null, champs: null };
        const nomme = duVerbe.find((r) => r.parametre === p.nom);
        const a = argument(etat, verbe, { ...p, optionnel: p.optionnel && !(nomme && verbe === VERBE_DE_CHOIX) }, nomme ?? libre, valeurRegle);
        if (!nomme) libre = undefined;
        // Le dé qu'une réussite achetée a posé, celui que le joueur retouche.
        return verbe === NOM_DE_VERBE.jetImposerLeResultat && a.saisie === 'nombre' ? { ...a, valeur: a.valeur ?? fenetre.etape?.result?.roll ?? null } : a;
      });
      const fermeture = fermetures.get(cle) ?? null;
      const sansValeur = args.some((a) => !a.optionnel && (a.saisie === 'choix' || a.saisie === 'selection') && !a.valeurs?.some((v) => !v.refus));
      const ouvert = (!regle(g) || duVerbe.length > 0) && (!fermeture || FERMETURES_DITES.has(fermeture)) && !sansValeur;
      return { cle, verbe, libelle: garanti((valeurRegle && regle(g) ? lu?.libelle : null) ?? (g.flux === 'cascade' && g.reglage === 'abandon' ? sequenceAbandonOf(() => etat)?.label : null) ?? libelleDuGeste(g, catalogueDu(etat), etat, deCompteParLeGeste(etat, g, f.pid)), cle, 'libellé du geste'), arguments: args, ...renduDe(args), attendu: cle === attendu, ...(f.autres && f.pid && influenceUneRangee(g) ? { rangee: f.pid } : {}), ouvert, raison: fermeture && libelleDeLaFermeture(fermeture, catalogueDu(etat)), reglage: effetDuGeste(g) ? effetDuGeste(g) !== 'clot' : regle(g) };
    });
  };
  const influences = fenetre.gestes.filter(influenceUneRangee);
  const gestes = [
    ...deLaRangee(fenetre, fenetre.gestes, true),
    ...(fenetre.autres ?? []).flatMap((pid) => deLaRangee({ ...fenetre, pid }, influences, false).filter((g) => g.ouvert && !g.raison)),
  ];
  const pc = fenetre.etape || fenetre.cle === 'cascade' ? etat.pendingCascade : null;
  const etape = fenetre.etape?.label ?? null;
  const duel = fenetre.etape?.meta?.opposed && !fenetre.etape.participants && fenetre.etape.target != null && !fenetre.etape.second;
  const disposition = fenetre.etape?.meta?.incantation ? `${fenetre.cle}/incantation` : fenetre.etape?.meta?.defense ? `${fenetre.cle}/defense` : fenetre.etape?.meta?.coup ? `${fenetre.cle}/attaque` : duel ? 'cascade/oppose'
    : fenetre.etape && voyageEnVue(etat) ? DISPOSITION_DU_VOYAGE : fenetre.cle;
  // Le geste que joue Entrée reste aussi le premier à l’écran, sans déplacer les autres entre eux.
  if (gestes.some((g) => verbeDeJetDe(g.verbe))) gestes.sort((a, b) => Number(b.attendu) - Number(a.attendu));
  const doc = documentEnVue(etat);
  const offre = fenetre.etape?.kind === 'choixDeclenche' ? etape : null;
  const deDuNe = fenetre.etape?.meta?.deDeNaissance;
  const naissance = fenetre.etape?.meta?.naissance ?? (deDuNe && 'naissance' in deDuNe ? deDuNe.naissance : undefined);
  const ne = naissance && porteurParId(etat, naissance.bete);
  return { disposition, titre: offre ?? (ne ? t('step.naissanceDuFamilier', { animal: dataLabel(ne.label) }) : pc?.title ?? (doc && redigerLeDocument(doc, catalogueDu(etat)).titre) ?? lieuEnVue(etat)?.nom ?? garanti(libelleDeLaFenetre(fenetre.cle), fenetre.cle, 'titre de la fenêtre')), etape, proprietaire: proprietaireDeLaFenetre(etat, fenetre.proprietaire), gestes };
}
