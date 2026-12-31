/** Le banc des écritures jouées : la page, l'inspecteur et les gestes de l'auteur. */
import { entreesDeLaFiche } from './data/schemas/source/dossier';
import { fichesDuCommun } from './scenes/fixtures/contenuDuCommun';
import { paquetDuJeu } from './noyau/index';
import { editer, idDeLaSceneEditee, ouvrirLEdition, projetEdite, type GesteDEdition, type Segment, type SessionDEdition } from './noyau/index';
import { accesDe, cleDeLElement, FORMULAIRES, porteurDeLaSel, porteurDuProjet, porteursDuProjet } from './noyau/porteursDuProjet';
import { DOCUMENTS, type SorteDePorteur } from './noyau/sceneEditLecture';
import { formeAuPoint } from './noyau/codex/editFields';
import { boutonDeLEdition, gesteDuFormulaire } from './hote/editeur/gestes';
import { inspecteurDeLaSession } from './hote/editeur/scene';
import { zonesDeLEditeur } from './hote/editeur/vues';
import { type ZonesDeLEditeur } from './hote/editeur/zones';
import type { Bouton, Choix, Formulaire, Jeu, Ligne } from './hote/elements';
import { jeuDuFormulaire, marcher, zonesRetenues, type BancDuFormulaire } from './formulaireJoue.testkit';
import { ouverts } from './data/schemas/grammaire/descente';
import { auChemin, estObjet } from './lib/objet.mjs';
import { memoParIdentite } from './lib/memoParIdentite';
import { RACINES, type EcritureJouee } from '../scripts/guards/lib/editabiliteDesChamps.mjs';
// @ts-expect-error - plugin ESM JS (pas de types) — même convention que `vitest.config.ts`
import { manifesteDe } from '../scripts/source/prose-source-plugin.mjs';
import { corpusForge } from './data/schemas/source/corpusForge.testkit';
import type { Catalogue } from './data/schemas/catalogue/catalogue';
import { catalogueAvec } from './data/catalogueAvec.testkit';

/** Le `Source/` que sert l'hôte au banc : le corpus forgé (`corpusForge`), jamais le `Source/` réel. */
const CORPUS = corpusForge();

/** La session `s` où le geste `geste` est joué, puis le chapitre qu'elle attend chargé du corpus du banc (`CORPUS`), comme
 *  l'hôte le sert (`GET source/<livre>/<ch>.md`, `CORPUS.texte`). */
export function jouer(s: SessionDEdition, geste: GesteDEdition): SessionDEdition {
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
export const ouvrir = (paquet: ReturnType<typeof paquetDuJeu>, catalogue: Catalogue = catalogueAvec({ 'jauges.json': JAUGES_DU_BANC } as never)): SessionDEdition =>
  ouvrirLEdition(paquet, { duDepot: false, manifeste: manifesteDe(CORPUS), entreesDeFiche: fichesDuCommun.flatMap(({ abbr, nn, fiche }) => entreesDeLaFiche(abbr, nn, fiche)) }, catalogue);

/** Les zones d'une session réduites à son inspecteur (`inspecteurDeLaSession`), seul lu par le jeu de ses offres, sous
 *  les préfixes d'id `branches` quand il les rend seuls. */
type Inspecteur = Pick<ZonesDeLEditeur, 'editeur.inspecteur'>;
export const inspecteur = (s: SessionDEdition, retraitDuPorteurLogique = true, branches?: readonly string[]): Inspecteur =>
  ({ 'editeur.inspecteur': inspecteurDeLaSession(s, { retraitDuPorteurLogique, branches }) });

/** Les boutons des zones `zones` : chaque bouton, et chaque valeur d'un choix ou d'une liste. */
export const boutonsDesZones = (zones: ZonesDeLEditeur) =>
  Object.values(zones).flat().flatMap((e: Choix | Ligne | Bouton | Formulaire) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []));

/** La session `s` où joue le bouton d'id `id` de ses zones. */
export function presser(s: SessionDEdition, id: string): SessionDEdition {
  const zones = zonesDeLEditeur(s);
  const b = boutonsDesZones(zones).find((v) => v.id === id);
  const geste = b && gesteDuJeu(zones, s, b.jeu);
  if (!geste) throw new Error(`aucun bouton ${id} dans les zones de l’éditeur`);
  return jouer(s, geste);
}

/** Le porteur de formulaire que désigne la sélection de la session `s`, sans elle le singulier du document ouvert (`porteurDeLaSel`). */
export const porteurChoisi = (s: SessionDEdition) => porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));

/** Le document de la session `s` où vit un porteur de sorte `sorte` (`DOCUMENTS`, `accesDe`). */
export const documentDu = (s: SessionDEdition, sorte: SorteDePorteur): unknown => DOCUMENTS[accesDe(sorte).document].lire(projetEdite(s), idDeLaSceneEditee(s));

/** Le porteur `porteur` de la session `s` (`porteurDuProjet`) : sa donnée et son chemin depuis son document. */
export const porteurDu = (s: SessionDEdition, porteur: { sorte: SorteDePorteur; id: string }) => porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id);

/** Les porteurs de sorte `sorte` de la session `s` (`porteursDuProjet`). */
export const porteursDe = (s: SessionDEdition, sorte: SorteDePorteur): readonly unknown[] => porteursDuProjet(accesDe(sorte), projetEdite(s), idDeLaSceneEditee(s));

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
export const { jouerLInspecteur, ecrire, jouerLesVariantes, choix: choixDeLInspecteur, gesteDuJeu, gesteDuChoix, composerLAdresse } = jeuDuFormulaire(BANC);

/** La branche et la clé de collection qu'emploie le formulaire pour cette donnée. */
export function avecModele(racine: keyof typeof RACINES, ecritures: EcritureJouee[]): EcritureJouee[] {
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
export function cree(s: SessionDEdition, suite: SessionDEdition, sorte: SorteDePorteur, out: EcritureJouee[]): SessionDEdition {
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
export const ajouter = (s: SessionDEdition, sorte: SorteDePorteur, out: EcritureJouee[]): SessionDEdition => cree(s, presser(s, `logique/${sorte}/ajouter`), sorte, out);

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
export function identifier(s: SessionDEdition, id: string, vers: string, out: EcritureJouee[]): SessionDEdition {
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
export function renommer(s: SessionDEdition, out: EcritureJouee[], vers?: string): SessionDEdition {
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
export const premierFormulaire = (s: SessionDEdition, prefixe: string): string => {
  const id = formulairesDIdentifiant(s).find((x) => x.startsWith(prefixe));
  if (!id) throw new Error(`aucun formulaire ${prefixe}… dans l’inspecteur`);
  return id;
};

/** La session `s` où chaque élément qu'un formulaire de son inspecteur renomme (`formulairesDIdentifiant`) est renommé
 *  (`identifier`) en son identifiant suffixé de `-joue`, du dernier au premier : l'élément qu'un parent adresse (la
 *  réponse, dans son nœud) se renomme avant lui. */
export const identifierChaque = (s: SessionDEdition, out: EcritureJouee[]): SessionDEdition =>
  formulairesDIdentifiant(s).reverse().reduce((x, id) => identifier(x, id, `${id.slice(id.lastIndexOf('/') + 1)}-joue`, out), s);

export const point = (x: number, y: number) => ({ case: { x, y }, f: { x, y } });
