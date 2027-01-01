/**
 * L'ALLER-RETOUR DE L'ÉDITEUR (#3606, garde #841, #4234) : un banc par racine de `RACINES` — la scène
 * (`ecrituresJouees`, `ecrituresDesPorteursSeuls`), la carte du monde (`ecrituresDeLaCarte`) et le narratif
 * (`ecrituresDuNarratif`) —, chacun la liste des écritures que les zones de l'éditeur offrent, jouées comme un
 * hôte les joue : le jeu d'un élément des zones passé en JSON, validé par
 * `gesteDuFormulaire` ou `boutonDeLEdition`, puis joué par `editer` sur la session d'édition ; le document relu avant et
 * après. La garde décide de ce qu'une écriture crédite (`scripts/guards/lib/editabiliteDesChamps.mjs`) ; `garderLesRacines`
 * en pilote l'audit, les trois racines dans une même partie (`src/scene-field-editability-guard.test.ts`).
 */
import { idsDesActeurs } from './noyau/monde/acteurDeScene';
import { fileURLToPath } from 'node:url';
import { it, expect } from 'vitest';
import { campagneDeTest, fichesDuCommun } from './scenes/fixtures/contenuDuCommun';
import { paquetDuJeu } from './noyau/index';
import { planDuCadre } from './noyau/carteEnVue';
import {
  editer,
  idDeLaSceneEditee,
  ouvrirLEdition,
  projetEdite,
  sceneEditee,
  type GesteDEdition,
  type Segment,
  type SessionDEdition,
} from './noyau/index';
import {
  accesDe,
  cleDeLElement,
  DOCUMENTS,
  FORMULAIRES,
  porteurDeLaSel,
  porteurDuProjet,
  porteursDuProjet,
  type SorteDePorteur,
} from './noyau/sceneEditLecture';
import { formeAuPoint } from './noyau/codex/editFields';
import { boutonDeLEdition, gesteDuFormulaire } from './hote/editeur/gestes';
import { inspecteurDeLaSession } from './hote/editeur/scene';
import { zonesDeLEditeur } from './hote/editeur/vues';
import { type ZonesDeLEditeur } from './hote/editeur/zones';
import type { Bouton, Choix, Formulaire, Jeu, Ligne } from './hote/elements';
import { jeuDuFormulaire, marcher, memePartie, uneFoisParPartie, zonesRetenues, type BancDuFormulaire } from './formulaireJoue.testkit';
import { careers, creatureTemplates, psychologies } from './data';
import { estUnAeronef } from './engine/airNavigation';
import { NATURE_DES_MOTIFS, type IdDeMotif } from './data/schemas/motifs';
import { entreesDesFiches } from './data/schemas/dossiers';
import { ouverts } from './data/schemas/grammaire/descente';
import { LISTES_DU_TERRAIN } from './data/schemas/grammaire/terrain';
import { auChemin, estObjet } from './lib/objet.mjs';
import { memoParIdentite } from './lib/memoParIdentite';
import { auditerLEditabilite, orphanFields, programmeDuPerimetre, RACINES, type EcritureJouee } from '../scripts/guards/lib/editabiliteDesChamps.mjs';
import { detenteur } from './lib/detenteur.testkit';
import { tableTotale } from './lib/tableTotale';
import { ecrituresDesOutilsDeScene } from './ecrituresDesOutilsDeScene.testkit';
// @ts-expect-error - plugin ESM JS (pas de types) — même convention que `vitest.config.ts`
import { manifesteDe } from '../scripts/source/prose-source-plugin.mjs';
import { corpusForge } from './data/schemas/source/corpusForge.testkit';
import type { Catalogue } from './data/schemas/catalogue/catalogue';
import { premierNiveau } from './data/schemas/catalogue/porteurs';
import { catalogueDuProcessus } from './data/catalogueDuProcessus';
import { catalogueAOptions, MOYEN, PEUPLE, RECENT } from './hote/optionDeCreation.testkit';
import { catalogueAVariantes, ESPECE } from './hote/varianteDEspece.testkit';
import { catalogueAvec } from './data/catalogueAvec.testkit';
import { AUBERGE, LIVRE_DU_GENERATEUR, TAVERNE } from './data/schemas/defs/regles/generateurDeTest.testkit';

/** Le `Source/` que sert l'hôte au banc : le corpus forgé (`corpusForge`), jamais le `Source/` réel. */
const CORPUS = corpusForge();

/** La session `s` où le geste `geste` est joué, puis le chapitre qu'elle attend chargé du corpus du banc (`CORPUS`), comme
 *  l'hôte le sert (`GET source/<livre>/<ch>.md`, `CORPUS.texte`). */
function jouer(s: SessionDEdition, geste: GesteDEdition): SessionDEdition {
  const joue = editer(s, geste);
  const attendu = joue.source.chapitreEnAttente;
  return attendu ? editer(joue, { geste: 'chapitre', book: attendu.book, ch: attendu.ch, texte: CORPUS.texte(attendu.book, attendu.ch) }) : joue;
}

/** Deux jauges de personnage à deux facteurs et une de véhicule : le catalogue livré n'offre aucune des premières aux ops et
 *  aux Conditions d'une scène, une seule des secondes au prix d'un poste, et la première offerte se pose d'office. */
const PAGE_DE_TEST = { book: 'livre-de-base', page: 1 };
const JAUGES_DU_BANC = [...['a', 'b'].map((id) => ({
  id: `jauge-de-test-${id}`, type: 'jauges', label: `Jauge de test ${id}`, porteur: 'personnage', base: 0, source: PAGE_DE_TEST,
  facteurs: ['a', 'b'].map((f) => ({ id: `facteur-de-test-${f}`, label: `Facteur de test ${f}`, effect: { sign: 1, dice: { n: 0, sides: 10, plus: 1 } }, source: PAGE_DE_TEST })),
})), { id: 'jauge-de-vehicule-de-test', type: 'jauges', label: 'Jauge de véhicule de test', porteur: 'vehicule', base: 0, surete: { min: 0, max: 5 }, facteurs: [], source: PAGE_DE_TEST }];

/** La session d'édition du paquet `paquet`, ouverte comme un hôte l'ouvre : le manifeste du corpus du banc (`CORPUS`) et les entrées des fiches de test servis, sous
 *  `catalogue` (celui du processus et `JAUGES_DU_BANC` à défaut). */
const ouvrir = (paquet: ReturnType<typeof paquetDuJeu>, catalogue: Catalogue = catalogueAvec({ 'jauges.json': JAUGES_DU_BANC } as never)): SessionDEdition =>
  ouvrirLEdition(paquet, { duDepot: false, manifeste: manifesteDe(CORPUS), entreesDeFiche: entreesDesFiches(fichesDuCommun) }, catalogue);

/** Les zones d'une session réduites à son inspecteur (`inspecteurDeLaSession`), seul lu par le jeu de ses offres, sous
 *  les préfixes d'id `branches` quand il les rend seuls. */
type Inspecteur = Pick<ZonesDeLEditeur, 'editeur.inspecteur'>;
const inspecteur = (s: SessionDEdition, retraitDuPorteurLogique = true, branches?: readonly string[]): Inspecteur =>
  ({ 'editeur.inspecteur': inspecteurDeLaSession(s, { retraitDuPorteurLogique, branches }) });

/** Les boutons des zones `zones` : chaque bouton, et chaque valeur d'un choix ou d'une liste. */
const boutonsDesZones = (zones: ZonesDeLEditeur) =>
  Object.values(zones).flat().flatMap((e: Choix | Ligne | Bouton | Formulaire) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []));

/** La session `s` où joue le bouton d'id `id` de ses zones. */
function presser(s: SessionDEdition, id: string): SessionDEdition {
  const zones = zonesDeLEditeur(s);
  const b = boutonsDesZones(zones).find((v) => v.id === id);
  const geste = b && gesteDuJeu(zones, s, b.jeu);
  if (!geste) throw new Error(`aucun bouton ${id} dans les zones de l’éditeur`);
  return jouer(s, geste);
}

/** Le porteur de formulaire que désigne la sélection de la session `s`, sans elle le singulier du document ouvert (`porteurDeLaSel`). */
const porteurChoisi = (s: SessionDEdition) => porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));

/** Le document de la session `s` où vit un porteur de sorte `sorte` (`DOCUMENTS`, `accesDe`). */
const documentDu = (s: SessionDEdition, sorte: SorteDePorteur): unknown => DOCUMENTS[accesDe(sorte).document].lire(projetEdite(s), idDeLaSceneEditee(s));

/** Le porteur `porteur` de la session `s` (`porteurDuProjet`) : sa donnée et son chemin depuis son document. */
const porteurDu = (s: SessionDEdition, porteur: { sorte: SorteDePorteur; id: string }) => porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id);

/** Les porteurs de sorte `sorte` de la session `s` (`porteursDuProjet`). */
const porteursDe = (s: SessionDEdition, sorte: SorteDePorteur): readonly unknown[] => porteursDuProjet(accesDe(sorte), projetEdite(s), idDeLaSceneEditee(s));

/** Le porteur qu'écrit le jeu `jeu` d'un formulaire tiré du schéma : celui de son geste d'édition, ou le premier
 *  argument de son verbe `valeur` ; `undefined` d'un autre jeu. */
const porteurDuJeu = (jeu: Jeu): { sorte: SorteDePorteur; id: string } | undefined => {
  const porteur = 'edition' in jeu && 'porteur' in jeu.edition ? jeu.edition.porteur : 'args' in jeu && jeu.type === 'valeur' ? jeu.args[0] : undefined;
  return estObjet(porteur) && typeof porteur.sorte === 'string' && porteur.sorte in FORMULAIRES && typeof porteur.id === 'string' ? (porteur as { sorte: SorteDePorteur; id: string }) : undefined;
};

/** Le BANC de l'éditeur de scène (`BancDuFormulaire`) : l'inspecteur de la session (`inspecteur`), un jeu reçu en JSON
 *  validé par `boutonDeLEdition` ou `gesteDuFormulaire`, joué par `editer` (`jouer`) ; le porteur d'un geste `valeur`
 *  nommé par sa sorte, lu dans son document (`porteurDu`, `documentDu`) ; le schéma du porteur du jeu d'une offre
 *  (`porteurDuJeu`), celui de son formulaire (`FORMULAIRES`), et sa donnée. */
const BANC: BancDuFormulaire<SessionDEdition, Inspecteur & Partial<ZonesDeLEditeur>, GesteDEdition> = {
  zones: zonesRetenues((s, branches) => inspecteur(s, s.document !== 'narratif', branches)),
  elements: (z) => z['editeur.inspecteur'],
  deballe: (jeu) => ('edition' in jeu ? jeu.edition : undefined),
  geste: (zones, _s, recu) => ('edition' in recu ? (boutonDeLEdition(zones, recu.edition) ? recu.edition : undefined) : gesteDuFormulaire(zones, recu)),
  jouer,
  porteur: (s, g) => {
    const p = porteurDu(s, g.porteur);
    return p && { cle: g.porteur.sorte, ...p, noeud: FORMULAIRES[g.porteur.sorte].schema };
  },
  document: (s, g) => documentDu(s, g.porteur.sorte),
  schema: (s, jeu) => {
    const porteur = porteurDuJeu(jeu);
    const p = porteur && porteurDu(s, porteur);
    return p && { noeud: FORMULAIRES[porteur.sorte].schema, donnee: p.donnee };
  },
  explorerLesUnions: () => true,
};
const { jouerLInspecteur, ecrire, jouerLesVariantes, choix: choixDeLInspecteur, gesteDuJeu, gesteDuChoix, composerLAdresse } = jeuDuFormulaire(BANC);

/** La branche et la clé de collection qu'emploie le formulaire pour cette donnée. */
function avecModele(racine: keyof typeof RACINES, ecritures: EcritureJouee[]): EcritureJouee[] {
  const schema = DOCUMENTS[racine].schema;
  const points = memoParIdentite((_document: object) => new Map<string, { noeud: unknown; valeur: unknown }>());
  function auPoint(document: unknown, chemin: readonly Segment[]) {
    if (!estObjet(document)) return undefined;
    const chemins = points(document);
    const cle = JSON.stringify(chemin);
    const lu = chemins.get(cle);
    if (lu) return lu;
    const point = { noeud: marcher(schema, document, chemin)?.noeud, valeur: auChemin(document, chemin) };
    chemins.set(cle, point);
    return point;
  }
  const modele: NonNullable<EcritureJouee['modele']> = {
    cleDeListe(document, chemin, element) {
      const point = auPoint(document, chemin);
      for (const n of ouverts([point?.noeud], point?.valeur)) {
        const cle = cleDeLElement(n, element);
        if (cle !== undefined) return cle;
      }
      return undefined;
    },
    forme(document, chemin) {
      const point = auPoint(document, chemin);
      return formeAuPoint(point?.noeud, point?.valeur)?.noeud;
    },
  };
  return ecritures.map((ecriture) => ({ ...ecriture, modele }));
}

