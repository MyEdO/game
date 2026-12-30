/** L'Atelier ouvert : les pièces de sa page, ses gestes, et ce qui s'en lit. */
import {
  type Ajout,
  type Coiffe,
  type Etat,
  type GenreDeTerrain,
  type Gestes,
  LISTES_DU_TERRAIN,
  type Maison,
  type OptionsAtelier,
  type Ouverture,
  type Point,
  type Sommet,
  type TraceDe,
  type Volet,
  type Volets,
  estOuverture,
} from './contrat';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { distance, niveauDe, xy } from './geometrie';
import { dessinsDeLaPage } from '../page';
import type { Batiment, Emprise, SegmentTrace } from '../documentEmprises';
import { estDInterieur, type monterLInterieur } from '../atelierInterieur';
import { emprisesDe } from './ville';
import { contourDuNiveau } from '../../../src/geometry/contour';
import { auMillieme } from '../../../src/lib/auMillieme';

/** Ce que la page montre et saisit. */
function piecesDeLaPage(cadre: HTMLElement) {
  const chercher = <T extends Element = HTMLElement>(selecteur: string) => cadre.querySelector<T>(selecteur)!;
  const bouton = (cle: string) => chercher<HTMLButtonElement>('[data-' + cle + ']');
  const entree = (cle: string) => chercher<HTMLInputElement>('[data-' + cle + ']');
  const plan = chercher('.ae-plan'), svg = chercher<SVGSVGElement>('.ae-sol'), calques = chercher<SVGGElement>('.ae-bati');
  const dessin = chercher<SVGSVGElement>('.ae-dessin'), statut = chercher('[role="status"]');
  const choix = chercher<HTMLSelectElement>('[data-choix]'), modele = chercher<HTMLSelectElement>('[data-modele]');
  const panneauAcces = chercher('[data-acces-facade]'), conteneurDuFormulaire = chercher<HTMLFieldSetElement>('[data-formulaire]');
  const valeursDuFormulaire = chercher('[data-formulaire-valeurs]'), listeDesAjouts = chercher('[data-ajouts]'), ajoutDuFormulaire = chercher('[data-formulaire-ajout]');
  const oppose = chercher<HTMLSelectElement>('[data-pilier-oppose]');
  const grilleCour = chercher<HTMLSelectElement>('[data-grille-cour]'), hauteurCour = entree('hauteur-cour'), teinteCour = entree('teinte-cour');
  const pavesRue = entree('paves-rue'), pavesCour = entree('paves-cour');
  const niveau = chercher<HTMLSelectElement>('[data-niveau]'), facade = chercher<HTMLSelectElement>('[data-facade]');
  const voletsNeufs = chercher<HTMLSelectElement>('[data-volets]');
  const vitrailNeuf = chercher<HTMLSelectElement>('[data-vitrail]');
  const modelePorte = chercher<HTMLSelectElement>('[data-modele-porte]'), modelePortail = chercher<HTMLSelectElement>('[data-modele-portail]');
  const typeEnseigne = chercher<HTMLSelectElement>('[data-type-enseigne]'), montageEnseigne = chercher<HTMLSelectElement>('[data-montage-enseigne]');
  const enseignes = chercher<HTMLSelectElement>('[data-enseignes]');
  const imageEnseigne = entree('image-enseigne'), miniature = chercher('[data-miniature-enseigne]'), etatEnseigne = chercher('[data-etat-enseigne]');
  const tours = chercher<HTMLSelectElement>('[data-tours]'), panneauTour = chercher('.ae-tourelle');
  const panneauVis = chercher('.ae-vis');
  const choixDeLEscalier = chercher<HTMLFieldSetElement>('[data-choix-de-l-escalier]');
  const coiffe = chercher<HTMLSelectElement>('[data-coiffe]'), figureDuSommet = chercher<HTMLSelectElement>('[data-couronnement]');
  const heritageCoiffe = entree('heritage-coiffe'), teinteCoiffe = entree('teinte-coiffe');
  const secteurOuvert = entree('secteur-ouvert'), idNeuf = entree('id-neuf');
  const barre = chercher('footer'), texteDeLEcriture = chercher('[data-texte-ecriture]');
  const altitude = entree('altitude'), niveauDeTerrasse = entree('niveau-de-terrasse'), marches = entree('marches'), usure = entree('usure'), terrain = chercher<HTMLSelectElement>('[data-terrain]');
  const decorAPlanter = chercher<HTMLSelectElement>('[data-decor-a-planter]'), disposition = chercher<HTMLSelectElement>('[data-disposition]'), pasDesPieds = entree('pas-des-pieds'), ecartDesPieds = entree('ecart-des-pieds');
  const largeurDuPonton = entree('largeur-du-ponton'), hauteurDuPonton = entree('hauteur-du-ponton'), abriDuPonton = entree('abri-du-ponton');
  const estacadeDuPonton = chercher<HTMLSelectElement>('[data-estacade-du-ponton]'), marchesDuPonton = chercher<HTMLSelectElement>('[data-marches-du-ponton]');
  return {
    cadre, chercher, bouton, entree, plan, svg, calques, dessin, statut, choix, modele, panneauAcces, conteneurDuFormulaire, valeursDuFormulaire,
    listeDesAjouts, ajoutDuFormulaire, oppose, grilleCour, hauteurCour, teinteCour, pavesRue, pavesCour, niveau, facade, voletsNeufs, vitrailNeuf,
    modelePorte, modelePortail, typeEnseigne, montageEnseigne, enseignes, imageEnseigne, miniature, etatEnseigne, tours, panneauTour, panneauVis,
    choixDeLEscalier, coiffe, figureDuSommet, heritageCoiffe, teinteCoiffe, secteurOuvert, idNeuf, barre, texteDeLEcriture,
    altitude, niveauDeTerrasse, marches, usure, terrain, decorAPlanter, disposition, pasDesPieds, ecartDesPieds,
    largeurDuPonton, hauteurDuPonton, abriDuPonton, estacadeDuPonton, marchesDuPonton,
  };
}
type Pieces = ReturnType<typeof piecesDeLaPage>;
/** Les volets de ce qui se trace du terrain. */
function voletsDuTerrain({ chercher, altitude, niveauDeTerrasse, marches, usure, terrain, largeurDuPonton, hauteurDuPonton, abriDuPonton, estacadeDuPonton, marchesDuPonton }: Pieces, terrains: OptionsAtelier['catalogue']['terrains.json']): Volets {
  /** Le volet d'un genre que son altitude règle. */
  const enAltitude = (liste: string, neuf: string, nom: string, champ: HTMLInputElement): Volet<TraceDe<'courbe' | 'terrasse'>> => ({
    liste: chercher<HTMLSelectElement>(liste), neuf, nom, libelle: (c) => `${c.altitudeM.toLocaleString('fr-FR')} m`,
    lire: () => champ.reportValidity() ? { altitudeM: champ.valueAsNumber } : undefined, montrer: (c) => { champ.valueAsNumber = c.altitudeM; },
  });
  return {
    courbe: enAltitude('[data-courbes]', 'Courbe neuve', 'la courbe', altitude),
    terrasse: enAltitude('[data-terrasses]', 'Terrasse neuve', 'la terrasse', niveauDeTerrasse),
    montee: {
      liste: chercher<HTMLSelectElement>('[data-montees]'), neuf: 'Montée neuve', nom: 'la montée', libelle: (m) => m.marches ? 'Escalier' : 'Rampe',
      lire: () => ({ marches: marches.checked || undefined }), montrer: (m) => { marches.checked = !!m.marches; },
    },
    sol: {
      liste: chercher<HTMLSelectElement>('[data-sols]'), neuf: 'Sol neuf', nom: 'le sol', libelle: (s) => terrains.find((t) => t.id === s.terrain.id)?.label ?? s.terrain.id,
      lire: () => usure.reportValidity() ? { terrain: { id: terrain.value as TraceDe<'sol'>['terrain']['id'] }, usure: usure.valueAsNumber / 100 } : undefined,
      montrer: (s) => { terrain.value = s.terrain.id; usure.valueAsNumber = Math.round(100 * s.usure); },
    },
    ponton: {
      liste: chercher<HTMLSelectElement>('[data-pontons]'), neuf: 'Ponton neuf', nom: 'le ponton', libelle: (p) => (p.pont ? 'Pont' : p.estacade ? 'Estacade' : 'Ponton'),
      lire: () => [largeurDuPonton, hauteurDuPonton, abriDuPonton].every((c) => c.reportValidity())
        ? { largeurM: largeurDuPonton.valueAsNumber, hauteurM: hauteurDuPonton.valueAsNumber || undefined, abriM: abriDuPonton.valueAsNumber || undefined,
          estacade: (estacadeDuPonton.value || undefined) as TraceDe<'ponton'>['estacade'], marches: (marchesDuPonton.value || undefined) as TraceDe<'ponton'>['marches'] } : undefined,
      montrer: (p) => { largeurDuPonton.valueAsNumber = p.largeurM; hauteurDuPonton.valueAsNumber = p.hauteurM ?? 0; abriDuPonton.valueAsNumber = p.abriM ?? 0; estacadeDuPonton.value = p.estacade ?? ''; marchesDuPonton.value = p.marches ?? ''; },
    },
  };
}

