/**
 * La carte du monde au kit (MyEdO/game#7160, #4411) : la carte, le lieu où se tient le groupe et ceux où il peut se rendre
 * en étiquettes à leur place ; à droite le lieu choisi, ce qu'il est, sa route, ses moyens et ce qu'ils coûtent, et le
 * départ au pied ; au bas le groupe et ses bourses, ou la fenêtre qui tient la main. Chaînes HTML que dessine
 * `carteDuMonde.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Plan, PointDuPlan } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { bouton, gesteDuBouton, type DessinsDeLHote } from './elements';
import { fenetreHorsDuCombat } from './epreuve';
import type { Gabarit } from './gabarits';
import { cadre, esc, medaillon, plaque, retour } from './kit';
import { auxSeparateurs, separateur } from './listes';
import { glose, nom, sousTitre, titre } from './textes';

export const CARTE_DU_MONDE = {
  titre: { icone: 'expedition/cartographie', zone: 'fenetre.corps' },
  cadres: [
    { role: 'carte-du-monde', ruban: '', fond: 'parchemin', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: 'Destination', zones: ['fenetre.corps'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même à la carte. */
const MOTS = { carte: 'Carte du monde', connus: 'lieux connus du groupe', ici: 'le groupe est ici', partir: 'Prendre la route', ordonner: 'Donner l’ordre',
  sansFrais: 'sans frais', parTete: 'par tête', pourTous: 'pour le groupe', sansRoute: 'Aucune route n’y mène directement d’ici.' };

/** Ce que la page tient de la carte : le lieu `choisi` (l'id d'un point du plan), le `moyen` pris et la `classe` de sa
 *  place ; `feuille`, le dessin sous les étiquettes à ce qu'elle montre, qui tait le nom des lieux qu'elles nomment ; `fenetre`, les zones
 *  de celle qu'ouvre un départ qui attend l'aube, à la place du groupe. */
