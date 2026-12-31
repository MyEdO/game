/**
 * L'INTÉRIEUR D'UNE MAISON dans l'Atelier des villes (MyEdO/game#7260) : le volet et le dessin des pièces, des passages,
 * des volées et des meubles du bâtiment de l'emprise choisie, niveau par niveau, et ses outils. Ce qui se dessine est le plan que la 3D
 * et la marche lisent (`interieurDuTrace`), volées calculées comprises. Les façades ne s'y déplacent pas.
 */
import { carreDeLaDistanceAuSegment, contourDuCouloir, contourDuNiveau } from '../../src/geometry/contour';
import type { Jeu } from '../../src/hote/elements';
import { refusDeValeurDit, type ElementDuFormulaire } from '../../src/hote/formulaire';
import type { FormulaireDuTrace, OperationsDuTrace } from '../../src/hote/traceDeVille';
import { brancherLesElements } from '../kit/elements';
import { aLaSuite } from '../kit/elementsDeScene';
import { esc } from '../kit/kit';
import { auMillieme } from '../../src/lib/auMillieme';
import { avecSigne } from '../../src/lib/avecSigne';
import type { Batiment, Decor, Emprise, PointTrace as Point, RepereTrace } from './documentEmprises';
import { elementsDuTrace, gesteDuTrace } from './formulaireDuTrace';

type Passage = NonNullable<Batiment['passages']>[number];
type Limite = NonNullable<Batiment['limites']>[number];
type Interieur = ReturnType<OperationsDuTrace['interieurDuTrace']>;
type AuReleve = { x: number; z: number };
type ListeDuDedans = 'pieces' | 'passages' | 'meubles';

export type OutilDInterieur = 'piece' | 'pieceDroite' | 'couloir' | 'vide' | 'ouverture' | 'volee' | 'meuble' | 'reunir' | 'mur';
export const CONSIGNES_D_INTERIEUR: Record<OutilDInterieur, string> = {
  piece: 'Posez les angles de la pièce, qui s’aimantent aux façades et aux autres pièces. Cliquez sur le premier point ou appuyez sur Entrée pour fermer.',
  pieceDroite: 'Cliquez deux angles d’un côté de la pièce, puis sa profondeur : le rectangle se ferme.',
  couloir: 'Cliquez l’axe du couloir : un bout, un point à chaque coude, l’autre bout. Un bout posé sur un mur s’y raccorde. Entrée pour terminer.',
  vide: 'Tracez le trou du plancher dans la pièce choisie.',
  ouverture: 'Cliquez sur le mur entre deux pièces pour y poser une porte.',
  volee: 'Cliquez le pied de l’escalier, un point à chaque coude, puis l’arrivée. Entrée pour terminer.',
  meuble: 'Cliquez où poser le meuble choisi : son dos se tourne vers le mur le plus proche, et s’y adosse de près.',
  reunir: 'Cliquez une maison voisine pour la réunir à celle-ci, ou une maison réunie pour l’en sortir.',
  mur: 'Cliquez le mur entre deux pièces : il s’ouvre, puis devient un garde-corps, puis redevient un mur.',
};
export const estDInterieur = (outil: string): outil is OutilDInterieur => outil in CONSIGNES_D_INTERIEUR;
/** Les outils qui tracent un axe, d'un bout à l'autre, sans se fermer. */
export const estUnAxe = (outil: string) => outil === 'volee' || outil === 'couloir';
/** Les choix d'une liste de décors du catalogue, par nom. */
export const optionsDesDecors = (catalogue: OptionsDInterieur['catalogue']) => [...catalogue['props.json']].sort((p, q) => p.label.localeCompare(q.label, 'fr')).map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');

/** L'écart (m) à un mur sous lequel un clic y pose une porte. */
const PORTEE_DE_LA_PORTE_M = 0.8;
/** L'écart (m) entre un mur et le dos d'un meuble posé sous lequel il s'y adosse. */
const PORTEE_DU_DOS_M = 0.6;
/** La longueur (m) du bras dont la poignée tourne un meuble, et le pas (degrés) de son cap. */
const BRAS_DU_MEUBLE_M = 1.2, PAS_DU_CAP_DEG = 5;
/** Le calme (ms) qui suit le dernier geste avant de relire un dedans, ou d'en chercher les signalements. */
const REPOS_MS = 1200;
/** L'arcade neuve entre deux pièces : l'écart (m) de ses piliers, et leur largeur au moins. */
const ARCADE_NEUVE = { traveeM: 3, pilierM: 0.4 };
/** Ce que devient, d'un clic à l'autre, le bord commun de deux pièces. */
const SUITE_DU_MUR = { cloison: 'ouverte', ouverte: 'gardeCorps', gardeCorps: 'arcade', arcade: 'cloison' } as const satisfies Record<Limite['forme'], Limite['forme']>;
const LARGEUR_DE_PORTE_M = 0.95, HAUTEUR_DE_PORTE_M = 2.05, LARGEUR_DE_VOLEE_M = 0.9, LARGEUR_DE_COULOIR_M = 1.6, PROFONDEUR_DE_CAVE_M = 2.4;

