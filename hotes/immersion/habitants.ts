/** LES HABITANTS DE LA VILLE VISITÉE : ceux que leur heure met à portée de l'œil y prennent corps, vont, s'arrêtent, s'assoient, dorment et parlent ; les autres ne sont que leurs liens. MyEdO/game#8162 */
import { type Frustum, Group, type PerspectiveCamera, Sphere, Vector3 } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  carreDeLaDistanceAuSegment, figurantDe, libelleDe, lireLesPlacesDeVille, metierDit, ouvrirLaVille, RAYON_DE_L_OEIL_M, type Catalogue, type EcartsDHabitants, type EmploiEnArmes, type GensServis, type HabitantDeVille, type LiensDeFiche, type PlaceDeVille,
  type Ou, type PlaceTenue, type PointDeVille as Point, type PointDuChemin, type RefDeTenue, type LanterneDeVille, lanternesTenues,
} from '../../src/noyau/index';
import { memoParIdentite } from '../../src/lib/memoParIdentite';
import { outilDeScene } from '../kit/piecesDeScene';
import type { AdresseDeVille } from './adresses';
import { entendreLesAppels } from './appels';
import { regardDe } from './cellules';
import type { Compiler } from './prechauffe';
import { lireLesEvenements, seTient, verifierLesLieux, type EvenementDeVille, type PartDEvenement } from './evenements';
import { allureDesPassants, ECART_DE_LA_FILE_M, ECART_DU_PLANCHER_M, postureDe, type Marcheur, type Pas, type Posture } from './habitants/allure';
import { devantLesLieux, type Marche, suivreLaTrace } from './habitants/arrets';
import { cheminDuModele, incarner, liberer, modelesDesHabitants, verifierHabitant, type Cachent, type Figure, type Modele } from './habitants/corps';
import { distance, PORTEE_DEDANS_M, suivreLesPresences, type Passant } from './habitants/presence';
import { lireAuReleve, lireAuRelevePlie, lireLeReleve } from './releve';

/** Un habitant que l'on rencontre : sa figure, son nom, ce qu'il dit, et de ses liens ce que sa fiche en fixe. */
export interface Habitant extends Figure, LiensDeFiche {
  nom: string;
  metier: string;
  repliques: string[];
  evenements?: PartDEvenement[];
  /** Ce qu'il crie à qui passe. */
  appel?: string;
}
/** Les fiches des habitants d'une ville, et les places où ils se tiennent. */
export interface Population { habitants: Habitant[]; places: PlaceDeVille[] }
/** Ce que le visiteur écoute : l'habitant `avec` qui lui parle, ou un récit que nul ne dit. */
export interface Parole { avec?: string }

/** Ce qu'un habitant va faire d'ordinaire à ces adresses : son ouvrage, ou une sortie, la préférée d'abord. */
export interface Habitude { quoi: 'emploi' | keyof HabitantDeVille['habitudes']; adresses: string[] }
/** Un habitant de la ville montée : sa fiche, ses liens, sa journée type et ses habitudes, et où il se tient ; `null`, hors de la ville ou dans une pièce dérobée. */
export interface Presence { fiche: Habitant; liens: HabitantDeVille; journee: string; habitudes: Habitude[]; ici: Point | null }

/** Le `rang`-ième habitant en armes d'un poste y est-il encore (`tientSonPoste`). MyEdO/game#7672 */
export type PresenceAuPoste = (emploi: EmploiEnArmes, rang: number) => boolean;