/** La vue que tient le stockage sous `cleVue`, celle du fond sinon. */
function vueDeDepart(cleVue: string, fond: OptionsAtelier['fond']): Pick<Gestes, 'centre' | 'largeur'> {
  try {
    const vue = JSON.parse(stockageWeb('sessionStorage')?.getItem(cleVue) ?? 'null');
    if (vue && Number.isFinite(vue.x) && Number.isFinite(vue.y) && vue.largeur > 0) return { centre: xy(vue), largeur: vue.largeur };
  } catch { /* Stockage local indisponible. */ }
  return { centre: xy(fond.centre), largeur: fond.largeur };
}

/** L'Atelier du bâti ouvert dans `cadre`, hors de son intérieur. */
export function atelierOuvert(cadre: HTMLElement, options: OptionsAtelier) {
  const { repere, fond } = options;
  const pieces = piecesDeLaPage(cadre);
  const terrains = options.catalogue['terrains.json'].filter((t) => t.walkable && !t.opaque);
  const cleVue = 'atelier-emprises-' + JSON.stringify([repere, fond.centre, fond.largeur]);
  const gestes: Gestes = {
    etat: { secteurs: options.secteurs, selection: options.selection }, mode: 'choisir', rang: -1, points: [], pans: [],
    aimante: false, diagonaleArmee: false, coins: [], source: '', fondTrace: '', chargement: 0, ...vueDeDepart(cleVue, fond),
  };
  return {
    ...pieces, ...gestes, options, repere, fond, terrains, cleVue,
    volets: voletsDuTerrain(pieces, terrains),
    libelles: options.formulaire.libellesDesAjouts(options.catalogue),
    dessinsDuFormulaire: dessinsDeLaPage(() => { throw new Error('le formulaire d’une emprise ne dessine aucun combattant'); }),
    avant: [] as Etat[], apres: [] as Etat[],
    reprises: [] as { points: Sommet[]; pans: Sommet[][] }[],
    touches: new Set<string>(),
    tracesVis: new WeakMap<Emprise, Point[]>(),
    traits: new WeakMap<Emprise, SegmentTrace[]>(),
  };
}
export type Atelier = ReturnType<typeof atelierOuvert> & { interieur: ReturnType<typeof monterLInterieur> };

