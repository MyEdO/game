import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, contourDuNiveau, pointDEcartNul } from '../../src/geometry/contour';
import { stockageWeb } from '../../src/hote/stockageWeb';
import type { Jeu } from '../../src/hote/elements';
import { refusDeValeurDit, type ElementDuFormulaire, type GesteDuFormulaire } from '../../src/hote/formulaire';
import type { FormulaireDuTrace, OperationsDuTrace } from '../../src/hote/traceDeVille';
import { brancherLesElements, dessinerLesElements } from '../kit/elements';
import { esc, plaque } from '../kit/kit';
import { CONSIGNES_D_INTERIEUR, estDInterieur, estUnAxe, monterLInterieur, VOLET_DE_L_INTERIEUR, type OutilDInterieur } from './atelierInterieur';
import { ouvrirLeCatalogue } from './catalogueDuTrace';
import { elementsDuTrace, gesteDuTrace } from './formulaireDuTrace';
import { dessinsDeLaPage } from './page';
import type {
  Batiment,
  Decor,
  Emprise,
  fondDuPlan,
  GuideTrace,
  ModeleDeTrace,
  PointTrace,
  RepereTrace,
  SecteurTrace,
  SegmentTrace,
  TourelleDeToit,
} from './documentEmprises';
import type { OuvrageTenu } from '../../src/hote/signalement';
import type { EcritureDeLaVille } from './pageDAtelierDeVille';
import { entreeDuSignalement, tenirLOuvrage } from './signalement';
import { poserLaPlanche } from './surfaceDEdition';

/** L'état de l'Atelier, que montre aussi « Voir en 3D » : les secteurs de la ville, l'id de l'emprise choisie et le
 *  secteur ouvert, où naît un tracé neuf. */
export interface Etat { secteurs: SecteurTrace[]; selection?: string; secteurOuvert?: string }

const aplaties = new WeakMap<Etat, Emprise[]>();
/** Les emprises de tous les secteurs de `etat`, dans leur ordre, calculées une fois par état. */
export function emprisesDe(etat: Etat): Emprise[] {
  let emprises = aplaties.get(etat);
  if (!emprises) aplaties.set(etat, emprises = etat.secteurs.flatMap((s) => s.emprises));
  return emprises;
}
/** Les bâtiments habités de tous les secteurs de `etat`. */
export const batimentsDe = (etat: Etat): Batiment[] => etat.secteurs.flatMap((s) => s.batiments ?? []);
const SANS_SECTEUR = { emprises: [], decors: [] };
/** Le secteur `secteur` et ses seuls bâtiments `batiments`. */
function avecBatiments(secteur: SecteurTrace, batiments: Batiment[]): SecteurTrace {
  const suite: SecteurTrace = { ...secteur, batiments };
  if (!batiments.length) delete suite.batiments;
  return suite;
}
/** Vrai du secteur dont toutes les listes sont vides. */
const estVide = (s: SecteurTrace) => ![s.emprises, s.decors, s.quais, s.pontons, s.courbesDeNiveau, s.terrasses, s.montees, s.sols].some((liste) => liste?.length);

/** Les secteurs de `etat` après un geste qui rend la liste aplatie `emprises` : chaque id retourne au secteur qui le
 *  portait, un id neuf va à la fin du secteur ouvert, un secteur dont la liste rend les mêmes objets garde le sien, une
 *  emprise retirée sort de son bâtiment (`sansLEmprise`), et un secteur ne sort que si toutes ses listes sont vides ; un
 *  secteur neuf naît à la fin. */
function redistribuer(etat: Etat, emprises: Emprise[], sansLEmprise: OperationsDuTrace['batimentsSansLEmprise']): SecteurTrace[] {
  const secteurDe = new Map<string, string>();
  for (const secteur of etat.secteurs) for (const e of secteur.emprises) secteurDe.set(e.id, secteur.id);
  const listes = new Map<string, Emprise[]>(etat.secteurs.map((secteur) => [secteur.id, []]));
  for (const e of emprises) {
    const id = secteurDe.get(e.id) ?? etat.secteurOuvert;
    if (id === undefined) throw new Error(AUCUN_SECTEUR);
    const liste = listes.get(id);
    if (liste) liste.push(e);
    else listes.set(id, [e]);
  }
  const secteurs = etat.secteurs.flatMap((secteur): SecteurTrace[] => {
    const liste = listes.get(secteur.id)!;
    if (liste.length === secteur.emprises.length && liste.every((e, i) => e === secteur.emprises[i])) return [secteur];
    const gardees = new Set(liste.map((e) => e.id));
    const batiments = secteur.emprises.filter((e) => !gardees.has(e.id)).reduce((reste, e) => sansLEmprise(reste, e.id), secteur.batiments ?? []);
    const suite = avecBatiments({ ...secteur, emprises: liste }, batiments);
    return estVide(suite) ? [] : [suite];
  });
  const presents = new Set(etat.secteurs.map((secteur) => secteur.id));
  for (const [id, liste] of listes) if (!presents.has(id)) secteurs.push({ id, emprises: liste, decors: [] });
  return secteurs;
}

const AUCUN_SECTEUR = 'Choisissez le secteur ouvert, où naît le tracé.';

interface OptionsAtelier {
  trace: OperationsDuTrace;
  formulaire: FormulaireDuTrace;
  catalogue: Parameters<FormulaireDuTrace['formulaireDEmprise']>[1];
  secteurs: SecteurTrace[];
  modeleInitial: ModeleDeTrace;
  dossierEnseignes?: string;
  repere: RepereTrace;
  fond: ReturnType<typeof fondDuPlan>;
  selection?: string;
  /** La file d'écriture de la ville au dépôt servi ; absente, rien ne s'enregistre. */
  ecriture?: EcritureDeLaVille;
  voir3d(etat: Etat): void;
  /** Le fichier de la ville telle que l'Atelier la tient. */
  ouvrage(etat: Etat): OuvrageTenu;
}

const optionsDeModele = (modeles: Readonly<Record<string, string>>) =>
  Object.entries(modeles).map(([id, nom]) => `<option value="${id}">${esc(nom)}</option>`).join('');

type Point = PointTrace;
type Sommet = Point & { t: number };
/** Ce qui se trace du terrain, point à point, et sa liste au secteur. */
const LISTES_DU_TERRAIN = { courbe: 'courbesDeNiveau', terrasse: 'terrasses', montee: 'montees', sol: 'sols' } as const;
type GenreDeTerrain = keyof typeof LISTES_DU_TERRAIN;
type TraceDe<G extends GenreDeTerrain> = NonNullable<SecteurTrace[(typeof LISTES_DU_TERRAIN)[G]]>[number];
/** Le volet d'un genre : sa liste, ce que ses champs donnent au tracé, ou rien s'ils sont refusés, et ce qu'un tracé y montre. */
interface Volet<T> {
  liste: HTMLSelectElement;
  /** Le nom d'un tracé neuf dans la liste, et celui que ferme le bouton. */
  neuf: string;
  nom: string;
  libelle(trace: T): string;
  lire(): Partial<T> | undefined;
  montrer(trace: T): void;
}
const estDuTerrain = (mode: string): mode is GenreDeTerrain => mode in LISTES_DU_TERRAIN;
type Outil = 'choisir' | 'murs' | 'rectangle' | 'couper' | GenreDeTerrain | 'pignon' | 'croupes' | 'pans' | 'tourelle' | 'vis' | 'caler' | 'porte' | 'portail' | 'fenetre' | 'enseigne' | 'retrait' | 'facade' | 'decaler' | OutilDInterieur;
type Ajout = NonNullable<Emprise['ajouts']>[number];
type Ouverture = Extract<Ajout, { type: 'porteDeFacade' | 'portail' | 'fenetre' }>;
type Enseigne = Extract<Ajout, { type: 'enseignePeinte' | 'enseigneSuspendue' }>;
type Habillage = Parameters<OperationsDuTrace['encombrementDHabillage']>[0];
type Maison = Extract<Emprise['batisseur'], { type: 'maisonMarchande' }>;
type Prise = { id: number; debut: Point } & (
  | { type: 'plan'; centre: Point; clic?: { batiment?: string } }
  | { type: 'image'; coins: Point[] }
  | { type: 'sommet' | 'terrain'; rang: number; contour: Point[] }
  | { type: 'dedans'; rang: number; de: Point }
);

const FUT_PAR_DEFAUT_M = 4.7;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const xy = ({ x, y }: Point): Point => ({ x, y });
const chemin = (points: Point[]) => points.map((p) => p.x + ',' + p.y).join(' ');
const milieu = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function projete(p: Point, a: Point, b: Point): Point {
  const t = abscisseSurLeSegment(p, a, b);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}
/** Contours qui suivent le glisser de `tire` vers `vers` : un sommet confondu va à la même place ; de proche en proche,
 *  un sommet posé en T sur un mur dont un bout bouge se projette sur ce mur déplacé, jusqu'à stabilité. */
function suivreLeGlisser(emprises: readonly Emprise[], tire: Point, vers: Point): Map<Emprise, Point[]> {
  const confondus = (a: Point, b: Point) => distance(a, b) < 1e-8;
  const sommets = emprises.flatMap((e) => e.contour.map((p, i, c) => ({ p, voisins: [c[(i + c.length - 1) % c.length], c[(i + 1) % c.length]] })));
  let suivis: [Point, Point][] = [[tire, vers]];
  const place = (p: Point) => suivis.find(([o]) => confondus(o, p))?.[1];
  for (let passe = 0; ; passe++) {
    const murs = sommets.flatMap(({ p, voisins }) => place(p) ? voisins.map((b) => [b, p] as const) : []);
    const suite: [Point, Point][] = [[tire, vers]];
    for (const { p } of sommets) {
      if (suite.some(([o]) => confondus(o, p))) continue;
      const mur = murs.find(([b, o]) => !confondus(p, b) && !confondus(p, o) && carreDeLaDistanceAuSegment(p, b, o) < 1e-16);
      if (mur) suite.push([p, projete(p, place(mur[0]) ?? mur[0], place(mur[1])!)]);
    }
    // Deux T posés chacun sur le mur de l'autre (murs colinéaires) ne s'approchent de leur place que de passe en passe.
    const stable = suite.length === suivis.length && suite.every(([o, n], i) => o === suivis[i][0] && distance(n, suivis[i][1]) < 1e-12);
    if (stable) break;
    if (passe > 1000) throw new Error('Les contacts en T de ce sommet se suivent en boucle sans se stabiliser.');
    suivis = suite;
  }
  return new Map(emprises.flatMap((e) => {
    const contour = e.contour.map((p) => place(p) ?? p);
    return contour.some((p, i) => p !== e.contour[i]) ? [[e, contour] as const] : [];
  }));
}
function croisement([o, q]: SegmentTrace, a: Point, b: Point) {
  const ecart = (p: Point) => (q.x - o.x) * (p.y - o.y) - (q.y - o.y) * (p.x - o.x);
  const da = ecart(a), db = ecart(b);
  const parallele = Math.abs(da - db) < 1e-12 * distance(o, q) * distance(a, b);
  return da * db <= 0 && !parallele ? pointDEcartNul(a, da, b, db) : undefined;
}
const pilierDe = (e?: Emprise) => e?.batisseur?.type === 'cloture' && e.batisseur.nature === 'pilierDeCloture' ? e.batisseur : undefined;
function peutRelier(de: Emprise, vers: Emprise) {
  const cible = pilierDe(vers);
  return cible && vers.id !== de.id && cible.portailVers?.pilier !== de.id;
}
function sansPortail(e: Emprise): Emprise {
  const pilier = pilierDe(e);
  if (!pilier?.portailVers) return e;
  const batisseur = { ...pilier };
  delete batisseur.portailVers;
  return { ...e, batisseur };
}
function sansLiensOrphelins(emprises: Emprise[]) {
  const ids = new Set(emprises.map((e) => e.id));
  return emprises.map((e) => {
    const lien = pilierDe(e)?.portailVers;
    return lien && !ids.has(lien.pilier) ? sansPortail(e) : e;
  });
}
const consignes: Record<Outil, string> = {
  choisir: 'Cliquez pour sélectionner, glissez pour déplacer la vue. Tirez un sommet pour le déplacer, avec le sommet commun d’un voisin mitoyen, ou un milieu pour diviser le mur.',
  murs: 'Posez les angles du contour. Cliquez sur le premier point ou appuyez sur Entrée pour fermer.',
  rectangle: 'Cliquez deux angles d’une façade, puis la profondeur : le rectangle se ferme. Maintenez P au deuxième angle pour suivre la référence ou le bâtiment choisi.',
  couper: 'Cliquez deux murs de la maison choisie : le trait la coupe en deux mitoyennes. Celle à gauche du trait prend l’id du prochain tracé. Maintenez R au second clic pour couper d’équerre au premier mur.',
  courbe: 'Posez les points de la courbe et cliquez sur le premier pour la fermer. Tirez un point de la courbe choisie pour le déplacer, ou un milieu pour en ajouter un.',
  terrasse: 'Posez les points de la terrasse et cliquez sur le premier pour la fermer. Son mur se dresse seul où le terrain est plus bas ou plus haut.',
  montee: 'Quatre clics : les deux coins d’un bout, puis ceux de l’autre bout, en tournant. Chaque bout prend le niveau qu’il touche.',
  sol: 'Posez les points du sol et cliquez sur le premier pour le fermer. Tirez un point du sol choisi pour le déplacer, ou un milieu pour en ajouter un.',
  pignon: 'Tracez le faîte en deux clics, d’un pignon à l’autre.',
  croupes: 'Sur un quadrilatère convexe, placez les deux extrémités du faîte à l’intérieur.',
  pans: 'Choisissez la hauteur avant chaque point. Fermez chaque pan puis validez le toit entier.',
  tourelle: 'Cliquez sur le centre de la tourelle, puis sur son bord pour définir le rayon.',
  vis: 'Cliquez sur le mur du palier, puis sur le plan pour orienter le départ de la vis.',
  caler: 'Faites glisser le fond pour le caler. Réglez son échelle dans le volet.',
  porte: 'Choisissez le modèle et les dimensions, puis cliquez sur le mur au centre de la porte.',
  portail: 'Réglez les dimensions puis cliquez sur le mur au centre du portail.',
  fenetre: 'Choisissez le niveau et cliquez sur le mur au centre de la fenêtre.',
  enseigne: 'Choisissez le niveau et cliquez sur le mur au point de fixation de l’enseigne.',
  retrait: 'Choisissez le niveau et cliquez sur une ouverture en surbrillance pour la retirer.',
  decaler: 'Choisissez le niveau et le décalage. Survolez un mur pour voir le résultat puis cliquez pour appliquer.',
  facade: 'Survolez un mur pour lire son réglage. Cliquez pour appliquer le nouveau.',
  ...CONSIGNES_D_INTERIEUR,
};
const nomsGuides = { libre: 'Libre', axe: 'Axe H/V', parallele: 'Parallèle', perpendiculaire: '90°', diagonale: '45°' };

function tourelles(e?: Emprise): readonly TourelleDeToit[] {
  return e?.batisseur?.type === 'maisonMarchande' ? e.batisseur.tourelles ?? [] : [];
}

type Coiffe = NonNullable<TourelleDeToit['coiffe']>;
const COIFFES: Record<Coiffe, { nom: string; legende: string; sansTeinte?: string }> = {
  poivriere: { nom: 'Poivrière', legende: 'Flèche du toit (m)', sansTeinte: 'Reprendre la couleur du toit' },
  coupole: { nom: 'Coupole', legende: 'Hauteur du dôme (m)', sansTeinte: 'Cuivre verdi' },
  cheminee: { nom: 'Grande cheminée ronde', legende: 'Hauteur du conduit (m)' },
};

type Figure = NonNullable<TourelleDeToit['couronnement']>;
type VoletsDeFenetre = NonNullable<Extract<Ajout, { type: 'fenetre' }>['volets']>;
/** Les volets d'une fenêtre neuve ; les premiers sont choisis d'avance. */
const VOLETS: Record<VoletsDeFenetre, string> = { ouverts: 'Ouverts', clos: 'Clos' };
const FIGURES: Record<Figure, string> = { boule: 'Boule dorée', griffon: 'Griffon doré' };