interface Options extends Marche {
  compiler: Compiler;
  cat: Catalogue;
  population?: Population;
  /** L'empreinte du bâti servi qui se montre ; absente, la ville se calcule ou se dessine, et nul relevé n'en dit les gens. */
  empreinte?: number;
  adresses: readonly AdresseDeVille[];
  seuils: ReadonlySet<string>;
  origine: Point;
  /** La minute de la ville, comptée depuis l'époque. */
  minute: () => number;
  /** Les points du chemin de `de` à `vers`, `de` exclu, cherché par à-coups ; aucun s'il n'en est pas. */
  chemin: (de: Pas, vers: Pas) => Generator<void, Pas[]>;
  /** Ouvre devant eux les portes que franchissent ceux qui vont par une maison. */
  laisserPasser: (pas: readonly { de: Point; vers: Point; solM: number }[]) => void;
  vueDegagee: (de: Point & { solM?: number }, vers: Point & { solM?: number }, hauteurM: number) => boolean;
  /** La cote du sol, ou du plancher qu'on foule depuis `depuis`. */
  sol: (x: number, z: number, depuis?: number) => number;
  /** L'altitude (m) où ce sol se dessine. */
  altitude: (x: number, z: number) => number;
  cachent: Cachent;
  /** Les lanternes du dehors, et qui les éclaire : au rang de chacune, si elle brûle. */
  lanternes: readonly LanterneDeVille[];
  eclairer: (brulent: readonly boolean[]) => void;
  auPoste?: PresenceAuPoste;
  /** Ce que la partie a changé aux habitants : un autre objet dès que quelque chose y change. */
  ecarts?: () => EcartsDHabitants;
  /** Le visiteur aborde cet habitant, à l'adresse où il se tient, ou l'adresse que nul ne tient. */
  aborder: (habitant: Habitant | undefined, adresse: AdresseDeVille | undefined) => void;
  /** Ce que l'on peut faire à cette adresse sans y trouver personne : vrai s'il y a quoi que ce soit. */
  sOffre?: (adresse: AdresseDeVille) => boolean;
}

/** À quelle distance (m) de son arrivée une adresse que nul ne tient s'aborde. */
const DEVANT_L_ADRESSE_M = 4;
const ECART_PIETONS_M = 2 * RAYON_DE_L_OEIL_M;
/** L'écart (m) de deux passants arrêtés. */
const ECART_ARRETES_M = 0.74;
/** Ceux qui ont un corps en même temps, au plus. */
const CORPS = 80;
/** À combien de fois sa distance compte qui est dans une maison, et qui a déjà un corps. */
const POIDS_DEDANS = 2.5, POIDS_PRESENT = 0.8;
/** Le temps (s) d'un relevé des présences à l'autre, et le saut de l'heure (min) ou de l'œil (m) qui remet chacun à sa place. */
const RELEVE_S = 0.25, SAUT_MIN = 3, SAUT_M = 20;
/** À cette distance (m), nul ne remarque qui paraît ou s'en va. */
const AU_LOIN_M = 50;
/** La journée de qui une fiche sans peuplement ne dit pas la sienne. */
const JOURNEE_PAR_DEFAUT = 'jour';

interface Corps extends Marcheur {
  fiche: Habitant;
  modele: Modele;
  portees: ReturnType<typeof verifierHabitant>['portees'];
  glb?: GLTF;
  acteur?: ReturnType<typeof incarner>;
  /** Son acteur se prépare, ou n'a pas pu l'être. */
  engage?: true;
}

/** Les liens de qui a la fiche `fiche` : ce qu'elle fixe, sinon ce que la ville publiée en dit ; un logis que rien ne dit est hors de vue. */
const liensDe = ({ id, quartier, vie, logis, emploi, journees, habitudes }: LiensDeFiche, publies?: HabitantDeVille): HabitantDeVille => ({
  id, quartier, vie, menage: publies?.menage ?? id, niveau: publies?.niveau, logis: logis ?? publies?.logis ?? { local: id }, emploi: emploi ?? publies?.emploi,
  ...(journees || !publies ? { journees: journees ?? [JOURNEE_PAR_DEFAUT], equipe: 0 } : { journees: publies.journees, equipe: publies.equipe }), habitudes: { ...publies?.habitudes, ...habitudes },
});