/** La session `suite`, tirée de `s` par un outil ou un bouton qui crée un porteur de sorte `sorte`, sélectionné ;
 *  l'écriture de sa collection entière, avec son chemin depuis son document, s'ajoute à `out`. */
function cree(s: SessionDEdition, suite: SessionDEdition, sorte: SorteDePorteur, out: EcritureJouee[]): SessionDEdition {
  const porteur = porteurChoisi(suite);
  const neuf = porteur?.sorte === sorte ? porteurDu(suite, porteur) : undefined;
  if (!neuf) throw new Error(`aucun porteur ${sorte} créé`);
  out.push({
    avant: documentDu(s, sorte), apres: documentDu(suite, sorte), chemin: neuf.chemin.slice(0, -1),
    valeur: porteursDe(suite, sorte), saisie: 'bouton', mouvement: { geste: 'inserer', chemin: neuf.chemin },
  });
  return suite;
}

/** La session `s` où la zone Logique ajoute un porteur de sorte `sorte` (`logique/<sorte>/ajouter`, `cree`). */
const ajouter = (s: SessionDEdition, sorte: SorteDePorteur, out: EcritureJouee[]): SessionDEdition => cree(s, presser(s, `logique/${sorte}/ajouter`), sorte, out);

/** Le chemin, dans la donnée `donnee`, de l'élément de liste d'identifiant `id`, le premier en profondeur. */
function cheminDeLElement(donnee: unknown, id: string): Segment[] | undefined {
  if (Array.isArray(donnee)) {
    const rang = donnee.findIndex((e) => estObjet(e) && e.id === id);
    if (rang >= 0) return [rang];
  }
  if (!estObjet(donnee) && !Array.isArray(donnee)) return undefined;
  for (const [cle, v] of Object.entries(donnee)) {
    const sous = cheminDeLElement(v, id);
    if (sous) return [Array.isArray(donnee) ? Number(cle) : cle, ...sous];
  }
  return undefined;
}

/** La session `s` où le formulaire d'id `id` de son inspecteur, qui change l'identifiant du porteur sélectionné ou du
 *  porteur singulier du document ouvert (`identifier`), ou d'un élément de ce porteur désigné par ses saisies fixes,
 *  son parent puis lui (`identifier/<famille>/[<parent>/]<élément>`), est joué sous l'identifiant `vers`, ses saisies
 *  fixes dans leur ordre ; l'écriture, avec son chemin depuis le document du porteur, descendu de saisie fixe en saisie
 *  fixe jusqu'à l'élément (`cheminDeLElement`, ou la liste que nomme le parent d'un quai ou d'un ponton), s'ajoute à
 *  `out`. */
function identifier(s: SessionDEdition, id: string, vers: string, out: EcritureJouee[]): SessionDEdition {
  const zones = inspecteur(s);
  const formulaire = zones['editeur.inspecteur'].find((e): e is Formulaire => e.type === 'formulaire' && e.id === id);
  const fixes = (formulaire?.champs ?? []).flatMap((c) => (c.type === 'fixe' ? [String(c.valeur)] : []));
  const geste = formulaire && gesteDuFormulaire(zones, { type: 'identifier', args: [...fixes, vers] });
  const porteur = porteurChoisi(s);
  if (geste?.geste !== 'identifier' || !porteur) throw new Error(`aucun formulaire ${id} qui change un identifiant`);
  const suite = jouer(s, geste);
  const { donnee, chemin } = porteurDu(s, porteur)!;
  const element = fixes.reduce<{ donnee: unknown; chemin: Segment[] }>((acc, fixe) => {
    const sous = estObjet(acc.donnee) && Array.isArray(acc.donnee[fixe]) ? [fixe] : cheminDeLElement(acc.donnee, fixe)!;
    return { donnee: auChemin(acc.donnee, sous), chemin: [...acc.chemin, ...sous] };
  }, { donnee, chemin: [] }).chemin;
  out.push({
    avant: documentDu(s, porteur.sorte), apres: documentDu(suite, porteur.sorte), chemin: [...chemin, ...element, 'id'],
    valeur: vers, saisie: 'saisieTexte', renommage: { avant: geste.element ?? porteur.id, apres: vers },
  });
  return suite;
}

/** La session `s` où le formulaire `nommer` de son inspecteur renomme le porteur sélectionné, d'une sorte que son nom
 *  identifie (`ECRITURES_DES_PORTEURS[sorte].renommer`) : en `vers` s'il se saisit, en la première valeur non pressée
 *  qu'il offre s'il se choisit ; l'écriture de la clé qui porte son identifiant, portée par la saisie du formulaire,
 *  s'ajoute à `out`. */
function renommer(s: SessionDEdition, out: EcritureJouee[], vers?: string): SessionDEdition {
  const zones = inspecteur(s);
  const saisie = zones['editeur.inspecteur'].find((e): e is Formulaire => e.type === 'formulaire' && e.verbe === 'nommer')?.champs[0];
  const nom = saisie?.type === 'saisieChoix' ? saisie.valeurs.find((v) => !v.presse)?.valeur : vers;
  const geste = gesteDuFormulaire(zones, { type: 'nommer', args: [nom] });
  const porteur = porteurChoisi(s);
  const avant = porteur && porteurDu(s, porteur);
  if (geste?.geste !== 'nommer' || !saisie || typeof nom !== 'string' || !porteur || !avant) throw new Error('aucun formulaire nommer sur un porteur sélectionné');
  const suite = jouer(s, geste);
  const [ancien, neuf] = [avant.donnee, porteurDu(suite, { sorte: porteur.sorte, id: nom })?.donnee] as unknown[];
  const cle = estObjet(ancien) && estObjet(neuf) ? Object.keys(neuf).find((k) => neuf[k] === nom && ancien[k] === porteur.id) : undefined;
  if (cle === undefined) throw new Error(`le formulaire nommer n’a pas renommé ${porteur.id} en ${nom}`);
  out.push({
    avant: documentDu(s, porteur.sorte), apres: documentDu(suite, porteur.sorte), chemin: [...avant.chemin, cle],
    valeur: nom, saisie: saisie.type, renommage: { avant: porteur.id, apres: nom },
  });
  return suite;
}

/** Les ids des formulaires de l'inspecteur de la session `s` qui changent un identifiant. */
const formulairesDIdentifiant = (s: SessionDEdition): string[] => inspecteur(s)['editeur.inspecteur'].filter((e) => e.type === 'formulaire' && e.verbe === 'identifier').map((e) => e.id);

/** L'id du premier de ces formulaires dont l'id commence par `prefixe`. */
const premierFormulaire = (s: SessionDEdition, prefixe: string): string => {
  const id = formulairesDIdentifiant(s).find((x) => x.startsWith(prefixe));
  if (!id) throw new Error(`aucun formulaire ${prefixe}… dans l’inspecteur`);
  return id;
};

/** La session `s` où chaque élément qu'un formulaire de son inspecteur renomme (`formulairesDIdentifiant`) est renommé
 *  (`identifier`) en son identifiant suffixé de `-joue`, du dernier au premier : l'élément qu'un parent adresse (la
 *  réponse, dans son nœud) se renomme avant lui. */
const identifierChaque = (s: SessionDEdition, out: EcritureJouee[]): SessionDEdition =>
  formulairesDIdentifiant(s).reverse().reduce((x, id) => identifier(x, id, `${id.slice(id.lastIndexOf('/') + 1)}-joue`, out), s);

/** Les fiches du Bestiaire des personnages posés, chacune jouée aux branches de son inspecteur qu'elle seule écrit : la
 *  Vouivre (ZI), dont les options portent des Traits facultatifs et une note « swap » qui octroie des Caractéristiques
 *  et une Compétence, à tout son inspecteur ; l'Ombre du fleuve, dont les Miracles de Taal ouvrent des sorts à choisir
 *  (`listesDeSorts`), à son profil de combat et à ses sorts. Le reste de son inspecteur rejouerait celui de la Vouivre ;
 *  chaque porteur joué seul n'ajoute rien à l'audit (`ecrituresDesPorteursSeuls`). */
const FICHES = [['vouivre-zoo-imperial', ['']], ['l-ombre-du-fleuve', ['valeur/combat/ajouter', 'valeur/combat/spells']]] as const;

/** Les choix d'un gabarit de créature offert à l'ajout (`GabaritApplique`), s'il en porte. */
const choixDuGabarit = (v: unknown): Record<string, unknown> | undefined => (estObjet(v) && estObjet(v.choix) ? v.choix : undefined);

/** Les gabarits de créature que reçoit la première des `FICHES`, chacun choisi à l'ajout par ses choix puis joué à leur
 *  branche, son profil de combat posé (MyEdO/game#6005) : le premier qui retient deux Talents, le premier qui retient une dotation ;
 *  celui que joue son inspecteur entier n'en retient aucun. Le premier qui pose des options, la première ouverte à toute
 *  créature (`aOptions`, sans `pour`), va au Gobelin (`porteurDesOptions`), dont les armes d'hast et à deux mains
 *  remplissent ses dotations par défaut (MyEdO/game#6016). */
const GABARITS = {
  combat: 'valeur/combat/ajouter',
  ajout: 'valeur/combat/gabarits/ajouter',
  branche: 'valeur/combat/gabarits/',
  voulus: [
    (v: unknown) => { const talents = choixDuGabarit(v)?.talents; return Array.isArray(talents) && talents.length > 1; },
    (v: unknown) => estObjet(choixDuGabarit(v)?.dotations),
  ],
  porteurDesOptions: 'gobelin',
  aOptions: (v: unknown) => { const options = estObjet(v) ? creatureTemplates.find((g) => g.id === v.id)?.options : undefined; return !!options?.length && !options[0].pour; },
} as const;

/** La session `s` où le personnage sélectionné tient le premier objet que son inventaire offre d'ajouter
 *  (`inventaire/ajouter`) : son port, son nombre et sa somme s'écrivent à son formulaire (`objetDAuteurSchema`,
 *  MyEdO/game#5816). */
const tenirUnObjet = (s: SessionDEdition): SessionDEdition => presser(s, choixDeLInspecteur(s, 'inventaire/ajouter').valeurs[0].id);

/** La fiche d'un personnage enrôlé dans une rencontre que la zone Logique ajoute : son arme simple admet d'autres
 *  apparences que sa forme (`EntityAppearance.apparencesObjets`, #2948). */
const ENROLE = { fiche: 'sergent-du-guet', branches: ['valeur/appearance/ajouter', 'valeur/appearance/apparencesObjets'] } as const;

/** Les zones tracées à l'outil Zone, chacune par sa sorte, de la case `(de, de)` à la case `(a, a)`, et les boutons de
 *  son inspecteur pressés avant son jeu : la zone d'effet barre le passage (`zone/barriere`). */
const ZONES = [['effect', 2, 3, ['zone/barriere']], ['trigger', 0, 1, []]] as const;

/** La case du point d'entrée posé avant l'inspecteur de la rencontre, que son adversaire ancre (#5252). */
const ANCRE = { x: 1, y: 8 } as const;

/** Le dialogue que la zone Logique ajoute, renommé (`renommer`) après chacun de ses éléments (`identifierChaque`). */
const DIALOGUE_RENOMME = 'dialogue-joue';

/** Les choix qui ajoutent une réponse à chaque nœud de ce dialogue, leur première prise pressée avant de renommer ses
 *  éléments : le jeu de son inspecteur finit par retirer ce qu'il a ajouté. */
const REPONSE_AJOUTEE = /^valeur\/nodes\/\d+\/choix\/ajouter$/;

/** L'action ajoutée au `DECOR`, renommée (`identifier`). */
const ACTION_RENOMMEE = { famille: 'identifier/action/', vers: 'action-jouee' } as const;

/** Le choix de l'objectif de victoire d'une rencontre, joué objectif par objectif (`jouerLesVariantes`). */
const VICTOIRE = 'valeur/victoryCondition/type';

/** Le second membre d'une rencontre fait monture, puis la monture que chevauche le premier, choisie parmi elles. */
const MONTURE = 'valeur/members/1/mount';
const CHEVAUCHEE = 'valeur/members/0/ridesEntityId';

/** La scène du projet de test qui déclare un dialogue, et la case libre où s'y pose un personnage de la première des
 *  `FICHES`, qui choisit l'un de ses dialogues, puis l'autre (`dialogueId`). */
const A_DIALOGUE = { scene: 'scene-de-test-a', case: { x: 0, y: 3 }, branches: ['valeur/dialogueId'] } as const;

