/**
 * LA CARTE DU MONDE EN SCÈNE (MyEdO/game#7801) : la carte cadrée sur les lieux où mènent les routes d'ici, chacun à son étiquette ; à droite celui
 * qu'on vise, ses moyens, ce qu'ils durent et coûtent, et le geste qui part. Chaînes HTML que dessinent `carteDuMondeDeScene.css` et
 * `routeDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Plan, PointDuPlan } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { gesteDe } from './elementsDeScene';
import { choixDe, de } from './epreuve';
import { fenetreDeScene } from './fenetreDeScene';
import { esc } from './kit';
import { appelDeScene, ligneDeScene, outilsDeScene, panneauDeScene } from './piecesDeScene';
import { pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

/** Le gabarit de la carte du monde. */
export const CARTE_DU_MONDE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-monde' } as const;

/** Ce que le kit écrit lui-même à la carte. */
const MOTS = { carte: 'Carte du monde', ici: 'Le groupe est ici', partir: 'Prendre la route', ordonner: 'Donner l’ordre',
  sansFrais: 'sans frais', parTete: 'par tête', pourTous: 'pour le groupe', sansRoute: 'Aucune route n’y mène directement d’ici.' };

/** Ce que la page tient de la carte : le lieu `choisi` (l'id d'un point du plan), le `moyen` pris et la `classe` de sa place. */
export interface TenueDeLaCarte { choisi?: string; moyen?: string; classe?: string }
type Zones = Partial<Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.corps' | 'fenetre.gestes'>>;
/** `feuille` : le dessin de la carte à ce qu'elle montre, qui tait le nom des lieux que l'écran nomme (HTML) ; `fenetre` : les zones de celle qu'ouvre un départ
 *  qui attend l'aube, devant la carte. */
export interface VueDeLaCarteDuMonde { zones: Zones; tenue: TenueDeLaCarte; feuille: (cadrage: CadrageDeLaCarte, nommes: ReadonlySet<string>) => string; fenetre?: Zones; refus: string | null }

/** Un départ vers un lieu : sa route (l'id de son entité), la longueur qu'elle a, le geste de son moyen. */
interface Depart { id: string; distance: string; moyen: Bouton }
/** Un lieu où mènent des routes d'ici : son id au plan, son nom, ses départs. */
interface Destination { id: string; nom: string; departs: Depart[] }
/** Les lieux où mènent les trajets du corps, dans leur ordre, chacun les départs de toutes ses routes. */
function destinationsDe(corps: readonly Element[]): Destination[] {
  const lieux = new Map<string, Destination>();
  for (const e of corps) {
    if (e.type !== 'entite' || !e.id.startsWith('trajet/')) continue;
    for (const c of choixDe(e.elements)) for (const moyen of c.valeurs) {
      const id = moyen.sur ?? e.id;
      const lieu = lieux.get(id) ?? { id, nom: e.nom, departs: [] };
      lieu.departs.push({ id: `${e.id}/${moyen.id}`, distance: c.libelle, moyen });
      lieux.set(id, lieu);
    }
  }
  return [...lieux.values()];
}
/** Les longueurs des routes de `l`, chacune une fois. */
const distancesDe = (l: Destination): string[] => [...new Set(l.departs.map((p) => p.distance))];
const lieuDuPoint = (p: PointDuPlan): string => p.sortie?.lieu ?? p.id;

/** La feuille de la carte, en unités de l'écran (`--u`), où se placent ses étiquettes. */
const FOND = { largeur: 1180, hauteur: 840 };
/** Ce que la carte montre de son plan : la `boite` qui remplit son cadre, au repère de celui du plan, et le `niveau` de
 *  zoom qui en donne les noms. */
export interface CadrageDeLaCarte { niveau: number; boite: { x: number; y: number; largeur: number; hauteur: number } }
/** La place que laisse le bord de la carte à chaque lieu qu'elle cadre, en unités de l'écran. */
const MARGE = { x: 70, y: 70 };
/** Le cadrage le plus proche qui montre tous les lieux `points`, sur leur milieu : au niveau le plus fort qui les tient, sinon au
 *  plus juste ; la carte n'y sort de son emprise que si elle ne remplit pas la feuille. Sans deux lieux à tenir, l'emprise
 *  entière ; un plan schématique remplit sa place. */