async function lireLaVille(base: string, signal: AbortSignal, { population, empreinte, cat, adresses: toutes }: Options) {
  const { habitants: fiches, places: brutes } = population ?? {
    habitants: await lireAuReleve<Habitant[]>(base + '/habitants.json', signal) ?? [], places: await lireAuReleve<PlaceDeVille[]>(base + '/places.json', signal) ?? [],
  };
  const servis = empreinte === undefined ? undefined : await lireAuRelevePlie<GensServis & { empreinte: number }>(base + '/gens.bin', signal), publies = servis?.empreinte === empreinte ? servis : undefined;
  const adresses = new Map(toutes.map((a) => [a.id, a])), places = lireLesPlacesDeVille(brutes, adresses), fichesParId = new Map(fiches.map((f) => [f.id, f])), siens = new Map(publies?.gens.map((h) => [h.id, h]));
  const connu = (ref: RefDeTenue) => ('adresse' in ref ? adresses.has(ref.adresse) : 'place' in ref ? places.has(ref.place) : !publies || publies.locaux.some(({ id }) => id === ref.local));
  const evenements = lireLesEvenements(await lireAuReleve<EvenementDeVille[]>(base + '/evenements.json', signal) ?? [], fiches, connu);
  for (const { id, logis, emploi, habitudes = {} } of fiches) {
    verifierLesLieux(id, [...(logis ? [logis] : []), ...(emploi && 'ou' in emploi ? emploi.ou : emploi && 'tournee' in emploi ? emploi.tournee : []), ...Object.values(habitudes).flat()], connu);
  }
  const gens = [...fiches.map((f) => liensDe(f, siens.get(f.id))), ...(publies?.gens ?? []).filter(({ id }) => !fichesParId.has(id))];
  const ville = ouvrirLaVille({ peuplement: publies?.peuplement, gens, locaux: publies?.locaux ?? [], rues: publies?.rues ?? { x0: 0, z0: 0, large: 0, points: '', pas: '', ponts: [] } }, { adresses, places, evenements, cat });
  const catalogue = gens.length ? await lireLeReleve<{ modeles: Modele[] }>(base + '/habitants/index.json', signal) : { modeles: [] };
  signal.throwIfAborted();
  const modeles = modelesDesHabitants(fiches, catalogue, cat), figures = new Map(fiches.map((fiche) => [fiche.id, { fiche, ...verifierHabitant(fiche, modeles, cat) }]));
  /** Qui est l'habitant `h` : sa fiche, au métier de la vie qu'il mène, ou la figure que le peuplement donne à qui n'en a pas. */
  function figureDe(h: HabitantDeVille) {
    let figure = figures.get(h.id);
    if (!figure || figure.fiche.vie !== h.vie) {
      const sienne = fichesParId.get(h.id), { peuplement } = publies!;
      const fiche: Habitant = sienne ? { ...sienne, vie: h.vie, metier: sienne.vie === h.vie ? sienne.metier : metierDit(h.vie, sienne.modele, peuplement) } : { ...figurantDe(h, peuplement, cat), vie: h.vie, quartier: h.quartier };
      figures.set(h.id, figure = { fiche, ...verifierHabitant(fiche, modeles, cat) });
    }
    return figure;
  }
  return { ville, adresses, places, evenements, fichesParId, figureDe };
}

const SANS_ECART: EcartsDHabitants = {};

/** Les adresses que tient chacun de `gens` : celles de son ouvrage ; devant sa porte, seul qui a une fiche en rend le service. */
const tenuesDe = (gens: readonly HabitantDeVille[], adresseDe: (ref: RefDeTenue) => string | undefined, aUneFiche: (id: string) => boolean) =>
  new Map(gens.map(({ id, emploi }) => [id, new Set((emploi && 'ou' in emploi ? emploi.ou : []).flatMap((ref) => ('adresse' in ref && !aUneFiche(id) ? [] : adresseDe(ref) ?? [])))] as const));

/** Le poste de chaque habitant en armes de `gens`, et son rang parmi les hommes que ce poste compte. */
function rangsEnArmes(gens: readonly HabitantDeVille[]) {
  const rangs = new Map<string, { armes: EmploiEnArmes; rang: number }>(), comptes = new Map<string, number>();
  for (const { id, emploi } of gens) {
    if (!emploi || !('armes' in emploi) || !emploi.armes) continue;
    const { armes } = emploi, cle = `${armes.lieu}/${armes.poste}`, rang = armes.chef ? 0 : comptes.get(cle) ?? 0;
    rangs.set(id, { armes, rang });
    if (!armes.chef) comptes.set(cle, rang + 1);
  }
  return rangs;
}

/** Les habitudes de `liens`, aux adresses que dit `adresseDe`. */
export function habitudesDe({ emploi, habitudes }: HabitantDeVille, adresseDe: (ref: RefDeTenue) => string | undefined): Habitude[] {
  const ouvrage = emploi && 'ou' in emploi ? emploi.ou : emploi && 'tournee' in emploi ? emploi.tournee : [];
  return ([['emploi', ouvrage], ...Object.entries(habitudes)] as [Habitude['quoi'], RefDeTenue[]][])
    .map(([quoi, refs]) => ({ quoi, adresses: [...new Set(refs.flatMap((ref) => adresseDe(ref) ?? []))] })).filter(({ adresses }) => adresses.length);
}