/** Le personnage créé façon PJ du prétiré à variantes, sous le catalogue de sa fixture (`catalogueAVariantes`) : sa fiche
 *  de héros choisie (`heros`), puis la variante à Trait de mutation ajoutée (`ajout`), jouée à chacune de ses branches, dans
 *  leur ordre : sa mutation, que seul ce Facultatif offre, puis son Facultatif. #6003 */
const A_VARIANTES = { heros: 'valeur/heros/ajouter', ajout: 'valeur/heros/variante/ajouter', branches: ['valeur/heros/variante/mutation', 'valeur/heros/variante/facultatif'] } as const;

/** Le personnage créé façon PJ du prétiré à options de création, sous le catalogue de sa fixture (`catalogueAOptions`) :
 *  chacune des options `voulues`, à une rangée que deux options portent, à une que porte une option qui en a d'autres, à
 *  mutation, ajoutée (`ajout`), puis jouée à sa
 *  branche. #7492 */
const A_OPTIONS = {
  ajout: 'valeur/heros/options/ajouter',
  branche: 'valeur/heros/options/',
  voulues: [(v: unknown) => estObjet(v) && v.rangee === RECENT, (v: unknown) => estObjet(v) && v.rangee === MOYEN, (v: unknown) => estObjet(v) && 'mutation' in v],
} as const;

/** Les branches d'un personnage qui choisit un preset de PNJ du narratif du projet de test (`presetId`). */
const BRANCHES_DU_PRESET = ['valeur/presetId'];

/** Le type du décor posé dans une scène neuve du projet de test, dont les actions authorées s'écrivent
 *  (`usable.actions`). */
const DECOR = 'brasero';

/** Le choix de l'action ajoutée au `DECOR`, sa première prise ; puis celui de la branche de son flux, joué branche par
 *  branche (`jouerLesVariantes`). */
const ACTION_DU_DECOR = 'valeur/usable/ajouter';
const FLUX_DU_DECOR = 'valeur/usable/actions/0/flow/kind';

/** Le choix du type de l'Effet de la branche `effet` de ce flux, joué type par type (`jouerLesVariantes`). */
const EFFET_DU_DECOR = 'valeur/usable/actions/0/flow/effet/type';

/** L'Effet de ce flux qui porte une adresse de prose, composée (`composerLAdresse`). */
const PROSE_DU_DECOR = { effet: 'journal', adresse: 'valeur/usable/actions/0/flow/effet/descRef/' } as const;
/** La coque de la scène navale du projet de test, à Améliorations d'instance et à postes dotés de leur coffre (MDG 54-58),
 *  sa case, et les branches de navire qu'elle seule écrit. */
const COQUE = { scene: 'scene-de-test-navale', case: { x: 3, y: 2 }, branches: ['valeur/vehicule', 'valeur/upgrades', 'valeur/postes'] } as const;

const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });

/** La session `s` où l'outil actif clique la case `(x, y)`. */
const cliquer = (s: SessionDEdition, x: number, y: number): SessionDEdition => jouer(jouer(s, { geste: 'appui', point: point(x, y) }), { geste: 'relache', point: point(x, y) });

/** La session `s` où un personnage de la fiche `fiche` est posé à la case `(x, y)`, à l'outil Personnage. */
const poserPersonnage = (s: SessionDEdition, fiche: string, x: number, y: number): SessionDEdition => cliquer(presser(presser(s, 'outil/personnage'), `personnage/${fiche}`), x, y);

/** La session `s` où un personnage de la fiche `fiche`, posé à la case `(x, y)`, s'enrôle à son inspecteur dans la
 *  rencontre d'id `rencontre` (`rencontre/<id>/enrole`). */
const enroler = (s: SessionDEdition, rencontre: string, fiche: string, x: number, y: number): SessionDEdition => presser(poserPersonnage(s, fiche, x, y), `rencontre/${rencontre}/enrole`);

/** L'id du porteur sélectionné de la session `s`. */
const selectionne = (s: SessionDEdition): string => porteurChoisi(s)!.id;

/** La session du projet de test (`ouvrir`), le paquet de la campagne de test. */
const projetDeTest = (): SessionDEdition => ouvrir(paquetDuJeu(campagneDeTest));

/** La scène du premier lieu de la carte, ouverte après ce que `retouche` fait de lui, choisi à la carte. */
const chezLePremierLieu = (retouche: (lieu: SessionDEdition) => SessionDEdition): SessionDEdition => {
  const carte = presser(projetDeTest(), 'document/carte');
  const [{ id, scene }] = projetEdite(carte).worldMap!.places;
  const lieu = presser(presser(presser(carte, 'outil/select'), `logique/lieu/${id}`), 'lieu/plan');
  return presser(presser(retouche(lieu), 'document/scene'), `scenes/${scene.id}`);
};

/** Le personnage posé dans la scène d'un lieu où deux établissements s'ajoutent, et sa branche qui dit lequel il tient. */
const tenancier = (): SessionDEdition =>
  poserPersonnage(chezLePremierLieu((lieu) => boutonsDe(lieu, 'lieu/etablissement/ajouter/').slice(0, 2).reduce(presser, lieu)), FICHES[0][0], A_DIALOGUE.case.x, A_DIALOGUE.case.y);
const BRANCHES_DU_TENANCIER = ['valeur/etablissement'];

/** Le décor posé dans la scène d'un lieu qui se bâtit, et sa branche qui dit le bâtiment dont il fait partie. MyEdO/game#7026 */
const decorDuBati = (): SessionDEdition =>
  cliquer(presser(presser(chezLePremierLieu((lieu) => presser(lieu, 'valeur/croissance/ajouter')), 'outil/prop'), `prop/${DECOR}`), A_DIALOGUE.case.x, A_DIALOGUE.case.y);
const BRANCHES_DU_BATI = ['valeur/batiAvec'];

/** Une scène neuve du projet de test. */
const sceneNeuve = (): SessionDEdition => presser(projetDeTest(), 'scenes/ajouter');

/** Le personnage posé dans la scène `A_DIALOGUE`, où la zone Logique ajoute un second dialogue. */
const personnageDuDialogue = (): SessionDEdition => poserPersonnage(ajouter(presser(projetDeTest(), `scenes/${A_DIALOGUE.scene}`), 'dialogue', []), FICHES[0][0], A_DIALOGUE.case.x, A_DIALOGUE.case.y);

/** La `COQUE`, sélectionnée. */
const coqueChoisie = (): SessionDEdition => cliquer(presser(presser(projetDeTest(), `scenes/${COQUE.scene}`), 'outil/select'), COQUE.case.x, COQUE.case.y);

/** La branche d'un aéronef, et la `COQUE` devenue le premier que son formulaire offre. */
const BRANCHES_DU_VOL = ['valeur/altitude'] as const;
function coqueEnVol(): SessionDEdition {
  const coque = coqueChoisie();
  return jouer(coque, gesteDuChoix(coque, 'valeur/vehicule/id', (v) => typeof v === 'string' && estUnAeronef(v, catalogueDuProcessus())));
}

/** Les branches du premier personnage que l'équipage de la `COQUE` offre, membre de celui-ci. */
const BRANCHES_DU_BORD = ['valeur/station'] as const;
/** Ce personnage, à bord et sélectionné. */
function membreDeLaCoque(): SessionDEdition {
  const coque = coqueChoisie();
  const bouton = premierBouton(coque, 'equipage/');
  const id = bouton.slice('equipage/'.length);
  const aBord = sceneEditee(coque).entities.some((e) => e.id === selectionne(coque) && idsDesActeurs([], e.equipage).includes(id)) ? coque : presser(coque, bouton);
  return jouer(aBord, { geste: 'selectionner', porteur: { sorte: 'entite', id } });
}

/** Un personnage de la première des `FICHES`, posé dans une scène neuve du projet de test ouvert sous `cat`, créé façon PJ
 *  du prétiré de l'espèce `espece` (`A_VARIANTES.heros`). */
function heroDeLEspece(cat: Catalogue, espece: string): SessionDEdition {
  const posee = poserPersonnage(presser(ouvrir(paquetDuJeu(campagneDeTest), cat), 'scenes/ajouter'), FICHES[0][0], 5, 5);
  return jouer(posee, gesteDuChoix(posee, A_VARIANTES.heros, (v) => estObjet(v) && estObjet(v.species) && v.species.id === espece));
}

/** Les écritures de chaque carrière qui en prolonge une autre (`CareerData.prolonge`), au parcours d'un héros : la prolongée
 *  au Niveau exigé, puis la carrière à son premier Niveau, saisis au formulaire de l'inspecteur, dans la partie `out`. */
function prolongerChaqueCarriere(out: EcritureJouee[]): void {
  const heros = heroDeLEspece(projetDeTest().catalogue, 'elfes-sylvains');
  const saisir = (s: SessionDEdition, carriere: string, niveau: number): SessionDEdition => {
    const geste = gesteDuJeu(zonesDeLEditeur(s), s, { type: 'valeur', args: [porteurChoisi(s)!, ['heros', 'carrieres', carriere], niveau] });
    if (geste?.geste !== 'valeur') throw new Error(`l’inspecteur n’offre pas la carrière ${carriere}`);
    return ecrire(s, geste, 'saisieNombre', out);
  };
  for (const { id, prolonge } of careers) {
    if (!prolonge) continue;
    const { niveau: level } = premierNiveau(id, heros.catalogue)!;
    saisir(saisir(heros, prolonge.id, level - 1), id, level);
  }
}

/** L'ancre de la caraque à un cap qui tient dans la scène neuve de 20 × 15 cases. */
const NAVIRE_NEUF = { x: 8, y: 6 } as const;

/** La session `s` où l'outil navire pose un navire à la case `(x, y)`, sélectionné ; l'écriture de son entité, à son
 *  rang parmi les entités de la scène, s'ajoute à `out`. */
function poserUnNavire(s: SessionDEdition, x: number, y: number, out: EcritureJouee[]): SessionDEdition {
  const avant = sceneEditee(s);
  const outil = presser(presser(s, 'outil/navire'), 'navire/cap/E');
  const suite = jouer(outil, { geste: 'appui', point: point(x, y) });
  const porteur = porteurChoisi(suite);
  const apres = sceneEditee(suite);
  const rang = apres.entities.findIndex((e) => e.id === porteur?.id);
  if (porteur?.sorte !== 'entite' || rang < 0 || avant.entities.some((e) => e.id === porteur.id)) throw new Error('l’outil navire n’a pas posé de navire');
  out.push({ avant, apres, chemin: ['entities', rang], valeur: apres.entities[rang], saisie: 'bouton' });
  return suite;
}

/** La zone jouable que l'outil Zone trace dans la scène de la session `s`, de la case `(1, 1)` à la case `(2, 2)` ; son
 *  écriture, au chemin `zoneJouable` de la scène, s'ajoute à `out` (#4392). */
function tracerLaZoneJouable(s: SessionDEdition, out: EcritureJouee[]): void {
  const outil = presser(presser(s, 'outil/zone'), 'zone/jouable');
  const tracee = jouer(jouer(outil, { geste: 'appui', point: point(1, 1) }), { geste: 'relache', point: point(2, 2) });
  out.push({ avant: documentDu(s, 'scene'), apres: documentDu(tracee, 'scene'), chemin: ['zoneJouable'], valeur: sceneEditee(tracee).zoneJouable, saisie: 'bouton' });
}

/** Les écritures jouées sur l'inspecteur d'une scène neuve du projet de test sans sélection, l'emprise, puis le quai et le ponton, puis le bâtiment qu'il y
 *  ajoute renommés (`identifierChaque`), puis sur une zone d'effet neuve qui barre le passage, un déclencheur neuf (`ZONES`), la zone jouable tracée (`tracerLaZoneJouable`) et un personnage de chacune des `FICHES` d'une
 *  scène neuve du projet de test, le manifeste du `Source/` servi, chacun posé à son outil (Zone,
 *  Personnage), le personnage tenant un objet (`tenirUnObjet`), un dialogue que la zone Logique y ajoute, dont l'adresse de prose d'un nœud se compose, une réponse ajoutée à chaque nœud (`REPONSE_AJOUTEE`), puis chacun de ses nœuds et de leurs réponses renommé (`identifierChaque`), une rencontre que la zone Logique y ajoute, où un
 *  personnage d'`ENROLE` et un de la première des `FICHES` s'enrôlent (`enroler`), joués à son inspecteur après un point
 *  d'entrée posé (`ANCRE`), que son adversaire ancre, le second fait monture et chevauché
 *  par le premier (`MONTURE`, `CHEVAUCHEE`), puis chacun de ses objectifs de victoire (`VICTOIRE`), le premier camp qu'elle règle, et un navire que
 *  l'outil navire y pose (`NAVIRE_NEUF`) ; puis sur un
 *  personnage de la
 *  première des `FICHES` et un décor de type `DECOR` posés dans une scène neuve du projet de test, puis sur chaque
 *  branche du flux de l'action qu'il reçoit (`ACTION_DU_DECOR`, `FLUX_DU_DECOR`) et sur chaque type d'Effet de sa
 *  branche `effet` (`EFFET_DU_DECOR`), puis sur l'adresse de prose de l'un d'eux et sa cellule (`PROSE_DU_DECOR`),
 *  sur un personnage de
 *  la première des `FICHES` posé dans la scène `A_DIALOGUE`, et sur la coque
 *  `COQUE`, sélectionnée, sur elle en aéronef (`coqueEnVol`), sur un membre de son équipage (`membreDeLaCoque`), sur chacun des `GABARITS` qu'elle reçoit, et sur un personnage de la première des `FICHES`
 *  posé dans une scène neuve du projet de test ouvert sous le catalogue de la variante (`catalogueAVariantes`), créé
 *  façon PJ (`A_VARIANTES`), et sous celui des options de création (`A_OPTIONS`), puis de carrière prolongée (`prolongerChaqueCarriere`) ; chacun joué à son inspecteur (`jouerLInspecteur`), aux seules branches que donne sa
 *  constante (`FICHES`, `ENROLE`, `BRANCHES_DU_PRESET`, `A_DIALOGUE`, `COQUE`, `GABARITS`, `A_VARIANTES`, `A_OPTIONS`), une écriture
 *  d'empreinte déjà jouée dans la partie ne s'y ajoutant pas. */