function cadrer({ cadre: repere, emprise, niveaux }: Plan, points: readonly PointDuPlan[]): CadrageDeLaCarte {
  const { w, h } = repere ?? { w: FOND.largeur, h: FOND.hauteur };
  const e = { x: emprise.x * w, y: emprise.y * h, largeur: emprise.largeur * w, hauteur: emprise.hauteur * h };
  if (!repere) return { niveau: 0, boite: e };
  const allure = FOND.largeur / FOND.hauteur, [pleine, entiere] = [Math.min(e.largeur, e.hauteur * allure), Math.max(e.largeur, e.hauteur * allure)];
  const [xs, ys] = [points.map((p) => p.x * w), points.map((p) => p.y * h)];
  const pose = (vs: readonly number[], debut: number, etendue: number, boite: number) =>
    (boite > etendue ? debut + (etendue - boite) / 2 : Math.max(debut, Math.min(debut + etendue - boite, (Math.min(...vs) + Math.max(...vs) - boite) / 2)));
  const boiteDe = (largeur: number) => {
    const hauteur = largeur / allure;
    return { x: pose(xs, e.x, e.largeur, largeur), y: pose(ys, e.y, e.hauteur, hauteur), largeur, hauteur };
  };
  if (points.length < 2) return { niveau: 0, boite: boiteDe(entiere) };
  const tient = ({ x, y, largeur, hauteur }: CadrageDeLaCarte['boite']) => {
    const px = largeur / FOND.largeur, dans = (vs: readonly number[], debut: number, etendue: number, marge: number) => vs.every((v) => v >= debut + marge * px && v <= debut + etendue - marge * px);
    return dans(xs, x, largeur, MARGE.x) && dans(ys, y, hauteur, MARGE.y);
  };
  for (let niveau = niveaux.length - 1; niveau >= 0; niveau--) if (tient(boiteDe(pleine / niveaux[niveau]))) return { niveau, boite: boiteDe(pleine / niveaux[niveau]) };
  let boite = boiteDe(pleine);
  while (!tient(boite) && boite.largeur < 2 * entiere) boite = boiteDe(boite.largeur * 1.05);
  return { niveau: 0, boite };
}
/** La place du point `p` au fond de la carte, cadrée sur `boite`. */
function auFond(plan: Plan, { boite }: CadrageDeLaCarte, p: PointDuPlan): { x: number; y: number } {
  const { w, h } = plan.cadre ?? { w: FOND.largeur, h: FOND.hauteur };
  return { x: (p.x * w - boite.x) / boite.largeur * FOND.largeur, y: (p.y * h - boite.y) / boite.hauteur * FOND.hauteur };
}

const surLaFeuille = ({ x, y }: { x: number; y: number }): boolean => x >= 0 && x <= FOND.largeur && y >= 0 && y <= FOND.hauteur;
/** Une carte qui ne montre pas plus de lieux les dit tous à l'étiquette, où aucun nom ne passe son bord. */
const PEU_DE_LIEUX = 8;