function planTourelle({ x, y }: Point, rayon: number, coiffe: TourelleDeToit['coiffe']) {
  const cercle = (r: number) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0`;
  const cheminee = coiffe === 'cheminee', toit = (cheminee ? 1 : 1.2) * rayon, coupole = coiffe === 'coupole';
  const lanternon = coupole ? rayon * 0.3 : cheminee ? rayon * 0.6 : 0, meridiens = coupole ? 16 : 8;
  let d = cercle(rayon) + cercle(toit);
  if (lanternon) d += cercle(lanternon);
  for (let i = 0; i < meridiens; i++) {
    const angle = i * 2 * Math.PI / meridiens, u = Math.cos(angle), v = Math.sin(angle);
    d += `M${x + lanternon * u},${y + lanternon * v}L${x + toit * u},${y + toit * v}`;
  }
  return d;
}

export function monterAtelierEmprises(racine: HTMLElement, options: OptionsAtelier): void {
  const {
    axeDuPortail, batimentsDeLEmpriseRenommee, batimentsSansLEmprise, completerParallelogramme, couperEmprise, creerEmprise, encombrementDHabillage, estHabillageDeMur, fichierEnseigneSchema, guiderPoint, hauteurAuxNiveaux, verifierLesTraces, lireEmprises, modifierContour, modifierTourelle,
    MODELES_DE_PORTAIL, MODELES_DE_PORTE, MODELES_DE_VITRAIL, segmentsDeToit, toitAPenteEgale, toitAutomatique, tracerPans, tracerToit, trajetDeVis, verifierLargeurDesPortes, maisonsConfondues,
  } = options.trace;
  const { repere, fond } = options;
  const signalement = entreeDuSignalement();
  const { fortifications } = fond;
  const outil = (id: Outil, texte: string) => `<button type="button" data-outil="${id}" title="${esc(consignes[id])}">${texte}</button>`;
  racine.innerHTML = `<section class="atelier-emprises">
    <header>
      <strong>Atelier du bâti</strong>
      <div class="ae-outils">${outil('choisir', 'Sélection')}${outil('murs', 'Tracer les murs')}${outil('rectangle', 'Rectangle orienté')}${outil('couper', 'Couper en deux')}${outil('courbe', 'Courbe de niveau')}${outil('terrasse', 'Terrasse')}${outil('montee', 'Montée')}${outil('sol', 'Sol')}<button data-toiture>Toiture</button></div>
      <div class="ae-outils">
        <button data-annuler title="Annuler (Ctrl + Z)">Annuler</button>
        <button data-retablir title="Rétablir (Ctrl + Maj + Z)">Rétablir</button>
      </div>
      ${plaque('Voir en 3D', 'data-voir', { taille: 'petite', armee: true })}
      ${plaque(esc(signalement.libelle), `data-geste="${esc(signalement.id)}"`, { taille: 'petite' })}
    </header>
    <div class="ae-plan" tabindex="0" aria-label="Plan de tracé">
      <svg class="ae-sol" xmlns="http://www.w3.org/2000/svg"><g class="ae-bati"></g></svg>
      <svg class="ae-dessin" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>
      <div class="ae-zoom"><button data-moins aria-label="Éloigner">−</button><button data-cadrer>Recadrer</button><button data-entier>Tout le plan</button><button data-plus aria-label="Rapprocher">+</button></div>
      <div class="ae-regle"></div>
    </div>
    <aside>
      <section>
        <h3>Plan de référence</h3>
        <label class="ae-ligne">Opacité <output data-opacite>85 %</output></label>
        <input aria-label="Opacité du plan" data-alpha type="range" min="0" max="100" value="85">
        <div class="ae-ligne"><label title="Le contour sous le toit est doré. Les niveaux décalés apparaissent en bleu clair, en trait continu au rez-de-chaussée et en pointillé aux étages intermédiaires."><input data-murs type="checkbox" checked> Contours</label><label><input data-toits type="checkbox" checked> Toits</label></div>
        ${fortifications?.length ? `<details data-fortifications><summary>Fortifications</summary>
          <label class="ae-ligne"><span><input data-ouvrages type="checkbox"> Afficher les tracés</span></label>
          <select data-zone-fortifiee aria-label="Cadrer une fortification">
            <option value="">Cadrer une zone…</option>
            <option value="*">Tout le tracé</option>
            ${fortifications.map((zone) => `<option value="${esc(zone.id)}">${esc(zone.nom)}</option>`).join('')}
          </select>
          <output data-mesures-forts></output>
          <small class="ae-legende-forts">
            <span>Tours</span><span class="ae-tour-de-treuil">Tours de treuil</span>
            <span class="ae-corps-de-garde">Corps de garde</span>
            <span class="ae-voie">Passages, chenaux et accès</span>
            <span class="ae-ronde">Chemin de ronde</span><span class="ae-barrage">Herses et chaînes</span>
          </small>
        </details>` : ''}
        <details data-habitants hidden><summary>Habitants</summary></details>
        <details><summary>Image et calage</summary>
          <div class="ae-ligne"><button data-image>Charger…</button><button data-original>Plan initial</button></div>
          <input type="file" data-fond accept="image/*" hidden>
          <div class="ae-ligne">${outil('caler', 'Caler l’image')}<button data-reduire>− 5 %</button><button data-agrandir>+ 5 %</button></div>
        </details>
      </section>
      <section>
        <h3 data-total></h3>
        <select data-choix aria-label="Bâtiment ou clôture à sélectionner"></select>
        <div data-mesures></div>
        <details data-valeurs open><summary>Valeurs</summary><fieldset class="ae-formulaire" data-formulaire><button type="button" data-catalogue>Choisir en images</button><div data-formulaire-valeurs></div><ol class="ae-ajouts" data-ajouts></ol><div data-formulaire-ajout></div></fieldset></details>
        <details data-identite><summary>Façades</summary>
          <div class="ae-acces" data-acces-facade hidden>
            ${outil('porte', 'Porte')}
            <div class="ae-dimensions" data-options-porte hidden>
              <label class="ae-modele">Modèle<select data-modele-porte>${optionsDeModele(MODELES_DE_PORTE)}</select></label>
              <label>Largeur (m)<input data-largeur-porte type="number" step="any" min="0.01" value="1.3" required></label>
              <label>Hauteur totale (m)<input data-hauteur-porte type="number" step="any" min="0.01" value="2.2" required></label>
            </div>
            ${outil('portail', 'Portail à deux vantaux')}
            <div class="ae-dimensions" data-options-portail hidden>
              <label class="ae-modele">Modèle<select data-modele-portail>${optionsDeModele(MODELES_DE_PORTAIL)}</select></label>
              <label>Largeur (m)<input data-largeur-portail type="number" step="any" min="0.01" value="2.6" required></label>
              <label>Hauteur (m)<input data-hauteur-portail type="number" step="any" min="0.01" value="2.8" required></label>
              <label>Treuil<input type="checkbox" data-treuil></label>
            </div>
            <div class="ae-ligne">${outil('fenetre', 'Fenêtre')}${outil('retrait', 'Retirer une ouverture')}</div>
            ${outil('enseigne', 'Enseigne')}
            <div class="ae-acces" data-options-enseigne hidden>
              <label class="ae-modele">Type d’enseigne<select data-type-enseigne>
                <option value="enseignePeinte">Peinte</option><option value="enseigneSuspendue">Suspendue</option>
              </select></label>
              <div class="ae-acces" data-peinte>
                <label class="ae-modele">Inscription<input type="text" data-texte-enseigne required></label>
                <label>Couleur <input type="color" data-couleur-enseigne value="#674633"></label>
              </div>
              <div class="ae-acces" data-suspendue hidden>
                <label class="ae-modele">Nom du fichier WebP ou SVG<input type="text" data-image-enseigne required></label>
                <div data-miniature-enseigne></div>
                <small data-etat-enseigne aria-live="polite"></small>
                <label class="ae-modele">Montage<select data-montage-enseigne>
                  <option value="">Attache dessinée</option><option value="applique">En applique</option><option value="potence">Potence en fer</option>
                </select></label>
              </div>
              <div class="ae-dimensions">
                <label>Largeur (m)<input data-largeur-enseigne type="number" step="any" min="0.01" value="1.2" required></label>
                <label>Hauteur (m)<input data-hauteur-enseigne type="number" step="any" min="0.01" value="0.5" required></label>
                <label><span data-legende-enseigne>Centre au-dessus du sol du niveau (m)</span><input data-y-enseigne type="number" step="any" min="0" value="2" required></label>
                <label>Écart au mur (m)<input data-z-enseigne type="number" step="any" min="0" value="0.15" required></label>
              </div>
              <div class="ae-acces" data-enseignes-posees hidden>
                <label class="ae-modele">Enseignes posées<select data-enseignes></select></label>
                <button data-retirer-enseigne>Retirer et reprendre les réglages</button>
              </div>
            </div>
            ${outil('decaler', 'Décaler un mur')}
            <label class="ae-modele" data-etage hidden>Niveau<select data-niveau></select></label>
            <div class="ae-dimensions" data-options-decaler hidden>
              <label>Décalage (m)<input data-decalage type="number" step="any" value="0" required></label>
              <small>Par rapport au mur du dernier niveau sous le toit, qui reste fixe. Un nombre positif rentre le mur, un nombre négatif le fait ressortir. Saisissez 0 pour le réaligner.</small>
            </div>
            <div class="ae-dimensions" data-options-fenetre hidden>
              <label>Largeur (m)<input data-largeur-fenetre type="number" step="any" min="0.01" value="1.15" required></label>
              <label>Hauteur (m)<input data-hauteur-fenetre type="number" step="any" min="0.01" value="1.35" required></label>
              <label>Allège (m)<input data-allege type="number" step="any" min="0" value="1" required></label>
              <label>Volets<select data-volets><option value="">Aucun</option>${Object.entries(VOLETS).map(([id, nom], rang) => `<option value="${id}"${rang === 0 ? ' selected' : ''}>${nom}</option>`).join('')}</select></label>
              <label>Haut cintré<input type="checkbox" data-cintree></label>
              <label>Vitrail<select data-vitrail><option value="">Aucun</option>${optionsDeModele(MODELES_DE_VITRAIL)}</select></label>
            </div>
            ${outil('facade', 'Régler une façade')}
            <div class="ae-dimensions" data-options-facade hidden>
              <select data-facade aria-label="Traitement du mur">
                <option value="normal">Façade normale</option>
                <option value="aveugle">Mur aveugle</option>
                <option value="devanture">Devanture</option>
              </select>
              <label hidden>Sans auvent (baie large)<input type="checkbox" data-sans-auvent></label>
            </div>
            <small>Une porte ou un portail désactive la devanture automatique du mur. Sans accès explicite, des ornements automatiques peuvent subsister.</small>
          </div>
          <div class="ae-acces" data-portail-cour hidden>
            <b>Portail entre piliers</b>
            <label class="ae-modele">Pilier opposé<select data-pilier-oppose required></select></label>
            <div class="ae-dimensions">
              <label>Hauteur (m)<input data-hauteur-cour type="number" step="any" min="0.01" value="2.4" required></label>
              <label>Teinte des vantaux<input data-teinte-cour type="color" value="#765138"></label>
              <label>Vantaux<select data-grille-cour><option value="">Pleins</option><option value="droite">En grille droite</option><option value="arquee">En grille montant vers le milieu</option></select></label>
              <label>Ouvert au début de la visite<input data-ouvert-cour type="checkbox"></label>
              <label>Pavés côté rue (m)<input data-paves-rue type="number" step="any" min="0" value="0" required></label>
              <label>Pavés côté cour (m)<input data-paves-cour type="number" step="any" min="0" value="0" required></label>
            </div>
            <small>En regardant vers le pilier opposé, les vantaux s’ouvrent à droite. Pour inverser le sens, retirez le portail puis posez-le depuis l’autre pilier.</small>
            <button data-poser-cour>Poser le portail</button>
            <button data-retirer-cour>Retirer le portail</button>
          </div>
        </details>
        ${VOLET_DE_L_INTERIEUR(outil)}
        <div class="ae-ligne"><button data-centrer>Centrer</button><button data-sommet>Retirer le sommet</button></div>
        <button data-supprimer>Supprimer le bâtiment</button>
        <button data-vers-secteur>Vers le secteur ouvert</button>
        <label class="ae-modele">Secteur ouvert<input data-secteur-ouvert list="ae-secteurs" autocomplete="off"></label>
        <datalist id="ae-secteurs"></datalist>
        <label class="ae-modele">Modèle des nouveaux murs<select data-modele></select></label>
        <label class="ae-modele">Id du prochain tracé<input data-id-neuf autocomplete="off" placeholder="Id libre du secteur"></label>
      </section>
      <section class="ae-dimensions" data-options-courbe hidden>
        <h3>Relief</h3>
        <select data-courbes aria-label="Courbe de niveau à modifier"></select>
        <label>Altitude (m)<input data-altitude type="number" step="any" min="0" required value="4"></label>
        <div class="ae-ligne"><button data-regler-courbe>Appliquer l’altitude</button><button data-retirer-courbe>Retirer la courbe</button></div>
        <small>Le sol monte d’une courbe à celle qu’elle contient et reste plat hors de toutes. Deux courbes ne se croisent pas. Une courbe neuve naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-terrasse hidden>
        <h3>Terrasse</h3>
        <select data-terrasses aria-label="Terrasse à modifier"></select>
        <label>Altitude (m)<input data-niveau-de-terrasse type="number" step="0.1" min="0" required value="0"></label>
        <div class="ae-ligne"><button data-regler-terrasse>Appliquer l’altitude</button><button data-retirer-terrasse>Retirer la terrasse</button></div>
        <small>Un sol à niveau, que tiennent ses murs ; ses maisons s’y posent de plain-pied. Une terrasse couvre celles tracées avant elle, et naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-montee hidden>
        <h3>Montée</h3>
        <select data-montees aria-label="Montée à modifier"></select>
        <label><input data-marches type="checkbox" checked>En escalier</label>
        <div class="ae-ligne"><button data-regler-montee>Appliquer</button><button data-retirer-montee>Retirer la montée</button></div>
        <small>Un escalier de rue, ou une rampe pour les voitures. Une montée neuve naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-sol hidden>
        <h3>Sol</h3>
        <select data-sols aria-label="Sol à modifier"></select>
        <label>Terrain<select data-terrain></select></label>
        <label>Usure (%)<input data-usure type="number" step="5" min="0" max="100" required value="50"></label>
        <div class="ae-ligne"><button data-regler-sol>Appliquer le terrain et l’usure</button><button data-retirer-sol>Retirer le sol</button></div>
        <small>Un sol couvre ceux tracés avant lui. Usé, il perd ses pavés, garde ses ornières et la paille ; neuf, il montre sa bordure. Un sol neuf naît au secteur ouvert.</small>
      </section>
      <section>
        <h3 data-section-toit>Toiture</h3>
        <div class="ae-ligne">${outil('pignon', 'Pignons')}${outil('croupes', 'Croupes')}</div>
        ${outil('tourelle', 'Tourelle, coupole, cheminée')}
        <div class="ae-tourelle" hidden>
          <select data-tours aria-label="Tourelle à tracer ou modifier"></select>
          <label>Coiffe<select data-coiffe>${Object.entries(COIFFES).map(([id, { nom }]) => `<option value="${id}">${nom}</option>`).join('')}</select></label>
          <label>Fût au-dessus de l’égout (m)<input data-fut type="number" step="any" min="1.5" required value="${FUT_PAR_DEFAUT_M}"></label>
          <label><span data-legende-coiffe>Flèche du toit (m)</span><input data-fleche type="number" step="any" min="0.5" required value="4"></label>
          <div data-couverture>
            <label><span data-heritage-legende></span><input data-heritage-coiffe type="checkbox" checked></label>
            <label>Couleur de la coiffe<input data-teinte-coiffe type="color"></label>
            <label>Figure dorée au sommet<select data-couronnement><option value="">Aucune</option>${Object.entries(FIGURES).map(([id, nom]) => `<option value="${id}">${nom}</option>`).join('')}</select></label>
            <label data-vers>Elle regarde à (° : 0 au nord, 90 à l’est)<input data-lacet-de-la-figure type="number" step="any" min="0" max="360" required value="180"></label>
          </div>
          <div data-bardeaux>
            <label>Pointe recourbée<input data-recourbee type="checkbox"></label>
          </div>
          <label data-dome>Ouverte sur la salle<input data-ouverte type="checkbox"></label>
          <label>Fût tortueux<input data-tortueuse type="checkbox"></label>
          <div class="ae-ligne" data-editer-tour><button data-hauteur-tour>Appliquer</button><button data-retirer-tour>Retirer</button></div>
          <small>Placez le centre en façade ou au milieu du toit. Le fût se mesure depuis le haut des murs et la coiffe depuis le haut du fût.</small>
          <small>Pour un étage accessible depuis les combles, prévoyez environ 2 m de rayon et ${FUT_PAR_DEFAUT_M.toLocaleString('fr-FR')} m de fût. L’escalier doit aussi avoir un passage libre sous le toit.</small>
        </div>
        ${outil('vis', 'Escalier extérieur en vis')}
        <div class="ae-vis ae-dimensions" hidden>
          <label>Étage desservi<input data-vis-niveau type="number" min="1" required></label>
          <label>Largeur (m)<input data-vis-largeur type="number" min="0" step="any" required></label>
          <label>Sommet / base<input data-vis-rapport type="number" min="0" max="1" step="any" required></label>
          <label>Tours complets<input data-vis-tours type="number" min="0" required></label>
          <div class="ae-ligne" data-editer-vis><button data-appliquer-vis>Appliquer</button><button data-retirer-vis>Retirer</button></div>
          <small data-aide-vis></small>
        </div>
        <div class="ae-ligne" data-pente-egale><button data-egale-pignon title="Tous les pans à la même pente, deux pignons au bout.">Pignons égaux</button><button data-egale-croupes title="Tous les pans à la même pente, un par mur.">Croupes égales</button></div>
        <button data-auto>Toit automatique</button>
        <details data-avance><summary>Pans libres</summary>
          ${outil('pans', 'Tracer les pans')}
          <div data-hauteurs class="ae-ligne">
            <label><input type="radio" name="ae-hauteur" value="0" checked> Égout</label>
            <label><input type="radio" name="ae-hauteur" value="1"> Faîte</label>
          </div>
          <button data-valider>Valider le toit</button>
        </details>
      </section>
      <section class="ae-actions">
        <div class="ae-ligne"><button data-fermer>Fermer</button><button data-stop>Échap</button></div>
        <button data-rectangle>Compléter le dernier angle · B</button>
        <button data-oublier>Effacer la référence</button>
        <details><summary>Gestes et raccourcis</summary>
          <p>En mode Sélection, cliquez sur un bâtiment pour le choisir ou dans le vide pour le désélectionner. Glissez avec le bouton gauche, même sur un bâtiment, pour déplacer la vue sans changer la sélection.</p>
          <p>Molette pour zoomer. Espace + glisser ou bouton du milieu pour déplacer le plan.</p>
          <p>Maintenez Maj pour un axe horizontal ou vertical du plan. Maintenez P pour une parallèle, R pour 90° ou D pour 45°. Ajoutez A pour aimanter les sommets, et pour les murs un point d’une arête quand aucun sommet n’est proche.</p>
          <p>Les angles suivent le dernier segment tracé. Au deuxième point, ils suivent le premier mur du bâtiment choisi. Alt + clic sur une arête fixe une autre référence pour P, R et D, jusqu’à la fermeture du bâtiment.</p>
          <p>Rectangle orienté : deux angles d’une façade, puis la profondeur. L’outil reste actif et le rectangle fermé devient le bâtiment choisi : le suivant d’une rangée part de son angle (A) et suit sa façade (P).</p>
          <p>Couper en deux : sur la maison choisie, deux clics d’un mur à un autre. L’outil reste actif et la maison à droite du trait reste choisie : tracez un îlot entier, puis coupez-en les maisons une à une, leur mur commun est le même.</p>
          <p>Courbe de niveau : tracez-la point à point, altitude réglée d’avance. Choisie dans la liste, elle se retouche comme un contour : tirer un point, tirer un milieu, Suppr.</p>
          <p>Terrasse : tracez-la de même, altitude réglée d’avance. Montée : quatre points, un bout puis l’autre, en escalier ou en rampe.</p>
          <p>Sol : tracez-le de même, terrain et usure réglés d’avance.</p>
          <p>Après trois points, B termine le parallélogramme. Au-delà, B ajoute l’angle droit en pointillé selon le premier mur ou la référence choisie. Entrée ferme directement.</p>
          <p>Un clic sur D · 45° active le guide pour le prochain point seulement. Cliquez à nouveau pour le désactiver.</p>
          <p>Tirer un sommet déplace aussi le sommet confondu d’un voisin. Un sommet posé en T sur un mur qui bouge glisse sur le nouveau mur, et entraîne à son tour les T posés sur ses propres murs : chaque mur commun reste fermé, en une seule annulation. Si un voisin refuse le nouveau contour, rien ne change et le message nomme ce voisin.</p>
          <p>Retour arrière retire le dernier point. Suppr retire le sommet choisi. Échap abandonne le tracé.</p>
        </details>
      </section>
    </aside>
    <footer><b data-guide></b><span role="status"></span><span data-texte-ecriture></span><small data-aide>Maj · H/V　P · parallèle　R · 90°　<button data-diagonale aria-pressed="false" title="45° pour le prochain point">D · 45°</button>　A · aimant</small></footer>
  </section>`;
  const cadre = racine.querySelector<HTMLElement>('.atelier-emprises')!;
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
  const tracesVis = new WeakMap<Emprise, Point[]>();
  const coiffe = chercher<HTMLSelectElement>('[data-coiffe]'), figureDuSommet = chercher<HTMLSelectElement>('[data-couronnement]');
  const heritageCoiffe = entree('heritage-coiffe'), teinteCoiffe = entree('teinte-coiffe');
  const coiffeChoisie = () => coiffe.value as Coiffe;
  const avant: Etat[] = [], apres: Etat[] = [];
  const reprises: { points: Sommet[]; pans: Sommet[][] }[] = [];
  let etat: Etat = { secteurs: options.secteurs, selection: options.selection };
  tenirLOuvrage(() => options.ouvrage(etat));
  const secteurOuvert = entree('secteur-ouvert'), idNeuf = entree('id-neuf');
  const barre = chercher('footer'), texteDeLEcriture = chercher('[data-texte-ecriture]');
  let mode: Outil = 'choisir', rang = -1;
  let points: Sommet[] = [], pans: Sommet[][] = [];
  const altitude = entree('altitude'), niveauDeTerrasse = entree('niveau-de-terrasse'), marches = entree('marches'), usure = entree('usure'), terrain = chercher<HTMLSelectElement>('[data-terrain]');
  const terrains = options.catalogue['terrains.json'].filter((t) => t.walkable && !t.opaque);
  terrain.innerHTML = terrains.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  /** Le volet d'un genre que son altitude règle. */
  const enAltitude = (liste: string, neuf: string, nom: string, champ: HTMLInputElement): Volet<TraceDe<'courbe' | 'terrasse'>> => ({
    liste: chercher<HTMLSelectElement>(liste), neuf, nom, libelle: (c) => `${c.altitudeM.toLocaleString('fr-FR')} m`,
    lire: () => champ.reportValidity() ? { altitudeM: champ.valueAsNumber } : undefined, montrer: (c) => { champ.valueAsNumber = c.altitudeM; },
  });
  const volets: { [G in GenreDeTerrain]: Volet<TraceDe<G>> } = {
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
  };
  const GENRES = Object.keys(volets) as GenreDeTerrain[];
  /** Ce que `genre` a tracé dans la ville, chacun avec son libellé et ce que le choisir montre. */
  const tracesDe = <G extends GenreDeTerrain>(e: Etat, genre: G) => {
    const volet: Volet<TraceDe<G>> = volets[genre];
    return e.secteurs.flatMap((s) => (s[LISTES_DU_TERRAIN[genre]] ?? []) as TraceDe<G>[]).map((trace) => ({ trace, libelle: volet.libelle(trace), montrer: () => volet.montrer(trace) }));
  };
  const traceChoisi = (genre: GenreDeTerrain) => tracesDe(etat, genre).find(({ trace }) => trace.id === volets[genre].liste.value);
  let prise: Prise | undefined, curseur: Point | undefined, reference: SegmentTrace | undefined;
  let actif: Point | undefined, aimante = false;
  const touches = new Set<string>();
  let diagonaleArmee = false;
  const selection = () => emprisesDe(etat).find((e) => e.id === etat.selection);
  const choisirNiveau = () => mode === 'fenetre' || mode === 'enseigne' || mode === 'retrait' || mode === 'decaler';
  const modeFacade = () => mode === 'porte' || mode === 'portail' || choisirNiveau() || mode === 'facade';
  const niveauActif = () => choisirNiveau() ? Number(niveau.value) : 0;
  const contourActif = (e: Emprise) => modeFacade() && e.batisseur?.type === 'maisonMarchande' && e.batisseur.retraitsDeNiveau?.length
    ? contourDuNiveau(e.contour, e.batisseur.retraitsDeNiveau, niveauActif(), repere.metresPerTile) : e.contour;
  const auRectangle = () => mode === 'rectangle' || mode === 'pieceDroite';
  /** L'intérieur tient le plan : ses pièces se dessinent et se tirent, les façades non. */
  const dedans = () => interieur.actif() && (mode === 'choisir' || estDInterieur(mode));
  const cleVue = 'atelier-emprises-' + JSON.stringify([repere, fond.centre, fond.largeur]);
  let centre = xy(fond.centre), largeur = fond.largeur;
  try {
    const vue = JSON.parse(stockageWeb('sessionStorage')?.getItem(cleVue) ?? 'null');
    if (vue && Number.isFinite(vue.x) && Number.isFinite(vue.y) && vue.largeur > 0) {
      centre = xy(vue);
      largeur = vue.largeur;
    }
  } catch { /* Stockage local indisponible. */ }
  const taille = () => Math.max(1, plan.clientWidth) / largeur;
  const versPlan = (p: Point) => ({ x: centre.x + (p.x - plan.clientWidth / 2) / taille(), y: centre.y + (p.y - plan.clientHeight / 2) / taille() });
  const ecran = (p: Point) => ({ x: (p.x - centre.x) * taille() + plan.clientWidth / 2, y: (p.y - centre.y) * taille() + plan.clientHeight / 2 });
  function local(e: MouseEvent) {
    const r = plan.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function message(texte: string, erreur = false) {
    statut.textContent = texte;
    statut.title = texte;
    statut.classList.toggle('ae-erreur', erreur);
  }
  function texteDErreur(e: unknown): string {
    if (e instanceof Error && 'issues' in e && Array.isArray(e.issues) && e.issues[0]?.message) return e.issues[0].message;
    return e instanceof Error ? e.message : String(e);
  }
  function signaler(e: unknown) {
    message(texteDErreur(e), true);
  }
  const metres = (a: Point, b: Point) => (distance(a, b) * repere.metresPerTile).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
  let coins: Point[] = [], source = '', chargement = 0;
  bouton('original').hidden = !fond.url;
  function activerImage() {
    bouton('entier').disabled = bouton('reduire').disabled = bouton('agrandir').disabled = entree('alpha').disabled = !coins.length;
    chercher<HTMLButtonElement>('[data-outil="caler"]').disabled = !coins.length;
  }
  function montrerImage() {
    const alpha = Number(entree('alpha').value);
    chercher('[data-opacite]').textContent = alpha + ' %';
    if (coins.length) poserLaPlanche(svg, source, { sur: 'scene', coins, image: source, plan: 0, dessus: false, opacite: alpha / 100 }, (p) => [p.x, p.y]);
  }
  function chargerImage(url: string, initiale: boolean) {
    const ticket = ++chargement;
    const image = new Image();
    image.onload = () => {
      if (ticket !== chargement || !cadre.isConnected) {
        if (!initiale) URL.revokeObjectURL(url);
        return;
      }
      const w = image.naturalWidth, h = image.naturalHeight;
      const k = Math.min(largeur / w, plan.clientHeight / taille() / h);
      const [a, b, c, d, x, y] = initiale && fond.matrice ? fond.matrice : [k, 0, 0, k, centre.x - w * k / 2, centre.y - h * k / 2];
      coins = [[0, 0], [w, 0], [w, h], [0, h]].map(([u, v]) => ({ x: a * u + c * v + x, y: b * u + d * v + y }));
      if (source && source !== fond.url) URL.revokeObjectURL(source);
      source = url;
      activerImage();
      montrerImage();
    };
    image.onerror = () => {
      if (!initiale) URL.revokeObjectURL(url);
      if (ticket === chargement) message('Impossible de lire cette image.', true);
    };
    image.src = url;
  }
  function redimensionnerImage(k: number) {
    coins = coins.map((p) => ({ x: centre.x + (p.x - centre.x) * k, y: centre.y + (p.y - centre.y) * k }));
    montrerImage();
  }
  const traits = new WeakMap<Emprise, SegmentTrace[]>();
  function toit(e: Emprise) {
    if (!traits.has(e)) traits.set(e, segmentsDeToit(e, repere));
    return traits.get(e)!;
  }
  let fondTrace = '';
  function tracerFond() {
    const murs = entree('murs').checked, toits = entree('toits').checked;
    const parId = new Map(emprisesDe(etat).map((e) => [e.id, e]));
    const sols: string[] = [], etages: string[] = [];
    const references = emprisesDe(etat).map((e) => {
      const retraits = murs && e.batisseur?.type === 'maisonMarchande' ? e.batisseur.retraitsDeNiveau : undefined;
      if (retraits?.length) {
        const traces = new Set([chemin(e.contour)]);
        const niveaux = new Set(retraits.map((r) => r.niveau));
        for (const niveau of [...niveaux].sort((a, b) => a - b)) {
          const trace = chemin(contourDuNiveau(e.contour, retraits, niveau, repere.metresPerTile));
          if (traces.has(trace)) continue;
          traces.add(trace);
          const couche = niveau === 0 ? sols : etages;
          couche.push(`<g data-batiment="${esc(e.id)}"><path class="${niveau === 0 ? 'ae-rdc' : 'ae-etage'}" d="M${trace}Z"/></g>`);
        }
      }
      const cheminToit = toits ? toit(e).map(([a, b]) => `M${a.x} ${a.y}L${b.x} ${b.y}`).join('') : '';
      const coiffes = toits ? tourelles(e).map((t) => planTourelle(t, t.radiusM / repere.metresPerTile, t.coiffe)).join('') : '';
      const style = e.batisseur?.type === 'cloture' ? ' style="fill:#38584fc0;stroke:#b7e1ce"' : '';
      const lien = pilierDe(e)?.portailVers;
      const autre = murs && lien && parId.get(lien.pilier);
      let portail = '';
      if (autre) {
        const { de, vers } = axeDuPortail(e, autre);
        const m = milieu(de, vers), dx = vers.x - de.x, dy = vers.y - de.y;
        const k = Math.min(0.18, 0.4 / distance(de, vers));
        const sens = `M${m.x - dx * k} ${m.y - dy * k}L${m.x - dy * k} ${m.y + dx * k}L${m.x + dx * k} ${m.y + dy * k}`;
        portail = `<path style="stroke:#b7e1ce;stroke-width:2px" d="M${de.x} ${de.y}L${vers.x} ${vers.y}${sens}"/>`;
      }
      return `<g data-batiment="${esc(e.id)}">${murs ? `<polygon points="${chemin(e.contour)}"${style}/>` : ''}${portail}${cheminToit || coiffes ? `<path d="${cheminToit}${coiffes}"/>` : ''}</g>`;
    }).join('');
    const fond = etages.join('') + sols.join('') + references;
    if (fond !== fondTrace) calques.innerHTML = fondTrace = fond;
  }
  function guide(): GuideTrace {
    return auRectangle() && points.length === 2 ? 'perpendiculaire' : touches.has('p') ? 'parallele' : touches.has('r') ? 'perpendiculaire'
      : touches.has('d') ? 'diagonale' : touches.has('shift') ? 'axe' : diagonaleArmee ? 'diagonale' : 'libre';
  }
  function construction() {
    const e = selection();
    let ancre = points[points.length - 1] as Point | undefined;
    if (mode === 'vis' && ancre) ancre = centreDeVis(e!);
    let precedent: SegmentTrace | undefined = points.length > 1 ? [points[points.length - 2], points[points.length - 1]] : undefined;
    const tirage = prise?.type === 'sommet' || prise?.type === 'terrain' ? prise : undefined;
    if (tirage) {
      const { contour, rang: i } = tirage;
      ancre = contour[(i + contour.length - 1) % contour.length];
      precedent = [contour[(i + contour.length - 2) % contour.length], ancre];
    }
    if (mode === 'couper' && ancre) {
      const { contour } = e!, i = murProche(e!, ancre);
      precedent = [contour[i], contour[(i + 1) % contour.length]];
    }
    const direction = (auRectangle() && precedent) || reference || precedent || (e && [e.contour[0], e.contour[1]] as SegmentTrace);
    const g = guide();
    const besoin = g === 'parallele' || g === 'perpendiculaire' || g === 'diagonale';
    let point = curseur && versPlan(curseur);
    const origine = ancre && g !== 'libre' && (!besoin || direction) ? ancre : undefined;
    if (origine && point) point = guiderPoint(origine, point, g, direction);
    const projection = point;
    const compatible = (p: Point) => {
      if (!origine || !projection) return true;
      if (g === 'axe') return projection.y === origine.y ? p.y === origine.y : p.x === origine.x;
      if (g === 'diagonale') {
        const longueur = distance(origine, projection);
        if (longueur < 1e-8) return distance(origine, p) < 1e-8;
        const aire = (projection.x - origine.x) * (p.y - origine.y) - (projection.y - origine.y) * (p.x - origine.x);
        return Math.abs(aire) < 1e-8 * longueur;
      }
      return distance(p, guiderPoint(origine, p, g, direction)) < 1e-8;
    };
    aimante = false;
    const aimantsDuDedans = estDInterieur(mode) || prise?.type === 'dedans' ? interieur.aimants(estDInterieur(mode) ? mode : undefined) : undefined;
    if (point && (aimantsDuDedans || mode === 'couper' || touches.has('a'))) {
      let d = 13 / taille();
      const position = point;
      const nul = (p: Point) => !!origine && distance(p, origine) < 1e-8;
      const prendre = (p: Point) => {
        const ecart = distance(p, position);
        if (ecart < d && compatible(p) && !nul(p)) { d = ecart; point = xy(p); aimante = true; }
      };
      const tire = tirage ? tirage.contour[tirage.rang] : prise?.type === 'dedans' ? prise.de : undefined;
      const suit = (p: Point) => !!tire && distance(p, tire) < 1e-8;
      const contours = aimantsDuDedans ?? (mode === 'couper' ? [e!.contour] : emprisesDe(etat).map((bat) => bat.contour));
      for (const contour of contours) contour.forEach((p) => { if (!suit(p)) prendre(p); });
      if (!aimantsDuDedans && mode !== 'couper') for (const bat of emprisesDe(etat)) for (const s of toit(bat)) s.forEach(prendre);
      points.forEach(prendre);
      pans.forEach((pan) => pan.forEach(prendre));
      if (!aimante && (mode === 'murs' || aimantsDuDedans || mode === 'rectangle' || mode === 'couper' || tire)) {
        const droite = origine && projection && distance(origine, projection) > 1e-9 ? [origine, projection] as SegmentTrace : undefined;
        for (const contour of contours) {
          if (prise?.type === 'sommet' && contour === e?.contour) continue;
          contour.forEach((a, i) => {
            const b = contour[(i + 1) % contour.length];
            if (suit(a) || suit(b)) return;
            const q = droite ? croisement(droite, a, b) : projete(position, a, b);
            if (q && distance(q, position) < d && !nul(q)) { d = distance(q, position); point = q; aimante = true; }
          });
        }
      }
    }
    const sourceDuGuide = reference ? 'référence choisie' : mode === 'couper' && precedent ? 'premier mur cliqué' : precedent ? 'dernier segment' : direction ? 'premier mur du bâtiment choisi' : 'tracez un segment ou Alt + clic';
    chercher('[data-guide]').textContent = nomsGuides[g] + (besoin ? ' · ' + sourceDuGuide : '') + (aimantsDuDedans?.length || touches.has('a') ? ' · Aimant' : '');
    bouton('diagonale').setAttribute('aria-pressed', String(diagonaleArmee));
    actif = point;
    return { ancre, point, compatible };
  }
  function segmentAcces(contour: Point[], cote: number, x: number, demi: number): SegmentTrace {
    const a = contour[cote], b = contour[(cote + 1) % contour.length];
    const centreMur = milieu(a, b), longueur = distance(a, b) * repere.metresPerTile;
    const position = (u: number) => ({
      x: centreMur.x + (a.x - b.x) * u / longueur,
      y: centreMur.y + (a.y - b.y) * u / longueur,
    });
    return [position(x - demi), position(x + demi)];
  }
  const estOuverture = (a: Ajout): a is Ouverture => a.type === 'porteDeFacade' || a.type === 'portail' || a.type === 'fenetre';
  const estEnseigne = (a: Ajout): a is Enseigne => a.type === 'enseignePeinte' || a.type === 'enseigneSuspendue';
  const demiOuverture = (a: Ouverture) => (a.type === 'fenetre' ? a.w : a.largeurM) / 2;
  const niveauDe = (a: Habillage, maison: Maison) =>
    'y' in a ? Math.max(0, Math.min(maison.floors - 1, Math.floor(a.y / maison.story))) : 0;
  const auNiveau = (a: Ajout, maison: Maison): a is Ouverture & { cote: number } =>
    estOuverture(a) && a.cote !== undefined && niveauDe(a, maison) === niveauActif();
  function reglerFacade(e: Emprise, maison: Maison, cote: number, longueur: number, ajouts: Ajout[]) {
    const etroite = longueur <= 4.5;
    const actuel = e.cotesAveugles?.includes(cote) ? 'mur aveugle'
      : e.devantsLibres?.etroite.includes(cote) ? 'devanture étroite'
      : e.devantsLibres?.baie.includes(cote) ? e.sansAuvent?.includes(cote) ? 'baie sans auvent' : 'baie avec auvent'
      : 'façade normale';
    const suspendue = ajouts.some((a) => a.type === 'porteDeFacade' || a.type === 'portail');
    const info = 'Mur ' + (cote + 1) + ' · ' + actuel + (suspendue ? ' · devanture désactivée par l’accès. ' : '. ');
    const aveugle = facade.value === 'aveugle', devanture = facade.value === 'devanture';
    if (aveugle && ajouts.length) return { info, erreur: 'Retirez les ajouts de ce mur avant de le rendre aveugle.' };
    if (devanture) {
      if (ajouts.some((a) => estOuverture(a) || a.type === 'partiesDuChantier'))
        return { info, erreur: 'Une ouverture ou un chantier occupe déjà ce mur.' };
      if (maison.sansFenetres || maison.aile || maison.gabarit || (!maison.ossatureBois
          && (maison.floors < 2 || !['marchand', 'artisan', 'place'].includes(maison.genre))))
        return { info, erreur: 'Ce modèle ne permet pas de devanture.' };
      if (longueur < 1.53) return { info, erreur: 'Mur trop court pour une devanture.' };
    }
    const suite = { ...e };
    const regler = (rangs: number[] = [], activer: boolean) => {
      const autres = rangs.filter((i) => i !== cote);
      if (activer) autres.push(cote);
      return autres;
    };
    suite.cotesAveugles = regler(e.cotesAveugles, aveugle);
    suite.sansAuvent = regler(e.sansAuvent, devanture && !etroite && entree('sans-auvent').checked);
    suite.devantsLibres = {
      etroite: regler(e.devantsLibres?.etroite, devanture && etroite),
      baie: regler(e.devantsLibres?.baie, devanture && !etroite),
    };
    if (!suite.cotesAveugles.length) delete suite.cotesAveugles;
    if (!suite.sansAuvent.length) delete suite.sansAuvent;
    if (!suite.devantsLibres.etroite.length && !suite.devantsLibres.baie.length) delete suite.devantsLibres;
    return { info, suite };
  }
  function murProche(e: Emprise, point: Point, contour = e.contour) {
    let cote = -1, limite = (12 / taille()) ** 2;
    contour.forEach((a, i, mur) => {
      const d = carreDeLaDistanceAuSegment(point, a, mur[(i + 1) % mur.length]);
      if (d < limite) { limite = d; cote = i; }
    });
    return cote;
  }
  function abscisseMur(point: Point, a: Point, b: Point) {
    const m = milieu(a, b);
    return ((point.x - m.x) * (a.x - b.x) + (point.y - m.y) * (a.y - b.y)) * repere.metresPerTile / distance(a, b);
  }
  function murDuNiveau(e: Emprise, maison: Maison, cote: number, etage: number) {
    const contour = maison.retraitsDeNiveau?.length
      ? contourDuNiveau(e.contour, maison.retraitsDeNiveau, etage, repere.metresPerTile) : e.contour;
    const a = contour[cote], b = contour[(cote + 1) % contour.length];
    const retrait = maison.retraitsDeNiveau?.find((r) => r.niveau === etage && r.cote === cote)?.retraitM ?? 0;
    return { a, b, retrait, longueur: distance(a, b) * repere.metresPerTile };
  }
  function verifierEnseigne(e: Emprise, maison: Maison, cote: number, a: Enseigne) {
    const { bas, haut, demi, decalage = 0 } = encombrementDHabillage(a, maison);
    const pied = Math.min(bas, a.y), sommet = a.type === 'enseigneSuspendue' ? Math.max(haut, a.y + a.h) : haut;
    if (pied < 0 || sommet > maison.h) return 'L’enseigne et son attache doivent tenir entre le sol et la rive.';
    const origine = murDuNiveau(e, maison, cote, niveauDe(a, maison));
    for (let i = 0; i < maison.floors; i++) {
      if (sommet <= i * maison.story || (i < maison.floors - 1 && pied >= (i + 1) * maison.story)) continue;
      const mur = murDuNiveau(e, maison, cote, i);
      if (mur.retrait !== origine.retrait) return 'L’enseigne ne peut pas chevaucher deux niveaux décalés sur ce mur.';
      const x = a.x + decalage + abscisseMur(milieu(origine.a, origine.b), mur.a, mur.b);
      if (Math.abs(x) + demi > mur.longueur / 2) return 'L’enseigne ou son attache dépasse le bord du mur.';
    }
  }
  function verifierEncadrements(e: Emprise, maison: Maison, etage: number, contour: Point[]) {
    for (const a of e.ajouts ?? []) {
      if (a.cote === undefined || !estHabillageDeMur(a)) continue;
      if (estEnseigne(a)) {
        const erreur = verifierEnseigne(e, maison, a.cote, a);
        if (erreur) throw new Error(erreur);
        continue;
      }
      if (niveauDe(a, maison) !== etage) continue;
      const longueur = distance(contour[a.cote], contour[(a.cote + 1) % contour.length]) * repere.metresPerTile;
      if (Math.abs(a.x) + encombrementDHabillage(a, maison).demi > longueur / 2)
        throw new Error('Une ouverture, son encadrement ou ses volets dépasseraient le mur ' + (a.cote + 1) + '.');
    }
  }
  function decalerMur(e: Emprise, maison: Maison, cote: number, etage: number) {
    const champ = entree('decalage'), retraitM = champ.valueAsNumber;
    if (!champ.validity.valid || !Number.isFinite(retraitM)) throw new Error('Indiquez un décalage en mètres.');
    if (!Number.isInteger(etage) || etage < 0 || etage >= maison.floors - 1)
      throw new Error('Choisissez un niveau sous le dernier étage.');
    const retraits = maison.retraitsDeNiveau ?? [];
    const cible = (r: typeof retraits[number]) => r.niveau === etage && r.cote === cote;
    const actuel = retraits.find(cible)?.retraitM ?? 0;
    const retraitsDeNiveau = retraits.filter((r) => !cible(r));
    if (retraitM !== 0) retraitsDeNiveau.push({ niveau: etage, cote, retraitM });
    const batisseur = { ...maison };
    if (retraitsDeNiveau.length) batisseur.retraitsDeNiveau = retraitsDeNiveau;
    else delete batisseur.retraitsDeNiveau;
    const apercu = contourDuNiveau(e.contour, batisseur.retraitsDeNiveau, etage, repere.metresPerTile);
    verifierEncadrements(e, batisseur, etage, apercu);
    const info = 'Mur ' + (cote + 1) + ' · décalage actuel ' + actuel.toLocaleString('fr-FR') + ' m. ';
    return { suite: { ...e, batisseur }, apercu, info };
  }
  function facadeAuPoint(e: Emprise, point: Point, contour = contourActif(e)): { segment?: SegmentTrace; suite?: Emprise; erreur?: string; info?: string; apercu?: Point[] } {
    const maison = e.batisseur;
    if (maison?.type !== 'maisonMarchande') return { erreur: 'Sélectionnez une maison marchande.' };
    const ajouts = e.ajouts ?? [];
    if (mode === 'retrait') {
      let limite = (12 / taille()) ** 2;
      let segment: SegmentTrace | undefined, index = -1;
      ajouts.forEach((a, i) => {
        if (!auNiveau(a, maison)) return;
        const s = segmentAcces(contour, a.cote, a.x, demiOuverture(a));
        const d = carreDeLaDistanceAuSegment(point, ...s);
        if (d < limite) { limite = d; segment = s; index = i; }
      });
      if (!segment) return { erreur: 'Cliquez plus près d’une ouverture de ce niveau.' };
      const suite: Emprise = { ...e, ajouts: ajouts.filter((_, i) => i !== index) };
      const retire = ajouts[index];
      if ((retire.type === 'porteDeFacade' || retire.type === 'portail') && retire.cote !== undefined
          && (e.devantsLibres?.etroite.includes(retire.cote) || e.devantsLibres?.baie.includes(retire.cote))
          && suite.ajouts?.some((p) => p.cote === retire.cote && p.type === 'fenetre')
          && !suite.ajouts.some((p) => p.cote === retire.cote && (p.type === 'porteDeFacade' || p.type === 'portail')))
        return { segment, erreur: 'Passez ce mur en façade normale pour éviter de réactiver la devanture sur une fenêtre.' };
      if (!suite.ajouts?.length) delete suite.ajouts;
      return { segment, suite };
    }
    const cote = murProche(e, point, contour);
    if (cote < 0) return { erreur: 'Cliquez plus près d’un mur du bâtiment choisi.' };
    const a = contour[cote], b = contour[(cote + 1) % contour.length];
    const etage = niveauActif();
    if (mode === 'decaler') {
      try {
        const proposition = decalerMur(e, maison, cote, etage);
        const { apercu } = proposition;
        return { segment: [apercu[cote], apercu[(cote + 1) % apercu.length]], ...proposition };
      } catch (erreur) {
        return { segment: [a, b], erreur: erreur instanceof Error ? erreur.message : String(erreur) };
      }
    }
    const longueur = distance(a, b) * repere.metresPerTile, surMur = ajouts.filter((p) => p.cote === cote);
    if (mode === 'facade') return { segment: [a, b], ...reglerFacade(e, maison, cote, longueur, surMur) };
    const x = abscisseMur(point, a, b);
    const teinte = '#70472f';
    let ajout: Ouverture | Enseigne;
    if (mode === 'enseigne') {
      if (['largeur', 'hauteur', 'y', 'z'].some((cle) => !entree(cle + '-enseigne').validity.valid))
        return { segment: [a, b], erreur: 'Indiquez des dimensions positives et des distances au sol et au mur positives ou nulles.' };
      const w = entree('largeur-enseigne').valueAsNumber, h = entree('hauteur-enseigne').valueAsNumber;
      const y = etage * maison.story + entree('y-enseigne').valueAsNumber, z = entree('z-enseigne').valueAsNumber;
      if (typeEnseigne.value === 'enseignePeinte') {
        const texte = entree('texte-enseigne').value.trim();
        if (!texte) return { segment: [a, b], erreur: 'Indiquez l’inscription de l’enseigne peinte.' };
        if ((maison.aile || maison.gabarit) && !maison.retraitsDeNiveau?.length)
          return { segment: [a, b], erreur: 'Sur cette annexe, choisissez une enseigne suspendue.' };
        ajout = { type: 'enseignePeinte', cote, x, y, z, w, h, texte, couleur: entree('couleur-enseigne').value };
      } else {
        const image = imageEnseigne.value, montage = montageEnseigne.value;
        const erreur = erreurIllustration(image);
        if (erreur) return { segment: [a, b], erreur };
        ajout = { type: 'enseigneSuspendue', cote, x, y, z, w, h, image };
        if (montage === 'applique' || montage === 'potence') ajout.montage = montage;
      }
    } else if (mode === 'fenetre') {
      if (['largeur-fenetre', 'hauteur-fenetre', 'allege'].some((cle) => !entree(cle).validity.valid))
        return { erreur: 'Vérifiez les dimensions de la fenêtre et son allège.' };
      const h = entree('hauteur-fenetre').valueAsNumber, w = entree('largeur-fenetre').valueAsNumber;
      const y = etage * maison.story + entree('allege').valueAsNumber + h / 2;
      const vitrail = vitrailNeuf.value as keyof typeof MODELES_DE_VITRAIL | '';
      if (vitrail === 'lancette' && h <= w) return { erreur: 'Une lancette est plus haute que large.' };
      ajout = { type: 'fenetre', cote, x, y, z: 0.06, w, h, graine: e.graine, couleur: '#674633',
        ...(vitrail ? { vitrail } : { ...(voletsNeufs.value && { volets: voletsNeufs.value as VoletsDeFenetre }), cintree: entree('cintree').checked }) };
    } else {
      const acces = mode === 'porte' ? 'porte' : 'portail';
      const largeur = entree('largeur-' + acces), hauteur = entree('hauteur-' + acces);
      if (!largeur.validity.valid || !hauteur.validity.valid)
        return { erreur: 'Indiquez une largeur et une hauteur positives.' };
      if (acces === 'porte') {
        const modele = modelePorte.value as Extract<Ajout, { type: 'porteDeFacade' }>['modele'];
        if (modele === 'cintree' && hauteur.valueAsNumber <= largeur.valueAsNumber / 2) return { erreur: 'La hauteur totale de la porte doit dépasser la moitié de sa largeur.' };
        ajout = { type: 'porteDeFacade', modele, cote, x, z: 0.1, largeurM: largeur.valueAsNumber, hauteurM: hauteur.valueAsNumber, couleur: maison.pierre, teinte };
      } else {
        ajout = { type: 'portail', cote, x, largeurM: largeur.valueAsNumber, hauteurM: hauteur.valueAsNumber, treuil: entree('treuil').checked, teinte, modele: modelePortail.value as Extract<Ajout, { type: 'portail' }>['modele'] };
      }
    }
    const { bas, haut, demi, decalage = 0 } = encombrementDHabillage(ajout, maison);
    const segment = segmentAcces(contour, cote, x + decalage, estEnseigne(ajout) ? demi : demiOuverture(ajout));
    if (e.cotesAveugles?.includes(cote)) return { segment, erreur: 'Ce mur est aveugle.' };
    if (estEnseigne(ajout)) {
      if (niveauDe(ajout, maison) !== etage) return { segment, erreur: 'Choisissez le niveau du point de fixation.' };
      const erreur = verifierEnseigne(e, maison, cote, ajout);
      if (erreur) return { segment, erreur };
    } else if (ajout.type === 'fenetre') {
      if (ajout.cintree && ajout.h <= ajout.w / 2) return { segment, erreur: 'La hauteur du cintre doit dépasser la demi-largeur.' };
      const plafond = etage === maison.floors - 1 ? maison.h : (etage + 1) * maison.story;
      if (bas < etage * maison.story || haut > plafond) return { segment, erreur: 'La fenêtre et son appui doivent tenir dans le niveau.' };
      if (Math.abs(x) + demi > longueur / 2) return { segment, erreur: 'La fenêtre, ses volets ou son appui dépassent le mur.' };
      if ((e.devantsLibres?.etroite.includes(cote) || e.devantsLibres?.baie.includes(cote))
          && !surMur.some((p) => p.type === 'porteDeFacade' || p.type === 'portail'))
        return { segment, erreur: 'Passez d’abord ce mur en façade normale.' };
    } else if (ajout.type === 'porteDeFacade' && haut > (maison.floors === 1 ? maison.h : maison.story))
      return { segment, erreur: 'La porte et son encadrement doivent tenir sous le plafond du rez-de-chaussée.' };
    else if (Math.abs(x) + demi > longueur / 2 || haut > maison.h)
      return { segment, erreur: 'Le cadre de l’accès dépasse le bord ou le haut du mur.' };
    if (surMur.some((p) => {
      if (!estHabillageDeMur(p)) return false;
      const autre = encombrementDHabillage(p, maison);
      if (bas >= autre.haut || haut <= autre.bas) return false;
      const mur = murDuNiveau(e, maison, cote, niveauDe(p, maison));
      const centre = p.x + (autre.decalage ?? 0) + abscisseMur(milieu(mur.a, mur.b), a, b);
      return Math.abs(x + decalage - centre) < demi + autre.demi;
    })) return { segment, erreur: 'Une enseigne, une ouverture, son appui ou ses volets occupent déjà cet emplacement.' };
    const suite = { ...e, ajouts: [...ajouts, ajout] };
    try { verifierLargeurDesPortes(suite, repere); } catch { return { segment, erreur: 'L’accès dépasse le bord du mur.' }; }
    return { segment, suite };
  }
  function dessiner() {
    const { ancre, point } = construction();
    const e = selection();
    const formes: string[] = [];
    function ligne(a: Point, b: Point, classe: string, mesurer = false) {
      const u = ecran(a), v = ecran(b), m = milieu(u, v);
      formes.push(`<line x1="${u.x}" y1="${u.y}" x2="${v.x}" y2="${v.y}" class="${classe}"/>`);
      if (mesurer && (distance(u, v) > 54 || classe === 'ae-guide')) formes.push(`<text x="${m.x}" y="${m.y - 9}">${metres(a, b)}</text>`);
    }
    function poignee(p: Point, classe: string, r = 5) {
      const { x, y } = ecran(p);
      formes.push(`<circle class="${classe}" cx="${x}" cy="${y}" r="${r}"/>`);
    }
    /** Les côtés de `contour`, ses sommets et, hors d'un glisser, les milieux qui le divisent. */
    function poignees(contour: Point[], tire: boolean) {
      contour.forEach((p, i) => {
        const suivant = contour[(i + 1) % contour.length];
        ligne(p, suivant, 'ae-trait', true);
        if (!tire && distance(p, suivant) * taille() > 38) poignee(milieu(p, suivant), 'ae-inserer', 3.5);
        poignee(p, rang === i ? 'ae-focus' : 'ae-point');
      });
    }
    if (dedans()) {
      formes.push(...interieur.dessiner(ecran));
      if (mode === 'choisir') interieur.poignees().forEach((p) => poignee(p, 'ae-point'));
      const vise = mode === 'ouverture' && point && interieur.murVise(point);
      if (vise) {
        ligne(vise.a, vise.b, 'ae-pose');
        poignee(vise.point, 'ae-focus', 7);
      }
      if (mode === 'meuble' && point) formes.push(`<polygon points="${chemin(interieur.meubleVise(point).map(ecran))}" class="ae-meuble ae-ouverte"/>`);
    } else if (estDuTerrain(mode)) {
      const choisi = traceChoisi(mode)?.trace;
      for (const { trace: c, libelle } of tracesDe(etat, mode)) {
        const contour = c === choisi && prise?.type === 'terrain' ? prise.contour.map((p, i, { length }) => (point && i === rang % length ? point : p)) : c.contour;
        formes.push(`<polygon points="${chemin(contour.map(ecran))}" class="${c === choisi ? 'ae-choisi' : 'ae-courbe'}"/>`);
        const { x, y } = ecran(contour[0]);
        formes.push(`<text x="${x}" y="${y - 9}">${esc(libelle)}</text>`);
        if (c === choisi) poignees(contour, prise?.type === 'terrain');
      }
    } else if (e && mode !== 'murs' && mode !== 'caler') {
      const contour = prise?.type === 'sommet' ? [...prise.contour] : contourActif(e);
      if (prise?.type === 'sommet' && point) contour[prise.rang] = point;
      formes.push(`<polygon points="${chemin(contour.map(ecran))}" class="ae-choisi"/>`);
      if (entree('toits').checked && prise?.type !== 'sommet' && !pans.length) for (const [a, b] of toit(e)) ligne(a, b, 'ae-toit');
      if (mode === 'tourelle' && entree('toits').checked) tourelles(e).forEach((t, i) => {
        const centreTour = ecran(t), rayon = t.radiusM * taille() / repere.metresPerTile;
        if (i === Number(tours.value)) formes.push(`<path class="ae-tour-active" d="${planTourelle(centreTour, rayon, coiffeChoisie())}"/>`);
        formes.push(`<text x="${centreTour.x}" y="${centreTour.y + 4}">${i + 1}</text>`);
      });
      if ((mode === 'vis' || mode === 'choisir') && prise?.type !== 'sommet' && e.batisseur?.type === 'maisonMarchande') {
        const vis = e.batisseur.visExterieure;
        if (vis && !points.length) {
          if (!tracesVis.has(e)) {
            try { tracesVis.set(e, trajetDeVis(e, repere)); }
            catch (erreur) { tracesVis.set(e, []); signaler(erreur); }
          }
          const trace = tracesVis.get(e)!;
          if (trace.length) {
            formes.push(`<polyline class="ae-trace-vis" points="${chemin(trace.map(ecran))}"/>`);
            poignee(trace[0], 'ae-focus', 6);
            if (mode === 'vis') {
              const debut = ecran(trace[0]), fin = ecran(trace[trace.length - 2]);
              formes.push(`<text x="${debut.x}" y="${debut.y - 12}">Départ</text><text x="${fin.x}" y="${fin.y - 12}">Étage ${vis.niveau}</text>`);
            }
          }
        }
        if (mode === 'vis') {
          const cote = points.length ? murProche(e, points[0]) : point ? murProche(e, point) : -1;
          const pan = cote >= 0 ? cote : vis?.cote;
          if (pan !== undefined) ligne(contour[pan], contour[(pan + 1) % contour.length], e.cotesAveugles?.includes(pan) ? 'ae-refus' : 'ae-pose');
          poignee(centreDeVis(e), 'ae-inserer', 4);
        }
      }
      if (modeFacade() && e.batisseur?.type === 'maisonMarchande') {
        const survol = point && facadeAuPoint(e, point, contour);
        const trace = survol?.apercu ?? contour;
        if (survol?.apercu) trace.forEach((p, i) => ligne(p, trace[(i + 1) % trace.length], 'ae-trait', true));
        for (const a of e.ajouts ?? []) {
          if (auNiveau(a, e.batisseur))
            ligne(...segmentAcces(trace, a.cote, a.x, demiOuverture(a)), a.type === 'fenetre' ? 'ae-fenetre' : 'ae-seuil');
          else if (estEnseigne(a) && a.cote !== undefined && niveauDe(a, e.batisseur) === niveauActif()) {
            const { demi, decalage = 0 } = encombrementDHabillage(a, e.batisseur);
            ligne(...segmentAcces(trace, a.cote, a.x + decalage, demi), 'ae-pose');
          }
        }
        if (survol) {
          const { segment, erreur, info } = survol;
          if (segment) ligne(...segment, erreur || mode === 'retrait' ? 'ae-refus' : 'ae-pose', !survol.apercu);
          message(segment ? (info ?? '') + (erreur ?? (info ? 'Cliquez pour appliquer le réglage choisi.' : consignes[mode])) : consignes[mode], !!segment && !!erreur);
        }
      }
      if (mode === 'choisir') poignees(contour, prise?.type === 'sommet');
    }
    if (reference) ligne(reference[0], reference[1], 'ae-reference');
    for (const pan of pans) formes.push(`<polygon points="${chemin(pan.map(ecran))}" class="ae-pan"/>`);
    points.forEach((p, i) => {
      if (i) ligne(points[i - 1], p, 'ae-trait', true);
      poignee(p, p.t ? 'ae-haut' : 'ae-point', i || estUnAxe(mode) ? 4 : 7);
      if (mode === 'pans') {
        const { x, y } = ecran(p);
        formes.push(`<text x="${x}" y="${y + 18}">${p.t ? 'Faîte' : 'Égout'}</text>`);
      }
    });
    const angle = dernierAngle();
    if (angle) {
      ligne(points[points.length - 1], angle, 'ae-fermeture');
      ligne(angle, points[0], 'ae-fermeture');
      poignee(angle, 'ae-inserer');
    }
    if (point && (prise?.type === 'sommet' || prise?.type === 'dedans' || prise?.type === 'terrain' || (mode !== 'choisir' && mode !== 'caler'))) {
      if (ancre && mode === 'tourelle') {
        const u = ecran(ancre), rayon = distance(ancre, point) * taille();
        formes.push(`<path class="ae-tour-active" d="${planTourelle(u, rayon, coiffeChoisie())}"/>`);
        formes.push(`<text x="${u.x}" y="${u.y - 1.2 * rayon - 10}">Rayon ${metres(ancre, point)}</text>`);
        ligne(ancre, point, 'ae-guide');
      } else if (ancre) ligne(ancre, point, 'ae-guide', mode !== 'vis');
      if (auRectangle() && points.length === 2) {
        let coin: Point | undefined;
        try { coin = completerParallelogramme(points[0], points[1], point); } catch { /* rectangle plat : pas d'aperçu */ }
        if (coin) {
          ligne(point, coin, 'ae-fermeture', true);
          ligne(coin, points[0], 'ae-fermeture');
        }
      } else if (points.length > 1 && !estUnAxe(mode)) ligne(points[0], point, 'ae-fermeture');
      poignee(point, aimante ? 'ae-focus' : 'ae-cible', aimante ? 7 : 4);
    }
    dessin.innerHTML = formes.join('');
  }
  function cadrer() {
    const debut = versPlan({ x: 0, y: 0 });
    svg.setAttribute('viewBox', [debut.x, debut.y, largeur, Math.max(1, plan.clientHeight) / taille()].join(' '));
    const unite = 10 ** Math.floor(Math.log10(95 * repere.metresPerTile / taille()));
    const pas = [5, 2, 1].find((f) => f * unite * taille() / repere.metresPerTile <= 95) ?? 1;
    const regle = chercher('.ae-regle');
    regle.textContent = (pas * unite).toLocaleString('fr-FR') + ' m';
    regle.style.width = pas * unite * taille() / repere.metresPerTile + 'px';
    dessiner();
  }
  function zoom(k: number, position: Point = { x: plan.clientWidth / 2, y: plan.clientHeight / 2 }) {
    const p = versPlan(position);
    largeur = Math.max(fond.largeur / 400, Math.min(fond.largeur * 100, largeur * k));
    const q = versPlan(position);
    centre = { x: centre.x + p.x - q.x, y: centre.y + p.y - q.y };
    cadrer();
  }
  function sauverVue() {
    try { stockageWeb('sessionStorage')?.setItem(cleVue, JSON.stringify({ ...centre, largeur })); } catch { /* Stockage local indisponible. */ }
  }
  function menu() {
    const e = selection();
    choix.value = e?.id ?? '';
    const maison = e?.batisseur?.type === 'maisonMarchande' ? e.batisseur : undefined;
    const cloture = e?.batisseur?.type === 'cloture' ? e.batisseur : undefined;
    bouton('toiture').disabled = !!cloture;
    bouton('supprimer').textContent = cloture ? 'Supprimer la clôture' : 'Supprimer le bâtiment';
    const figee = !e || mode !== 'choisir' || !!prise;
    montrerLeFormulaire(e, figee);
    interieur.montrer(e, figee);
    panneauAcces.hidden = !maison;
    chercher('[data-portail-cour]').hidden = cloture?.nature !== 'pilierDeCloture';
    bouton('poser-cour').disabled = figee || oppose.disabled;
    bouton('retirer-cour').disabled = figee || !cloture?.portailVers;
    for (const panneau of [...GENRES, 'porte', 'portail', 'fenetre', 'enseigne', 'facade', 'decaler']) chercher('[data-options-' + panneau + ']').hidden = mode !== panneau;
    chercher('[data-etage]').hidden = !choisirNiveau();
    if (maison && niveau.options.length !== maison.floors)
      niveau.innerHTML = Array.from({ length: maison.floors }, (_, i) => '<option value="' + i + '">' + (i ? 'Étage ' + i : 'Rez-de-chaussée') + '</option>').join('');
    if (maison) {
      const dernier = niveau.options[maison.floors - 1];
      dernier.disabled = mode === 'decaler';
      if (dernier.disabled && dernier.selected) niveau.selectedIndex = 0;
    }
    const perimetre = e?.contour.reduce((s, p, i, mur) => s + distance(p, mur[(i + 1) % mur.length]) * repere.metresPerTile, 0);
    const description = cloture ? `${cloture.nature} · hauteur ${cloture.h.toLocaleString('fr-FR')} m`
      : `${e?.contour.length} murs`;
    chercher('[data-mesures]').textContent = e ? `${description} · ${perimetre?.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m de périmètre` : 'Aucune emprise sélectionnée';
    for (const b of cadre.querySelectorAll<HTMLButtonElement>('[data-outil]')) {
      b.setAttribute('aria-pressed', String(mode === b.dataset.outil));
      b.disabled = estDInterieur(b.dataset.outil!) ? !interieur.actif() : b.dataset.outil === 'porte' ? !maison || !!(maison.ossatureBois || maison.aile || maison.gabarit)
        : b.dataset.outil === 'fenetre' ? !maison || !!(maison.sansFenetres || maison.aile || maison.gabarit)
        : b.dataset.outil === 'retrait' ? !maison || !e?.ajouts?.some(estOuverture)
        : b.dataset.outil === 'decaler' ? !maison || maison.floors < 2 || !!maison.visExterieure
        : b.dataset.outil === 'enseigne' || b.dataset.outil === 'tourelle' || b.dataset.outil === 'portail' || b.dataset.outil === 'facade' ? !maison
        : !maison && ['couper', 'pignon', 'croupes', 'pans', 'vis'].includes(b.dataset.outil!);
    }
    panneauTour.hidden = mode !== 'tourelle';
    activerImage();
    panneauVis.hidden = mode !== 'vis';
    if (mode === 'vis') {
      chercher('[data-editer-vis]').hidden = !maison?.visExterieure || !!points.length;
      chercher('[data-aide-vis]').textContent = points.length
        ? 'Cliquez dans la direction du départ depuis le centre. La largeur fixe le décalage au mur. Retour arrière pour reprendre le palier.'
        : maison?.visExterieure ? 'Appliquez les réglages ou cliquez sur un mur pour retracer la vis.' : consignes.vis;
    }
    tours.disabled = !!points.length;
    chercher('[data-editer-tour]').hidden = Number(tours.value) < 0 || !!points.length;
    bouton('annuler').disabled = !avant.length && !points.length && !pans.length;
    bouton('retablir').disabled = !reprises.length && (!apres.length || !!points.length || !!pans.length);
    const tenu = estDuTerrain(mode) ? traceChoisi(mode)?.trace : mode === 'choisir' ? e : undefined;
    bouton('sommet').disabled = !tenu || rang < 0 || tenu.contour.length < 4;
    for (const genre of GENRES) bouton('regler-' + genre).disabled = bouton('retirer-' + genre).disabled = !traceChoisi(genre) || !!points.length;
    bouton('supprimer').disabled = !e || mode !== 'choisir';
    bouton('vers-secteur').disabled = !e || mode !== 'choisir' || !!prise || !etat.secteurOuvert
      || !!etat.secteurs.find((secteur) => secteur.id === etat.secteurOuvert)?.emprises.includes(e);
    bouton('centrer').disabled = !e;
    bouton('valider').disabled = mode !== 'pans' || !!points.length || !pans.length;
    bouton('valider').textContent = pans.length ? `Valider le toit (${pans.length} pan${pans.length > 1 ? 's' : ''})` : 'Valider le toit';
    bouton('fermer').disabled = points.length < pointsAuMoins();
    bouton('fermer').textContent = mode === 'pans' ? 'Fermer le pan' : mode === 'volee' ? 'Terminer l’escalier' : mode === 'couloir' ? 'Terminer le couloir' : mode === 'vide' ? 'Fermer le trou' : mode === 'piece' ? 'Fermer la pièce' : estDuTerrain(mode) ? `Fermer ${volets[mode].nom}` : 'Fermer les murs';
    bouton('stop').disabled = mode === 'choisir' && !prise;
    bouton('diagonale').disabled = mode === 'caler' || !!prise;
    chercher('[data-pente-egale]').hidden = !maison;
    for (const b of ['egale-pignon', 'egale-croupes']) bouton(b).disabled = figee;
    bouton('auto').hidden = !(e?.batisseur?.type === 'maisonMarchande' && e.batisseur.toit);
    bouton('rectangle').hidden = mode !== 'murs' || points.length < 3;
    bouton('rectangle').textContent = points.length === 3 ? 'Compléter le 4ᵉ angle · B' : 'Fermer à angle droit · B';
    bouton('oublier').hidden = !reference;
    const voir = bouton('voir');
    const raison = !emprisesDe(etat).length ? 'Tracez une emprise pour ouvrir l’aperçu 3D.'
      : points.length || pans.length ? 'Terminez le tracé en cours pour ouvrir l’aperçu 3D.' : '';
    voir.disabled = !!raison;
    voir.title = raison;
    if (raison) voir.setAttribute('aria-description', raison);
    else voir.removeAttribute('aria-description');
    plan.dataset.mode = mode;
    message(mode === 'choisir' && !emprisesDe(etat).length ? raison
      : mode === 'vis' && points.length ? 'Cliquez dans la direction du départ de la vis.'
      : mode === 'rectangle' && points.length === 1 ? 'Cliquez le deuxième angle de la façade. Maintenez P pour suivre la référence ou le premier mur du bâtiment choisi.'
      : mode === 'rectangle' && points.length === 2 ? 'Cliquez la profondeur, d’équerre sur la façade : le rectangle se ferme.'
      : mode === 'tourelle' && points.length ? 'Cliquez sur le bord du fût. Rayon minimal de 0,50 m. Retour arrière pour reprendre le centre.'
      : mode === 'tourelle' && Number(tours.value) >= 0 ? 'Modifiez la coiffe ou les hauteurs puis cliquez sur Appliquer. Pour retracer, cliquez sur le nouveau centre puis sur le bord.'
      : mode === 'choisir' && dedans() ? 'Cliquez une pièce, une porte, un escalier ou un meuble pour l’ouvrir, puis tirez ses points. Fermez le volet « Intérieur » pour revenir aux murs.'
      : bouton('rectangle').hidden ? consignes[mode]
      : points.length === 3 ? 'B pour compléter le parallélogramme et fermer les murs.'
      : 'B pour ajouter le dernier angle droit. Entrée pour fermer directement.');
    dessiner();
  }
  function chargerPortail() {
    const e = selection(), pilier = pilierDe(e);
    if (!e || !pilier) return;
    const lien = pilier.portailVers;
    const candidats = emprisesDe(etat).filter((autre) => peutRelier(e, autre));
    oppose.replaceChildren(...candidats.map((p) => new Option(p.label || p.id, p.id)));
    if (lien) oppose.value = lien.pilier;
    oppose.disabled = !candidats.length;
    if (!candidats.length) oppose.add(new Option('Aucun autre pilier disponible', ''));
    hauteurCour.value = lien ? String(lien.hauteurM) : hauteurCour.defaultValue;
    teinteCour.value = lien?.teinte ?? teinteCour.defaultValue;
    grilleCour.value = lien?.grille ?? '';
    entree('ouvert-cour').checked = !!lien?.ouverteAuDepart;
    pavesRue.valueAsNumber = lien?.parvis?.rueM ?? 0;
    pavesCour.valueAsNumber = lien?.parvis?.courM ?? 0;
    bouton('poser-cour').textContent = lien ? 'Appliquer les modifications' : 'Poser le portail';
    bouton('retirer-cour').hidden = !lien;
  }
  const optionsEcrites = new WeakMap<Element, string[]>();
  /** Porte dans `liste` les options `options`, en ne réécrivant que celles qui changent entre le début et la fin communs :
   *  un geste en change une sur 1100. */
  function ecrireLesOptions(liste: Element, options: string[]) {
    const avant = optionsEcrites.get(liste) ?? [];
    optionsEcrites.set(liste, options);
    const communes = Math.min(avant.length, options.length);
    let debut = 0, fin = 0;
    while (debut < communes && avant[debut] === options[debut]) debut++;
    while (fin < communes - debut && avant[avant.length - 1 - fin] === options[options.length - 1 - fin]) fin++;
    for (let i = debut; i < avant.length - fin; i++) liste.children[debut].remove();
    const neuves = options.slice(debut, options.length - fin).join('');
    if (liste.children[debut]) liste.children[debut].insertAdjacentHTML('beforebegin', neuves);
    else liste.insertAdjacentHTML('beforeend', neuves);
  }
  function lister() {
    chargerPortail();
    const ancien = modele.value;
    const cloture = (e: Emprise) => e.batisseur?.type === 'cloture';
    const option = (e: Emprise) => `<option value="${esc(e.id)}">${cloture(e) ? 'Clôture · ' : ''}${esc(e.label || e.id)}</option>`;
    const disponibles = emprisesDe(etat);
    ecrireLesOptions(choix, ['<option value="">Choisir une emprise…</option>', ...disponibles.map(option)]);
    ecrireLesOptions(chercher('#ae-secteurs'), etat.secteurs.map((secteur) => `<option value="${esc(secteur.id)}"></option>`));
    const maisons = disponibles.filter((e) => e.batisseur?.type === 'maisonMarchande' && e.repere);
    ecrireLesOptions(modele, [...maisons, ...disponibles.filter(cloture)].map(option));
    if ([...modele.options].some((o) => o.value === ancien)) modele.value = ancien;
    else if ([...modele.options].some((o) => o.value === etat.selection)) modele.value = etat.selection!;
    const murs = disponibles.filter(cloture).length, batiments = disponibles.length - murs;
    chercher('[data-total]').textContent = `${batiments} bâtiment${batiments > 1 ? 's' : ''}` + (murs ? ` · ${murs} clôture${murs > 1 ? 's' : ''}` : '');
    for (const genre of GENRES) {
      const { liste, neuf } = volets[genre], traces = tracesDe(etat, genre), choisi = liste.value;
      ecrireLesOptions(liste, [`<option value="">${neuf}</option>`, ...traces.map(({ trace, libelle }) => `<option value="${esc(trace.id)}">${esc(libelle)} · ${esc(trace.id)}</option>`)]);
      liste.value = traces.some(({ trace }) => trace.id === choisi) ? choisi : '';
    }
    tracerFond();
  }
  function illustration(nom: string) {
    const image = new Image();
    image.alt = nom;
    image.width = 120;
    image.height = 96;
    image.style.objectFit = 'contain';
    image.src = options.dossierEnseignes + '/' + fichierEnseigneSchema.parse(nom);
    return image;
  }
  const imageAbsente = (nom: string) => 'Illustration introuvable ou illisible dans le dossier des enseignes du relevé : ' + nom;
  function erreurIllustration(nom: string) {
    const resultat = fichierEnseigneSchema.safeParse(nom);
    if (!resultat.success) return resultat.error.issues[0].message;
    if (!options.dossierEnseignes) return;
    const image = miniature.querySelector('img');
    if (!image || image.alt !== nom || !image.complete) return 'Vérification de l’illustration en cours…';
    if (!image.naturalWidth) return imageAbsente(nom);
  }
  function proportionnerLIllustration() {
    const image = miniature.querySelector('img'), largeur = entree('largeur-enseigne').valueAsNumber;
    if (typeEnseigne.value === 'enseigneSuspendue' && image?.naturalWidth && largeur > 0)
      entree('hauteur-enseigne').valueAsNumber = Math.round((1e3 * largeur * image.naturalHeight) / image.naturalWidth) / 1e3;
  }
  function montrerIllustration() {
    miniature.replaceChildren();
    etatEnseigne.textContent = '';
    if (typeEnseigne.value !== 'enseigneSuspendue' || !imageEnseigne.value) return;
    const nom = imageEnseigne.value;
    if (options.dossierEnseignes && fichierEnseigneSchema.safeParse(nom).success) {
      const image = illustration(nom);
      image.hidden = true;
      image.onload = image.onerror = () => {
        if (!miniature.contains(image)) return;
        image.hidden = !image.naturalWidth;
        proportionnerLIllustration();
        etatEnseigne.textContent = erreurIllustration(nom) ?? '';
        if (mode === 'enseigne') dessiner();
      };
      miniature.append(image);
    }
    etatEnseigne.textContent = erreurIllustration(nom) ?? '';
  }
  function afficherTypeEnseigne() {
    montrerIllustration();
    const peinte = typeEnseigne.value === 'enseignePeinte';
    chercher('[data-peinte]').hidden = !peinte;
    chercher('[data-suspendue]').hidden = peinte;
    entree('hauteur-enseigne').readOnly = !peinte;
    chercher('[data-legende-enseigne]').textContent = (peinte ? 'Centre' : 'Bas') + ' au-dessus du sol du niveau (m)';
  }
  function basculer(suite: Outil) {
    if (suite === 'enseigne') {
      afficherTypeEnseigne();
      enseignes.replaceChildren();
      selection()?.ajouts?.forEach((a, i) => {
        if (!estEnseigne(a) || a.cote === undefined) return;
        const libelle = a.type === 'enseignePeinte' ? a.texte : a.image;
        enseignes.add(new Option(`${i + 1} · Mur ${a.cote + 1} · ${libelle}`, String(i)));
      });
      chercher('[data-enseignes-posees]').hidden = !enseignes.length;
    }
    if (suite === 'vis') chargerVis();
    diagonaleArmee = false;
    if (suite === 'tourelle') {
      tours.innerHTML = '<option value="-1">Nouvelle tourelle</option>' + tourelles(selection()).map((t, i) =>
        `<option value="${i}">${i + 1} · ${COIFFES[t.coiffe ?? 'poivriere'].nom} · rayon ${t.radiusM.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m</option>`).join('');
      chargerHauteurs();
    }
    reprises.length = 0;
    plan.classList.remove('ae-glisse');
    points = []; pans = []; prise = undefined; rang = -1; mode = suite;
    menu();
    if (suite === 'tourelle') panneauTour.scrollIntoView({ block: 'nearest' });
    if (suite === 'vis') panneauVis.scrollIntoView({ block: 'nearest' });
  }
  const dessinsDuFormulaire = dessinsDeLaPage(() => { throw new Error('le formulaire d’une emprise ne dessine aucun combattant'); });
  /** Le formulaire montré : l'emprise, ses valeurs hors des ajouts, l'ajout ouvert et leurs éléments. */
  let formulaireMontre: { emprise: Emprise; valeurs: ElementDuFormulaire[]; ouvert?: number; ajout: ElementDuFormulaire[]; dessine?: { rang: number; objet: Ajout } } | undefined;
  const libelles = options.formulaire.libellesDesAjouts(options.catalogue);
  /** Les éléments du formulaire de `e` sous les seules branches `branches`. */
  const elementsDe = (e: Emprise, branches: (offerts: string[]) => string[]): ElementDuFormulaire[] =>
    elementsDuTrace(e.id, options.formulaire.formulaireDEmprise(e, options.catalogue, repere.metresPerTile), branches);
  /** Les valeurs de `e` hors de ses ajouts, et « Ajouter » de la liste des ajouts, qui porte le rang neuf et sa place libre. */
  const elementsDesValeurs = (e: Emprise) =>
    elementsDe(e, (offerts) => [...offerts.filter((b) => b !== 'valeur/ajouts'), 'valeur/ajouts/ajouter']);
  /** Les champs de l'ajout de rang `rang` de `e`, seuls : `dessine` compare des préfixes, et ceux d'un autre rang
   *  (`1` pour `12`) sont écartés. */
  function elementsDeLAjout(e: Emprise, rang: number): ElementDuFormulaire[] {
    const ici = `valeur/ajouts/${rang}`;
    return elementsDe(e, () => [ici + '/']).filter((el) => el.id === ici || el.id.startsWith(ici + '/'));
  }
  /** Le choix de l'escalier calculé, que montre le volet « Intérieur ». */
  const ESCALIER = 'valeur/batisseur/escalier';
  /** Un seul format pour toutes les lignes : `toLocaleString` en construit un par nombre. */
  const auCentieme = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  /** La ligne de l'ajout `a`, de rang `rang` : son type, son côté et sa position. */
  function ligneDAjout(a: Ajout, rang: number, ouvert: boolean): string {
    const nombre = (v: number) => auCentieme.format(v);
    const position = [
      'cote' in a && a.cote !== undefined ? `côté ${a.cote}` : '', 'x' in a ? `x ${nombre(a.x)}` : '', 'y' in a && typeof a.y === 'number' ? `y ${nombre(a.y)}` : '',
    ].filter(Boolean).join(' · ');
    return `<li><button type="button" data-ajout="${rang}" aria-pressed="${ouvert}">${esc(libelles.get(a.type) ?? a.type)}${position ? ' · ' + esc(position) : ''}</button></li>`;
  }
  function dessinerLAjout(e: Emprise, ouvert: number | undefined) {
    const ajout = ouvert === undefined ? [] : elementsDeLAjout(e, ouvert);
    ajoutDuFormulaire.innerHTML = dessinerLesElements(ajout, dessinsDuFormulaire);
    return ajout;
  }
  /** Le formulaire de l'emprise `e` (`formulaireDEmprise`), en trois parts : ses valeurs hors des ajouts, une ligne par
   *  ajout, et les champs du seul ajout ouvert. Une part ne se redessine que si ce qu'elle montre a changé ; figé, son
   *  `fieldset` est désactivé, sans le redessiner. */
  function montrerLeFormulaire(e: Emprise | undefined, figee: boolean) {
    conteneurDuFormulaire.disabled = choixDeLEscalier.disabled = figee;
    const avant = formulaireMontre;
    if (avant?.emprise === e) return;
    if (!e) {
      formulaireMontre = undefined;
      for (const part of [valeursDuFormulaire, choixDeLEscalier, listeDesAjouts, ajoutDuFormulaire]) part.replaceChildren();
      return;
    }
    const meme = avant?.emprise.id === e.id ? avant : undefined;
    const ajouts = e.ajouts ?? [];
    const ouvert = meme?.ouvert !== undefined && meme.ouvert < ajouts.length ? meme.ouvert : undefined;
    const valeursChangees = !meme || Object.keys({ ...meme.emprise, ...e }).some((cle) => meme.emprise[cle as keyof Emprise] !== e[cle as keyof Emprise]);
    let valeurs = meme?.valeurs ?? [];
    if (valeursChangees) {
      valeurs = elementsDesValeurs(e);
      const deLEscalier = (el: ElementDuFormulaire) => el.id.startsWith(ESCALIER);
      valeursDuFormulaire.innerHTML = dessinerLesElements(valeurs.filter((el) => !deLEscalier(el)), dessinsDuFormulaire);
      choixDeLEscalier.innerHTML = dessinerLesElements(valeurs.filter(deLEscalier), dessinsDuFormulaire);
    }
    const anciens = meme?.emprise.ajouts ?? [];
    if (!meme || anciens.length !== ajouts.length || meme.ouvert !== ouvert) listeDesAjouts.innerHTML = ajouts.map((a, rang) => ligneDAjout(a, rang, rang === ouvert)).join('');
    else ajouts.forEach((a, rang) => { if (a !== anciens[rang]) listeDesAjouts.children[rang].outerHTML = ligneDAjout(a, rang, rang === ouvert); });
    const dejaDessine = meme && (ouvert === undefined ? meme.dessine === undefined : meme.dessine?.rang === ouvert && meme.dessine.objet === ajouts[ouvert]);
    const ajout = dejaDessine ? meme.ajout : dessinerLAjout(e, ouvert);
    formulaireMontre = { emprise: e, valeurs, ouvert, ajout, dessine: ouvert === undefined ? undefined : { rang: ouvert, objet: ajouts[ouvert] } };
  }
  /** Ouvre l'ajout de rang `rang` de l'emprise montrée, ou le referme s'il l'était. */
  function ouvrirLAjout(rang: number) {
    const montre = formulaireMontre;
    if (!montre) return;
    const ouvert = montre.ouvert === rang ? undefined : rang;
    const ajouts = montre.emprise.ajouts ?? [];
    formulaireMontre = { ...montre, ouvert, ajout: dessinerLAjout(montre.emprise, ouvert), dessine: ouvert === undefined ? undefined : { rang: ouvert, objet: ajouts[ouvert] } };
    listeDesAjouts.querySelectorAll<HTMLButtonElement>('[data-ajout]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.ajout) === ouvert)));
  }
  /** Le rang de l'ajout ouvert après le geste `geste` sur la liste des ajouts, qui en comptait `longueur` : l'ajout
   *  posé au rang neuf s'ouvre, un retrait le referme ou le décale, une montée le suit. */
  function ouvertApres(ouvert: number | undefined, geste: GesteDuFormulaire<unknown>, longueur: number): number | undefined {
    const rang = geste.chemin[1] as number;
    if (geste.geste === 'monter') return ouvert === rang ? rang - 1 : ouvert === rang - 1 ? rang : ouvert;
    if (geste.chemin.length !== 2) return ouvert;
    if (rang === longueur) return rang;
    if (('valeur' in geste && geste.valeur !== undefined) || ouvert === undefined) return ouvert;
    return ouvert === rang ? undefined : ouvert > rang ? ouvert - 1 : ouvert;
  }
  /** Ce qu'écrit le geste du formulaire `jeu` sur l'emprise choisie : la valeur à son chemin, la hauteur suivant ses
   *  niveaux (`hauteurAuxNiveaux`), ou l'élément de liste monté ; ou son refus. */
  function ecritureDuJeu(jeu: Jeu): { geste: GesteDuFormulaire<unknown>; emprise: Emprise } | string | undefined {
    const e = selection(), montre = formulaireMontre;
    if (!e || !montre || montre.emprise !== e || conteneurDuFormulaire.disabled) return undefined;
    const geste = gesteDuTrace(jeu, [...montre.valeurs, ...montre.ajout]);
    if (!geste || geste.porteur !== e.id) return undefined;
    const ecrite = geste.geste === 'valeur' ? options.formulaire.ecritureDEmprise(e, geste.chemin, geste.valeur, options.catalogue, repere.metresPerTile)
      : options.formulaire.monteeDEmprise(e, geste.chemin, options.catalogue, repere.metresPerTile);
    if (!ecrite.ok) return refusDeValeurDit(ecrite.refus, geste.chemin);
    const [tete, cle] = geste.chemin;
    return { geste, emprise: tete === 'batisseur' && (cle === 'floors' || cle === 'story') ? hauteurAuxNiveaux(e, ecrite.valeur) : ecrite.valeur };
  }
  /** Joue le geste du formulaire `jeu` sur l'emprise choisie (`ecritureDuJeu`). */
  function jouerLeFormulaire(jeu: Jeu) {
    const ecrite = ecritureDuJeu(jeu), e = selection(), montre = formulaireMontre;
    if (typeof ecrite === 'string') return message(ecrite, true);
    if (!ecrite || !e || !montre) return;
    const [tete, cle] = ecrite.geste.chemin;
    if (tete === 'id') return renommer(e, ecrite.emprise.id);
    if (tete === 'ajouts' && typeof cle === 'number') montre.ouvert = ouvertApres(montre.ouvert, ecrite.geste, e.ajouts?.length ?? 0);
    remplacer(ecrite.emprise);
  }
  /** Le catalogue en images des choix du formulaire montré, ceux de l'ajout ouvert en tête. */
  function montrerLeCatalogue() {
    const montre = formulaireMontre;
    if (!montre) return;
    ouvrirLeCatalogue(cadre, {
      elements: [...montre.ajout, ...montre.valeurs],
      peindre(jeu, taille) {
        const ecrite = ecritureDuJeu(jeu);
        if (!ecrite) return '';
        if (typeof ecrite === 'string') return ecrite;
        const [tete, rang] = ecrite.geste.chemin;
        try {
          return options.trace.vignetteDuTrace(ecrite.emprise, repere, options.catalogue, taille, tete === 'ajouts' && typeof rang === 'number' ? rang : undefined);
        } catch (refus) { return texteDErreur(refus); }
      },
      jouer: (jeu) => tenter(() => jouerLeFormulaire(jeu)),
    });
  }
  function choisir(id?: string) {
    etat = { ...etat, selection: id };
    chargerPortail();
    if (id && [...modele.options].some((o) => o.value === id)) modele.value = id;
    basculer('choisir');
  }
  /** Valide la liste aplatie `emprises` (`lireEmprises`), sans garder sa sortie. */
  const valider = (emprises: Emprise[]) => { lireEmprises(emprises, repere, options.catalogue); };
  /** Le geste qui rend la liste aplatie `emprises` et la sélection `choisie` : ses secteurs redistribués, puis
   *  l'outil `suivant`. */
  function appliquer(emprises: Emprise[], choisie = etat.selection, suivant: Outil = 'choisir') {
    valider(emprises);
    poser({ ...etat, secteurs: redistribuer(etat, emprises, batimentsSansLEmprise), selection: choisie }, 'fait', suivant);
  }
  /** Refuse l'état `suite` si un bâtiment qu'il change, ou dont il change une emprise, n'a plus de plan : la ville ne
   *  s'ouvrirait plus. */
  function verifierLesInterieurs(suite: Etat) {
    const anciens = new Set(batimentsDe(etat)), anciennes = new Set(emprisesDe(etat)), emprises = emprisesDe(suite);
    const changees = new Map(emprises.filter((e) => !anciennes.has(e)).map((e) => [e.id, e]));
    for (const b of batimentsDe(suite)) {
      if (anciens.has(b) && !b.emprises.some((id) => changees.has(id))) continue;
      const refus = interieur.refus(b, emprises);
      if (refus) throw new Error(`Intérieur de « ${b.label || emprises.find((e) => e.id === b.emprises[0])?.label || b.id} » : ${refus}`);
    }
  }
  /** Refuse l'état `suite` si une maison qu'il change en recouvre une autre. */
  function verifierLesPlaces(suite: Etat) {
    const anciennes = new Set(emprisesDe(etat)), emprises = emprisesDe(suite), nom = (e: Emprise) => e.label || e.id;
    const [paire] = maisonsConfondues(emprises, repere.metresPerTile, new Set(emprises.filter((e) => !anciennes.has(e))));
    if (paire) throw new Error(`« ${nom(paire[0])} » et « ${nom(paire[1])} » occupent la même place.`);
  }
  function verifierLesFixations(suite: Etat) {
    const secteurs = new Map(suite.secteurs.map((s) => [s.id, s]));
    for (const secteur of etat.secteurs) {
      const suivant = secteurs.get(secteur.id);
      if (!suivant?.decors.length || suivant.emprises === secteur.emprises) continue;
      const gardees = new Set(suivant.emprises), anciennes = new Set(secteur.emprises);
      const retirees = secteur.emprises.filter((e) => !gardees.has(e));
      if (!retirees.length) continue;
      const nouvelles = suivant.emprises.filter((e) => !anciennes.has(e));
      for (const d of suivant.decors) {
        const appui = (e: Emprise) => options.trace.surelevationMaximale(d, e, repere, options.catalogue);
        const mur = retirees.find((e) => appui(e) !== undefined);
        if (!mur || nouvelles.some((e) => (appui(e) ?? -1) >= (d.sureleveM ?? 0))) continue;
        throw new Error(`Retirez d’abord le décor fixé en façade de « ${mur.label || mur.id} » dans le volet Intérieur.`);
      }
    }
  }
  /** Le secteur du bâtiment `b` ; aucun si son emprise manque au tracé. */
  const secteurDuBatiment = (b: Batiment) => etat.secteurs.find((s) => s.emprises.some((e) => e.id === b.emprises[0]));
  /** Pose `decors` à la place de ceux du secteur du bâtiment `b`. */
  function ecrireLesDecors(b: Batiment, decors: Decor[]) {
    const secteur = secteurDuBatiment(b)!;
    poser({ ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...s, decors } : s)) }, 'fait', mode);
  }
  /** Pose `suite` à la place du bâtiment `b`, ou le retire ; ses emprises sont d'un même secteur. */
  function ecrireLeBatiment(b: Batiment, suite?: Batiment) {
    const secteur = secteurDuBatiment(b)!;
    const etrangere = suite?.emprises.find((id) => !secteur.emprises.some((e) => e.id === id));
    if (etrangere) throw new Error(`« ${etrangere} » n’est pas du secteur « ${secteur.id} » : passez-la d’abord dans ce secteur.`);
    const anciens = secteur.batiments ?? [], poses = suite ? [suite] : [];
    const batiments = anciens.includes(b) ? anciens.flatMap((x) => (x === b ? poses : [x])) : [...anciens, ...poses];
    poser({ ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? avecBatiments(s, batiments) : s)) }, 'fait', mode === 'vide' || mode === 'volee' ? 'choisir' : mode);
  }
  /** Pose l'état `suite`, à l'historique et à la file d'écriture, qui l'envoie après l'image ; Annuler et Rétablir
   *  gardent le secteur ouvert ; l'outil devient `suivant`. */
  function poser(suite: Etat, mouvement: 'fait' | 'undo' | 'redo' = 'fait', suivant: Outil = 'choisir') {
    if (mouvement === 'fait') {
      verifierLesFixations(suite);
      verifierLesInterieurs(suite);
      verifierLesPlaces(suite);
      apres.length = 0;
    }
    else (mouvement === 'undo' ? avant : apres).pop();
    const pile = mouvement === 'undo' ? apres : avant;
    pile.push(etat);
    if (pile.length > 100) pile.shift();
    etat = mouvement === 'fait' ? suite : { ...suite, secteurOuvert: etat.secteurOuvert };
    const { ecriture } = options;
    if (ecriture) {
      ecriture.geste(etat.secteurs);
      requestAnimationFrame(() => setTimeout(() => ecriture.envoyer(), 0));
    }
    if (reference) {
      const [u, v] = reference;
      const correspond = (a: Point, b: Point) => (distance(a, u) < 1e-8 && distance(b, v) < 1e-8)
        || (distance(a, v) < 1e-8 && distance(b, u) < 1e-8);
      if (!emprisesDe(etat).some((e) => e.contour.some((a, i) => correspond(a, e.contour[(i + 1) % e.contour.length]))
        || toit(e).some(([a, b]) => correspond(a, b)))) reference = undefined;
    }
    lister();
    basculer(suivant);
  }
  function verifierHabillages(e: Emprise): Emprise {
    if (e.batisseur?.type !== 'maisonMarchande') return e;
    const maison = e.batisseur;
    if (maison.visExterieure || maison.retraitsDeNiveau || mode === 'decaler') valider([e]);
    if (maison.visExterieure) tracesVis.set(e, trajetDeVis(e, repere));
    if (maison.retraitsDeNiveau && e.contour !== emprisesDe(etat).find((a) => a.id === e.id)?.contour)
      for (const etage of new Set(maison.retraitsDeNiveau.map((r) => r.niveau)))
        verifierEncadrements(e, maison, etage, contourDuNiveau(e.contour, maison.retraitsDeNiveau, etage, repere.metresPerTile));
    return e;
  }
  /** `voisins` arrivent déjà passés par `verifierHabillages`, sous le nom de chacun (`finir`). */
  function remplacer(choisie: Emprise, ...voisins: Emprise[]) {
    const parId = new Map([verifierHabillages(choisie), ...voisins].map((e) => [e.id, e]));
    appliquer(emprisesDe(etat).map((a) => parId.get(a.id) ?? a), choisie.id);
  }
  /** Renomme l'emprise `e` en `id` à son rang dans son secteur, et les liaisons suivies qui la citent
   *  (`portailVers.pilier`, `courtines`), chacune dans le sien. */
  function renommer(e: Emprise, id: string) {
    const suivre = (a: Emprise): Emprise => {
      const b = a.batisseur;
      if (b?.type === 'cloture' && b.portailVers?.pilier === e.id) return { ...a, batisseur: { ...b, portailVers: { ...b.portailVers, pilier: id } } };
      if (b?.type === 'maisonMarchande' && b.courtines?.some((c) => c.vers === e.id))
        return { ...a, batisseur: { ...b, courtines: b.courtines.map((c) => (c.vers === e.id ? { ...c, vers: id } : c)) } };
      return a;
    };
    const renommee = { ...suivre(e), id };
    const secteurs = etat.secteurs.map((secteur) => {
      const emprises = secteur.emprises.map((a) => (a === e ? renommee : suivre(a)));
      if (emprises.every((a, i) => a === secteur.emprises[i])) return secteur;
      return avecBatiments({ ...secteur, emprises }, batimentsDeLEmpriseRenommee(secteur.batiments ?? [], e.id, id));
    });
    valider(secteurs.flatMap((secteur) => secteur.emprises));
    poser({ ...etat, secteurs, selection: id });
  }
  /** Passe l'emprise choisie, et le bâtiment qu'elle fait seule, à la fin du secteur ouvert. */
  function versLeSecteurOuvert() {
    const e = selection(), cible = etat.secteurOuvert;
    if (!e || !cible) return;
    const batiment = batimentsDe(etat).find((b) => b.emprises.includes(e.id));
    if (batiment && batiment.emprises.length > 1) throw new Error('Cette maison est réunie à d’autres : sortez-la d’abord de leur bâtiment.');
    const a = <T,>(secteur: SecteurTrace, liste: readonly T[], el?: T) => [...liste.filter((x) => x !== el), ...(secteur.id === cible && el ? [el] : [])];
    const deplacee = (secteur: SecteurTrace) => avecBatiments({ ...secteur, emprises: a(secteur, secteur.emprises, e) }, a(secteur, secteur.batiments ?? [], batiment));
    const secteurs = etat.secteurs.flatMap((secteur): SecteurTrace[] => {
      if (secteur.id !== cible && !secteur.emprises.includes(e)) return [secteur];
      const suite = deplacee(secteur);
      return estVide(suite) ? [] : [suite];
    });
    if (!etat.secteurs.some((secteur) => secteur.id === cible)) secteurs.push(avecBatiments({ id: cible, emprises: [e], decors: [] }, batiment ? [batiment] : []));
    poser({ ...etat, secteurs });
  }
  function centreDeVis(e: Emprise): Point {
    const r = e.repere!;
    return { x: (r.x - repere.origineDuReleve.x) / repere.metresPerTile, y: (r.z - repere.origineDuReleve.z) / repere.metresPerTile };
  }
  function chargerVis() {
    const e = selection();
    if (!e?.repere || e.batisseur?.type !== 'maisonMarchande') throw new Error('Sélectionnez une tour en pierre avec un toit tracé.');
    const b = e.batisseur;
    if (b.floors < 2) throw new Error('La vis exige au moins un étage au-dessus du rez-de-chaussée.');
    const cote = e.contour.findIndex((_, i) => !e.cotesAveugles?.includes(i));
    if (cote < 0) throw new Error('Le palier a besoin d’un mur non aveugle.');
    const vis = b.visExterieure ?? { cote, niveau: b.floors - 1, largeurM: 1.5, rapportSommet: 1, toursComplets: 0, departDeg: 0 };
    valider([{ ...e, batisseur: { ...b, visExterieure: vis } }]);
    entree('vis-niveau').max = String(b.floors - 1);
    entree('vis-niveau').valueAsNumber = vis.niveau;
    entree('vis-largeur').valueAsNumber = vis.largeurM;
    entree('vis-rapport').valueAsNumber = vis.rapportSommet;
    entree('vis-tours').valueAsNumber = vis.toursComplets;
  }
  function enregistrerVis(depart?: Point) {
    const e = selection()!;
    if (e.batisseur?.type !== 'maisonMarchande') return;
    const vis = e.batisseur.visExterieure;
    for (const champ of panneauVis.querySelectorAll('input')) if (!champ.reportValidity()) return;
    const largeurM = entree('vis-largeur').valueAsNumber, rapportSommet = entree('vis-rapport').valueAsNumber;
    if (!largeurM || !rapportSommet) throw new Error('La largeur et le rapport du sommet à la base doivent être positifs.');
    const centre = centreDeVis(e);
    if (depart && distance(centre, depart) * taille() < 1) throw new Error('Éloignez le départ du centre de la tour.');
    const departDeg = depart ? (Math.atan2(depart.y - centre.y, depart.x - centre.x) * 180 / Math.PI + 360) % 360 : vis!.departDeg;
    const cote = depart ? murProche(e, points[0]) : vis!.cote;
    const niveau = entree('vis-niveau').valueAsNumber, toursComplets = entree('vis-tours').valueAsNumber;
    remplacer({ ...e, batisseur: { ...e.batisseur, visExterieure: { cote, niveau, largeurM, rapportSommet, toursComplets, departDeg } } });
  }
  function legenderCoiffe() {
    chercher('[data-legende-coiffe]').textContent = COIFFES[coiffeChoisie()].legende;
    const { sansTeinte } = COIFFES[coiffeChoisie()];
    chercher('[data-heritage-legende]').textContent = sansTeinte ?? '';
    chercher('[data-couverture]').hidden = !sansTeinte;
    chercher('[data-vers]').hidden = !figureDuSommet.value;
    chercher('[data-bardeaux]').hidden = coiffeChoisie() !== 'poivriere';
    chercher('[data-dome]').hidden = coiffeChoisie() !== 'coupole';
    teinteCoiffe.disabled = heritageCoiffe.checked;
    const bati = selection()?.batisseur;
    if (heritageCoiffe.checked && bati?.type === 'maisonMarchande') teinteCoiffe.value = bati.couleurDuToit;
  }
  function chargerHauteurs() {
    const t = tourelles(selection())[Number(tours.value)];
    coiffe.value = t?.coiffe ?? 'poivriere';
    heritageCoiffe.checked = !t?.couleurDeCoiffe;
    if (t?.couleurDeCoiffe) teinteCoiffe.value = t.couleurDeCoiffe;
    entree('recourbee').checked = !!t?.recourbee;
    entree('ouverte').checked = !!t?.ouverte;
    entree('tortueuse').checked = !!t?.tortueuse;
    figureDuSommet.value = t?.couronnement ?? '';
    entree('lacet-de-la-figure').valueAsNumber = t?.lacetDeLaFigure ?? 180;
    legenderCoiffe();
    entree('fut').valueAsNumber = t?.futM ?? FUT_PAR_DEFAUT_M;
    entree('fleche').valueAsNumber = t?.flecheM ?? 4;
  }
  function enregistrerTour(centreTour: Point, rayonM: number) {
    const e = selection()!;
    const i = Number(tours.value);
    for (const champ of [entree('fut'), entree('fleche'), entree('lacet-de-la-figure')]) if (!champ.reportValidity()) return;
    remplacer(modifierTourelle(e, repere, i < 0 ? tourelles(e).length : i, {
      ...xy(centreTour), radiusM: rayonM, coiffe: coiffeChoisie(), futM: entree('fut').valueAsNumber, flecheM: entree('fleche').valueAsNumber,
      ...(COIFFES[coiffeChoisie()].sansTeinte && {
        ...(!heritageCoiffe.checked && { couleurDeCoiffe: teinteCoiffe.value }),
        ...(figureDuSommet.value && { couronnement: figureDuSommet.value as Figure, lacetDeLaFigure: entree('lacet-de-la-figure').valueAsNumber }),
      }),
      ...(coiffeChoisie() === 'poivriere' && entree('recourbee').checked && { recourbee: true }),
      ...(coiffeChoisie() === 'coupole' && entree('ouverte').checked && { ouverte: true }),
      ...(entree('tortueuse').checked && { tortueuse: true }),
    }));
  }
  /** L'id que demande « Id du prochain tracé », ou le premier libre des `genre` du secteur ouvert, dont `voisins` sont ceux de la ville. */
  function idNeufDe(genre: 'cloture' | 'batiment' | GenreDeTerrain, voisins: readonly { id: string }[], rangDeDepart: number) {
    const secteur = etat.secteurOuvert;
    if (!secteur) throw new Error(AUCUN_SECTEUR);
    const voulu = idNeuf.value.trim();
    if (voulu) return voulu;
    const pris = new Set(voisins.map((v) => v.id));
    let n = rangDeDepart;
    while (pris.has(`${secteur}-${genre}-${n}`)) n++;
    return `${secteur}-${genre}-${n}`;
  }
  const idDuTrace = (base: ModeleDeTrace) => idNeufDe(base.batisseur?.type === 'cloture' ? 'cloture' : 'batiment', emprisesDe(etat),
    (etat.secteurs.find((s) => s.id === etat.secteurOuvert)?.emprises.length ?? 0) + 1);
  /** Réécrit ce que `genre` a tracé au secteur `id` par `suite`, et choisit `choisi` ; un secteur neuf naît à la fin, un secteur vidé sort. */
  function ecrireLesTraces(genre: GenreDeTerrain, id: string, suite: (liste: readonly TraceDe<GenreDeTerrain>[]) => TraceDe<GenreDeTerrain>[], choisi = '') {
    const connus = etat.secteurs.some((s) => s.id === id) ? etat.secteurs : [...etat.secteurs, { id, emprises: [], decors: [] }], liste = LISTES_DU_TERRAIN[genre];
    const secteurs = connus.flatMap((s): SecteurTrace[] => {
      if (s.id !== id) return [s];
      const traces = suite(s[liste] ?? []), reste = { ...s, [liste]: traces } as SecteurTrace;
      if (!traces.length) delete reste[liste];
      return estVide(reste) ? [] : [reste];
    });
    const neuf = { ...etat, secteurs };
    const [courbesDeNiveau, terrasses, montees, sols] = GENRES.map((g) => tracesDe(neuf, g).map(({ trace }) => trace));
    verifierLesTraces({ courbesDeNiveau, terrasses, montees, sols }, options.catalogue);
    poser(neuf, 'fait', genre);
    volets[genre].liste.value = choisi;
    menu();
  }
  /** Remplace le tracé choisi de `genre` par lui-même et `suite`, ou le retire. */
  function remplacerLeTrace(genre: GenreDeTerrain, suite?: object) {
    const c = traceChoisi(genre)!.trace, secteur = etat.secteurs.find((s) => s[LISTES_DU_TERRAIN[genre]]?.some((x) => x === c))!;
    ecrireLesTraces(genre, secteur.id, (liste) => liste.flatMap((x) => (x !== c ? [x] : suite ? [{ ...c, ...suite }] : [])), suite && c.id);
  }
  /** L'emprise neuve de contour `contour`, au modèle choisi. */
  function nouvelleEmprise(contour: Point[]) {
    const base = emprisesDe(etat).find((e) => e.id === modele.value) ?? options.modeleInitial;
    return creerEmprise(idDuTrace(base), contour, repere, base);
  }
  const pointsAuMoins = () => (estUnAxe(mode) ? 2 : mode === 'montee' ? 4 : 3);
  function terminer() {
    if (points.length < pointsAuMoins()) return;
    if (estDInterieur(mode)) {
      interieur.terminer(mode, points);
      menu();
    } else if (estDuTerrain(mode)) {
      const regle = volets[mode].lire();
      if (!regle) return;
      const neuf = { id: idNeufDe(mode, tracesDe(etat, mode).map(({ trace }) => trace), 1), ...regle, contour: points.map(xy) } as TraceDe<typeof mode>;
      ecrireLesTraces(mode, etat.secteurOuvert!, (liste) => [...liste, neuf], neuf.id);
      idNeuf.value = '';
    } else if (mode === 'murs' || mode === 'rectangle') {
      const e = nouvelleEmprise(points);
      reference = undefined;
      appliquer([...emprisesDe(etat), e], e.id, mode === 'rectangle' ? mode : 'choisir');
      idNeuf.value = '';
    } else if (mode === 'pans') {
      diagonaleArmee = false;
      reprises.length = 0;
      pans.push(points);
      points = [];
      menu();
    }
  }
  function reculer() {
    if (!points.length && !pans.length) return;
    reprises.push({ points: points.slice(), pans: pans.slice() });
    if (!points.length && pans.length) points = pans.pop()!.slice();
    else points.pop();
    menu();
  }
  function annuler() {
    if (points.length || pans.length) return reculer();
    if (avant.length) poser(avant[avant.length - 1], 'undo');
  }
  function retablir() {
    const reprise = reprises.pop();
    if (reprise) {
      points = reprise.points;
      pans = reprise.pans;
      return menu();
    }
    if (apres.length && !points.length && !pans.length) poser(apres[apres.length - 1], 'redo');
  }
  function retirerSommet() {
    const e = selection(), tenu = estDuTerrain(mode) ? traceChoisi(mode)?.trace : mode === 'choisir' ? e : undefined;
    if (!tenu || rang < 0) return;
    if (tenu.contour.length < 4) throw new Error('Il faut conserver au moins trois sommets.');
    const contour = tenu.contour.filter((_, i) => i !== rang);
    if (estDuTerrain(mode)) remplacerLeTrace(mode, { contour });
    else remplacer(modifierContour(e!, contour, repere));
  }
  function prendreReference(p: Point) {
    let d = 12 / taille(), proche: SegmentTrace | undefined;
    function mesurer(s: SegmentTrace) {
      const ecart = Math.sqrt(carreDeLaDistanceAuSegment(p, ...s));
      if (ecart < d) { proche = s; d = ecart; }
    }
    for (const e of emprisesDe(etat)) {
      e.contour.forEach((a, i) => mesurer([a, e.contour[(i + 1) % e.contour.length]]));
      if (entree('toits').checked) toit(e).forEach(mesurer);
    }
    for (const pan of pans) pan.forEach((a, i) => mesurer([a, pan[(i + 1) % pan.length]]));
    for (let i = 1; i < points.length; i++) mesurer([points[i - 1], points[i]]);
    if (!proche) throw new Error('Cliquez plus près du segment à prendre comme référence.');
    reference = proche;
    menu();
    message('Référence choisie. Maintenez P pour une parallèle, R pour 90° ou D pour 45°.');
  }
  function poserPoint(visee?: string) {
    const { point: p, compatible } = construction();
    if (!p) return;
    if (mode === 'vis') {
      if (points.length) return enregistrerVis(p);
      const e = selection()!, cote = murProche(e, p);
      if (cote < 0) throw new Error('Cliquez près du mur où doit déboucher le palier.');
      if (e.cotesAveugles?.includes(cote)) throw new Error('Ce mur est aveugle. Choisissez un autre pan pour le palier.');
      reprises.length = 0;
      points.push({ ...milieu(e.contour[cote], e.contour[(cote + 1) % e.contour.length]), t: 0 });
      diagonaleArmee = false;
      return menu();
    }
    if (modeFacade()) {
      const { suite, erreur } = facadeAuPoint(selection()!, p);
      if (!suite) throw new Error(erreur);
      return remplacer(suite);
    }
    if (mode === 'ouverture' || mode === 'meuble' || mode === 'reunir' || mode === 'mur') {
      interieur.cliquer(mode, p, visee);
      return menu();
    }
    if (estUnAxe(mode) && points.length > 1 && distance(ecran(points[points.length - 1]), curseur!) < 12) return terminer();
    if (mode === 'tourelle' && points.length) return enregistrerTour(points[0], distance(points[0], p) * repere.metresPerTile);
    const plusCourt = Math.min(...points.slice(1).map((q, i) => distance(points[i], q))) * taille();
    if (mode !== 'volee' && points.length >= 3 && compatible(points[0])
        && (distance(p, points[0]) < 1e-8 || distance(ecran(points[0]), curseur!) < Math.min(12, plusCourt / 2))) return terminer();
    if (points.length && distance(points[points.length - 1], p) * taille() < 1) throw new Error('Ce point se confond avec le précédent. Cliquez plus loin.');
    if (auRectangle() && points.length === 2) {
      points.push({ ...xy(p), t: 0 }, { ...completerParallelogramme(points[0], points[1], p), t: 0 });
      try { return terminer(); } catch (e) { points.splice(2); throw e; }
    }
    if (mode === 'montee' && points.length === 3) {
      points.push({ ...xy(p), t: 0 });
      try { return terminer(); } catch (e) { points.pop(); throw e; }
    }
    if ((mode === 'pignon' || mode === 'croupes') && points.length) {
      remplacer(tracerToit(selection()!, xy(points[0]), xy(p), repere, mode));
      return;
    }
    if (mode === 'couper') {
      if (!aimante) throw new Error('Cliquez sur un mur de la maison choisie.');
      if (points.length) {
        const e = selection()!, [gardee, neuve] = couperEmprise(e, idDuTrace(e), xy(points[0]), xy(p), repere);
        appliquer([...emprisesDe(etat).map((autre) => (autre === e ? gardee : autre)), neuve], e.id, mode);
        idNeuf.value = '';
        return;
      }
    }
    const haut = mode === 'pans' && chercher<HTMLInputElement>('[name="ae-hauteur"]:checked').value === '1';
    reprises.length = 0;
    points.push({ ...xy(p), t: haut ? 1 : 0 });
    diagonaleArmee = false;
    menu();
  }
  function tenter(action: () => void) {
    try { action(); } catch (e) { signaler(e); }
  }
  const viseePar = (ev: PointerEvent) => (ev.target as Element).closest<SVGGElement>('[data-batiment]')?.dataset.batiment;
  /** Le sommet de `trace` sous le point `p`, ou celui qu'y fait naître le milieu d'un côté : son rang et le contour qui le porte. */
  function sommetSous(trace: readonly Point[], p: Point) {
    const contour = [...trace];
    const rang = contour.findIndex((s) => distance(s, p) * taille() < 9);
    if (rang >= 0) return { rang, contour };
    const cote = contour.findIndex((s, k) => {
      const suivant = contour[(k + 1) % contour.length];
      return distance(s, suivant) * taille() > 38 && distance(milieu(s, suivant), p) * taille() < 9;
    });
    if (cote < 0) return undefined;
    contour.splice(cote + 1, 0, milieu(contour[cote], contour[(cote + 1) % contour.length]));
    return { rang: cote + 1, contour };
  }
  function commencer(ev: PointerEvent) {
    if (prise || (ev.button !== 0 && ev.button !== 1)) return;
    ev.preventDefault();
    plan.focus({ preventScroll: true });
    const debut = local(ev), id = ev.pointerId;
    curseur = debut;
    const brut = versPlan(debut);
    if (ev.button === 1 || touches.has(' ')) prise = { type: 'plan', id, debut, centre };
    else if (ev.altKey) return prendreReference(brut);
    else if (mode === 'caler') prise = { type: 'image', id, debut, coins };
    else if (estDuTerrain(mode) && !points.length && sommetSous(traceChoisi(mode)?.trace.contour ?? [], brut)) {
      const saisi = sommetSous(traceChoisi(mode)!.trace.contour, brut)!;
      rang = saisi.rang;
      prise = { type: 'terrain', id, debut, ...saisi };
    } else if (mode !== 'choisir') return poserPoint(viseePar(ev));
    else if (dedans()) {
      const poignees = interieur.poignees(), i = poignees.findIndex((p) => distance(p, brut) * taille() < 9);
      prise = i < 0 ? { type: 'plan', id, debut, centre, clic: { batiment: viseePar(ev) } } : { type: 'dedans', id, debut, rang: i, de: poignees[i] };
    } else {
      const saisi = sommetSous(selection()?.contour ?? [], brut);
      if (saisi) {
        rang = saisi.rang;
        prise = { type: 'sommet', id, debut, ...saisi };
      } else prise = { type: 'plan', id, debut, centre, clic: { batiment: viseePar(ev) } };
    }
    svg.setPointerCapture(id);
    plan.classList.add('ae-glisse');
    menu();
  }
  function deplacer(ev: PointerEvent) {
    if (prise && prise.id !== ev.pointerId) return;
    curseur = local(ev);
    if (prise) {
      const dx = (curseur.x - prise.debut.x) / taille(), dy = (curseur.y - prise.debut.y) / taille();
      if (prise.type === 'plan') {
        if (prise.clic) {
          if (distance(curseur, prise.debut) <= 4) return;
          delete prise.clic;
        }
        centre = { x: prise.centre.x - dx, y: prise.centre.y - dy };
        return cadrer();
      }
      if (prise.type === 'image') {
        coins = prise.coins.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        return montrerImage();
      }
    }
    dessiner();
  }
  function finir(ev: PointerEvent) {
    if (!prise || ev.pointerId !== prise.id) return;
    const action = prise;
    if (ev.type === 'pointerup') deplacer(ev);
    const dernierPoint = actif;
    prise = undefined;
    plan.classList.remove('ae-glisse');
    if (ev.type === 'pointerup' && action.type === 'plan' && action.clic) {
      if (dedans() && action.clic.batiment === etat.selection) interieur.ouvrirAu(versPlan(action.debut));
      else return choisir(action.clic.batiment);
    }
    menu();
    if (ev.type === 'pointerup' && action.type === 'dedans' && dernierPoint && distance(action.debut, local(ev)) > 2) return interieur.tirer(action.rang, xy(dernierPoint));
    if (ev.type !== 'pointerup' || (action.type !== 'sommet' && action.type !== 'terrain')) return;
    const bouge = distance(action.debut, local(ev)) > 2;
    if (estDuTerrain(mode)) {
      if (!bouge && action.contour.length === traceChoisi(mode)!.trace.contour.length) return;
      if (bouge && dernierPoint) action.contour[action.rang] = xy(dernierPoint);
      remplacerLeTrace(mode, { contour: action.contour });
      rang = action.rang;
      return menu();
    }
    const e = selection()!;
    if (!bouge && action.contour.length === e.contour.length) return;
    const tire = action.contour[action.rang], vers = bouge && dernierPoint ? xy(dernierPoint) : tire;
    action.contour[action.rang] = vers;
    const suivis = action.contour.length === e.contour.length && vers !== tire ? suivreLeGlisser(emprisesDe(etat), tire, vers) : new Map<Emprise, Point[]>();
    const voisins = [...suivis].filter(([v]) => v !== e).map(([v, contour]) => {
      try { return verifierHabillages(modifierContour(v, contour, repere)); } catch (erreur) { throw new Error(`${v.label || v.id} : ${texteDErreur(erreur)}`, { cause: erreur }); }
    });
    remplacer(modifierContour(e, suivis.get(e) ?? action.contour, repere), ...voisins);
    rang = action.rang;
    menu();
  }
  function centrer() {
    const e = selection();
    if (!e) return;
    ajuster(e.contour, 1.8);
  }
  function ajuster(contour: Point[], marge: number) {
    if (!contour.length) return;
    const x = contour.map((p) => p.x), y = contour.map((p) => p.y);
    const a = { x: Math.min(...x), y: Math.min(...y) }, b = { x: Math.max(...x), y: Math.max(...y) };
    centre = milieu(a, b);
    largeur = marge * Math.max(b.x - a.x, (b.y - a.y) * plan.clientWidth / Math.max(1, plan.clientHeight));
    cadrer();
  }
  if (fortifications?.length) {
    const afficher = entree('ouvrages'), zones = chercher<HTMLSelectElement>('[data-zone-fortifiee]');
    const calque = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
    calque.setAttribute('class', 'ae-fortifications');
    calque.setAttribute('aria-hidden', 'true');
    calque.innerHTML = fortifications.map(({ ouvrages, liaisons }) => {
      const murs = ouvrages.map(({ type, contour }) => `<polygon class="ae-${esc(type)}" points="${chemin(contour)}"/>`);
      const axes = liaisons.map(({ axe, type }) => {
        const classe = type === 'ronde' ? 'ae-ronde' : type === 'herse' || type === 'chaine' ? 'ae-barrage' : 'ae-voie';
        return `<polyline class="${classe}" points="${chemin(axe)}"/>`;
      });
      const acces = ouvrages.flatMap((o) => o.acces.map(({ x, y }) => `<circle class="ae-voie" cx="${x}" cy="${y}" r="${0.32 / repere.metresPerTile}"/>`));
      return [...murs, ...axes, ...acces].join('');
    }).join('');
    calques.before(calque);
    const mesures = chercher('[data-mesures-forts]');
    const montrer = () => {
      calque.toggleAttribute('hidden', !afficher.checked);
      mesures.hidden = !afficher.checked;
      if (!afficher.checked) {
        zones.value = '';
        return;
      }
      const perimetre = !zones.value || zones.value === '*' ? fortifications : fortifications.filter((z) => z.id === zones.value);
      const ouvrages = perimetre.flatMap((z) => z.ouvrages);
      const liaisons = perimetre.flatMap((z) => z.liaisons);
      let longueur = 0;
      for (const { type, axe } of liaisons) {
        if (type !== 'ronde') continue;
        for (let i = 1; i < axe.length; i++) longueur += distance(axe[i - 1], axe[i]);
      }
      const metresRonde = Math.round(longueur * repere.metresPerTile).toLocaleString('fr-FR');
      mesures.textContent = `${ouvrages.length} ouvrage${ouvrages.length > 1 ? 's' : ''} · ${metresRonde} m de ronde`;
      if (zones.value) ajuster([...ouvrages.flatMap((o) => [...o.contour, ...o.acces]), ...liaisons.flatMap((l) => l.axe)], 1.2);
    };
    montrer();
    afficher.onchange = montrer;
    zones.onchange = () => {
      if (zones.value) afficher.checked = true;
      montrer();
    };
  }
  function dernierAngle(): Point | undefined {
    if (mode !== 'murs' || points.length < 3) return;
    const [premier, second] = points;
    if (points.length === 3) {
      try { return completerParallelogramme(premier, second, points[2]); } catch { return; }
    }
    const dernier = points[points.length - 1], precedent = points[points.length - 2];
    const debut: SegmentTrace = [premier, second], fin: SegmentTrace = [precedent, dernier];
    for (const sens of ['parallele', 'perpendiculaire'] as const) {
      const angle = guiderPoint(dernier, premier, sens, reference ?? debut);
      if (distance(angle, guiderPoint(premier, angle, 'parallele', debut)) < 1e-8
          || distance(angle, guiderPoint(dernier, angle, 'parallele', fin)) < 1e-8) continue;
      try { nouvelleEmprise([...points, angle]); } catch { continue; }
      return angle;
    }
  }
  function completerLesMurs() {
    if (mode !== 'murs' || points.length < 3) return;
    const dernier = dernierAngle();
    if (!dernier) throw new Error('Aucun angle possible. Ajoutez un point ou fermez directement avec Entrée.');
    points.push({ ...dernier, t: 0 });
    try { terminer(); } catch (e) { points.pop(); throw e; }
  }
  const interieur = monterLInterieur({
    cadre, repere, catalogue: options.catalogue, trace: options.trace, formulaire: options.formulaire, dessins: dessinsDuFormulaire,
    emprises: () => emprisesDe(etat), batiments: () => batimentsDe(etat), ecrire: ecrireLeBatiment, tenter,
    secteur: (b) => secteurDuBatiment(b) ?? SANS_SECTEUR, ecrireLesDecors, estUnDecor: (id) => etat.secteurs.some((s) => s.decors.some((d) => d.id === id)),
    rafraichir: () => basculer(estDInterieur(mode) && !interieur.actif() ? 'choisir' : mode),
  });
  const accord = () => !(points.length || pans.length) || confirm('Abandonner le tracé en cours ?');
  function clic(action: string, fn: () => void) {
    bouton(action).addEventListener('click', () => tenter(fn));
  }
  cadre.querySelectorAll<HTMLButtonElement>('[data-outil]').forEach((b) => b.addEventListener('click', () => {
    const nouveau = b.dataset.outil as Outil;
    if (nouveau !== mode && accord()) tenter(() => basculer(nouveau));
  }));
  choix.addEventListener('change', () => {
    if (!accord()) { choix.value = etat.selection ?? ''; return; }
    choisir(choix.value || undefined);
    centrer();
    choix.blur();
  });
  clic('fermer', terminer);
  clic('rectangle', completerLesMurs);
  clic('catalogue', montrerLeCatalogue);
  for (const part of [conteneurDuFormulaire, choixDeLEscalier]) brancherLesElements(part, (jeu) => tenter(() => jouerLeFormulaire(jeu)));
  listeDesAjouts.addEventListener('click', (ev) => {
    const ligne = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-ajout]') : null;
    if (ligne) ouvrirLAjout(Number(ligne.dataset.ajout));
  });
  clic('poser-cour', () => {
    const e = selection(), pilier = pilierDe(e);
    if (!e || !pilier) return;
    for (const champ of [oppose, hauteurCour, pavesRue, pavesCour]) if (!champ.reportValidity()) return;
    const autre = emprisesDe(etat).find((p) => p.id === oppose.value);
    if (!autre || !peutRelier(e, autre))
      throw new Error('Choisissez un autre pilier sans portail vers celui-ci.');
    const { de, vers } = axeDuPortail(e, autre);
    if (!distance(de, vers)) throw new Error('Écartez les piliers pour poser le portail.');
    const rueM = pavesRue.valueAsNumber, courM = pavesCour.valueAsNumber, grille = grilleCour.value as NonNullable<typeof pilier.portailVers>['grille'] | '', enseigne = pilier.portailVers?.enseigne;
    const portailVers = {
      pilier: autre.id, hauteurM: hauteurCour.valueAsNumber, teinte: teinteCour.value,
      ...(enseigne && { enseigne }), ...(grille && { grille }), ouverteAuDepart: entree('ouvert-cour').checked,
      ...(rueM || courM ? { parvis: { rueM, courM } } : {}),
    };
    remplacer({ ...e, batisseur: { ...pilier, portailVers } });
  });
  clic('retirer-cour', () => remplacer(sansPortail(selection()!)));
  clic('retirer-enseigne', () => {
    const e = selection(), i = Number(enseignes.value), a = e?.ajouts?.[i];
    if (!a || !estEnseigne(a) || e?.batisseur?.type !== 'maisonMarchande') return;
    const maison = e.batisseur, etage = niveauDe(a, maison);
    const suite: Emprise = { ...e, ajouts: e.ajouts?.filter((_, j) => j !== i) };
    if (!suite.ajouts?.length) delete suite.ajouts;
    remplacer(suite);
    typeEnseigne.value = a.type;
    niveau.value = String(etage);
    entree('largeur-enseigne').valueAsNumber = a.w;
    entree('hauteur-enseigne').valueAsNumber = a.h;
    entree('y-enseigne').valueAsNumber = a.y - etage * maison.story;
    entree('z-enseigne').valueAsNumber = a.z;
    if (a.type === 'enseignePeinte') {
      entree('texte-enseigne').value = a.texte;
      entree('couleur-enseigne').value = a.couleur;
    } else {
      imageEnseigne.value = a.image;
      montageEnseigne.value = a.montage ?? '';
    }
    basculer('enseigne');
  });
  imageEnseigne.oninput = montrerIllustration;
  typeEnseigne.onchange = afficherTypeEnseigne;
  entree('largeur-enseigne').oninput = proportionnerLIllustration;
  panneauAcces.oninput = () => {
    entree('sans-auvent').closest('label')!.hidden = facade.value !== 'devanture';
    dessiner();
  };
  clic('stop', () => basculer('choisir'));
  clic('valider', () => remplacer(tracerPans(selection()!, pans, repere)));
  heritageCoiffe.onchange = legenderCoiffe;
  figureDuSommet.onchange = legenderCoiffe;
  coiffe.onchange = () => {
    legenderCoiffe();
    dessiner();
    coiffe.blur();
  };
  tours.onchange = () => {
    reprises.length = 0;
    chargerHauteurs();
    menu();
    tours.blur();
    panneauTour.scrollIntoView({ block: 'nearest' });
  };
  clic('hauteur-tour', () => {
    const t = tourelles(selection())[Number(tours.value)];
    if (t) enregistrerTour(t, t.radiusM);
  });
  clic('retirer-tour', () => remplacer(modifierTourelle(selection()!, repere, Number(tours.value))));
  clic('appliquer-vis', () => enregistrerVis());
  clic('retirer-vis', () => {
    const e = selection()!;
    if (e.batisseur?.type !== 'maisonMarchande') return;
    const batisseur = { ...e.batisseur };
    delete batisseur.visExterieure;
    remplacer({ ...e, batisseur });
  });
  for (const forme of ['pignon', 'croupes'] as const) clic('egale-' + forme, () => { if (accord()) remplacer(toitAPenteEgale(selection()!, repere, forme)); });
  clic('auto', () => { if (accord()) remplacer(toitAutomatique(selection()!)); });
  clic('oublier', () => { reference = undefined; menu(); });
  clic('diagonale', () => {
    diagonaleArmee = !diagonaleArmee;
    plan.focus({ preventScroll: true });
    dessiner();
  });
  clic('annuler', annuler);
  clic('retablir', retablir);
  clic('sommet', retirerSommet);
  clic('supprimer', () => {
    const e = selection();
    if (e && confirm(e.batisseur?.type === 'cloture' ? `Supprimer la clôture « ${e.label || e.id} » ?` : `Supprimer le bâtiment « ${e.label || e.id} » et son toit ?`)) {
      appliquer(sansLiensOrphelins(emprisesDe(etat).filter((bat) => bat !== e)), undefined);
    }
  });
  for (const genre of GENRES) {
    const { liste, lire } = volets[genre];
    liste.onchange = () => {
      rang = -1;
      traceChoisi(genre)?.montrer();
      menu();
      liste.blur();
    };
    clic('regler-' + genre, () => {
      const regle = lire();
      if (regle) remplacerLeTrace(genre, regle);
    });
    clic('retirer-' + genre, () => remplacerLeTrace(genre));
  }
  clic('vers-secteur', versLeSecteurOuvert);
  secteurOuvert.onchange = () => {
    etat = { ...etat, secteurOuvert: secteurOuvert.value.trim() || undefined };
    menu();
  };
  clic('cadrer', () => { centre = xy(fond.centre); largeur = fond.largeur; cadrer(); });
  clic('entier', () => ajuster(coins, 1.04));
  clic('toiture', () => {
    chercher('[data-section-toit]').scrollIntoView({ block: 'start' });
    if (!selection()) message('Sélectionnez un bâtiment sur le plan pour tracer son toit.');
  });
  clic('centrer', centrer);
  clic('plus', () => zoom(0.75));
  clic('moins', () => zoom(1 / 0.75));
  clic('reduire', () => redimensionnerImage(0.95));
  clic('agrandir', () => redimensionnerImage(1.05));
  clic('original', () => { if (fond.url) chargerImage(fond.url, true); });
  clic('image', () => entree('fond').click());
  entree('fond').onchange = () => {
    const input = entree('fond'), fichier = input.files?.[0];
    if (fichier) chargerImage(URL.createObjectURL(fichier), false);
    input.value = '';
  };
  entree('alpha').oninput = montrerImage;
  for (const nom of ['murs', 'toits']) entree(nom).onchange = () => tenter(() => { tracerFond(); dessiner(); });
  clic('voir', () => { sauverVue(); options.voir3d(etat); });
  svg.addEventListener('pointerdown', (ev) => tenter(() => commencer(ev)));
  svg.addEventListener('pointermove', (ev) => tenter(() => deplacer(ev)));
  svg.addEventListener('pointerup', (ev) => tenter(() => finir(ev)));
  svg.addEventListener('pointercancel', (ev) => tenter(() => finir(ev)));
  svg.addEventListener('lostpointercapture', (ev) => tenter(() => finir(ev)));
  svg.addEventListener('pointerleave', () => { if (!prise) { curseur = undefined; dessiner(); } });
  svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoom(Math.exp(ev.deltaY * (ev.deltaMode === 1 ? 0.035 : 0.0014)), local(ev));
  }, { passive: false });
  const vie = new AbortController();
  const { signal } = vie;
  const modificateurs = new Set(['shift', ' ', 'p', 'r', 'd', 'a']);
  function clavier(ev: KeyboardEvent) {
    if (!cadre.isConnected || !cadre.getClientRects().length) return;
    if (ev.target instanceof Element && ev.target.closest('input[type="text"], input[type="number"], textarea, [contenteditable], select, [data-fortifications], [data-habitants]')) return;
    const touche = ev.key.toLowerCase();
    const commande = ev.ctrlKey || ev.metaKey;
    if (commande && (touche === 'z' || touche === 'y')) {
      ev.preventDefault();
      return ev.shiftKey || touche === 'y' ? retablir() : annuler();
    }
    if (commande || ev.altKey) return;
    if (modificateurs.has(touche)) {
      if (touche === ' ') ev.preventDefault();
      touches.add(touche);
      if (!ev.repeat) dessiner();
      return;
    }
    if (ev.repeat) return;
    if (touche === 'escape') {
      if (prise) { prise = undefined; plan.classList.remove('ae-glisse'); menu(); }
      else basculer('choisir');
    } else if (touche === 'enter' && points.length) terminer();
    else if (touche === 'backspace' && (points.length || pans.length)) reculer();
    else if (touche === 'delete' || touche === 'backspace') retirerSommet();
    else if (touche === 'b' && mode === 'murs' && points.length >= 3) completerLesMurs();
    else return;
    ev.preventDefault();
  }
  window.addEventListener('keydown', (ev) => tenter(() => clavier(ev)), { signal });
  window.addEventListener('keyup', (ev) => { if (touches.delete(ev.key.toLowerCase())) dessiner(); }, { signal, capture: true });
  function relacher() {
    touches.clear();
    diagonaleArmee = false;
    if (cadre.getClientRects().length) dessiner();
  }
  window.addEventListener('blur', relacher, { signal });
  document.addEventListener('visibilitychange', relacher, { signal });
  window.addEventListener('pagehide', sauverVue, { signal });
  const tailleDuPlan = new ResizeObserver(() => {
    if (cadre.isConnected) {
      if (plan.clientWidth && plan.clientHeight) cadrer();
      else touches.clear();
      return;
    }
    tailleDuPlan.disconnect();
    vie.abort();
    if (source && source !== fond.url) URL.revokeObjectURL(source);
  });
  tailleDuPlan.observe(plan);
  if (options.ecriture) {
    options.ecriture.suivre(({ ecriture, texte }) => {
      barre.dataset.ecriture = ecriture;
      texteDeLEcriture.textContent = texteDeLEcriture.title = texte;
    });
    options.ecriture.ouvrir(etat.secteurs);
    window.addEventListener('beforeunload', (ev) => { if (barre.dataset.ecriture !== 'a-jour') ev.preventDefault(); }, { signal });
  } else texteDeLEcriture.textContent = 'Aucun dépôt servi : rien n’est enregistré.';
  if (fond.url) chargerImage(fond.url, true);
  lister();
  menu();
  cadrer();
}