export function ecrituresJouees(out: EcritureJouee[] = []): EcritureJouee[] {
  let s = sceneNeuve();
  out.push(...ecrituresDesOutilsDeScene(s, { presser, cliquer, poserUnNavire }));
  identifierChaque(jouerLInspecteur(s, out), out);
  identifierChaque(jouerLInspecteur(s, out, ['valeur/quais/ajouter', 'valeur/pontons/ajouter', ...LISTES_DU_TERRAIN.map((liste) => `valeur/${liste}/ajouter`)]), out);
  const avecBatiment = ['valeur/emprises/ajouter', 'valeur/batiments/ajouter'].reduce((x, id) => presser(x, premierBouton(x, id)), s);
  jouerLInspecteur(avecBatiment, out, ['valeur/batiments']);
  const meuble = ['locaux', 'pieces', 'passages'].reduce((x, liste) => presser(x, premierBouton(x, `valeur/batiments/0/${liste}/ajouter`)), avecBatiment);
  jouerLesVariantes(meuble, 'valeur/batiments/0/passages/0/type', out);
  jouerLInspecteur(jouer(meuble, gesteDuChoix(meuble, 'valeur/batiments/0/passages/0/battant', (v) => v === 'ferme')), out, ['valeur/batiments/0/pieces/0/', 'valeur/batiments/0/passages/0/']);
  identifierChaque(meuble, out);
  identifierChaque(jouer(meuble, gesteDuChoix(meuble, 'valeur/batiments/0/passages/0/type', (v) => estObjet(v) && v.type === 'volee')), out);
  const aubergiste = consigner(consigner(presser(s, 'scene/repos/auberge'), 'scene/repos/couchage/repas/retirer', ['rest'], out), 'scene/repos/couchage/ajouter/repas', ['rest'], out);
  consigner(jouerLInspecteur(aubergiste, out, ['valeur/rest/']), 'scene/repos/couchages/retirer', ['rest'], out);
  const palier = premierBouton(s, 'scene/integrite/', '/aucune');
  for (const champ of [['integrite'], ['integrite', 'rule', 'id'], ['integrite', 'score']]) consigner(s, palier, champ, out);
  consigner(presser(s, palier), 'scene/effondre', ['integrite', 'effondre'], out);
  for (const [sorte, de, a, boutons] of ZONES) {
    s = presser(presser(s, 'outil/zone'), `zone/${sorte}`);
    const zone = boutons.reduce(presser, jouer(jouer(s, { geste: 'appui', point: point(de, de) }), { geste: 'relache', point: point(a, a) }));
    if (sorte === 'effect') jouerLesChargesEnContexte(zone, 'valeur/onCross/', out);
    s = jouerLInspecteur(zone, out);
  }
  tracerLaZoneJouable(s, out);
  FICHES.forEach(([fiche, branches], rang) => { s = jouerLInspecteur(tenirUnObjet(poserPersonnage(s, fiche, 5 + rang, 5)), out, branches); });
  const dialogue = jouerLInspecteur(ajouter(s, 'dialogue', out), out);
  const avecUnNoeudDePlus = presser(dialogue, premierBouton(dialogue, 'valeur/nodes/ajouter'));
  const dialogueEdite = sceneEditee(avecUnNoeudDePlus).dialogues?.find((d) => d.id === selectionne(avecUnNoeudDePlus));
  ecrire(avecUnNoeudDePlus, gesteDuChoix(avecUnNoeudDePlus, 'valeur/start/id', (v) => v !== dialogueEdite?.start.id), 'saisieChoix', out);
  const repondu = choixDe(dialogue, REPONSE_AJOUTEE).reduce((x, id) => presser(x, choixDeLInspecteur(x, id).valeurs[0].id), dialogue);
  s = renommer(identifierChaque(repondu, out), out, DIALOGUE_RENOMME);
  s = ajouter(s, 'rencontre', out);
  const rencontre = selectionne(s);
  s = jouerLInspecteur(enroler(s, rencontre, ENROLE.fiche, 5 + FICHES.length, 5), out, ENROLE.branches);
  s = enroler(s, rencontre, FICHES[0][0], 6 + FICHES.length, 5);
  s = jouerLInspecteur(presser(presser(cliquer(presser(s, 'outil/entry'), ANCRE.x, ANCRE.y), 'outil/select'), `logique/rencontre/${rencontre}`), out);
  jouerLInspecteur(jouer(s, gesteDuChoix(s, MONTURE, (v) => v === true)), out, [CHEVAUCHEE]);
  jouerLesVariantes(s, VICTOIRE, out);
  consigner(s, premierBouton(s, 'valeur/camps/ajouter'), ['camps', 0], out, 'camp');
  const navire = poserUnNavire(s, NAVIRE_NEUF.x, NAVIRE_NEUF.y, out);
  const coqueAlliee = presser(presser(navire, `rencontre/${rencontre}/enrole`), `rencontre/${rencontre}/groupe`);
  jouerLInspecteur(presser(coqueAlliee, `logique/rencontre/${rencontre}`), out, ['valeur/members/']);
  const sansGabarit = poserPersonnage(sceneNeuve(), FICHES[0][0], 5, 5);
  const combat = presser(sansGabarit, GABARITS.combat);
  for (const voulu of GABARITS.voulus) jouerLInspecteur(jouer(combat, gesteDuChoix(combat, GABARITS.ajout, voulu)), out, [GABARITS.branche]);
  const gobelin = presser(poserPersonnage(sceneNeuve(), GABARITS.porteurDesOptions, 5, 5), GABARITS.combat);
  jouerLInspecteur(jouer(gobelin, gesteDuChoix(gobelin, GABARITS.ajout, GABARITS.aOptions)), out, [GABARITS.branche]);
  const pnj = jouerLInspecteur(sansGabarit, out, BRANCHES_DU_PRESET);
  const decor = jouerLInspecteur(cliquer(presser(presser(pnj, 'outil/prop'), `prop/${DECOR}`), 3, 3), out);
  const action = presser(decor, choixDeLInspecteur(decor, ACTION_DU_DECOR).valeurs[0].id);
  jouerLInspecteur(action, out);
  identifier(action, premierFormulaire(action, ACTION_RENOMMEE.famille), ACTION_RENOMMEE.vers, out);
  jouerLesVariantes(action, FLUX_DU_DECOR, out);
  const effet = jouer(action, gesteDuChoix(action, FLUX_DU_DECOR, (v) => estObjet(v) && v.kind === 'effet'));
  jouerLesVariantes(effet, EFFET_DU_DECOR, out);
  jouerLesChargesDuNavire(effet, out);
  jouerLesChargesDeLaFeuille(effet, EFFET_DU_DECOR.slice(0, -'type'.length), out);
  composerLAdresse(jouerLInspecteur(jouer(effet, gesteDuChoix(effet, EFFET_DU_DECOR, (v) => estObjet(v) && v.type === PROSE_DU_DECOR.effet)), out, [PROSE_DU_DECOR.adresse]), PROSE_DU_DECOR.adresse, out);
  out.push(...ecrituresDesReferencesDeScene());
  jouerLInspecteur(personnageDuDialogue(), out, A_DIALOGUE.branches);
  jouerLInspecteur(tenancier(), out, BRANCHES_DU_TENANCIER);
  jouerLInspecteur(decorDuBati(), out, BRANCHES_DU_BATI);
  jouerLInspecteur(coqueChoisie(), out, COQUE.branches);
  jouerLInspecteur(coqueEnVol(), out, BRANCHES_DU_VOL);
  jouerLInspecteur(membreDeLaCoque(), out, BRANCHES_DU_BORD);
  const heros = heroDeLEspece(catalogueAVariantes(true), ESPECE);
  const variante = ecrire(heros, gesteDuChoix(heros, A_VARIANTES.ajout, (v) => estObjet(v) && 'mutation' in v), 'saisieChoix', out);
  A_VARIANTES.branches.reduce((x, branche) => jouerLInspecteur(x, out, [branche]), variante);
  const aOptions = heroDeLEspece(catalogueAOptions(), PEUPLE);
  for (const voulue of A_OPTIONS.voulues) jouerLInspecteur(ecrire(aOptions, gesteDuChoix(aOptions, A_OPTIONS.ajout, voulue), 'saisieChoix', out), out, [A_OPTIONS.branche]);
  prolongerChaqueCarriere(out);
  return avecModele('scene', out);
}

/** La session `s` où le bouton d'id `id` est pressé ; l'écriture du champ `champ` du porteur sélectionné, relu après,
 *  s'ajoute à `out`. */
function consigner(s: SessionDEdition, id: string, champ: Segment[], out: EcritureJouee[], variante?: string): SessionDEdition {
  const porteur = porteurChoisi(s)!;
  const suite = presser(s, id);
  const apres = porteurDu(suite, porteur)!;
  const valeur = auChemin(apres.donnee, champ);
  out.push({ avant: documentDu(s, porteur.sorte), apres: documentDu(suite, porteur.sorte), chemin: [...apres.chemin, ...champ], valeur, saisie: 'bouton', ...(variante ? { variante } : {}) });
  return suite;
}

/** Les ids des boutons des zones de la session `s` qui commencent par `prefixe`. */
const boutonsDe = (s: SessionDEdition, prefixe: string): string[] => boutonsDesZones(zonesDeLEditeur(s)).map((b) => b.id).filter((id) => id.startsWith(prefixe));

/** Le premier bouton des zones de la session `s` dont l'id commence par `prefixe`, sans finir par `sauf`. */
function premierBouton(s: SessionDEdition, prefixe: string, sauf?: string): string {
  const id = boutonsDe(s, prefixe).find((b) => sauf === undefined || !b.endsWith(sauf));
  if (!id) throw new Error(`aucun bouton ${prefixe}… dans les zones de l’éditeur`);
  return id;
}

/** Le narratif du projet de test, mis en place pour que les Effets qui le désignent offrent leurs
 *  valeurs : une affaire, un indice à deux stades et un second indice, un état énuméré à deux valeurs, un PNJ, une Ambition. */
function narratifMisEnPlace(): SessionDEdition {
  const indices = ajouter(presser(ajouter(ajouter(presser(projetDeTest(), 'document/narratif'), 'affaires', []), 'indices', []), 'valeur/stades/ajouter'), 'indices', []);
  const etat = presser(ajouter(indices, 'etats', []), 'etat/forme/enum');
  return ajouter(ajouter(presser(etat, premierBouton(etat, 'valeur/forme/valeurs/ajouter')), 'presetsPnj', []), 'ambitions', []);
}

/** Les références que l'inspecteur d'une scène ne peut offrir qu'en présence de leurs cibles dans le projet ; le tenant
 *  d'une Condition `tenant`, désigné par un état de campagne de forme héros ou par un PNJ de la scène ; l'état que lit la
 *  Condition d'un évènement de Round. */