export const VOLET_DE_L_INTERIEUR = (outil: (id: OutilDInterieur, texte: string) => string) => `<details data-interieur><summary>Intérieur</summary>
  <label class="ae-modele">Niveau<select data-niveau-interieur></select></label>
  <div class="ae-ligne">${outil('piece', 'Pièce')}${outil('pieceDroite', 'Pièce droite')}</div>
  <div class="ae-ligne">${outil('couloir', 'Couloir')}</div>
  <label class="ae-modele">Largeur du couloir (m)<input data-largeur-du-couloir type="number" step="any" min="0.8" value="${LARGEUR_DE_COULOIR_M}" required></label>
  <div class="ae-ligne">${outil('ouverture', 'Porte')}${outil('volee', 'Escalier')}${outil('mur', 'Ouvrir un mur')}</div>
  <div class="ae-ligne">${outil('vide', 'Trou du plancher')}${outil('reunir', 'Réunir')}</div>
  <label class="ae-modele">Meuble à poser<select data-meuble-a-poser></select></label>
  <div class="ae-ligne">${outil('meuble', 'Poser ce meuble')}</div>
  <label class="ae-modele">Train de vie<select data-train-de-vie></select></label>
  <div class="ae-ligne"><button type="button" data-cloisonner>Cloisonner les niveaux d’une pièce</button></div>
  <div class="ae-ligne"><button type="button" data-meubler>Meubler les niveaux vides</button><button type="button" data-ranger>Ranger ce qui gêne</button></div>
  <div class="ae-ligne"><button type="button" data-vider>Vider la maison</button></div>
  <fieldset class="ae-formulaire gs-chrome" data-pose-facade>
    <legend>Fixation en façade</legend>
    <label class="ae-modele">Côté<input data-cote-facade type="number" step="1" min="0" value="0" required></label>
    <label class="ae-modele">Décalage depuis le milieu (m)<input data-decalage-facade type="number" step="any" value="0" required></label>
    <label class="ae-modele">Surélévation du modèle (m)<input data-surelevation-facade type="number" min="0" step="any" value="0" required></label>
    <button type="button" data-fixer-facade>Fixer en façade</button>
  </fieldset>
  <fieldset class="ae-formulaire gs-chrome" data-choix-de-l-escalier></fieldset>
  <button data-fixer-les-volees>Reprendre l’escalier calculé</button>
  <ul class="ae-signalements" data-signalements aria-live="polite"></ul>
  <ol class="ae-ajouts" data-dedans></ol>
  <fieldset class="ae-formulaire gs-chrome" data-formulaire-du-dedans></fieldset>
  <div data-cap-du-meuble hidden><label class="ae-modele">Cap (degrés)<input type="number" step="any" data-lacet></label>
    <div class="ae-ligne"><button type="button" data-quart-de-tour>Quart de tour</button></div></div>
  <label class="ae-modele" data-hauteur-fixation hidden>Surélévation du modèle (m)<input data-surelevation-meuble type="number" min="0" step="any" required></label>
  <fieldset class="ae-formulaire gs-chrome" data-lumiere-du-meuble hidden>
    <legend>Lumière</legend>
    <label class="ae-modele">Ton<select data-ton-du-meuble></select></label>
    <label class="ae-modele">Rayon (m, 0 pour éteindre)<input type="number" step="any" min="0" data-rayon-du-meuble></label>
  </fieldset>
  <div data-remplacement hidden><label class="ae-modele"><input type="checkbox" data-semblables> Tous ses semblables du secteur</label>
    <button type="button" data-remplacer>Remplacer par le décor à poser</button></div>
  <button data-retirer-du-dedans hidden>Retirer</button>
  <details><summary>Bâtiment : cave, cloisons, locaux</summary><fieldset class="ae-formulaire gs-chrome" data-formulaire-du-batiment></fieldset></details>
</details>`;

interface OptionsDInterieur {
  cadre: HTMLElement;
  repere: RepereTrace;
  catalogue: Parameters<FormulaireDuTrace['formulaireDeBatiment']>[1];
  trace: Pick<OperationsDuTrace, 'interieurDuTrace' | 'memeDedans' | 'dansLeContour' | 'contourDuMeuble' | 'fixerEnFacade' | 'cloisonnerLesNiveaux' | 'meublerLesNiveauxVides' | 'rangerLesMeubles' | 'poseAdossee' | 'poseDuMeuble' | 'poserLeMeuble' | 'remplacerLesMeubles' | 'retirerLeMeuble' | 'TRAINS_DE_VIE'>;
  formulaire: Pick<FormulaireDuTrace, 'formulaireDeBatiment' | 'ecritureDeBatiment'>;
  dessins: Parameters<typeof aLaSuite>[1];
  emprises(): Emprise[];
  batiments(): readonly Batiment[];
  /** Pose `suite` à la place du bâtiment `b`, ou le retire. */
  ecrire(b: Batiment, suite?: Batiment): void;
  /** Le secteur du bâtiment `b` : ses emprises et ses décors. */
  secteur(b: Batiment): Parameters<OperationsDuTrace['interieurDuTrace']>[2];
  /** Pose `suite` à la place des décors du secteur du bâtiment `b`. */
  ecrireLesDecors(b: Batiment, suite: Decor[]): void;
  /** L'id libre dans la ville d'un décor du type `prop` dans la maison `maison`, hors de ceux déjà `pris`. */
  idDeDecorLibre(maison: string, prop: string, pris?: ReadonlySet<string>): string;
  /** Le volet ou son niveau a changé : le plan se redessine. */
  rafraichir(): void;
  tenter(action: () => void): void;
}

const entre = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const centreDe = (contour: readonly Point[]): Point => ({ x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length });
const nomDuNiveau = (n: number, floors: number) => (n < 0 ? 'Cave' : n === 0 ? 'Rez-de-chaussée' : n < floors ? `Étage ${n}` : 'Comble');

/** Un identifiant libre du bâtiment. */
function idLibre(prefixe: string, { locaux = [], pieces = [], passages = [] }: Batiment) {
  const pris = [...locaux, ...pieces, ...passages];
  let n = 1;
  while (pris.some((p) => p.id === `${prefixe}-${n}`)) n++;
  return `${prefixe}-${n}`;
}

/** Le bâtiment sans liste vide ; aucun quand une seule emprise n'a plus rien à dire. */
function allege(b: Batiment): Batiment | undefined {
  const suite: Batiment = { ...b };
  for (const cle of ['locaux', 'pieces', 'limites', 'passages'] as const) if (!suite[cle]?.length) delete suite[cle];
  return suite.emprises.length > 1 || Object.keys(suite).some((cle) => cle !== 'id' && cle !== 'emprises') ? suite : undefined;
}