/** Une étiquette de la carte : son point, la longueur de sa route, si l'on peut s'y rendre, si le groupe s'y tient. */
interface Etiquette { point: PointDuPlan; route: string; choisie: boolean; ici: boolean }
/** L'étiquette posée : au-dessus de son point ou `dessous`, centrée sur lui ou calée au `bord` qu'elle passerait. */
interface Posee extends Etiquette { x: number; y: number; dessous: boolean; bord?: 'gauche' | 'droite' }
/** Ce que prend une étiquette : une lettre, ses marges, sa hauteur, l'écart à son point, et ce qu'elle laisse au bord. */
const BOITE = { lettre: 13, marges: 40, haut: 46, ecart: 18, bord: 10 };
/** Les étiquettes `es` qui tiennent sur la carte sans se couvrir, la première d'abord ; un lieu sans place garde le nom que la carte lui donne. */
function poser(plan: Plan, cadrage: CadrageDeLaCarte, es: readonly Etiquette[]): Posee[] {
  const boites: { g: number; d: number; h: number; b: number }[] = [];
  return es.flatMap((e) => {
    const { x, y } = auFond(plan, cadrage, e.point);
    if (!surLaFeuille({ x, y })) return [];
    const large = BOITE.marges + `${e.point.nom} ${e.route}`.length * BOITE.lettre;
    const bord = x - large / 2 < BOITE.bord ? 'gauche' : x + large / 2 > FOND.largeur - BOITE.bord ? 'droite' : undefined;
    const g = bord === 'gauche' ? BOITE.bord : bord === 'droite' ? FOND.largeur - BOITE.bord - large : x - large / 2;
    for (const dessous of [e.ici, !e.ici]) {
      const h = dessous ? y + BOITE.ecart : y - BOITE.ecart - BOITE.haut;
      const boite = { g, d: g + large, h, b: h + BOITE.haut };
      if (h < BOITE.bord || boite.b > FOND.hauteur - BOITE.bord || boites.some((p) => boite.g < p.d && p.g < boite.d && boite.h < p.b && p.h < boite.b)) continue;
      boites.push(boite);
      return [{ ...e, x, y, dessous, ...(bord ? { bord } : {}) }];
    }
    return [];
  });
}
const part = (n: number, sur: number): string => `${(100 * n / sur).toFixed(3)}%`;
const enU = (n: number): string => `calc(${n.toFixed(1)} * var(--u))`;
/** L'étiquette `e` sur la carte, sa pointe à son point. */
function etiquette(e: Posee): string {
  const pose = e.bord === 'gauche' ? `left:${enU(BOITE.bord)};--pointe:${enU(e.x - BOITE.bord)}` : e.bord === 'droite' ? `right:${enU(BOITE.bord)};--pointe:calc(100% - ${enU(FOND.largeur - BOITE.bord - e.x)})` : `left:${part(e.x, FOND.largeur)}`;
  return `<button type="button" class="gs-etiquette${e.bord ? '' : ' centre'}${e.dessous ? ' dessous' : ''}${e.ici ? ' ici' : ''}" data-carte-lieu="${esc(lieuDuPoint(e.point))}" aria-pressed="${e.choisie}" style="${pose};top:${part(e.y, FOND.hauteur)}"><b>${
    esc(e.point.nom)}</b>${e.route ? ` <em>${esc(e.route)}</em>` : ''}</button>`;
}

/** `moyen` est un ordre que l'on donne d'ici, sans partir : il n'a pas de route à dire. */
const estUnOrdre = (moyen: Bouton): boolean => !moyen.couple;
/** Un moyen de s'y rendre, une ligne par classe de place : sa durée, sa longueur quand les routes diffèrent, ce qu'il coûte. */
function moyenDeVoyage({ id, moyen, distance }: Depart, pris: Bouton | undefined, longueur: boolean): string {
  const nom = moyen.couple?.rubrique ?? moyen.libelle, precision = [moyen.couple?.valeur, longueur ? distance : ''].filter(Boolean).join(' · ') || null;
  if (moyen.classes?.length) {
    return moyen.classes.map((c) => ligneDeScene({
      nom: `${nom}, ${c.libelle.toLowerCase()}`, precision, marques: esc([c.prix, MOTS.parTete].filter(Boolean).join(' ')), tenue: c === pris, attrs: `data-carte-moyen="${esc(id)}" data-carte-classe="${esc(c.id)}"`, dit: c.refus,
    })).join('');
  }
  return ligneDeScene({ nom, precision, marques: esc(estUnOrdre(moyen) ? '' : moyen.prix ? `${moyen.prix} ${MOTS.pourTous}` : MOTS.sansFrais), tenue: moyen === pris, attrs: `data-carte-moyen="${esc(id)}"`, dit: moyen.refus });
}