function ecrituresDesReferencesDeScene(): EcritureJouee[] {
  const out: EcritureJouee[] = [];
  const etatHeros = presser(ajouter(narratifMisEnPlace(), 'etats', []), 'etat/forme/membre');
  const scene = presser(presser(etatHeros, 'document/scene'), 'scenes/ajouter');
  const personnage = poserPersonnage(scene, FICHES[0][0], 5, 5);
  const dialogue = ajouter(personnage, 'dialogue', []);
  const rencontres = ajouter(ajouter(dialogue, 'rencontre', []), 'rencontre', []);

  jouerLEtatLu(presser(rencontres, 'valeur/auRound/ajouter'), 'valeur/auRound/0/when/', out);
  const decor = cliquer(presser(presser(rencontres, 'outil/prop'), `prop/${DECOR}`), 3, 3);
  const action = presser(decor, choixDeLInspecteur(decor, ACTION_DU_DECOR).valeurs[0].id);
  const flow = jouer(action, gesteDuChoix(action, FLUX_DU_DECOR, (v) => estObjet(v) && v.kind === 'effet'));
  jouerLeModificateur(action, FLUX_DU_DECOR.slice(0, -'kind'.length), out);
  jouerLeTestCombine(action, FLUX_DU_DECOR.slice(0, -'kind'.length), out);
  const sousEffet = EFFET_DU_DECOR.slice(0, -'type'.length);
  const references = [
    ['poserEtat', ['etat', 'value']],
    ['designerHeros', ['etat']],
    ['poserAmbition', ['ambitionId', 'ambitionQuittee']],
    ['ambitionLost', ['ambitionId']],
    ['startMassBattle', ['battle/sceneEncounters']],
    ['startDialogue', ['dialogue/id', 'speakerId']],
    ['castSpell', ['casterId', 'targetId']],
    ['revealClue', ['indiceId', 'stade']],
    ['discreditClue', ['indiceId']],
    ['startPursuit', ['encounter']],
    ['engendrer', ['entityId', 'des', 'relance']],
  ] as const;
  for (const [type, chemins] of references) {
    const effet = jouer(flow, gesteDuChoix(flow, EFFET_DU_DECOR, (v) => estObjet(v) && v.type === type));
    jouerLInspecteur(effet, out, chemins.map((c) => sousEffet + c));
  }
  const engagement = jouer(flow, gesteDuChoix(flow, EFFET_DU_DECOR, (v) => estObjet(v) && v.type === 'engagerAGages'));
  const dUnPersonnage = gesteDuChoix(engagement, `${sousEffet}personne/forme`, (v) => estObjet(v) && 'entite' in v);
  jouerLInspecteur(ecrire(engagement, dUnPersonnage, 'saisieChoix', out), out, [`${sousEffet}personne/entite`]);

  const outil = presser(presser(rencontres, 'outil/zone'), 'zone/effect');
  const zone = jouer(jouer(outil, { geste: 'appui', point: point(2, 2) }), { geste: 'relache', point: point(3, 3) });
  const avecOp = jouerLInspecteur(zone, out, ['valeur/onCross/ajouter']);
  const avecEtat = jouer(avecOp, gesteDuChoix(avecOp, 'valeur/onCross/0/op', (v) => estObjet(v) && v.op === 'condition'));
  const condition = 'valeur/onCross/0/lockedUntil/';
  const verrou = (kind: string) => jouer(avecEtat, gesteDuChoix(avecEtat, `${condition}kind`, (v) => estObjet(v) && v.kind === kind));
  jouerLInspecteur(verrou('etat'), out, [`${condition}etat`, `${condition}value`]);
  const herosMort = verrou('partyDead');
  const qui = gesteDuChoix(herosMort, `${condition}who/forme`, (v) => estObjet(v) && 'etat' in v);
  jouerLInspecteur(jouer(herosMort, qui), out, [`${condition}who/etat`]);
  const tenu = verrou('tenant');
  for (const branche of ['heros', 'pnj'] as const) {
    const designe = ecrire(tenu, gesteDuChoix(tenu, `${condition}tenant/forme`, (v) => estObjet(v) && branche in v), 'saisieChoix', out);
    jouerLInspecteur(designe, out, [`${condition}tenant/${branche}/`]);
  }
  return out;
}

/** Une clôture, puis le Test que joue le coup d'un objet et le Sort qu'il lance sans Test, dont la condition lit la valeur
 *  d'un état énuméré réellement présent au narratif. */
function ecrituresDesEtatsLus(): EcritureJouee[] {
  const out: EcritureJouee[] = [];
  const narratif = presser(presser(narratifMisEnPlace(), 'document/scene'), 'document/narratif');
  const cloture = ajouter(narratif, 'clotures', out);
  jouerLEtatLu(cloture, 'valeur/when/', out);
  const objet = ajouter(narratif, 'objets', []);
  jouerLeModificateur(presser(objet, 'valeur/onHitEffects/ajouter'), 'valeur/onHitEffects/0/flow/', out);
  jouerLEtatLu(jouer(objet, gesteDuChoix(objet, 'valeur/lecture/forme', (v) => estObjet(v) && 'sansTest' in v)), 'valeur/lecture/when/', out);
  return out;
}

/** La Condition au préfixe `when` portée à la lecture d'un état de campagne, son état et sa valeur joués. */
function jouerLEtatLu(s: SessionDEdition, when: string, out: EcritureJouee[]): void {
  const condition = gesteDuChoix(s, `${when}kind`, (v) => estObjet(v) && v.kind === 'etat');
  jouerLInspecteur(jouer(s, condition), out, [`${when}etat`, `${when}value`]);
}

/** Le modificateur ajouté au Test du flux d'id `flux`, sa Condition portée à la lecture d'un état de campagne
 *  (`jouerLEtatLu`). */
function jouerLeModificateur(s: SessionDEdition, flux: string, out: EcritureJouee[]): void {
  const test = jouer(s, gesteDuChoix(s, `${flux}kind`, (v) => estObjet(v) && v.kind === 'test'));
  const modificateurs = `${flux}test/modificateurs/`;
  jouerLEtatLu(presser(test, premierBouton(test, `${modificateurs}ajouter`)), `${modificateurs}0/when/`, out);
}

/** Les branches partielles du Test du flux d'id `flux`, puis du Test d'une étape de sa séquence, offertes à un Test combiné. LDB 12 l.206 */
function jouerLeTestCombine(s: SessionDEdition, flux: string, out: EcritureJouee[]): void {
  const auGenre = (x: SessionDEdition, id: string, genre: string) => jouer(x, gesteDuChoix(x, `${id}kind`, (v) => estObjet(v) && v.kind === genre));
  const sequence = auGenre(s, flux, 'sequence');
  const avecEtape = presser(sequence, premierBouton(sequence, `${flux}etapes/ajouter`));
  for (const [hote, id] of [[s, flux], [avecEtape, `${flux}etapes/0/`]] as const) {
    const test = auGenre(hote, id, 'test');
    jouerLInspecteur(presser(test, premierBouton(test, `${id}test/combined/ajouter`)), out, [`${id}premiereSeule/ajouter`, `${id}secondeSeule/ajouter`]);
  }
}

/** L'offre ajoutée au premier établissement d'un lieu, son flux, joué (`ecrituresDuFlux`), et le formulaire qui change son identifiant. */
const OFFRE = { ajouter: 'valeur/services/0/offres/ajouter', identifier: 'identifier/offre/', offre: 'valeur/services/0/offres/', flux: 'valeur/services/0/offres/0/flow/' } as const;

/** La péripétie ajoutée à une route, et le préfixe d'id de son premier Effet. */
const PERIL = { ajouter: 'valeur/perils/ajouter/', effets: 'valeur/perils/0/effects/ajouter', effet: 'valeur/perils/0/effects/0/' } as const;

/** La geôle qu'une op différée du consommable de l'objet `objet` ouvre, son terme en jours et ce qui suit, joués dans leur propre partie, versée à `out` :
 *  elle a là son type à elle, que la même op jouée au flux d'une origine n'écrit pas. */
function jouerLaGeoleDuConsommable(objet: SessionDEdition, out: EcritureJouee[]): void {
  const choisir = (s: SessionDEdition, id: string, cle: string, valeur: string) => jouer(s, gesteDuChoix(s, id, (v) => estObjet(v) && v[cle] === valeur));
  const aSesEffets = jouer(objet, gesteDuChoix(objet, 'valeur/consumable/forme', (v) => estObjet(v) && 'kind' in v));
  const feuille = choisir(aSesEffets, 'valeur/consumable/kind', 'kind', 'effet');
  const avecOp = presser(feuille, 'valeur/consumable/effet/ops/ajouter');
  const differee = presser(choisir(avecOp, 'valeur/consumable/effet/ops/0/op', 'op', 'delayed'), 'valeur/consumable/effet/ops/0/ops/ajouter');
  const op = 'valeur/consumable/effet/ops/0/ops/0/';
  const partie: EcritureJouee[] = [];
  const gardee = ecrire(differee, gesteDuChoix(differee, `${op}op`, (v) => estObjet(v) && v.op === 'emprisonner'), 'saisieChoix', partie, 'op');
  const aTerme = ecrire(gardee, gesteDuChoix(gardee, `${op}terme/forme`, (v) => estObjet(v) && 'jours' in v), 'saisieChoix', partie);
  jouerLInspecteur(aTerme, partie, ['geole', 'terme/jours', 'terme/puis/ajouter'].map((champ) => op + champ));
  out.push(...partie);
}

/** Des écritures qui exigent un porteur déjà renseigné ou deux branches incompatibles de son formulaire, jouées dans
 *  la partie `out`. */
function jouerLesChargesEnContexte(s: SessionDEdition, ops: string, out: EcritureJouee[]): void {
  const op = `${ops}0/`;
  const avecOp = presser(s, premierBouton(s, `${ops}ajouter`));
  const choisir = (nom: string) => jouer(avecOp, gesteDuChoix(avecOp, `${op}op`, (v) => estObjet(v) && v.op === nom));

  const psy = choisir('beginPsych');
  const typesACible = new Set<string>(psychologies.filter((p) => p.targets?.includes('groupe')).map((p) => p.id));
  const typePsy = gesteDuChoix(psy, `${op}psychType/id`, (v) => typeof v === 'string' && typesACible.has(v));
  jouerLInspecteur(jouer(psy, typePsy), out, [`${op}cible`]);

  const avecTexte = jouerLInspecteur(choisir('narrative'), out, [`${op}text`]);
  jouerLInspecteur(avecTexte, out, [`${op}adapteDe`]);

  // Seule clé de l'interdit neuf, l'Action ne se retire puis ne se repose qu'à côté d'une autre.
  const interdit = choisir('restriction');
  const deplacement = jouer(interdit, gesteDuChoix(interdit, `${op}gating/movement`, () => true));
  jouerLInspecteur(presser(deplacement, `${op}gating/action/aucune`), out, [`${op}gating/action`]);

  const entrees = `${op}entries/`;
  const table = jouerLInspecteur(choisir('rollTable'), out, [`${entrees}ajouter`]);
  jouerLInspecteur(table, out, ['min', 'max', 'ops/ajouter'].map((champ) => `${entrees}0/${champ}`));

  // La jauge d'un navire ne s'offre qu'à l'op d'un effet déclenché : ses trois formes (`opJaugeDe`) se jouent là.
  const declenche = choisir('effetsDeclenches');
  const feuille = `${op}effects/0/flow/effet/ops/`;
  const effet = jouer(declenche, gesteDuChoix(declenche, `${op}effects/0/flow/kind`, (v) => estObjet(v) && v.kind === 'effet'));
  const feuilleAvecOp = presser(effet, premierBouton(effet, `${feuille}ajouter`));
  jouerLInspecteur(ecrire(feuilleAvecOp, gesteDuChoix(feuilleAvecOp, `${feuille}0/op`, (v) => estObjet(v) && v.op === 'jauge'), 'saisieChoix', out, 'op'), out, [`${feuille}0/`]);

  const auToucher = `${op}onHitEffects/`;
  const arme = jouerLInspecteur(choisir('augmentWeapon'), out, [`${auToucher}ajouter`]);
  const effetDArme = `${auToucher}0/`;
  jouerLInspecteur(arme, out, ['trigger', 'on/', 'etat', 'attackType', 'coupCritique', 'optional'].map((champ) => effetDArme + champ));
  const comparaison = `${effetDArme}flow/condition/`;
  const gardee = jouer(arme, gesteDuChoix(arme, `${effetDArme}flow/kind`, (v) => estObjet(v) && v.kind === 'si'));
  const comparee = jouer(gardee, gesteDuChoix(gardee, `${comparaison}kind`, (v) => estObjet(v) && v.kind === 'compare'));
  const etats = jouer(comparee, gesteDuChoix(comparee, `${comparaison}value/forme`, (v) => estObjet(v) && 'etat' in v));
  jouerLInspecteur(jouer(etats, gesteDuChoix(etats, `${comparaison}value/etat/forme`, (v) => Array.isArray(v))), out, [`${comparaison}value/etat/ajouter`]);
  const flux = ecrire(arme, gesteDuChoix(arme, `${effetDArme}flow/kind`, (v) => estObjet(v) && v.kind === 'effet'), 'saisieChoix', out, 'kind');
  ecrituresDeLaFeuilleDOperations(flux, `${effetDArme}flow/effet/`, out);
}