export const coiffeChoisie = (atelier: Atelier) => atelier.coiffe.value as Coiffe;
/** Les points d'un tracé du terrain, en cases : son contour, ou l'axe d'un ponton. */
function pointsDuTrace({ repere: { origineDuReleve: o, metresPerTile: m } }: Atelier, trace: TraceDe<GenreDeTerrain>): readonly Point[] {
  return 'passerelle' in trace ? trace.passerelle.map(({ x, z }) => ({ x: (x - o.x) / m, y: (z - o.z) / m })) : trace.contour;
}
/** Ce qu'écrivent les points `points` au tracé de `genre` : l'inverse de `pointsDuTrace`. */
export function formeDuTrace({ repere: { origineDuReleve: o, metresPerTile: m } }: Atelier, genre: GenreDeTerrain, points: readonly Point[]) {
  return genre === 'ponton' ? { passerelle: points.map(({ x, y }) => ({ x: auMillieme(o.x + m * x), z: auMillieme(o.z + m * y) })) } : { contour: points.map(xy) };
}
export const tracesDe = <G extends GenreDeTerrain>(atelier: Atelier, e: Etat, genre: G) => {
  const volet: Volet<TraceDe<G>> = atelier.volets[genre];
  return e.secteurs.flatMap((s) => (s[LISTES_DU_TERRAIN[genre]] ?? []) as TraceDe<G>[]).map((trace) => ({ trace, points: pointsDuTrace(atelier, trace), libelle: volet.libelle(trace), montrer: () => volet.montrer(trace) }));
};
export const traceChoisi = (atelier: Atelier, genre: GenreDeTerrain) => tracesDe(atelier, atelier.etat, genre).find(({ trace }) => trace.id === atelier.volets[genre].liste.value);
export const selection = (atelier: Atelier) => emprisesDe(atelier.etat).find((e) => e.id === atelier.etat.selection);
export const choisirNiveau = (atelier: Atelier) => atelier.mode === 'fenetre' || atelier.mode === 'enseigne' || atelier.mode === 'retrait' || atelier.mode === 'decaler';
export const modeFacade = (atelier: Atelier) => atelier.mode === 'porte' || atelier.mode === 'portail' || choisirNiveau(atelier) || atelier.mode === 'facade';
export const niveauActif = (atelier: Atelier) => choisirNiveau(atelier) ? Number(atelier.niveau.value) : 0;
export const contourActif = (atelier: Atelier, e: Emprise) => modeFacade(atelier) && e.batisseur?.type === 'maisonMarchande' && e.batisseur.retraitsDeNiveau?.length
  ? contourDuNiveau(e.contour, e.batisseur.retraitsDeNiveau, niveauActif(atelier), atelier.repere.metresPerTile) : e.contour;