/** La carte du monde des zones `zones` ; vide hors d'elle. */
export function carteDuMondeDeScene({ zones: z, tenue: { choisi, moyen, classe }, feuille, fenetre, refus }: VueDeLaCarteDuMonde, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], plan = de(corps, 'plan').find((e) => e.id === 'carte/plan');
  if (!plan) return '';
  const destinations = destinationsDe(corps), ici = plan.points.find((p) => p.ton === 'alerte');
  const abords = [ici, ...destinations.map((x) => plan.points.find((p) => lieuDuPoint(p) === x.id))].filter((p): p is PointDuPlan => !!p), cadrage = cadrer(plan, abords);
  const entete = { classe: 'gs-monde', titre: plan.nom ?? MOTS.carte };
  if (fenetre) return pleinEcranDeScene({ ...entete, fond: `<div class="gs-surface">${feuille(cadrage, new Set())}</div>`, pied: fenetreDeScene({ zones: fenetre, rencontre: null, refus }, d) });
  // Le lieu choisi, sinon le premier où une route mène ; son moyen et sa classe, sinon les premiers qui partent.
  const lieu = plan.points.find((p) => lieuDuPoint(p) === choisi) ?? plan.points.find((p) => lieuDuPoint(p) === destinations[0]?.id);
  const versLui = lieu && destinations.find((x) => x.id === lieuDuPoint(lieu));
  const pris = versLui?.departs.find((p) => p.id === moyen) ?? versLui?.departs.find((p) => p.moyen.refus === null) ?? versLui?.departs[0];
  const classes = pris?.moyen.classes ?? [], depart = (pris?.id === moyen && classes.find((c) => c.id === classe)) || (classes.find((c) => c.refus === null) ?? classes[0] ?? pris?.moyen);
  const routeDe = (p: PointDuPlan): string => distancesDe(destinations.find((x) => x.id === lieuDuPoint(p)) ?? { id: '', nom: '', departs: [] }).join(' / ');
  const visibles = plan.points.filter((p) => surLaFeuille(auFond(plan, cadrage, p)));
  const nommes = [ici, lieu, ...abords, ...(visibles.length > PEU_DE_LIEUX ? [] : visibles)].filter((p, k, tous): p is PointDuPlan => !!p && tous.indexOf(p) === k);
  const etiquettes = poser(plan, cadrage, nommes.map((point) => ({ point, route: routeDe(point), choisie: point === lieu, ici: point === ici })));
  const reprendre = de(corps, 'bouton').find((e) => e.id === 'carte/reprendre');
  return pleinEcranDeScene({
    ...entete, fond: '',
    droite: outilsDeScene([...(reprendre ? [gesteDe(reprendre)] : []), ...de(z['fenetre.gestes'] ?? [], 'bouton').filter((b) => b.id.startsWith('fenetreFermer')).map((b) => gesteDe(b, 'Échap'))]),
    pied: `<div class="gs-devant gs-chrome gs-sur-la-carte"><div class="gs-defile"><div class="gs-feuille" style="--largeur:${FOND.largeur};--hauteur:${FOND.hauteur}">${
      feuille(cadrage, new Set(etiquettes.map((e) => e.point.id)))}${etiquettes.map(etiquette).join('')}</div></div>${lieu ? panneauDeScene({
      titre: lieu.nom, sousTitre: [lieu.nature, lieu === ici ? MOTS.ici : routeDe(lieu)].filter(Boolean).join(' · ') || null, cle: lieu.id,
      corps: refusDeScene(refus) + (versLui ? versLui.departs.map((p) => moyenDeVoyage(p, p === pris ? depart : undefined, distancesDe(versLui).length > 1)).join('') : lieu === ici ? '' : `<p>${MOTS.sansRoute}</p>`),
      pied: pris && depart ? appelDeScene({ ...gesteDe(depart), nom: estUnOrdre(pris.moyen) ? MOTS.ordonner : MOTS.partir, precision: depart.refus ?? undefined, touche: 'Entrée' }) : '',
    }, d) : refusDeScene(refus)}</div>`,
  });
}