/** Les charges que seule une feuille de scène `ops` joue à ses champs (#5676) : l'op différée, que `applyLeafOps`
 *  programme, et le dieu tiré, op jouée pour le groupe ; chacune jouée à son inspecteur dans la feuille de préfixe
 *  d'id `feuille` (`…/effet/`, ou l'Effet d'une péripétie), dans la partie `out`. */
function jouerLesChargesDeLaFeuille(effet: SessionDEdition, feuille: string, out: EcritureJouee[]): void {
  const ops = jouer(effet, gesteDuChoix(effet, `${feuille}type`, (v) => estObjet(v) && v.type === 'ops'));
  const avecOp = presser(ops, premierBouton(ops, `${feuille}ops/ajouter`));
  const op = `${feuille}ops/0/`;
  for (const charge of ['delayed', 'tirageDeDivinite']) {
    const choisie = ecrire(avecOp, gesteDuChoix(avecOp, `${op}op`, (v) => estObjet(v) && v.op === charge), 'saisieChoix', out, 'op');
    jouerLInspecteur(choisie, out, [op]);
  }
}

/** L'Effet d'id `effet` : chacun de ses types (`jouerLesVariantes`), les charges de sa feuille `ops` (`jouerLesChargesDeLaFeuille`), les opérations d'un
 *  souffle jouées dans leur propre partie, chaque forme d'enjeu d'un Test étendu, l'adresse de prose d'un journal (`composerLAdresse`), dans la partie `out`. */
function ecrituresDeLEffet(s: SessionDEdition, effet: string, out: EcritureJouee[]): void {
  const auType = (type: string) => jouer(s, gesteDuChoix(s, `${effet}type`, (v) => estObjet(v) && v.type === type));
  const souffle = auType('zoneBlast');
  uneFoisParPartie(out, 'souffle', () => {
    jouerLInspecteur(souffle, out, [`${effet}ops/`]);
    jouerLesChargesEnContexte(souffle, `${effet}ops/`, out);
  });
  jouerLesVariantes(s, `${effet}type`, out);
  jouerLesChargesDeLaFeuille(s, effet, out);
  jouerLesVariantes(auType('extendedTest'), `${effet}stake/forme`, out);
  composerLAdresse(jouerLInspecteur(auType('journal'), out, [`${effet}descRef/`]), `${effet}descRef/`, out);
}

/** Le flux d'id `flux` : chacune de ses branches (`jouerLesVariantes`), le modificateur de son Test (`jouerLeModificateur`), ses branches partielles (`jouerLeTestCombine`) et son Effet (`ecrituresDeLEffet`), dans la partie `out`. */
function ecrituresDuFlux(s: SessionDEdition, flux: string, out: EcritureJouee[]): void {
  jouerLesVariantes(s, `${flux}kind`, out);
  jouerLeModificateur(s, flux, out);
  jouerLeTestCombine(s, flux, out);
  ecrituresDeLEffet(jouer(s, gesteDuChoix(s, `${flux}kind`, (v) => estObjet(v) && v.kind === 'effet')), `${flux}effet/`, out);
}

/** Les charges qu'une feuille de scène n'admet qu'à `on: 'navire'` (#5663), jouées dans la branche `effet` du flux de
 *  l'action du décor (`EFFET_DU_DECOR`) : l'adversaire d'un combat en mer, dans la partie `out`. */
function jouerLesChargesDuNavire(effet: SessionDEdition, out: EcritureJouee[]): void {
  const feuille = EFFET_DU_DECOR.slice(0, -'type'.length);
  const ops = jouer(effet, gesteDuChoix(effet, EFFET_DU_DECOR, (v) => estObjet(v) && v.type === 'ops'));
  const designee = jouer(ops, gesteDuChoix(ops, `${feuille}on/forme`, (v) => typeof v === 'string'));
  const navire = jouer(designee, gesteDuChoix(designee, `${feuille}on`, (v) => v === 'navire'));
  const avecOp = presser(navire, premierBouton(navire, `${feuille}ops/ajouter`));
  const op = `${feuille}ops/0/`;
  const combat = ecrire(avecOp, gesteDuChoix(avecOp, `${op}op`, (v) => estObjet(v) && v.op === 'combatEnMer'), 'saisieChoix', out, 'op');
  const adversaire = gesteDuChoix(combat, `${op}adversaire/id`, (v) => typeof v === 'string' && v !== '');
  jouerLInspecteur(ecrire(combat, adversaire, 'saisieChoix', out), out, [`${op}adversaire`]);
}

/** La cible de chaque branche et les deux formes d'échéance d'une feuille d'opérations déjà ouverte, jouées dans la
 *  partie `out`. */
function ecrituresDeLaFeuilleDOperations(flux: SessionDEdition, charge: string, out: EcritureJouee[]): void {
  // L'échéance absolue et la durée sont exclusives. Chacune part de la même feuille sans échéance.
  for (const champ of ['heroId', 'label', 'untilTime', 'pendantJours']) jouerLInspecteur(flux, out, [charge + champ]);
  for (const champ of ['role', 'volontaires']) {
    const cible = gesteDuChoix(flux, `${charge}on/forme`, (v) => estObjet(v) && champ in v);
    jouerLInspecteur(ecrire(flux, cible, 'saisieChoix', out), out, [`${charge}on/${champ}`]);
  }
}

/** Une prison à deux niveaux qui apportent du ravitaillement et laissent au séjour la Bénédiction de l'établissement,
 *  déclarée au catalogue de son banc (`ecrituresDuNiveau`). */
const SORTE_A_NIVEAUX = 'relais-a-niveaux-de-test';

/** Le niveau d'un établissement, que l'inspecteur n'offre que si sa sorte déclare ses niveaux, son ravitaillement en
 *  plus, offert si son niveau en apporte, et sa Bénédiction et sa divinité, offertes si sa sorte la lit (`litLaBenediction`), et les issues de son évasion, offertes si sa sorte est une prison : le projet de test ouvert sous un catalogue qui déclare une sorte à deux
 *  niveaux qui en apportent (`SORTE_A_NIVEAUX`), un établissement de cette sorte ajouté au premier lieu de la carte, son
 *  niveau, son ravitaillement en plus, sa Bénédiction, sa divinité et les issues de son évasion joués à l'inspecteur. MyEdO/game#5479 ; MyEdO/game#5480 ; #6733 */
function ecrituresDuNiveau(out: EcritureJouee[]): void {
  const niveau = { price: { montant: { brass: 0 }, payeur: 'groupe' }, apporte: { ravitaillement: 1, auSejour: { ops: [{ op: 'sortOuvert', pourLaProchaineAventure: 'pendant' }] } }, source: { book: 'livre-de-base', page: 302 } };
  const catalogue = catalogueAvec({ 'lieux-services.json': [{ id: SORTE_A_NIVEAUX, type: 'lieux-services', label: 'Relais à niveaux', niveaux: [niveau, niveau], geole: 'prison' }] } as never);
  const carte = presser(ouvrir(paquetDuJeu(campagneDeTest), catalogue), 'document/carte');
  const lieu = presser(presser(presser(carte, 'outil/select'), `logique/lieu/${projetEdite(carte).worldMap!.places[0].id}`), 'lieu/plan');
  const avecRelais = consigner(lieu, premierBouton(lieu, `lieu/etablissement/ajouter/${SORTE_A_NIVEAUX}`), ['services'], out);
  const rang = (porteurDu(avecRelais, porteurChoisi(avecRelais)!)!.donnee as { services: unknown[] }).services.length - 1;
  jouerLInspecteur(avecRelais, out, [`valeur/services/${rang}/niveau`, `valeur/services/${rang}/ravitaillementEnPlus`, `valeur/services/${rang}/benediction`, `valeur/services/${rang}/dieu`, `valeur/services/${rang}/evasion`]);
}

/** Le tirage d'un établissement, que l'inspecteur n'offre que si un générateur rend sa sorte : le projet de test ouvert sous
 *  le livre de `TAVERNE`, une auberge de sa sorte ajoutée au premier lieu de la carte, tirée, chacune de ses étapes
 *  relancée, puis ses étapes parties à l'inspecteur. MyEdO/game#7489 */
function ecrituresDuTirage(out: EcritureJouee[]): void {
  const carte = presser(ouvrir(paquetDuJeu(campagneDeTest), catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [TAVERNE] })), 'document/carte');
  const lieu = presser(presser(carte, 'outil/select'), `logique/lieu/${projetEdite(carte).worldMap!.places[0].id}`);
  const auberge = presser(lieu, `lieu/etablissement/ajouter/${AUBERGE}`);
  const tirage = `lieu/etablissement/${AUBERGE}/tirage`;
  const tiree = consigner(auberge, `${tirage}/tirer/${TAVERNE.id}`, ['services'], out);
  const services = projetEdite(tiree).worldMap!.places[0].services!;
  for (const etape of Object.keys(services[services.length - 1].tirage!.des))
    consigner(tiree, `${tirage}/etape/${etape}/relancer`, ['services', services.length - 1, 'tirage', 'des', etape], out);
  jouerLInspecteur(tiree, out, [`valeur/services/${services.length - 1}/tirage/parties`]);
}

/** Les écritures de la carte du monde du projet de test, son narratif mis en place (`narratifMisEnPlace`) :
 *  la carte renommée (`identifierChaque`) ; l'inspecteur de la carte, son lieu de départ compris ; ses régions
 *  (`ecrituresDesRegions`), avant les lieux et les routes qui s'y rangent ; un lieu posé à l'outil Lieu et un ajouté à la zone Logique, un point d'intérêt épinglé à
 *  son plan, deux auberges ajoutées au lieu, le point tourné vers la première, la seconde retirée, leur nom et leur repos joués à l'inspecteur ; une
 *  offre ajoutée à la première (`OFFRE`), son flux joué (`ecrituresDuFlux`), puis renommée (`identifier`) ; une route tirée à l'outil Chemin, un mode de transport, une péripétie dont le premier Effet
 *  est joué (`ecrituresDeLEffet`) ; une embuscade sur une scène à points d'entrée, chaque sens de la route ; une route que la
 *  zone Logique relie depuis un lieu ; la carte retirée puis rouverte ; son décor (`ecrituresDuDecor`). Chacun joué à son
 *  inspecteur (`jouerLInspecteur`). */