export interface TenueDeLaCarte { choisi?: string; moyen?: string; classe?: string; feuille?: (cadrage: CadrageDeLaCarte, nommes: ReadonlySet<string>) => string; fenetre?: Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.corps' | 'fenetre.gestes'> }

type Zones = Partial<Pick<ZonesDeLEcran, 'fenetre.corps' | 'fenetre.gestes' | 'groupe.heros'>>;

/** Un départ vers un lieu : sa route (l'id de son entité), la longueur qu'elle a, le geste de son moyen. */
interface Depart { id: string; distance: string; moyen: Bouton }
/** Un lieu où mènent des routes d'ici : son id au plan, son nom, ses départs. */
interface Destination { id: string; nom: string; departs: Depart[] }
/** Les lieux où mènent les trajets du corps, dans leur ordre, chacun les départs de toutes ses routes. */
function destinationsDe(corps: readonly Element[]): Destination[] {
  const lieux = new Map<string, Destination>();
  for (const e of corps) {
    if (e.type !== 'entite' || !e.id.startsWith('trajet/')) continue;
    for (const c of e.elements.filter((x): x is Choix => x.type === 'choix')) for (const moyen of c.valeurs) {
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

/** Le fond du cadre de la carte, en pixels de la scène, où se placent ses étiquettes. */
const FOND = { largeur: CADRES['carte-du-monde'][2] - 16, hauteur: CADRES['carte-du-monde'][3] - 16 };
/** Ce que la carte montre de son plan : la `boite` qui remplit son cadre, au repère de celui du plan, et le `niveau` de
 *  zoom qui en donne les noms. */
export interface CadrageDeLaCarte { niveau: number; boite: { x: number; y: number; largeur: number; hauteur: number } }
/** La place que laisse le bord de la carte à chaque lieu qu'elle cadre, en pixels de la scène. */
const MARGE = { x: 48, y: 48 };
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

/** Une étiquette de la carte : son point, ce qu'elle dit sous son nom, si l'on peut s'y rendre, si le groupe s'y tient. */
interface Etiquette { point: PointDuPlan; sous: string; choisie: boolean; ici: boolean }
/** L'étiquette `e` posée : au-dessus de son point ou `dessous`, centrée sur lui ou calée au `bord` qu'elle passerait. */
interface Posee extends Etiquette { x: number; y: number; dessous: boolean; bord?: 'gauche' | 'droite' }
/** Ce que prend une étiquette : une lettre de son nom et de ce qu'elle est, son médaillon et ses marges, un visage, sa
 *  hauteur, l'écart à son point, et ce qu'elle laisse au bord. */
const BOITE = { nom: 8, sous: 7, marges: 58, visage: 29, haut: 42, ecart: 14, bord: 8 };
/** Les étiquettes `es` qui tiennent sur la carte sans se couvrir, la première d'abord ; un lieu sans place garde le nom
 *  que la carte lui donne. */
function poser(plan: Plan, cadrage: CadrageDeLaCarte, es: readonly Etiquette[], visages: number): Posee[] {
  const boites: { g: number; d: number; h: number; b: number }[] = [];
  return es.flatMap((e) => {
    const { x, y } = auFond(plan, cadrage, e.point);
    if (x < 0 || x > FOND.largeur || y < 0 || y > FOND.hauteur) return [];
    const large = BOITE.marges + Math.max(e.point.nom.length * BOITE.nom, e.sous.length * BOITE.sous) + (e.ici ? visages * BOITE.visage : 0);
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
const part = (n: number, sur: number) => `${(100 * n / sur).toFixed(3)}%`;
/** L'étiquette `e` sur la carte, sa pointe à son point : le dessin du lieu, son nom, ce qu'il est, les `visages` de ceux
 *  qui s'y tiennent. */
function etiquette(e: Posee, visages: string, d: DessinsDeLHote): string {
  const [aGauche, aDroite] = [e.x - BOITE.bord, FOND.largeur - BOITE.bord - e.x];
  const pose = e.bord === 'gauche' ? `left:${BOITE.bord}px;--pointe:${aGauche.toFixed(1)}px` : e.bord === 'droite' ? `right:${BOITE.bord}px;--pointe:calc(100% - ${aDroite.toFixed(1)}px)` : `left:${part(e.x, FOND.largeur)}`;
  return `<button type="button" class="lieu-de-la-carte bois${e.bord ? '' : ' centre'}${e.dessous ? ' dessous' : ''}${e.ici ? ' ici' : ''}" data-carte-lieu="${esc(lieuDuPoint(e.point))}" aria-pressed="${e.choisie}" style="${pose};top:${part(e.y, FOND.hauteur)}">${
    medaillon(d.icone(e.point.dessin ?? 'scenario/ville'), { taille: 'petit' })}<span>${nom({ texte: esc(e.point.nom), taille: 'petit' })}<span class="rubrique">${auxSeparateurs(e.sous)}</span></span>${e.ici && visages ? `<span class="visages">${visages}</span>` : ''}</button>`;
}

/** `moyen` est un ordre que l'on donne d'ici, sans partir : il n'a pas de route à dire. */
const estUnOrdre = (moyen: Bouton): boolean => !moyen.couple;
/** La place que prend un passage : chaque classe et son prix par tête, celle que l'on prend pressée ; sans classe, le prix pour
 *  le groupe, ou rien à payer ; un ordre n'en a pas. */
function prixDuMoyen({ id, moyen }: Depart, classe: Bouton | undefined): string {
  if (moyen.classes?.length) {
    return `${moyen.classes.map((c) => `<button type="button" data-carte-moyen="${esc(id)}" data-carte-classe="${esc(c.id)}" aria-pressed="${c === classe}"${c.refus === null ? '' : ` data-bulle="${esc(c.refus)}"`}>${esc(c.prix ?? '')} ${esc(c.libelle.toLowerCase())}</button>`).join('')}<small>${MOTS.parTete}</small>`;
  }
  if (estUnOrdre(moyen)) return '';
  return moyen.prix ? `${esc(moyen.prix)}<small>${MOTS.pourTous}</small>` : MOTS.sansFrais;
}
/** Un moyen de s'y rendre : son dessin, son nom, sa durée, sa longueur quand les routes diffèrent, ce qu'il coûte ; pris, en
 *  lumière. */
const moyenDeVoyage = (p: Depart, pris: boolean, classe: Bouton | undefined, longueur: boolean, d: DessinsDeLHote): string => {
  const { couple, dessin, libelle, refus } = p.moyen;
  return `<div class="moyen-de-voyage${pris ? ' pris' : ''}"><button type="button" class="prendre" data-carte-moyen="${esc(p.id)}" aria-pressed="${pris}">${medaillon(d.icone(dessin ?? 'expedition/cartographie'), { ferme: refus !== null })}<span>${
    nom({ texte: esc(couple?.rubrique ?? libelle) })}${sousTitre({ texte: [...(couple?.valeur ? [couple.valeur] : []), ...(longueur ? [p.distance] : [])].map(auxSeparateurs).join(separateur()) })}</span></button><div class="prix-du-moyen chiffres">${prixDuMoyen(p, classe)}</div></div>`;
};

/** La route d'ici au lieu choisi, à l'encre rouge, et sa longueur. */
const routeVers = (de: string, vers: string, distance: string): string =>
  `<div class="route-choisie"><div class="bout ici"><i></i><span class="rubrique">${esc(de)}</span></div><div class="troncon"><span class="chiffres">${esc(distance)}</span><u></u></div><div class="bout"><i></i><span class="rubrique">${esc(vers)}</span></div></div>`;

/** La carte du monde sur ses zones `z` ; vide hors d'elle. */
export function carteDuMonde(z: Zones, d: DessinsDeLHote, { avis = '', choisi, moyen, classe, feuille: dessin, fenetre }: { avis?: string } & TenueDeLaCarte = {}): string {
  const corps = z['fenetre.corps'] ?? [], heros: readonly Entite[] = z['groupe.heros'] ?? [];
  const plan = corps.find((e): e is Plan => e.type === 'plan' && e.id === 'carte/plan');
  if (!plan) return '';
  const destinations = destinationsDe(corps), ici = plan.points.find((p) => p.ton === 'alerte');
  // Le lieu choisi, sinon le premier où une route mène ; son moyen et sa classe, sinon les premiers qui partent.
  const lieu = plan.points.find((p) => lieuDuPoint(p) === choisi) ?? plan.points.find((p) => lieuDuPoint(p) === destinations[0]?.id);
  const versLui = lieu && destinations.find((x) => x.id === lieuDuPoint(lieu));
  const ouvert = <T extends { refus: string | null }>(xs: readonly T[]) => xs.find((x) => x.refus === null) ?? xs[0];
  const pris = versLui?.departs.find((p) => p.id === moyen) ?? versLui?.departs.find((p) => p.moyen.refus === null) ?? versLui?.departs[0];
  const saPlace = pris?.moyen.classes?.length ? (pris.id === moyen && pris.moyen.classes.find((c) => c.id === classe)) || ouvert(pris.moyen.classes) : undefined;
  const depart = saPlace ?? pris?.moyen;

  const [sesVisages, combien] = [heros.flatMap((h) => h.elements.flatMap((x) => (x.type === 'portrait' ? [d.portrait(x.combattant, 'menu')] : []))).join(''), heros.length];
  const dit = (p: PointDuPlan) => [p.nature ?? '', ...(p === ici ? [MOTS.ici] : distancesDe(destinations.find((x) => x.id === lieuDuPoint(p)) ?? { id: '', nom: '', departs: [] }))].filter(Boolean).join(' · ');
  const abords = [ici, ...destinations.map((x) => plan.points.find((p) => lieuDuPoint(p) === x.id))].filter((p): p is PointDuPlan => !!p);
  const cadrage = cadrer(plan, abords);
  const nommes = [ici, lieu, ...abords].filter((p, k, tous): p is PointDuPlan => !!p && tous.indexOf(p) === k);
  const etiquettes = poser(plan, cadrage, nommes.map((point) => ({ point, sous: dit(point), choisie: point === lieu, ici: point === ici })), combien);

  const reprendre = corps.find((e): e is Bouton => e.type === 'bouton' && e.id === 'carte/reprendre');
  const sortie = (z['fenetre.gestes'] ?? []).find((b): b is Bouton => b.type === 'bouton' && b.id.startsWith('fenetreFermer'));
  const refus = depart?.refus ? glose({ texte: esc(depart.refus), variante: 'avertissement' }) : '';
  const [feuille, colonne] = CARTE_DU_MONDE.cadres;
  return `<div class="carte-ouverte">${ecran({
    nom: plan.nom ?? MOTS.carte, classe: CARTE_DU_MONDE.classe,
    cadres: [
      cartoucheAuTitre({ icone: d.icone(CARTE_DU_MONDE.titre.icone), nom: esc(plan.nom ?? MOTS.carte), sous: `${MOTS.carte}${separateur()}${MOTS.connus}`, cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
      cadre(`<div class="feuille-de-la-carte" style="--largeur:${FOND.largeur}px;--hauteur:${FOND.hauteur}px">${dessin?.(cadrage, new Set(etiquettes.map((e) => e.point.id))) ?? ''}${etiquettes.map((e) => etiquette(e, sesVisages, d)).join('')}</div>`, { fond: feuille.fond, attrs: `id="monde" data-piece="${feuille.role}" ${place(CADRES[feuille.role])}` }),
      lieu ? cadre(colonneAuxPlaces(colonne.role, {
        tete: titre({ texte: esc(lieu.nom), cle: 'destination' }) + sousTitre({ texte: auxSeparateurs(dit(lieu)) }),
        corps: avis + (versLui && ici ? routeVers(ici.nom, lieu.nom, distancesDe(versLui).join(' / ')) + versLui.departs.map((p) => moyenDeVoyage(p, p === pris, p === pris ? saPlace : undefined, distancesDe(versLui).length > 1, d)).join('') + refus
          : lieu === ici ? '' : glose({ texte: MOTS.sansRoute, variante: 'vide' })) + (reprendre ? `<div class="gestes">${bouton(reprendre, d)}</div>` : ''),
        geste: pris && depart ? plaque(estUnOrdre(pris.moyen) ? MOTS.ordonner : MOTS.partir, gesteDuBouton(depart), { armee: true, fermee: depart.refus !== null, titre: esc(depart.refus ?? ''), icone: d.icone('scenario/voyage') }) : '',
      }), { fond: 'bois', ruban: colonne.ruban, attrs: `id="destination" data-piece="${colonne.role}" ${place(CADRES[colonne.role])}` }) : avis,
      fenetre ? fenetreHorsDuCombat(fenetre, d) : bandeauDesHeros(heros, d),
      sortie ? retour(esc(sortie.libelle), d.icone(sortie.icone ?? 'interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(sortie)}`) : '',
    ].join(''),
  })}</div>`;
}