export function monterLInterieur(options: OptionsDInterieur) {
  const { cadre, repere, catalogue } = options;
  const { metresPerTile: m, origineDuReleve: o } = repere;
  const chercher = <T extends Element = HTMLElement>(selecteur: string) => cadre.querySelector<T>(selecteur)!;
  const volet = chercher<HTMLDetailsElement>('[data-interieur]'), choixDuNiveau = chercher<HTMLSelectElement>('[data-niveau-interieur]');
  const liste = chercher('[data-dedans]'), signalements = chercher('[data-signalements]');
  const formulaireOuvert = chercher<HTMLFieldSetElement>('[data-formulaire-du-dedans]'), formulaireDuBatiment = chercher<HTMLFieldSetElement>('[data-formulaire-du-batiment]');
  const retirer = chercher<HTMLButtonElement>('[data-retirer-du-dedans]'), fixer = chercher<HTMLButtonElement>('[data-fixer-les-volees]');
  const aPoser = chercher<HTMLSelectElement>('[data-meuble-a-poser]'), capDuMeuble = chercher('[data-cap-du-meuble]'), lacet = chercher<HTMLInputElement>('[data-lacet]');
  const lumiere = chercher<HTMLFieldSetElement>('[data-lumiere-du-meuble]');
  const fixation = chercher<HTMLFieldSetElement>('[data-pose-facade]'), hauteur = chercher<HTMLInputElement>('[data-surelevation-meuble]');
  const cote = chercher<HTMLInputElement>('[data-cote-facade]'), decalage = chercher<HTMLInputElement>('[data-decalage-facade]'), elevation = chercher<HTMLInputElement>('[data-surelevation-facade]');
  const ton = chercher<HTMLSelectElement>('[data-ton-du-meuble]'), rayon = chercher<HTMLInputElement>('[data-rayon-du-meuble]');
  const tons = catalogue['lightTones.json'];
  ton.innerHTML = '<option value="">Ton du modèle</option>' + tons.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  aPoser.innerHTML = optionsDesDecors(catalogue);

  const trainDeVie = chercher<HTMLSelectElement>('[data-train-de-vie]');
  trainDeVie.innerHTML = Object.entries(options.trace.TRAINS_DE_VIE).map(([id, { label }]) => `<option value="${esc(id)}">${esc(label)}</option>`).join('');

  const auReleve = (p: Point): AuReleve => ({ x: auMillieme(p.x * m + o.x), z: auMillieme(p.y * m + o.z) });
  const enCases = ({ x, y }: Point): Point => ({ x: (x - o.x) / m, y: (y - o.z) / m });
  const surLePlan = ({ x, z }: AuReleve): Point => enCases({ x, y: z });

  let emprise: Emprise | undefined, niveau = 0, fige = false;
  /** Le rang, dans sa liste, de ce que le volet montre ouvert. */
  let ouverte: { liste: ListeDuDedans; id: string } | undefined;
  let elements: ElementDuFormulaire[] = [];

  const floorsDe = (e?: Emprise) => (e?.batisseur?.type === 'maisonMarchande' ? e.batisseur.floors : 0);
  const actif = () => volet.open && !!floorsDe(emprise);
  const vierges = new Map<string, Batiment>();
  function batiment(): Batiment {
    const e = emprise!, decrit = options.batiments().find((b) => b.emprises.includes(e.id));
    if (decrit) return decrit;
    if (!vierges.has(e.id)) vierges.set(e.id, { id: e.id, emprises: [e.id] });
    return vierges.get(e.id)!;
  }
  const siennes = (b: Batiment, parmi = options.emprises()) => parmi.filter((e) => b.emprises.includes(e.id));
  const lus = new WeakMap<Batiment, { emprises: Emprise[]; decors: readonly Decor[]; dedans: Interieur }>();
  let repos: ReturnType<typeof setTimeout> | undefined;
  /** Relit le dedans du bâtiment `b` quand les gestes s'arrêtent. */
  function relireAuRepos(b: Batiment) {
    clearTimeout(repos);
    repos = setTimeout(() => { lus.delete(b); montrer(emprise, fige); }, REPOS_MS);
  }
  const signales = new WeakSet<Interieur>();
  let verification: ReturnType<typeof setTimeout> | undefined;
  /** Liste le refus et les signalements de `dedans` ; ceux d'un dedans neuf se cherchent quand les gestes s'arrêtent. */
  function signaler(dedans: Interieur) {
    clearTimeout(verification);
    const attendre = !dedans.refus && !signales.has(dedans);
    signalements.setAttribute('aria-busy', String(attendre));
    if (attendre) { verification = setTimeout(() => { signales.add(dedans); signaler(dedans); }, REPOS_MS); return; }
    signalements.innerHTML = (dedans.refus ? [dedans.refus] : dedans.signalements).map((s) => `<li>${esc(s)}</li>`).join('');
  }
  /** Le dedans du bâtiment `b` parmi `parmi`, recalculé quand lui, l'une de ses emprises ou un décor de son secteur change ;
   *  au repos, si seul un ajout pendu à ses façades change. */
  function lire(b: Batiment, parmi = options.emprises()): Interieur {
    const emprises = siennes(b, parmi), secteur = options.secteur(b), { decors } = secteur, lu = lus.get(b);
    if (lu && lu.decors === decors && lu.emprises.length === emprises.length) {
      if (emprises.every((e, i) => e === lu.emprises[i])) return lu.dedans;
      if (!lu.dedans.refus && emprises.every((e, i) => options.trace.memeDedans(lu.emprises[i], e))) {
        relireAuRepos(b);
        return lu.dedans;
      }
    }
    const dedans = options.trace.interieurDuTrace(parmi, b, secteur, repere, catalogue);
    lus.set(b, { emprises, decors, dedans });
    return dedans;
  }
  /** Le refus que le plan oppose au bâtiment `b` parmi les emprises `parmi`, ou rien. */
  const refus = (b: Batiment, parmi: Emprise[]): string | undefined => lire(b, parmi).refus;

  const ecrire = (b: Batiment, suite: Batiment) => options.ecrire(b, allege(suite));
  /** Les contours du niveau, en cases : les façades, puis les pièces. */
  function contours(): Point[][] {
    const b = batiment();
    return [
      ...siennes(b).flatMap((e) => (e.batisseur?.type === 'maisonMarchande' && niveau <= e.batisseur.floors ? [contourDuNiveau(e.contour, e.batisseur.retraitsDeNiveau, Math.max(0, niveau), m)] : [])),
      ...(b.pieces ?? []).filter((p) => p.niveau === niveau).map((p) => p.contour.map(surLePlan)),
    ];
  }

  const pieceOuverte = (b: Batiment) => (ouverte?.liste === 'pieces' ? b.pieces?.find((p) => p.id === ouverte!.id) : undefined);
  const passageOuvert = (b: Batiment) => (ouverte?.liste === 'passages' ? b.passages?.find((p) => p.id === ouverte!.id) : undefined);

  const meubleOuvert = (b: Batiment) => (ouverte?.liste === 'meubles' ? options.secteur(b).decors.find((d) => d.id === ouverte!.id) : undefined);
  const lieuDuMeuble = (b: Batiment, d: Decor) => lire(b).meubles.find((q) => q.id === d.id);

  /** Le mur du plan que vise `p` (cases) à moins de `porteeM`, et le point de son axe. */
  function murVise(p: Point, porteeM = PORTEE_DE_LA_PORTE_M) {
    const ici = { x: p.x * m + o.x, y: p.y * m + o.z };
    let limite = porteeM ** 2, vise: { a: Point; b: Point; epaisseur: number; contour: Point[]; point: Point } | undefined;
    for (const c of lire(batiment()).plan?.planchers ?? []) if (c.niveau === niveau) for (const { nature, a, b, epaisseur } of c.parois) {
      const d = nature === 'gardeCorps' ? Infinity : carreDeLaDistanceAuSegment(ici, a, b);
      if (d >= limite) continue;
      const t = ((ici.x - a.x) * (b.x - a.x) + (ici.y - a.y) * (b.y - a.y)) / distance(a, b) ** 2;
      limite = d;
      vise = { a, b, epaisseur, contour: c.contour, point: entre(a, b, Math.max(0, Math.min(1, t))) };
    }
    return vise;
  }

  const propAPoser = () => aPoser.value as NonNullable<Decor['decor']>['id'];
  /** Un identifiant libre dans la ville, hors de ceux de `pris`, pour un décor du type `prop` de la maison `maison`. */
  function ajouterLeMeuble(b: Batiment, placer: (id: string) => Decor[]) {
    const id = options.idDeDecorLibre(emprise!.id, aPoser.value), suite = placer(id);
    ouverte = { liste: 'meubles', id };
    options.ecrireLesDecors(b, suite);
  }
  /** La pose du meuble à poser au point `p` (cases). */
  function poseVisee(p: Point) {
    const ici = auReleve(p), mur = murVise(p, Infinity);
    return mur ? options.trace.poseAdossee(aPoser.value, ici, niveau, mur, PORTEE_DU_DOS_M, catalogue) : { ...ici, lacet: 180, niveau };
  }
  /** Le contour (cases) du meuble qu'un clic en `p` (cases) poserait. */
  const meubleVise = (p: Point): Point[] =>
    options.trace.poserLeMeuble([], 'vise', propAPoser(), poseVisee(p), repere, catalogue).flatMap((d) => options.trace.contourDuMeuble(d, repere, catalogue).map(enCases));
  /** Refuse un meuble dont l'ancre `p` (cases) sort des murs du niveau, ceux de la maison ou d'une cave creusée plus loin ; au rez-de-chaussée,
   *  la rue le reçoit, jamais la maison d'à côté. */
  function verifierLaPlace(p: Point) {
    const dans = (c: readonly Point[]) => options.trace.dansLeContour(p, c), b = batiment(), siens = niveau < 0 ? contours() : contours().slice(0, siennes(b).length);
    if (siens.some(dans)) return;
    if (niveau) throw new Error('Restez entre les murs de la maison.');
    const autre = options.emprises().find((e) => floorsDe(e) && !b.emprises.includes(e.id) && dans(e.contour));
    if (autre) throw new Error(`Ouvrez « ${autre.label || autre.id} » pour la meubler.`);
  }
  /** Déplace le meuble ouvert, ou le tourne. */
  function bouger(b: Batiment, d: Decor, vers: Partial<ReturnType<OperationsDuTrace['poseDuMeuble']>>) {
    options.ecrireLesDecors(b, options.trace.poserLeMeuble(options.secteur(b).decors, d.id, d.decor!.id, { ...options.trace.poseDuMeuble(d, repere, catalogue), ...vers }, repere, catalogue));
  }

  /** Les contours où s'aimantent l'outil `outil` ou, sans lui, la poignée tirée : ceux des pièces, jamais l'axe d'une volée. */
  const aimants = (outil?: OutilDInterieur): Point[][] =>
    (outil ? outil === 'piece' || outil === 'pieceDroite' || outil === 'couloir' || outil === 'vide' : ouverte?.liste === 'pieces') ? contours() : [];

  /** Le contour (cases) du couloir d'axe `axe`, à la largeur réglée. */
  function contourAutourDe(axe: readonly Point[]): readonly Point[] {
    const largeur = chercher<HTMLInputElement>('[data-largeur-du-couloir]');
    if (!largeur.checkValidity()) throw new Error('Un couloir fait au moins 0,8 m de large.');
    const contour = contourDuCouloir(axe, largeur.valueAsNumber / m, contours());
    if (!contour) throw new Error('L’axe du couloir revient sur lui-même.');
    return contour;
  }

  /** Pose ce que l'outil `outil` a tracé en `points` (cases). */
  function terminer(outil: OutilDInterieur, points: readonly Point[]) {
    const b = batiment(), trace = (outil === 'couloir' ? contourAutourDe(points) : points).map(auReleve);
    if (outil === 'piece' || outil === 'pieceDroite' || outil === 'couloir') {
      const pieces = b.pieces ?? [], id = idLibre('piece', b);
      const cave = niveau < 0 && b.caveM === undefined ? { caveM: PROFONDEUR_DE_CAVE_M } : {};
      ecrire(b, { ...b, ...cave, pieces: [...pieces, { id, label: `Pièce ${pieces.length + 1}`, niveau, contour: trace }] });
      ouverte = { liste: 'pieces', id };
    } else if (outil === 'vide') {
      const piece = pieceOuverte(b);
      if (!piece) throw new Error('Choisissez d’abord la pièce dont le plancher s’ouvre.');
      ecrire(b, { ...b, pieces: b.pieces!.map((p) => (p === piece ? { ...p, vides: [...p.vides ?? [], trace] } : p)) });
    } else if (outil === 'volee') {
      const passages = b.passages ?? [], id = idLibre('escalier', b);
      ecrire(b, { ...b, passages: [...passages, { type: 'volee', id, niveau, trajet: trace, largeurM: LARGEUR_DE_VOLEE_M }] });
      ouverte = { liste: 'passages', id };
    }
  }

  /** Les pièces du niveau dont `p` (cases) touche le bord, deux au plus, la plus proche d'abord. */
  function piecesAuBord(b: Batiment, p: Point): string[] {
    const ici = { x: p.x * m + o.x, y: p.y * m + o.z };
    const bords = (b.pieces ?? []).filter((q) => q.niveau === niveau).map((q) => {
      const c = q.contour.map(({ x, z }) => ({ x, y: z }));
      return { id: q.id, ecart: Math.min(...c.map((u, i) => carreDeLaDistanceAuSegment(ici, u, c[(i + 1) % c.length]))) };
    }).filter((q) => q.ecart < PORTEE_DE_LA_PORTE_M ** 2).sort((u, v) => u.ecart - v.ecart);
    if (!bords.length) throw new Error('Cliquez plus près du bord d’une pièce de ce niveau.');
    return bords.slice(0, 2).map((q) => q.id);
  }

  /** Joue le clic en `p` (cases) d'un outil d'un seul point, sur l'emprise `visee`. */
  function cliquer(outil: OutilDInterieur, p: Point, visee?: string) {
    const b = batiment();
    if (outil === 'reunir') {
      const autre = options.emprises().find((e) => e.id === visee);
      if (!autre || !floorsDe(autre)) throw new Error('Cliquez une maison.');
      if (b.emprises.includes(autre.id)) {
        if (b.emprises.length < 2) throw new Error('Cliquez une autre maison que celle-ci.');
        const { label, ...reste } = b, emprises = b.emprises.filter((id) => id !== autre.id);
        return ecrire(b, { ...reste, emprises, ...(label !== undefined && emprises.length > 1 && { label }) });
      }
      const deja = options.batiments().find((x) => x.emprises.includes(autre.id));
      if (deja) throw new Error(`« ${autre.label || autre.id} » a déjà son intérieur (${deja.id}).`);
      return ecrire(b, { ...b, emprises: [...b.emprises, autre.id] });
    }
    if (outil === 'mur') {
      const entre = piecesAuBord(b, p), sien = (l: Limite) => l.entre.length === entre.length && l.entre.every((id) => entre.includes(id));
      const forme = SUITE_DU_MUR[b.limites?.find(sien)?.forme ?? 'cloison'], autres = (b.limites ?? []).filter((l) => !sien(l)), { matiere, epaisseurM } = b.cloison ?? { matiere: 'stone', epaisseurM: ARCADE_NEUVE.pilierM };
      return ecrire(b, { ...b, limites: forme === 'cloison' ? autres : [...autres, forme === 'arcade' ? { forme, entre, traveeM: ARCADE_NEUVE.traveeM, matiere, epaisseurM: Math.max(epaisseurM, ARCADE_NEUVE.pilierM) } : { forme, entre }] });
    }
    if (outil === 'meuble') {
      verifierLaPlace(p);
      return ajouterLeMeuble(b, (id) => options.trace.poserLeMeuble(options.secteur(b).decors, id, propAPoser(), poseVisee(p), repere, catalogue));
    }
    const mur = murVise(p);
    if (!mur) throw new Error('Cliquez plus près d’un mur intérieur de ce niveau.');
    const passages = b.passages ?? [], id = idLibre('porte', b), { x, z } = auReleve(enCases(mur.point));
    ecrire(b, { ...b, passages: [...passages, { type: 'baie', id, niveau, x, z, largeurM: LARGEUR_DE_PORTE_M, hauteurM: HAUTEUR_DE_PORTE_M, battant: 'ferme' }] });
    ouverte = { liste: 'passages', id };
  }

  /** Ouvre dans le volet le meuble, sinon le passage, sinon la pièce, que vise `p` (cases). */
  function ouvrirAu(p: Point) {
    const b = batiment(), ici = { x: p.x * m + o.x, y: p.y * m + o.z };
    const loin = ({ x, z }: AuReleve) => Math.hypot(x - ici.x, z - ici.y);
    const meuble = lire(b).meubles.filter((q) => q.niveau === niveau && options.trace.dansLeContour(ici, q.contour)).pop();
    if (meuble) { ouverte = { liste: 'meubles', id: meuble.id }; return; }
    const passage = (b.passages ?? []).find((q) => q.niveau === niveau && (q.type === 'baie' ? loin(q) < q.largeurM / 2
      : q.trajet.slice(1).some((v, i) => carreDeLaDistanceAuSegment(ici, { x: q.trajet[i].x, y: q.trajet[i].z }, { x: v.x, y: v.z }) < (q.largeurM / 2) ** 2)));
    const piece = (b.pieces ?? []).find((q) => q.niveau === niveau && options.trace.dansLeContour(ici, q.contour.map(({ x, z }) => ({ x, y: z }))));
    ouverte = passage ? { liste: 'passages', id: passage.id } : piece && { liste: 'pieces', id: piece.id };
  }
  /** Le milieu d'un meuble (cases) et le bout du bras qui le tourne, devant lui. */
  function brasDe(d: Decor): [Point, Point] {
    const { x, z, lacet: cap } = options.trace.poseDuMeuble(d, repere, catalogue), a = cap * Math.PI / 180;
    return [surLePlan({ x, z }), surLePlan({ x: x + BRAS_DU_MEUBLE_M * Math.sin(a), z: z - BRAS_DU_MEUBLE_M * Math.cos(a) })];
  }
  /** Les points à tirer de ce qui est ouvert, en cases. */
  function poignees(): Point[] {
    const b = batiment(), piece = pieceOuverte(b), passage = passageOuvert(b), meuble = meubleOuvert(b);
    if (meuble) return (meuble.z ?? 0) === niveau && !lieuDuMeuble(b, meuble)?.enFacade ? brasDe(meuble) : [];
    if (piece?.niveau === niveau) return piece.contour.map(surLePlan);
    if (passage?.niveau === niveau) return passage.type === 'volee' ? passage.trajet.map(surLePlan) : [surLePlan(passage)];
    return [];
  }
  /** Tire la poignée de rang `rang` jusqu'en `vers` (cases) ; l'angle commun de deux pièces reste commun. */
  function tirer(rang: number, vers: Point) {
    const b = batiment(), piece = pieceOuverte(b), passage = passageOuvert(b), meuble = meubleOuvert(b);
    if (meuble) {
      const [milieu] = brasDe(meuble), cap = Math.atan2(vers.x - milieu.x, milieu.y - vers.y) * 180 / Math.PI;
      if (!rang) verifierLaPlace(vers);
      bouger(b, meuble, rang ? { lacet: Math.round(cap / PAS_DU_CAP_DEG) * PAS_DU_CAP_DEG } : auReleve(vers));
    } else if (piece) {
      const de = piece.contour[rang], but = auReleve(vers), suit = (p: AuReleve) => (Math.hypot(p.x - de.x, p.z - de.z) < 0.01 ? but : p);
      ecrire(b, { ...b, pieces: b.pieces!.map((p) => (p.niveau === niveau ? { ...p, contour: p.contour.map(suit) } : p)) });
    } else if (passage) {
      const mur = passage.type === 'baie' ? murVise(vers) : undefined, but = auReleve(mur ? enCases(mur.point) : vers);
      ecrire(b, { ...b, passages: b.passages!.map((p) => (p !== passage ? p : p.type === 'volee' ? { ...p, trajet: p.trajet.map((q, i) => (i === rang ? but : q)) } : { ...p, ...but })) });
    }
  }

  /** Le dessin du niveau, en éléments SVG ; `ecran` projette un point en cases. */
  function dessiner(ecran: (p: Point) => Point): string[] {
    if (!actif()) return [];
    const b = batiment(), { plan, batiment: complet, meubles } = lire(b), formes: string[] = [];
    const place = (p: Point) => ecran(enCases(p)), trace = (points: Point[]) => points.map((p) => { const { x, y } = place(p); return `${x},${y}`; }).join(' ');
    const segment = (p: Point, q: Point, classe: string) => { const u = place(p), v = place(q); formes.push(`<line x1="${u.x}" y1="${u.y}" x2="${v.x}" y2="${v.y}" class="${classe}"/>`); };
    const enPlan = (contour: readonly AuReleve[]) => contour.map(({ x, z }) => ({ x, y: z }));
    for (const contour of contours().slice(0, siennes(b).length)) formes.push(`<polygon class="ae-dedans" points="${contour.map((p) => { const { x, y } = ecran(p); return `${x},${y}`; }).join(' ')}"/>`);
    for (const p of b.pieces ?? []) if (p.niveau === niveau) {
      const contour = enPlan(p.contour), centre = place(centreDe(contour));
      formes.push(`<polygon class="ae-piece${p.id === ouverte?.id ? ' ae-ouverte' : ''}" points="${trace(contour)}"/>`, `<text x="${centre.x}" y="${centre.y}">${esc(p.label)}</text>`);
      for (const vide of p.vides ?? []) formes.push(`<polygon class="ae-vide" points="${trace(enPlan(vide))}"/>`);
    }
    for (const c of plan?.planchers ?? []) if (c.niveau === niveau) {
      for (const trou of c.trous) formes.push(`<polygon class="ae-vide" points="${trace(trou)}"/>`);
      for (const { nature, a, b: q, baies } of c.parois) {
        if (nature !== 'facade') segment(a, q, nature === 'gardeCorps' ? 'ae-garde-corps' : 'ae-cloison');
        const l = distance(a, q);
        if (nature !== 'gardeCorps') for (const { debut, fin } of baies) segment(entre(a, q, debut / l), entre(a, q, fin / l), 'ae-seuil');
      }
    }
    const dits = new Set((b.passages ?? []).map((p) => `${complet?.id}|${p.id}`));
    const cotes = new Set(plan?.planchers.filter((c) => c.niveau === niveau).map((c) => c.sol));
    for (const v of plan?.volees ?? []) {
      if (!cotes.has(v.bas) && !cotes.has(v.haut)) continue;
      const classe = `ae-volee${dits.has(v.passage) ? '' : ' ae-calculee'}${cotes.has(v.bas) ? '' : ' ae-arrivee'}`;
      for (const { marches, contour } of v.troncons) {
        const [g, h, i, j] = contour;
        formes.push(`<polygon class="${classe}" points="${trace(contour)}"/>`);
        for (let n = 1; n < marches; n++) segment(entre(g, h, n / marches), entre(j, i, n / marches), classe);
      }
      const { a } = v.troncons[0], fin = v.troncons[v.troncons.length - 1].b, tete = place(fin);
      segment(a, v.troncons[0].b, 'ae-montee');
      for (const t of v.troncons.slice(1)) segment(t.a, t.b, 'ae-montee');
      formes.push(`<circle class="ae-haut" cx="${tete.x}" cy="${tete.y}" r="4"/>`);
    }
    for (const q of meubles) if (q.niveau === niveau) {
      formes.push(`<polygon class="ae-meuble${q.signale ? ' ae-genant' : ''}${q.id === ouverte?.id ? ' ae-ouverte' : ''}" points="${trace(q.contour)}"/>`);
      if (q.id === ouverte?.id) { const u = place(centreDe(q.contour)); formes.push(`<text x="${u.x}" y="${u.y - 10}">${esc(q.nom)}</text>`); }
    }
    const bras = meubleOuvert(b);
    if (bras && (bras.z ?? 0) === niveau && !lieuDuMeuble(b, bras)?.enFacade) { const [u, v] = brasDe(bras).map(ecran); formes.push(`<line x1="${u.x}" y1="${u.y}" x2="${v.x}" y2="${v.y}" class="ae-montee"/>`); }
    return formes;
  }

  const branchesDe = (b: Batiment) => ['valeur/chantier', 'valeur/caveM', 'valeur/cloison', 'valeur/dallage', 'valeur/locaux', 'valeur/limites', ...(b.emprises.length > 1 ? ['valeur/label'] : [])];
  const TRACE = /^valeur\/(pieces|passages)\/\d+\/(contour|trajet|vides\/\d+\/|x$|z$|id$|type$)/;
  function montrerLesFormulaires(b: Batiment) {
    const f = options.formulaire.formulaireDeBatiment(b, catalogue);
    const general = elementsDuTrace(b.id, f, () => branchesDe(b));
    const objet = pieceOuverte(b) ?? passageOuvert(b), rang = objet && (b[ouverte!.liste as 'pieces' | 'passages'] as readonly { id: string }[]).indexOf(objet);
    const ici = `valeur/${ouverte?.liste}/${rang}/`;
    const siens = objet ? elementsDuTrace(b.id, f, () => [ici]).filter((el) => el.id.startsWith(ici) && !TRACE.test(el.id)) : [];
    elements = [...general, ...siens];
    formulaireDuBatiment.innerHTML = aLaSuite(general, options.dessins);
    formulaireOuvert.innerHTML = aLaSuite(siens, options.dessins);
    const meuble = meubleOuvert(b);
    retirer.hidden = !objet && !meuble;
    chercher('[data-remplacement]').hidden = !meuble;
    const { surelevationMaxM: plafond, enFacade } = (meuble && lieuDuMeuble(b, meuble)) ?? {};
    capDuMeuble.hidden = !meuble || !!enFacade;
    chercher('[data-hauteur-fixation]').hidden = plafond === undefined;
    if (meuble && plafond !== undefined) {
      hauteur.max = String(plafond);
      hauteur.value = String(meuble.sureleveM ?? 0);
    }
    if (meuble) lacet.value = String(options.trace.poseDuMeuble(meuble, repere, catalogue).lacet);
    const modele = meuble && catalogue['props.json'].find((p) => p.id === meuble.decor?.id)?.light;
    lumiere.hidden = !modele;
    if (modele) {
      ton.value = meuble.light?.tone?.id ?? '';
      rayon.placeholder = `Modèle : ${modele.radiusM} m`;
      rayon.value = String(meuble.light?.radiusM ?? '');
    }
  }

  let montre: { batiment: Batiment; dedans: Interieur; emprises: Emprise[]; niveau: number; ouverte?: string } | undefined;
  /** Montre l'intérieur de l'emprise `e` ; `enCours`, ses formulaires attendent la fin d'un geste. */
  function montrer(e: Emprise | undefined, enCours: boolean) {
    fige = enCours;
    if (e?.id !== emprise?.id) { ouverte = undefined; niveau = 0; }
    emprise = e;
    const floors = floorsDe(e);
    volet.hidden = !floors;
    fixation.disabled = hauteur.disabled = lumiere.disabled = formulaireOuvert.disabled = formulaireDuBatiment.disabled = retirer.disabled = fige;
    if (!actif()) { montre = undefined; clearTimeout(verification); return; }
    const b = batiment(), emprises = siennes(b), hauts = Math.max(...emprises.map(floorsDe));
    if (niveau > hauts) niveau = hauts;
    fixation.hidden = niveau !== 0;
    cote.max = String(emprise!.contour.length - 1);
    if (ouverte && !pieceOuverte(b) && !passageOuvert(b) && !meubleOuvert(b)) ouverte = undefined;
    const dedans = lire(b);
    if (montre?.batiment === b && montre.dedans === dedans && montre.niveau === niveau && montre.ouverte === ouverte?.id && montre.emprises.length === emprises.length && emprises.every((x, i) => x === montre!.emprises[i])) return;
    montre = { batiment: b, dedans, emprises, niveau, ouverte: ouverte?.id };
    choixDuNiveau.innerHTML = Array.from({ length: hauts + 2 }, (_, i) => `<option value="${i - 1}"${i - 1 === niveau ? ' selected' : ''}>${nomDuNiveau(i - 1, hauts)}</option>`).join('');
    const propres = new Set((b.passages ?? []).map((p) => p.id));
    const calculees = (dedans.batiment?.passages ?? []).filter((p) => !propres.has(p.id));
    fixer.hidden = !calculees.length;
    signaler(dedans);
    const ligne = (cle: ListeDuDedans, id: string, texte: string) => `<li><button type="button" data-dedans-liste="${cle}" data-dedans-id="${esc(id)}" aria-pressed="${ouverte?.id === id && ouverte.liste === cle}">${esc(texte)}</button></li>`;
    const etagesAuPied = ({ x, z }: AuReleve) => floorsDe(emprises.find((e) => options.trace.dansLeContour(enCases({ x, y: z }), e.contour)) ?? emprises[0]);
    const nomDuPassage = (p: Passage) => (p.type === 'volee' ? `Escalier vers ${nomDuNiveau(p.niveau + 1, etagesAuPied(p.trajet[0])).toLowerCase()}` : p.battant ? 'Porte' : 'Ouverture');
    liste.innerHTML = [
      ...(b.pieces ?? []).filter((p) => p.niveau === niveau).map((p) => ligne('pieces', p.id, p.releveM ? `${p.label} (${avecSigne(p.releveM, (m) => m.toLocaleString('fr'))} m)` : p.label)),
      ...(b.passages ?? []).filter((p) => p.niveau === niveau).map((p) => ligne('passages', p.id, `${nomDuPassage(p)} · ${p.id}`)),
      ...calculees.filter((p) => p.niveau === niveau).map((p) => `<li class="ae-calcul">${esc(nomDuPassage(p))} · calculé</li>`),
      ...dedans.meubles.filter((q) => q.niveau === niveau).map((q) => ligne('meubles', q.id, `${q.nom}${q.enFacade ? ' · façade' : q.dehors ? ' · rue' : ''}${q.signale ? ' · mal placé' : ''}`)),
    ].join('');
    montrerLesFormulaires(b);
  }

  function jouer(jeu: Jeu) {
    const b = batiment(), geste = gesteDuTrace(jeu, elements);
    if (!geste || geste.geste !== 'valeur' || geste.porteur !== b.id) return;
    const ecrite = options.formulaire.ecritureDeBatiment(b, geste.chemin, geste.valeur, catalogue);
    if (!ecrite.ok) throw new Error(refusDeValeurDit(ecrite.refus, geste.chemin));
    ecrire(b, ecrite.valeur);
  }
  for (const formulaire of [formulaireOuvert, formulaireDuBatiment]) brancherLesElements(formulaire, (jeu) => options.tenter(() => jouer(jeu)));
  volet.addEventListener('toggle', (ev) => { if (ev.target === volet) options.rafraichir(); });
  choixDuNiveau.addEventListener('change', () => { niveau = Number(choixDuNiveau.value); ouverte = undefined; choixDuNiveau.blur(); options.rafraichir(); });
  liste.addEventListener('click', (ev) => {
    const ligne = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-dedans-id]') : null;
    if (!ligne) return;
    const { dedansListe, dedansId } = ligne.dataset;
    ouverte = ouverte?.id === dedansId ? undefined : { liste: dedansListe as ListeDuDedans, id: dedansId! };
    options.rafraichir();
  });
  retirer.addEventListener('click', () => options.tenter(() => {
    const b = batiment(), { liste: cle, id } = ouverte!;
    ouverte = undefined;
    if (cle === 'meubles') return options.ecrireLesDecors(b, options.trace.retirerLeMeuble(options.secteur(b).decors, id));
    ecrire(b, cle === 'passages' ? { ...b, passages: b.passages!.filter((p) => p.id !== id) }
      : { ...b, pieces: b.pieces!.filter((p) => p.id !== id), limites: b.limites?.filter((l) => !l.entre.includes(id)) });
  }));
  chercher('[data-remplacer]').addEventListener('click', () => options.tenter(() => {
    const b = batiment(), d = meubleOuvert(b)!;
    options.ecrireLesDecors(b, options.trace.remplacerLesMeubles(options.secteur(b).decors, d.decor!.id, propAPoser(), repere, catalogue, chercher<HTMLInputElement>('[data-semblables]').checked ? undefined : d.id));
  }));
  chercher('[data-cloisonner]').addEventListener('click', () => options.tenter(() => {
    const b = batiment(), suite = options.trace.cloisonnerLesNiveaux(options.emprises(), b, options.secteur(b), repere, catalogue, trainDeVie.value as keyof typeof options.trace.TRAINS_DE_VIE);
    if (!suite) throw new Error('Chaque niveau de cette maison a déjà ses pièces.');
    ouverte = undefined;
    ecrire(b, suite);
  }));
  chercher('[data-meubler]').addEventListener('click', () => options.tenter(() => {
    const b = batiment(), secteur = options.secteur(b), pris = new Set<string>();
    const poses = options.trace.meublerLesNiveauxVides(options.emprises(), b, secteur, repere, catalogue, trainDeVie.value as keyof typeof options.trace.TRAINS_DE_VIE, (maison, prop) => {
      const id = options.idDeDecorLibre(maison, prop, pris);
      pris.add(id);
      return id;
    });
    if (!poses.length) throw new Error('Chaque niveau de cette maison a déjà ses meubles, ou n’a pas la place d’en recevoir.');
    ouverte = undefined;
    options.ecrireLesDecors(b, [...secteur.decors, ...poses]);
  }));
  chercher('[data-ranger]').addEventListener('click', () => options.tenter(() => {
    const b = batiment(), secteur = options.secteur(b), decors = options.trace.rangerLesMeubles(options.emprises(), b, secteur, repere, catalogue);
    if (decors.length === secteur.decors.length && decors.every((d, i) => d === secteur.decors[i])) throw new Error('Aucun meuble de cette maison n’a de meilleure place.');
    options.ecrireLesDecors(b, decors);
  }));
  // Le bâtiment part d'abord : refusé, il ne dirait plus ses meubles.
  chercher('[data-vider]').addEventListener('click', () => options.tenter(() => {
    ouverte = undefined;
    const plein = batiment();
    ecrire(plein, { id: plein.id, emprises: plein.emprises });
    const b = batiment(), dedans = new Set(lire(b).meubles.filter((m) => !m.dehors && !m.enFacade).map((m) => m.id));
    options.ecrireLesDecors(b, options.secteur(b).decors.filter((d) => !dedans.has(d.id)));
  }));
  chercher('[data-fixer-facade]').addEventListener('click', () => options.tenter(() => {
    const b = batiment(), pose = { cote: cote.valueAsNumber, x: decalage.valueAsNumber, sureleveM: elevation.valueAsNumber, niveau };
    ajouterLeMeuble(b, (id) => [...options.secteur(b).decors, options.trace.fixerEnFacade(emprise!, id, propAPoser(), pose, repere, catalogue)]);
  }));
  hauteur.addEventListener('change', () => options.tenter(() => {
    const b = batiment(), meuble = meubleOuvert(b)!;
    if (!hauteur.checkValidity()) {
      const depasse = hauteur.validity.rangeOverflow;
      hauteur.value = String(meuble.sureleveM ?? 0);
      throw new Error(depasse ? 'Le décor dépasserait la hauteur du mur.' : 'La surélévation doit être positive ou nulle.');
    }
    const suite = { ...meuble };
    if (hauteur.valueAsNumber) suite.sureleveM = hauteur.valueAsNumber;
    else delete suite.sureleveM;
    options.ecrireLesDecors(b, options.secteur(b).decors.map((d) => d === meuble ? suite : d));
  }));
  const tourner = (vers: (cap: number) => number) => options.tenter(() => {
    const b = batiment(), d = meubleOuvert(b)!;
    bouger(b, d, { lacet: vers(options.trace.poseDuMeuble(d, repere, catalogue).lacet) });
  });
  lacet.addEventListener('change', () => { if (lacet.value !== '') tourner(() => Number(lacet.value)); });
  const reglerLaLumiere = () => options.tenter(() => {
    const b = batiment(), meuble = meubleOuvert(b)!;
    const tone = tons.find((t) => t.id === ton.value)?.id;
    const radiusM = rayon.value === '' ? undefined : rayon.valueAsNumber;
    if (rayon.validity.badInput || (radiusM !== undefined && (!Number.isFinite(radiusM) || radiusM < 0))) {
      rayon.value = String(meuble.light?.radiusM ?? '');
      throw new Error('Le rayon doit être un nombre positif ou nul.');
    }
    const suite = { ...meuble };
    if (tone === undefined && radiusM === undefined) delete suite.light;
    else suite.light = { ...(tone !== undefined && { tone: { id: tone } }), ...(radiusM !== undefined && { radiusM }) };
    options.ecrireLesDecors(b, options.secteur(b).decors.map((d) => d === meuble ? suite : d));
  });
  ton.addEventListener('change', reglerLaLumiere);
  rayon.addEventListener('change', reglerLaLumiere);
  chercher('[data-quart-de-tour]').addEventListener('click', () => tourner((cap) => cap + 90));
  fixer.addEventListener('click', () => options.tenter(() => {
    const b = batiment(), propres = new Set((b.passages ?? []).map((p) => p.id));
    const calculees = lire(b).batiment!.passages!.filter((p) => !propres.has(p.id))
      .map((p) => (p.type === 'volee' ? { ...p, trajet: p.trajet.map(({ x, z }) => ({ x: auMillieme(x), z: auMillieme(z) })) } : p));
    ecrire(b, { ...b, passages: [...b.passages ?? [], ...calculees] });
  }));

  return { actif, montrer, dessiner, meubleVise, aimants, ouvrirAu, poignees, tirer, terminer, cliquer, refus, murVise: (p: Point) => { const v = murVise(p); return v && { a: enCases(v.a), b: enCases(v.b), point: enCases(v.point) }; } };
}