export function ecrituresDeLaCarte(out: EcritureJouee[] = []): EcritureJouee[] {
  const carte = presser(narratifMisEnPlace(), 'document/carte');
  identifierChaque(carte, out);
  let s = jouerLInspecteur(carte, out);
  ecrituresDuDecor(s, out);
  ecrituresDuNiveau(out);
  ecrituresDuTirage(out);
  s = ecrituresDesRegions(s, out);
  const depart = projetEdite(s).worldMap!.places[0];
  const lieuNeuf = cree(s, cliquer(presser(s, 'outil/lieu'), 85, 15), 'lieu', out);
  ecrire(lieuNeuf, gesteDuChoix(lieuNeuf, 'valeur/port/ajouter', (v) => estObjet(v) && estObjet(v.navalPort)), 'saisieChoix', out, 'navalPort');
  const relireLieu = (session: SessionDEdition) =>
    projetEdite(session).worldMap!.places.find((lieu) => lieu.id === selectionne(lieuNeuf))!;
  const choisirAmarrage = (session: SessionDEdition, valeur: 'simple' | 'cale-seche') =>
    ecrire(session, gesteDuChoix(session, 'valeur/amarrage', (v) => v === valeur), 'saisieChoix', out);
  const amarrage = choisirAmarrage(lieuNeuf, 'simple');
  expect(relireLieu(amarrage).amarrage).toBe('simple');
  const cale = choisirAmarrage(amarrage, 'cale-seche');
  const caleEditee = jouerLInspecteur(cale, out, ['valeur/constructeurDeBateaux', 'valeur/materiauxCaleSeche']);
  expect(relireLieu(caleEditee)).toMatchObject({ amarrage: 'cale-seche', constructeurDeBateaux: expect.any(Number), materiauxCaleSeche: expect.any(Boolean) });
  const sansCale = relireLieu(choisirAmarrage(caleEditee, 'simple'));
  expect(sansCale.amarrage).toBe('simple');
  expect(sansCale.constructeurDeBateaux).toBeUndefined();
  expect(sansCale.materiauxCaleSeche).toBeUndefined();
  const sansAmarrage = relireLieu(presser(caleEditee, 'valeur/amarrage/aucune'));
  expect(sansAmarrage.amarrage).toBeUndefined();
  expect(sansAmarrage.constructeurDeBateaux).toBeUndefined();
  expect(sansAmarrage.materiauxCaleSeche).toBeUndefined();
  s = jouerLInspecteur(lieuNeuf, out);
  const neuf = selectionne(s);
  s = jouerLInspecteur(ajouter(presser(s, 'outil/select'), 'lieu', out), out);
  s = presser(presser(s, `logique/lieu/${neuf}`), 'lieu/plan');
  const siege = presser(s, premierBouton(s, 'valeur/gouvernement/sieges/ajouter'));
  jouerLInspecteur(siege, out, ['valeur/gouvernement/sieges/']);
  identifier(siege, premierFormulaire(siege, 'identifier/siege/'), 'siege-joue', out);
  const sansPoi = s;
  s = jouer(jouer(presser(s, 'outil/epingler'), { geste: 'appui', point: point(30, 40) }), { geste: 'relache', point: point(30, 40) });
  const lieu = porteurDu(s, { sorte: 'lieu', id: neuf })!;
  out.push({ avant: documentDu(sansPoi, 'lieu'), apres: documentDu(s, 'lieu'), chemin: [...lieu.chemin, 'poi'], valeur: (lieu.donnee as { poi?: unknown }).poi, saisie: 'bouton' });
  s = consigner(consigner(s, 'lieu/etablissement/ajouter/auberge', ['services'], out), 'lieu/etablissement/ajouter/auberge', ['services'], out);
  s = consigner(consigner(s, 'lieu/poi/cible/service/auberge', ['poi'], out), 'lieu/etablissement/auberge-2/retirer', ['services'], out);
  s = consigner(consigner(s, 'lieu/etablissement/auberge/couchage/repas/retirer', ['services'], out), 'lieu/etablissement/auberge/couchage/ajouter/repas', ['services'], out);
  jouerLInspecteur(jouerLInspecteur(s, out, ['valeur/services/0/hostLine']), out, ['valeur/services/0/adapteDe']);
  const avecRefus = jouerLInspecteur(s, out, ['valeur/services/0/refus']);
  const restreint = ecrire(avecRefus, gesteDuChoix(avecRefus, 'valeur/services/0/when/kind', (v) => estObjet(v) && v.kind === 'always'), 'saisieChoix', out, 'kind');
  const refusSousCondition: EcritureJouee[] = [];
  jouerLInspecteur(restreint, refusSousCondition, ['valeur/services/0/refus']);
  out.push(...refusSousCondition);
  const offre = presser(s, premierBouton(s, OFFRE.ajouter));
  jouerLInspecteur(offre, out, [OFFRE.offre]);
  ecrituresDuFlux(offre, OFFRE.flux, out);
  identifier(offre, premierFormulaire(offre, OFFRE.identifier), 'offre-jouee', out);
  s = presser(jouerLInspecteur(presser(presser(s, 'outil/select'), `logique/lieu/${neuf}`), out), 'lieu/plan');
  const tiree = presser(s, `logique/route/ajouter/${depart.id}`);
  s = cree(s, tiree, 'route', out);
  s = ecrire(s, gesteDuChoix(s, 'valeur/modes/ajouter', (v) => v === 'diligence'), 'saisieChoix', out);
  jouerLInspecteur(s, out, ['valeur/modes/1/monter']);
  const peril = presser(s, premierBouton(s, PERIL.ajouter));
  ecrituresDeLEffet(presser(peril, premierBouton(peril, PERIL.effets)), PERIL.effet, out);
  s = jouerLInspecteur(s, out);
  const aEntrees = (v: unknown) => Object.keys(projetEdite(s).scenes.find((sc) => sc.id === v)?.entryPoints ?? {}).length > 0;
  s = jouerLInspecteur(ecrire(s, gesteDuChoix(s, 'valeur/ambush/scene/id', aEntrees), 'saisieChoix', out), out, ['valeur/ambush/entry']);
  for (const id of boutonsDe(s, 'route/sens/').filter((id) => id !== 'route/sens/deux')) s = consigner(s, id, ['from'], out);
  s = presser(presser(s, 'outil/select'), `logique/lieu/${depart.id}`);
  s = jouerLInspecteur(cree(s, presser(s, premierBouton(s, 'logique/route/ajouter/')), 'route', out), out);
  s = passageDeRoute(s, out);
  const retiree = presser(presser(presser(presser(s, 'outil/select'), 'document/scene'), 'document/carte'), 'carte/retirer');
  const rouverte = presser(retiree, 'document/carte');
  out.push({ avant: documentDu(retiree, 'carte'), apres: documentDu(rouverte, 'carte'), chemin: [], valeur: documentDu(rouverte, 'carte'), saisie: 'bouton' });
  return avecModele('carte', out);
}

/** La session `s` où le pointeur appuie au point `(x, y)` du plan, glisse jusqu'à `(x2, y2)` et y relâche. */
const glisserDe = (s: SessionDEdition, x: number, y: number, x2: number, y2: number): SessionDEdition =>
  jouer(jouer(jouer(s, { geste: 'appui', point: point(x, y) }), { geste: 'glisse', point: point(x2, y2) }), { geste: 'relache', point: point(x2, y2) });

/** La session `s` où l'outil actif clique chacun des `points` du plan, dans l'ordre. */
const cliquerChaque = (s: SessionDEdition, points: readonly (readonly [number, number])[]): SessionDEdition =>
  points.reduce((suite, [x, y]) => cliquer(suite, x, y), s);

/** Les écritures des points d'une route de la carte de la session `s` : posé à l'outil chemin au quart d'une route tracée d'un trait,
 *  glissé à la sélection, puis retiré à l'inspecteur. MyEdO/game#5629 */
function passageDeRoute(s: SessionDEdition, out: EcritureJouee[]): SessionDEdition {
  const { worldMap } = projetEdite(s);
  const { route, trace } = planDuCadre(worldMap!, s.cadreMontre, worldMap!, () => undefined, s.catalogue).routes.find((r) => r.trace.length === 2)!;
  const [x, y] = [(3 * trace[0].x + trace[1].x) / 4, (3 * trace[0].y + trace[1].y) / 4];
  const choisie = jouer(s, { geste: 'selectionner', porteur: { sorte: 'route', id: route } });
  const posee = glisse(choisie, glisserDe(presser(choisie, 'outil/chemin'), x, y, x + 1, y + 6), ['points'], out);
  const glissee = glisse(posee, glisserDe(presser(posee, 'outil/select'), x + 1, y + 6, x, y + 9), ['points'], out);
  return consigner(glissee, 'route/points/retirer', ['points'], out);
}

/** Le glissé, joué de la session `s` en `suite`, du porteur sélectionné de `s` : l'écriture du champ `champ` de sa donnée. */
function glisse(s: SessionDEdition, suite: SessionDEdition, champ: Segment[], out: EcritureJouee[]): SessionDEdition {
  const porteur = porteurChoisi(suite)!;
  const apres = porteurDu(suite, porteur)!;
  out.push({ avant: documentDu(s, porteur.sorte), apres: documentDu(suite, porteur.sorte), chemin: [...apres.chemin, ...champ], valeur: auChemin(apres.donnee, champ), saisie: 'bouton' });
  return suite;
}

/** Les écritures du décor de la carte du monde de la session `s`, au-dessous des lieux et des routes du projet de test :
 *  une pose posée à l'outil Motif, au second motif de ses options, qui crée le décor ; une zone semée fermée sur son
 *  premier sommet à l'outil Étendue, à un motif semé de ses options, sa densité jouée avant que son motif change ; un tracé fini sur son dernier point à l'outil Tracé ; chacun joué à son inspecteur ; puis à
 *  la sélection, la pose, un sommet de la zone et un point du tracé glissés ; puis le terrain nu du décor, à l'inspecteur de la carte. #5630 */
function ecrituresDuDecor(s: SessionDEdition, out: EcritureJouee[]): void {
  const aMotif = presser(s, 'outil/motif');
  const motifs = boutonsDe(aMotif, 'motif/');
  const avecPose = cree(s, cliquer(presser(aMotif, motifs[1]), 50, 80), 'pose', out);
  out.push({ avant: documentDu(s, 'carte'), apres: documentDu(avecPose, 'carte'), chemin: ['decor'], valeur: projetEdite(avecPose).worldMap!.decor, saisie: 'bouton' });
  let d = jouerLInspecteur(avecPose, out);
  const aEtendue = presser(d, 'outil/etendue');
  const semee = presser(aEtendue, boutonsDe(aEtendue, 'motif/').find((id) => NATURE_DES_MOTIFS[id.slice('motif/'.length) as IdDeMotif] === 'seme')!);
  const zone = cree(d, cliquerChaque(semee, [[20, 65], [40, 65], [30, 90], [20, 65]]), 'etendue', out);
  d = jouerLInspecteur(jouerLInspecteur(zone, out, ['valeur/densite']), out);
  d = jouerLInspecteur(cree(d, cliquerChaque(presser(d, 'outil/trace'), [[60, 65], [90, 90], [90, 90]]), 'trace', out), out);
  d = presser(d, 'outil/select');
  d = glisse(d, glisserDe(d, 50, 80, 55, 85), ['pos'], out);
  d = glisse(d, glisserDe(d, 40, 65, 45, 60), ['contour'], out);
  d = glisse(d, glisserDe(d, 60, 65, 65, 60), ['points'], out);
  jouerLInspecteur(presser(presser(d, 'document/scene'), 'document/carte'), out, ['valeur/decor/']);
}

/** Un décalage de météo admis, au nord. EDOC 052 l.17-21 */
const DECALAGE_AU_NORD = 10;

/** Les écritures des régions de la carte du monde de la session `s`, dans des coins du plan sans lieu ni décor : une
 *  région ajoutée à la zone Logique et jouée à son inspecteur, puis « Donner un plan » (`region/plan/donner`), son contour tracé à l'outil Région
 *  dans son cadre, ouvert par « Ouvrir le plan » puis quitté par « Revenir à » (`region/plan`), une seconde tracée à cet outil, fermée sur son premier sommet, renommée
 *  (`renommer`) et jouée à son inspecteur, la provenance du décalage de météo d'abord, qu'il exige, puis son décalage, au
 *  nord (`DECALAGE_AU_NORD`) : le pas d'une saisie de nombre n'atteint aucune valeur qu'il admet ; sa parente la
 *  première, qui emmène son contour dans son plan, porté sur [10, 90] (`reprojeter`), jouée à son inspecteur au motif du symbole
 *  de son plan (`valeur/plan/motif`), plan qui s'ouvre, où un motif posé va au décor de la ville ; à la sélection, un sommet de ce contour glissé, et,
 *  à côté, son contour retiré (« Retirer le contour ») ; la session où elles vivent, contour gardé, revenue au monde (« Revenir à »), que jouent ensuite
 *  les lieux et les routes. MyEdO/game#5490 */
function ecrituresDesRegions(s: SessionDEdition, out: EcritureJouee[]): SessionDEdition {
  const province = consigner(jouerLInspecteur(ajouter(presser(s, 'outil/select'), 'region', out), out), 'region/plan/donner', ['plan'], out);
  const tracee0 = cliquerChaque(presser(presser(province, 'region/plan'), 'outil/region'), [[5, 40], [30, 40], [15, 60], [5, 40]]);
  expect([porteurDu(tracee0, { sorte: 'region', id: selectionne(province) })?.donnee, tracee0.cadreMontre]).toMatchObject([{ contour: expect.any(Array) }, selectionne(province)]);
  const contournee = presser(presser(tracee0, 'region/plan'), 'outil/region');
  const tracee = cree(contournee, cliquerChaque(contournee, [[5, 5], [30, 5], [15, 30], [5, 5]]), 'region', out);
  const provenue = jouerLInspecteur(renommer(tracee, out, 'fief-joue'), out, ['valeur/provenanceDuDecalage']);
  const decalee = ecrire(provenue, { geste: 'valeur', porteur: { sorte: 'region', id: 'fief-joue' }, chemin: ['decalageMeteo'], valeur: DECALAGE_AU_NORD }, 'saisieNombre', out);
  const villeDuFief = { geste: 'selectionner', porteur: { sorte: 'region', id: selectionne(province) } } as const;
  let r = presser(jouerLInspecteur(jouer(jouerLInspecteur(decalee, out), villeDuFief), out, ['valeur/plan/motif']), 'region/plan');
  const aMotif = presser(r, 'outil/motif');
  const avecPose = cliquer(presser(aMotif, boutonsDe(aMotif, 'motif/')[1]), 50, 80);
  const ville = porteurDu(avecPose, { sorte: 'region', id: selectionne(province) })!;
  out.push({ avant: documentDu(r, 'carte'), apres: documentDu(avecPose, 'carte'), chemin: [...ville.chemin, 'plan', 'decor'], valeur: (ville.donnee as { plan?: { decor?: unknown } }).plan?.decor, saisie: 'bouton' });
  r = presser(avecPose, 'outil/select');
  r = glisse(r, glisserDe(r, 90, 10, 95, 13), ['contour'], out);
  consigner(r, 'region/contour/retirer', ['contour'], out);
  return presser(jouer(r, villeDuFief), 'region/plan');
}