export async function installerLesHabitants(racine: HTMLElement, camera: PerspectiveCamera, monde: Group, base: string, signal: AbortSignal, options: Options) {
  const { cat, sol, altitude, origine, cachent, passe, auPoste } = options;
  const { ville: ouverte, adresses, places, evenements, fichesParId, figureDe } = await lireLaVille(base, signal, options);
  const { locaux, point } = ouverte;

  const adresseDe = (ref: RefDeTenue) => ('adresse' in ref ? ref.adresse : 'place' in ref ? places.get(ref.place)?.adresse : locaux.get(ref.local)?.adresse);
  /** Ce que tiennent les habitants `gens` : leur rang en armes, leurs adresses, et celles à service que nul ne tient. */
  const ceQueTiennent = memoParIdentite((gens: readonly HabitantDeVille[]) => {
    const tenues = tenuesDe(gens, adresseDe, (id) => fichesParId.has(id)), servis = new Set([...tenues.values()].flatMap((t) => [...t]).map((id) => adresses.get(id)?.service));
    return { rangs: rangsEnArmes(gens), tenues, sansTenancier: options.sOffre ? options.adresses.filter((a) => a.service !== undefined && !servis.has(a.service)) : [] };
  });
  const suivi = suivreLesPresences(ouverte, {
    absent: ({ id }) => { const poste = ceQueTiennent(suivi.gens()).rangs.get(id); return !!poste && auPoste?.(poste.armes, poste.rang) === false; }, ecarts: options.ecarts ?? (() => SANS_ECART), minute: options.minute(),
  });
  const devant = devantLesLieux(options, (ref) => ('adresse' in ref ? adresses.get(ref.adresse)!.arrivee : 'place' in ref ? places.get(ref.place)! : locaux.get(ref.local)!.acces), options.seuils);

  const allumage = memoParIdentite((journees: ReturnType<typeof suivi.journees>) => lanternesTenues(options.lanternes, { locaux, point, gens: suivi.gens(), journees }));
  let brulaient = '';
  /** Allume et éteint les lanternes qui changent à la `minute` ; une ville sans locaux publiés les garde toutes. */
  function tenirLesLanternes(minute: number) {
    if (!locaux.size) return;
    const brulent = allumage(suivi.journees())(minute), cle = brulent.map(Number).join('');
    if (cle === brulaient) return;
    brulaient = cle;
    options.eclairer(brulent);
  }

  /** Les corps, par habitant ; le moment dont chacun de ceux qui ont rendu le leur n'a plus rien à montrer ; combien suivent qui mène une file. */
  const corps = new Map<string, Corps>(), partis = new Map<string, Passant['moment']>(), files = new Map<string, number>();
  const vie = new AbortController(), chargeur = new GLTFLoader(), scene = new Group();
  monde.add(scene);
  let interactionsSuspendues = false, regard: Frustum = regardDe(camera), oeil: Point = { x: 0, z: 0 }, derniere: number | undefined, eclairee: number | undefined;
  const buste = new Vector3(), sphere = new Sphere(buste, 1);

  /** La cote du sol sous un habitant, ou celle de son poste quand elle s'en écarte. */
  const solSous = ({ x, z, solM }: Point & { solM?: number }) => {
    const cote = sol(x, z, solM);
    return solM !== undefined && Math.abs(cote - solM) > ECART_DU_PLANCHER_M ? solM : cote;
  };
  /** La cote du sol où se tient l'œil. */
  const solDeLOeil = () => sol(oeil.x, oeil.z, camera.position.y - 1.55);
  function vu(p: Point & { solM?: number; local?: string }) {
    const d = distance(p, oeil), cote = solSous(p);
    if (d > (p.local === undefined ? AU_LOIN_M : PORTEE_DEDANS_M)) return false;
    buste.set(p.x - origine.x, cote + altitude(p.x, p.z) + 1, p.z - origine.z);
    return regard.intersectsSphere(sphere) && !cachent(buste, regard) && options.vueDegagee({ ...oeil, solM: solDeLOeil() }, p, 1);
  }
  const arrete = ({ route, position: { assise, couche, local } }: Marcheur) => !route.length && !assise && couche === undefined && local === undefined;
  const occupeParUnAutre = (c: Marcheur | undefined, p: Point) => [...corps.values()].some((autre) => autre !== c && arrete(autre) && distance(autre.position, p) < ECART_ARRETES_M
    && !(c && 'derriere' in c.moment.ou && (('derriere' in autre.moment.ou && autre.moment.ou.derriere === c.moment.ou.derriere) || c.moment.ou.derriere === autre.passant.liens.id)));
  const allure = allureDesPassants({
    passe, chemin: options.chemin, sol, vu, seuil: (local) => locaux.get(local)?.acces, parLesRues: (de, vers) => suivi.cheminDe(de, vers)!,
    occupe: (c, p) => (distance(oeil, p) < Math.min(distance(oeil, c.position), ECART_PIETONS_M) && Math.abs(solSous(c.position) - solDeLOeil()) < 1.3) || occupeParUnAutre(c, p),
  });
  /** Où se tient qui a sa place, ou devant un lieu ; `undefined` : nulle part que l'on voie. */
  function tenir(place: PlaceTenue | undefined): Posture | undefined {
    if (!place?.devant) return place && postureDe(place);
    return devant(place.devant.ref, place.devant.rang);
  }

  const charges = new Map<string, { promesse?: Promise<GLTF>; delaiMs: number; repriseMs: number }>();
  function charger(c: Corps) {
    const { modele } = c, charge = charges.get(modele.id) ?? { delaiMs: 0, repriseMs: 0 };
    if (!charge.promesse) {
      if (performance.now() < charge.repriseMs) return;
      charge.promesse = chargeur.loadAsync(cheminDuModele(base, modele));
      charges.set(modele.id, charge);
      void charge.promesse.catch((erreur: unknown) => {
        if (vie.signal.aborted) return;
        delete charge.promesse;
        charge.delaiMs = Math.min(30_000, charge.delaiMs ? charge.delaiMs * 2 : 1_000);
        charge.repriseMs = performance.now() + charge.delaiMs;
        console.error('Chargement du modèle ' + modele.id, erreur);
      });
    }
    void charge.promesse.then((glb) => { c.glb = glb; }, () => undefined);
  }
  /** Prépare l'acteur de `c`, qui paraît une fois ses programmes compilés, si `c` est encore là. */
  async function preparer(c: Corps, glb: GLTF) {
    c.engage = true;
    let acteur: Corps['acteur'];
    try {
      acteur = incarner(c.modele, glb, c.fiche, c.portees, cat, cachent);
      await options.compiler(acteur.corps);
      if (vie.signal.aborted || corps.get(c.passant.liens.id) !== c) return;
      acteur.corps.visible = false;
      scene.add(acteur.corps);
      c.acteur = acteur;
    } catch (erreur) {
      if (!vie.signal.aborted) console.error('Création de ' + c.fiche.id, erreur);
    } finally {
      if (!c.acteur) acteur?.demonter();
    }
  }
  /** Donne son corps au premier qui attend le sien. */
  function incarnerLeSuivant() {
    for (const c of corps.values()) {
      if (c.engage) continue;
      if (!c.glb) { charger(c); continue; }
      void preparer(c, c.glb);
      return;
    }
  }

  function retirer(id: string) {
    corps.get(id)?.acteur?.demonter();
    corps.delete(id);
  }
  /** Met `c` où le veut son heure, tout de suite ; `false` : il n'est nulle part où l'on puisse le voir. */
  function placer(c: Corps, seuil?: Point): boolean {
    const { passant } = c, { ou } = passant.moment!, but = tenir(passant.place), chef = 'derriere' in ou ? corps.get(ou.derriere) : undefined;
    const ici: PointDuChemin & Partial<Posture> | undefined = seuil ?? but ?? (chef && 'derriere' in ou ? chef.trace.derriere(chef.position, (ou.rang + 1) * ECART_DE_LA_FILE_M) : 'de' in ou ? passant.ici : undefined);
    if (!ici) return false;
    c.position = { cap: 0, solM: ici.pontM, ...ici };
    allure.partir(c, but);
    if (but) c.route = [];
    else if (c.route.length) c.position.cap = Math.atan2(c.route[0].x - ici.x, c.route[0].z - ici.z);
    c.orientation = c.position.cap;
    return true;
  }
  /** Donne corps à `passant`, là où nul ne le voit paraître : chez lui, au coin d'une rue, ou à la porte d'où il sort. */
  function naitre(passant: Passant, saut: boolean) {
    const { liens, moment } = passant;
    if (partis.get(liens.id) === moment) return;
    const { ou } = moment!, c: Corps = { passant, ...figureDe(liens), moment: moment!, position: { x: 0, z: 0, cap: 0 }, orientation: 0, route: [], attente: 0, bloque: 0, trace: suivreLaTrace(options) };
    if (!placer(c)) return;
    if (!saut && vu(c.position)) {
      const seuil = 'de' in ou && 'local' in ou.de ? point(ou.de) : undefined;
      if (!seuil || !placer(c, seuil)) return;
    }
    if (distance(c.position, oeil) < ECART_PIETONS_M || (!c.route.length && arrete(c) && occupeParUnAutre(c, c.position))) return;
    corps.set(liens.id, c);
  }

  /** Retient les pas de l'habitant `id`, si une file le suit. */
  function noterSesPas(id: string) {
    const c = corps.get(id), suite = files.get(id);
    if (c && suite) c.trace.noter(c.position, suite * ECART_DE_LA_FILE_M);
  }
  /** Relève les `presents`, à `portee` mètres : les plus proches ont un corps, les autres le rendent dès que cela ne se voit pas. */
  function relever(presents: readonly Passant[], portee: number, saut: boolean) {
    if (saut) partis.clear();
    const notes = presents.map((p) => {
      const c = saut ? undefined : corps.get(p.liens.id);
      return { p, note: distance(c?.position ?? p.ici!, oeil) * (p.place?.local ? POIDS_DEDANS : 1) * (c ? POIDS_PRESENT : 1) };
    });
    for (const c of corps.values()) {
      const { passant, position, route } = c, d = distance(position, oeil), enRetard = !saut && !passant.absent && route.length > 0 && d <= portee && !notes.some(({ p }) => p === passant);
      if (enRetard) notes.push({ p: passant, note: d * POIDS_PRESENT });
    }
    const retenus = new Set(notes.sort((a, b) => a.note - b.note).slice(0, CORPS).map(({ p }) => p));
    for (const [id, c] of corps) {
      if (c === interlocuteur) continue;
      if (!retenus.has(c.passant)) { if (saut || c.passant.absent || !vu(c.position)) retirer(id); } else if (saut && !placer(c)) retirer(id);
    }
    files.clear();
    const suivants = [...retenus].filter(({ moment }) => 'derriere' in moment!.ou);
    for (const { moment } of suivants) {
      const { derriere, rang } = moment!.ou as Extract<Ou, { derriere: string }>;
      files.set(derriere, Math.max(files.get(derriere) ?? 0, rang + 1));
    }
    for (const p of retenus) if (!corps.has(p.liens.id) && !suivants.includes(p)) naitre(p, saut);
    for (const id of files.keys()) noterSesPas(id);
    for (const p of suivants) if (!corps.has(p.liens.id)) naitre(p, saut);
  }

  const invitation = document.createElement('div');
  Object.assign(invitation.style, { position: 'absolute', bottom: '10%', left: '50%', transform: 'translateX(-50%)', zIndex: '2', whiteSpace: 'nowrap' });
  invitation.className = 'en-scene gs-commandes';
  racine.append(invitation);
  let proche: Corps | undefined, abordee: AdresseDeVille | undefined, interlocuteur: Corps | undefined, enParole = false;
  /** L'adresse que nul ne tient et devant laquelle se tient le visiteur, la plus proche. */
  const adresseDevant = () => ceQueTiennent(suivi.gens()).sansTenancier.filter(({ arrivee: a }) => distance(a, oeil) < DEVANT_L_ADRESSE_M && Math.abs(camera.position.y - sol(a.x, a.z) - 1.55) < 1.3)
    .sort((a, b) => distance(a.arrivee, oeil) - distance(b.arrivee, oeil))[0];
  /** Propose de parler à `c`, sinon de s'arrêter à l'adresse `a` si elle s'offre. */
  function proposer(c?: Corps, a?: AdresseDeVille) {
    if (proche === c && abordee === a) return;
    const offerte = !c && !!a && options.sOffre!(a);
    proche = c;
    abordee = a;
    invitation.innerHTML = c ? outilDeScene({ nom: 'Parler à ' + c.fiche.nom, touche: 'T', attrs: 'data-parler' }) : offerte ? outilDeScene({ nom: a.nom, touche: 'T', attrs: 'data-approcher' }) : '';
  }
  /** Garde devant le visiteur l'habitant à qui il parle, et n'en propose pas d'autre. */
  function tenirLaParole(parole: Parole | null) {
    enParole = !!parole;
    interlocuteur = parole?.avec === undefined ? undefined : corps.get(parole.avec);
    if (enParole) proposer();
  }
  /** L'adresse dont `c`, à son ouvrage, rend le service. */
  function serviceRendu({ passant: { liens, moment } }: Corps): AdresseDeVille | undefined {
    const ou = moment?.ou, id = ou && !('hors' in ou || 'derriere' in ou || 'de' in ou) && !('usage' in ou && ou.usage !== 'travailler' && ou.usage !== 'debout') ? adresseDe('devant' in ou ? ou.devant : ou) : undefined;
    const adresse = id !== undefined && ceQueTiennent(suivi.gens()).tenues.get(liens.id)?.has(id) ? adresses.get(id) : undefined;
    return adresse?.service === undefined ? undefined : adresse;
  }
  /** Ce que dit `fiche` à cette heure : à un événement où elle prend part, ce qu'elle y dit. */
  const repliquesDe = ({ evenements: parts = [], repliques }: Habitant) => parts.find((part) => part.repliques && seTient(evenements.find((e) => e.id === part.id)!, options.minute()))?.repliques ?? repliques;
  function parler() {
    if (interactionsSuspendues || enParole || !invitation.firstElementChild || !invitation.getClientRects().length) return;
    if (document.pointerLockElement) document.exitPointerLock();
    options.aborder(proche && { ...proche.fiche, repliques: repliquesDe(proche.fiche) }, proche ? serviceRendu(proche) : abordee);
  }
  invitation.onclick = parler;
  invitation.onpointerdown = invitation.onpointerup = (e) => e.stopPropagation();
  window.addEventListener('keydown', (event) => {
    if (interactionsSuspendues || !racine.isConnected || !racine.getClientRects().length) return;
    if (event.code !== 'KeyT' || !invitation.firstElementChild || event.repeat || event.ctrlKey || event.metaKey || event.altKey
        || (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable]'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    parler();
  }, { capture: true, signal: vie.signal });

  const rue = entendreLesAppels(racine, camera);
  /** Fait avancer `c` de `dt` secondes, et rend la longueur (m) de son pas. */
  function bouger(c: Corps, dt: number): number {
    const { passant: { liens, moment, place } } = c;
    if (c === interlocuteur) return 0;
    if (moment && c.moment !== moment) allure.partir(c, tenir(place));
    const { ou } = c.moment, chef = 'derriere' in ou ? corps.get(ou.derriere) : undefined;
    const pas = chef && 'derriere' in ou ? allure.suivre(c, chef, ou.rang, dt) : allure.marcher(c, dt);
    noterSesPas(liens.id);
    return pas;
  }
  /** N'a-t-il plus rien à faire dehors : il est au bout de son chemin, à la porte où il entre, ou nulle part où le voir ? */
  const estRendu = ({ passant: { place }, moment: { ou }, route }: Corps) => !route.length && !('derriere' in ou) && ('de' in ou ? 'local' in ou.vers : !place || (!!place.devant && !tenir(place)));

  function avancer(delta: number) {
    if (vie.signal.aborted) return false;
    const dt = Math.min(0.1, delta), minute = options.minute(), ici = { x: camera.position.x + origine.x, z: camera.position.z + origine.z };
    const saut = derniere === undefined || minute < derniere || minute - derniere > SAUT_MIN || distance(ici, oeil) > SAUT_M;
    oeil = ici;
    camera.updateMatrixWorld();
    regard = regardDe(camera);
    derniere = minute;
    const portee = Math.min(300, Math.max(75, 6 * camera.position.y)), presents = suivi.aLHeure(minute, oeil, portee, saut ? 1 : Math.min(1, dt / RELEVE_S));
    if (presents) relever(presents, portee, saut);
    if (Math.floor(minute) !== eclairee) tenirLesLanternes(eclairee = Math.floor(minute));
    let candidat: Corps | undefined, rayon = 3.5, modifier = false;
    const crieurs: Parameters<typeof rue.avancer>[1][number][] = [];
    for (const [id, c] of corps) {
      const pas = bouger(c, dt), { fiche, position, modele } = c;
      if (estRendu(c) && c !== interlocuteur) {
        partis.set(id, c.passant.moment);
        retirer(id);
        modifier = true;
        continue;
      }
      const d = distance(position, oeil), couche = position.couche !== undefined, aPortee = !interactionsSuspendues && !couche && d < 3.5 && Math.abs(camera.position.y - solSous(position) - 1.55) < 1.3;
      const cap = aPortee && !c.route.length && !position.assise && c.passant.place?.lacet === undefined ? Math.atan2(oeil.x - position.x, oeil.z - position.z) : position.cap, angle = cap - c.orientation;
      c.orientation += couche || position.assise ? angle : Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 8));
      if (!c.acteur) continue;
      const { corps: figure } = c.acteur, hauteurM = fiche.hauteur ?? modele.hauteur, hauteurBusteM = hauteurM * 0.77;
      figure.visible = modifier = true;
      c.acteur.poser(position.x - origine.x, solSous(position) + altitude(position.x, position.z), position.z - origine.z, c.orientation, position);
      if (aPortee && d < rayon) {
        buste.copy(figure.position).y += hauteurBusteM;
        buste.project(camera);
        if (buste.z >= -1 && buste.z <= 1 && Math.abs(buste.x) <= 0.96 && Math.abs(buste.y) <= 0.96
          && options.vueDegagee({ ...oeil, solM: position.solM }, position, Math.min(hauteurBusteM, camera.position.y - sol(oeil.x, oeil.z, position.solM)))) {
          candidat = c;
          rayon = d;
        }
      }
      if (fiche.appel && !couche && !interactionsSuspendues) crieurs.push({ id, appel: fiche.appel, tete: figure.position.clone().setY(figure.position.y + hauteurM + 0.2), distance: d });
      c.acteur.jouer(dt, pas, position.assise);
    }
    allure.chercher([...corps.values()]);
    options.laisserPasser([...corps.values()].flatMap(({ position: { x, z, solM }, vise }) => (vise && solM !== undefined ? [{ de: { x, z }, vers: vise, solM }] : [])));
    incarnerLeSuivant();
    rue.avancer(dt, crieurs);
    if (!enParole) proposer(candidat, interactionsSuspendues || candidat ? undefined : adresseDevant());
    return modifier;
  }
  function suspendre(suspendu: boolean) {
    interactionsSuspendues = suspendu;
    if (interactionsSuspendues) proposer();
  }
  function demonter() {
    if (vie.signal.aborted) return;
    vie.abort();
    signal.removeEventListener('abort', demonter);
    invitation.remove();
    rue.demonter();
    scene.removeFromParent();
    for (const id of [...corps.keys()]) retirer(id);
    for (const { promesse } of charges.values()) void promesse?.then(liberer, () => undefined);
    charges.clear();
  }
  signal.addEventListener('abort', demonter, { once: true });
  const occupe = (zone: (position: Point) => boolean) => [...corps.values()].some((c) => zone(c.position));
  function passageLibre(de: { x: number; y: number }, vers: { x: number; y: number }, solM: number) {
    const r2 = ECART_PIETONS_M ** 2;
    for (const { position, acteur } of corps.values()) {
      if (!acteur?.corps.visible || position.couche !== undefined || Math.abs(solSous(position) - solM) >= 1.3) continue;
      const { x, z } = position, depart2 = (de.x - x) ** 2 + (de.y - z) ** 2;
      if (carreDeLaDistanceAuSegment({ x, y: z }, de, vers) < Math.min(r2, depart2)) return false;
      if (depart2 < r2 && (vers.x - x) ** 2 + (vers.y - z) ** 2 <= depart2) return false;
    }
    return true;
  }
  const quiEst = memoParIdentite((liens: HabitantDeVille) => ({ fiche: figureDe(liens).fiche, liens, journee: libelleDe('journeesTypes', liens.journees[liens.equipe], cat), habitudes: habitudesDe(liens, adresseDe) }));
  function presence(id: string): Presence | undefined {
    const passant = suivi.passants.get(id), ici = corps.get(id)?.position ?? (passant?.absent ? undefined : passant?.ici);
    return passant && { ...quiEst(passant.liens), ici: ici ? { x: ici.x, z: ici.z } : null };
  }
  return {
    avancer, suspendre, tenir: tenirLaParole, demonter, occupe, passageLibre,
    /** Ceux qui ont une fiche et sont de la ville. */
    presences: (): Presence[] => [...fichesParId.keys()].flatMap((id) => presence(id) ?? []),
    presence,
    evenements: () => evenements.map((e) => ({ ...e, enCours: seTient(e, options.minute()) })),
  };
}