export const auRectangle = (atelier: Atelier) => atelier.mode === 'rectangle' || atelier.mode === 'pieceDroite';
/** L'intérieur tient le plan : ses pièces se dessinent et se tirent, les façades non. */
export const dedans = (atelier: Atelier) => atelier.interieur.actif() && (atelier.mode === 'choisir' || estDInterieur(atelier.mode));
export const taille = (atelier: Atelier) => Math.max(1, atelier.plan.clientWidth) / atelier.largeur;
export const versPlan = (atelier: Atelier, p: Point) => ({ x: atelier.centre.x + (p.x - atelier.plan.clientWidth / 2) / taille(atelier), y: atelier.centre.y + (p.y - atelier.plan.clientHeight / 2) / taille(atelier) });
export const ecran = (atelier: Atelier, p: Point) => ({ x: (p.x - atelier.centre.x) * taille(atelier) + atelier.plan.clientWidth / 2, y: (p.y - atelier.centre.y) * taille(atelier) + atelier.plan.clientHeight / 2 });
export function local(atelier: Atelier, e: MouseEvent) {
  const r = atelier.plan.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
export function message(atelier: Atelier, texte: string, erreur = false) {
  atelier.statut.textContent = texte;
  atelier.statut.title = texte;
  atelier.statut.classList.toggle('ae-erreur', erreur);
}
export function texteDErreur(e: unknown): string {
  if (e instanceof Error && 'issues' in e && Array.isArray(e.issues) && e.issues[0]?.message) return e.issues[0].message;
  return e instanceof Error ? e.message : String(e);
}
export function signaler(atelier: Atelier, e: unknown) {
  message(atelier, texteDErreur(e), true);
}
export const metres = (atelier: Atelier, a: Point, b: Point) => (distance(a, b) * atelier.repere.metresPerTile).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
export function toit(atelier: Atelier, e: Emprise) {
  if (!atelier.traits.has(e)) atelier.traits.set(e, atelier.options.trace.segmentsDeToit(e, atelier.repere));
  return atelier.traits.get(e)!;
}
export const auNiveau = (atelier: Atelier, a: Ajout, maison: Maison): a is Ouverture & { cote: number } =>
  estOuverture(a) && a.cote !== undefined && niveauDe(a, maison) === niveauActif(atelier);
/** Valide la liste aplatie `emprises` (`lireEmprises`), sans garder sa sortie. */
export const valider = (atelier: Atelier, emprises: Emprise[]) => { atelier.options.trace.lireEmprises(emprises, atelier.repere, atelier.options.catalogue); };
/** Le secteur du bâtiment `b` ; aucun si son emprise manque au tracé. */
export const secteurDuBatiment = (atelier: Atelier, b: Batiment) => atelier.etat.secteurs.find((s) => s.emprises.some((e) => e.id === b.emprises[0]));
export function tenter(atelier: Atelier, action: () => void) {
  try { action(); } catch (e) { signaler(atelier, e); }
}
export const accord = (atelier: Atelier) => !(atelier.points.length || atelier.pans.length) || confirm('Abandonner le tracé en cours ?');
export function clic(atelier: Atelier, action: string, fn: () => void) {
  atelier.bouton(action).addEventListener('click', () => tenter(atelier, fn));
}