/** Les registres du narratif, chacun ajouté à la zone Logique et joué à son inspecteur. */
const REGISTRES = ['affaires', 'documents', 'presetsPnj', 'indices', 'etats', 'ambitions', 'origines', 'clotures'] as const;

/** Les choix d'union d'un PNJ et d'un objet du narratif, chacun joué variante par variante (`jouerLesVariantes`) après
 *  les boutons qui l'offrent : l'option d'un profil (« swap »), la forme d'une dotation de lot, la portée d'une arme et
 *  celle d'une munition, la cible d'un effet au toucher. */
const UNIONS_DU_PNJ = [
  { boutons: ['valeur/profil/ajouter', 'valeur/profil/optionals/ajouter'], choix: 'valeur/profil/optionals/0/note' },
  { boutons: ['valeur/profil/ajouter', 'valeur/profil/trappings/ajouter', 'valeur/profil/trappings/0/of/ajouter'], choix: 'valeur/profil/trappings/0/of/0/forme' },
] as const;
const UNIONS_DE_L_OBJET = [
  { boutons: [], choix: 'valeur/range/forme' },
  { boutons: [], choix: 'valeur/ammoRangeMod/forme' },
  { boutons: ['valeur/onHitEffects/ajouter'], choix: 'valeur/onHitEffects/0/on/forme' },
  { boutons: [], choix: 'valeur/derivedWeapon/forme' },
] as const;

/** Les ids des choix de l'inspecteur de la session `s` qui satisfont `motif`. */
const choixDe = (s: SessionDEdition, motif: RegExp): string[] => inspecteur(s)['editeur.inspecteur'].filter((e) => (e.type === 'choix' || e.type === 'liste') && motif.test(e.id)).map((e) => e.id);

/** Le bouton qui ajoute un repère à l'identité d'un état, et le préfixe des boutons qui lui ajoutent une ligne. */
const REPERE_AJOUTE = 'valeur/forme/identite/reperes/ajouter';
const LIGNE_AJOUTEE = 'valeur/forme/identite/lignes/ajouter/';

/** Le nombre de lignes de l'identité du porteur sélectionné de la session `s`, aucune hors d'un état à identité. */
const lignesDeLIdentite = (s: SessionDEdition): number => {
  const porteur = porteurChoisi(s);
  const donnee = porteur && (porteurDu(s, porteur)?.donnee as { forme?: { identite?: { lignes: unknown[] } } } | undefined);
  return donnee?.forme?.identite?.lignes.length ?? 0;
};

/** La session `s` où l'identité de l'état sélectionné, dont le jeu de son inspecteur a retiré chaque ligne, en porte de
 *  nouveau une (`LIGNE_AJOUTEE`) : ses repères renommés et ajoutés réécrivent alors ses valeurs ; `s` sans elle. */
const avecUneLigne = (s: SessionDEdition): SessionDEdition =>
  lignesDeLIdentite(s) || !boutonsDe(s, LIGNE_AJOUTEE).length ? s : presser(s, premierBouton(s, LIGNE_AJOUTEE));

/** La session où un repère s'ajoute à l'identité. Le geste d'ajout couvre les valeurs de la ligne déjà portée. */
function repereSurLesLignes(s: SessionDEdition, out: EcritureJouee[]): SessionDEdition {
  const avecLigne = avecUneLigne(s);
  if (!lignesDeLIdentite(avecLigne)) throw new Error('l’identité de l’état ne porte aucune ligne où le repère neuf pose sa valeur');
  jouerLInspecteur(avecLigne, out, ['valeur/forme/identite/lignes/0/race', 'valeur/forme/identite/lignes/0/sex']);
  return consigner(avecLigne, REPERE_AJOUTE, ['forme', 'identite', 'lignes', 0, 'valeurs'], out);
}

/** Une Difficulté des ingrédients admise : le pas d'une saisie de nombre n'en atteint aucune. VDM 75 l.42 */
const DIFFICULTE_DES_INGREDIENTS = -10;

/** Les écritures d'un récit ajouté au narratif, puis de la rangée qu'il raconte, jouées dans leur propre partie. MyEdO/game#7827 */
function ecrituresDUnRecit(): EcritureJouee[] {
  const out: EcritureJouee[] = [];
  const narratif = presser(projetDeTest(), 'document/narratif');
  jouerLInspecteur(consigner(narratif, premierBouton(narratif, 'valeur/recits/ajouter/'), ['recits'], out), out, ['valeur/recits/0/']);
  return out;
}

/** Les écritures du narratif du projet de test : chacun des `REGISTRES` ajouté à la zone Logique, joué à
 *  son inspecteur, une ligne d'identité reposée (`avecUneLigne`), chaque élément renommé (`identifierChaque`), puis lui-même (`renommer`) ; un indice d'une seconde affaire ; le flux d'une origine (`ecrituresDuFlux`), et l'état énuméré qu'il pose (`narratifMisEnPlace`), dans sa propre partie ; chaque forme de dotation d'un PNJ ; chaque forme d'état, sur
 *  l'identité d'un état à lignes, un repère ajouté (`repereSurLesLignes`) ; un
 *  second indice qui renvoie au premier et révèle une Ambition ; un PNJ d'une créature de base armée (`ENROLE`), l'apparence de ses objets ;
 *  un objet et un écart de fiche, chacun renommé (`renommer`) ; les `UNIONS_DU_PNJ` et `UNIONS_DE_L_OBJET`, la geôle de son consommable et l'adresse de
 *  prose de sa description (`composerLAdresse`) ; puis le narratif singulier. Chacun joué à son inspecteur. */
export function ecrituresDuNarratif(out: EcritureJouee[] = []): EcritureJouee[] {
  let s = presser(projetDeTest(), 'document/narratif');
  for (const registre of REGISTRES) {
    s = renommer(identifierChaque(avecUneLigne(jouerLInspecteur(ajouter(s, registre, out), out)), out), out, `${registre}-joue`);
  }
  jouerLInspecteur(ajouter(ajouter(s, 'affaires', []), 'indices', out), out, ['valeur/affaireId']);
  ecrituresDuFlux(ajouter(s, 'origines', out), 'valeur/flow/', out);
  const aEtat = ajouter(narratifMisEnPlace(), 'origines', []);
  const effet = jouer(aEtat, gesteDuChoix(aEtat, 'valeur/flow/kind', (v) => estObjet(v) && v.kind === 'effet'));
  const etatPose: EcritureJouee[] = [];
  jouerLInspecteur(jouer(effet, gesteDuChoix(effet, 'valeur/flow/effet/type', (v) => estObjet(v) && v.type === 'poserEtat')), etatPose, ['valeur/flow/effet/etat', 'valeur/flow/effet/value']);
  out.push(...etatPose, ...ecrituresDUnRecit());
  const avecProfil = presser(presser(s, `logique/presetsPnj/${(porteursDe(s, 'presetsPnj')[0] as { id: string }).id}`), 'valeur/profil/trappings/ajouter');
  for (const id of choixDe(avecProfil, /^valeur\/profil\/trappings\/\d+\/forme$/)) jouerLesVariantes(avecProfil, id, out);
  const enumere = consigner(ajouter(s, 'etats', out), 'etat/forme/enum', ['forme'], out, 'kind');
  const heros = consigner(enumere, 'etat/forme/membre', ['forme'], out, 'kind');
  const avecIdentite = jouerLInspecteur(heros, out, ['valeur/forme/identite/ajouter']);
  s = repereSurLesLignes(jouerLInspecteur(avecIdentite, out), out);
  jouerLInspecteur(enumere, out);
  s = jouerLInspecteur(ajouter(s, 'indices', out), out, ['valeur/refs', 'valeur/ambitionId']);
  const pnj = ajouter(s, 'presetsPnj', out);
  s = jouerLInspecteur(ecrire(pnj, gesteDuChoix(pnj, 'valeur/base/id', (v) => v === ENROLE.fiche), 'saisieChoix', out), out, ['valeur/profil']);
  // Hors de la partie : l'apparence d'un PNJ est un type de cette racine seule.
  const apparence: EcritureJouee[] = [];
  s = jouerLInspecteur(s, apparence, ['valeur/appearance']);
  out.push(...apparence);
  for (const id of choixDe(s, /^valeur\/profil\/trappings\/\d+\/forme$/)) jouerLesVariantes(s, id, out);
  s = renommer(jouerLInspecteur(ajouter(s, 'objets', out), out), out, 'objets-joue');
  s = renommer(jouerLInspecteur(cree(s, presser(s, premierBouton(s, 'logique/ecart/ajouter/')), 'ecart', out), out), out);
  for (const { boutons, choix } of UNIONS_DU_PNJ) jouerLesVariantes(boutons.reduce(presser, ajouter(s, 'presetsPnj', out)), choix, out);
  const objet = ajouter(s, 'objets', out);
  ecrire(objet, { geste: 'valeur', porteur: porteurChoisi(objet)!, chemin: ['difficulteDesIngredients'], valeur: DIFFICULTE_DES_INGREDIENTS }, 'saisieNombre', out);
  for (const { boutons, choix } of UNIONS_DE_L_OBJET) jouerLesVariantes((boutons as readonly string[]).reduce(presser, objet), choix, out);
  const auToucher = presser(objet, 'valeur/onHitEffects/ajouter');
  const flux = jouer(auToucher, gesteDuChoix(auToucher, 'valeur/onHitEffects/0/flow/kind', (v) => estObjet(v) && v.kind === 'effet'));
  ecrituresDeLaFeuilleDOperations(flux, 'valeur/onHitEffects/0/flow/effet/', out);
  jouerLesChargesEnContexte(flux, 'valeur/onHitEffects/0/flow/effet/ops/', out);
  jouerLaGeoleDuConsommable(objet, out);
  composerLAdresse(jouerLInspecteur(objet, out, ['valeur/descRef/']), 'valeur/descRef/', out);
  jouerLInspecteur(presser(presser(s, 'document/scene'), 'document/narratif'), out);
  out.push(...ecrituresDesEtatsLus());
  return avecModele('narratif', out);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Une racine auditée. */
type NomDeRacine = keyof typeof RACINES;

/** La GARDE #841 des racines de `RACINES`, à appeler dans le `describe` de son fichier : l'audit du dépôt, les écritures
 *  des `bancs` comprises, sans aucun orphelin, et le périmètre de chaque racine d'au moins son plancher de champs. Les bancs
 *  se jouent dans une même partie (`memePartie`) : un formulaire que plusieurs racines portent se joue une fois, et
 *  l'écriture d'un champ le crédite dans chacune (`orphanFields`). Les bancs et chaque audit ont
 *  leur cas, borné à `delai` ms : une machine lente ne coupe pas leur somme (#5041). Rend le programme du périmètre, les
 *  écritures et l'audit d'une racine, partagés avec les autres cas du fichier. */
export function garderLesRacines(bancs: Record<NomDeRacine, (out: EcritureJouee[]) => EcritureJouee[]>, planchers: Record<NomDeRacine, number>, delai: number) {
  const racines = Object.keys(bancs) as NomDeRacine[];
  const parRacine = <T>(de: (racine: NomDeRacine) => T) => tableTotale(racines, de);
  const perimetre = detenteur(() => programmeDuPerimetre(ROOT, Object.values(RACINES)), (session) => session.dispose());
  const jouees = detenteur(() => {
    const partie: EcritureJouee[] = [];
    return parRacine((racine) => bancs[racine](memePartie(partie)));
  });
  const audits = parRacine((racine) => detenteur(() => auditerLEditabilite(ROOT, perimetre(), { racine: RACINES[racine], ecrituresJouees: jouees()[racine] })));
  it('le banc de chaque racine joue ses écritures', { timeout: delai }, () => {
    for (const racine of racines) expect(jouees()[racine].length, racine).toBeGreaterThan(0);
  });
  it.each(racines)('le périmètre de la racine %s ne s’effondre pas', { timeout: delai }, (racine) => {
    expect(audits[racine]().length, 'périmètre effondré').toBeGreaterThanOrEqual(planchers[racine]);
  });
  it('aucun champ d’une racine n’est orphelin', { timeout: delai }, () => {
    // Rendu en TEXTE : l'échec NOMME les champs et leur `fichier:ligne`.
    const orphelins = orphanFields(racines.flatMap((racine) => audits[racine]())).map((r) => `${r.id} (${r.at}) — écrivains : ${r.pipeline.join(', ') || 'AUCUN'}`);
    expect(orphelins.join('\n')).toBe('');
  });
  return { perimetre, ecritures: (racine: NomDeRacine) => jouees()[racine], audit: (racine: NomDeRacine) => audits[racine]() };
}
