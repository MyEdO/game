/**
 * Les pions et leurs bustes, d'après les apparences projetées par l'hôte.
 * Pied en (0, 0), regard vers la droite.
 */
import {
  coiffuresDessineesPortees,
  dessinDuCorpsPorte,
  piecesDessineesPortees,
  svgDeLEmblemePorte,
  teteDessineePortee,
  type CombattantProjete,
  type TeteDessinee,
  type VueDuVehicule,
} from '../../src/hote/projection';
import type { CampEnVue } from '../../src/hote/campDuCombattant';
import { armePeinte } from './objetsPeints';
import { cadreDuDessin } from './plateau';
import { SLOTS, type Slot } from '../../src/lib/palette';
import { BUILD_NEUTRE } from '../../src/lib/corpulence';
import { hash32 } from '../../src/lib/hash';
import { melange } from '../kit/peinture';
import { CARQUOIS, dessinDArme, estUnBatonDArcane, longueurDe, mancheSousLaMain, poigneeADeuxMains, type Arme, type Facture } from './armes';
import {
  A_DEUX_MAINS, BRANDIES, BRAS_AU_REPOS, BRAS_LIBRES, CAMPES, CAMPES_D_UNE_LOURDE, COURTES, DE_FACE, GARDES, GARDES_DE_HAMPE, GARDES_VOUTEES, GESTES, LOURDES, type Geste, type PriseADeuxMains,
} from './gestesDesBras';
import { griffes, GRIFFES_REPLIEES, GRIFFES_TENDUES, MAIN_D_OS, MAIN_QUI_PINCE, MAIN_VIDE, MAINS_LIBRES, POING, type PriseEnMain } from './mains';
import { manche, mancheCoupee, plisDuBras, type Jointure, type Segment } from './manches';
import { assombrir, BRONZE, C, cerne, ENCRE, n, p, rond, trait } from './trace';
import { aLHumeur } from './humeurs';
import { deFace, deTroisQuarts, dessinDeforme, postureDe, TROIS_QUARTS, type Attitude, type Deformation } from './posture';
import { etoffeEnSelle, etrier, housse, jambeEnSelle, PAN_EN_SELLE, rene, type Assise } from './enSelle';
import { jambesSeparees } from './jambes';

/** L'apparence d'un pion : ce qu'il porte et sa forme, et le dessin du véhicule entier qu'il est, s'il en est un
 *  (`CombattantProjete.vue`) : il remplace sa figure ; la bête qu'il chevauche, dessinée sous lui quand elle se monte (`DessinDuCorps.montee`), tous deux face au joueur ; et l'`id` de qui il est, dont il tient ses traits (`traitDe`). */
type ApparenceDePion = Pick<CombattantProjete, 'portee' | 'forme'> & Partial<Pick<CombattantProjete, 'vue' | 'id' | 'monture'>> & {
  /** En scène, face au joueur, aux proportions d'un corps vu en grand. */
  deFace?: boolean;
};
type Portee = NonNullable<ApparenceDePion['portee']>['portees'][number];
type Palette = NonNullable<NonNullable<ApparenceDePion['portee']>['palette']>;
type DessinDuCorps = NonNullable<ReturnType<typeof dessinDuCorpsPorte>>;
type DessinDeLaPiece = ReturnType<typeof piecesDessineesPortees>[number];
type CouleurDesManches = NonNullable<DessinDeLaPiece['manches']>;
type ArmeDessinee = { arme: Arme; forme: string; modele: string; mains?: 1 | 2 };
type Bouclier = 'rond' | 'targe' | 'grand';
/** Le dessin de chaque bouclier, à la clé de son apparence. */
const BOUCLIERS: ReadonlyMap<string, Bouclier> = new Map([['rond', 'rond'], ['targe', 'targe'], ['grand', 'grand'], ['pavois', 'grand']]);

/** Un objet tenu en main : son dessin, ce que fait le bras qui le porte, et comment la main le prend. */
interface ObjetTenu { dessin: string; geste: NonNullable<DessinDeLaPiece['geste']>; prise: PriseEnMain }

interface Gabarit {
  id?: string;
  /** L'échelle de la figure entière : l'échelle d'art de son espèce, puis la stature (`sl`) de son gabarit. */
  taille: number;
  /** L'épaisseur (`st`) et l'allongement des jambes (`legs`) et des bras (`arms`) de son gabarit ; l'épaisseur et les
   *  jambes à 1 sous un corps de race, dont le dessin porte les proportions. */
  carrure: number;
  jambes: number;
  bras: number;
  /** Sa corpulence, de -1, décharné, à 1, gros. */
  corpulence: number;
  /** La couleur de l'étoffe principale, et son dégradé (`degradeDe`), dont elle se peint. */
  teinte: string;
  tenue: string;
  ombre: string;
  peau: string;
  accent?: string;
  /** La couleur des bras et des mains : celle des manches et des mains de la pièce de plus haut rang qui la déclare,
   *  sinon celle du corps de sa race, sinon la peau, et pour les bras l'étoffe principale sous un torse couvert. */
  manches: string;
  /** Sa tenue lui met déjà un carquois au dos. */
  carquois: boolean;
  /** La coupe des manches de la même pièce ; ajustées sans elle. */
  coupeDesManches?: DessinDeLaPiece['coupeDesManches'];
  /** Ce que la main libre tient : son dessin, la main à l'origine, comment elle le présente et se ferme sur lui. */
  enMain?: ObjetTenu;
  /** Ce que tient l'autre main, quand elle n'a pas d'arme. */
  autreEnMain?: ObjetTenu;
  mains: string;
  /** Les mains sont griffues : celles du corps de sa race (`griffes`). */
  griffes: boolean;
  arme?: ArmeDessinee;
  /** La facture des armes de sa race (`Facture`). */
  facture?: Facture;
  prise?: 'une-main' | 'deux-mains';
  secondaire?: ArmeDessinee;
  bouclier?: Bouclier;
  /** Le bouclier qu'il a rangé au dos. */
  bouclierAuDos?: Bouclier;
  rangees: (ArmeDessinee & { point: string })[];
  corps: TeteDessinee['allure'];
  /** En selle : sur la monture qu'il chevauche, ou sur celle que dessine une pièce portée. */
  enSelle: boolean;
  /** Les couches de face de la monture chevauchée (`ApparenceDePion.monture`), son assise et ses couleurs, sa housse à celles du cavalier. */
  monture?: NonNullable<DessinDuCorps['montee']>['face'] & Assise & { unite: number; palette: Palette };
  /** Campé face à qui le regarde (`ApparenceDePion.deFace`). */
  deFace?: boolean;
  /** La tête portée, dessinée, et ses coiffures (`teteDessineePortee`). */
  tete?: TeteDessinee;
  /** Le dessin du corps de la garde-robe d'une créature sans base humanoïde (`dessinDuCorpsPorte`). */
  creature?: DessinDuCorps;
  /** Les couleurs de la palette, posées en variables CSS sur la figure (`variablesDeLaPalette`). */
  palette?: Palette;
  chef: number;
  /** Les pièces portées, dessinées (`piecesDessineesPortees`), de dessous à dessus (`rang`). */
  pieces: DessinDeLaPiece[];
  /** Le document SVG de l'emblème du porteur (`svgDeLEmblemePorte`), au point `embleme` d'une pièce et sur son bouclier. */
  embleme?: string;
}

/** Le dessin d'arme que prend chaque forme d'apparence. */
const FORMES: Readonly<Record<Arme, readonly string[]>> = {
  epee: ['epee', 'rapiere', 'fleuret', 'epee_cour', 'sabre', 'cimeterre', 'lame_bois_cerf'],
  dague: ['dague', 'couteau', 'main_gauche', 'dague_ballock', 'brise_epee', 'couteau_lancer', 'dague_funeste', 'surin_aigle', 'flechette'],
  'grande-epee': ['epee_batarde', 'zweihander', 'zweihander_flamberge'],
  hache: ['hache', 'hache_lancer', 'grande_hache', 'hache_armes'],
  marteau: ['marteau_guerre', 'bec_de_corbin'], pioche: ['pioche_2m'],
  massue: ['masse', 'massue', 'gourdin', 'improvisee', 'broyeur_os'], couperet: ['couperet', 'serpe', 'crochet'],
  fleau: ['fleau', 'fleau_armes', 'fleau_grain'],
  lance: ['lance', 'demi_lance', 'lance_cavalerie', 'pique', 'pique_armes', 'ahlspiess', 'javelot', 'gaffe', 'fourche', 'pelle', 'harpon', 'trident', 'boutefeu', 'ecouvillon'],
  hallebarde: ['hallebarde', 'pertuisane', 'serpe_guerre', 'hallebarde_arquebuse', 'attrape_coquin', 'faux'],
  baton: ['baton'], arc: ['arc', 'arc_court', 'arc_long', 'arc_elfique'], arbalete: ['arbalete', 'arbalete_poing', 'arbalete_lourde'],
  fronde: ['fronde', 'fustibale'], fouet: ['fouet'], griffes: ['griffe_tigre', 'gantelet_pointes'], bombe: ['bombe', 'bombe_incendiaire', 'fiole'],
  pistolet: ['pistolet', 'pistolet_rep', 'pistolet_griffon', 'pistolet_malepierre', 'poivriere'],
  fusil: ['arquebuse', 'arquebus_rep', 'hochland', 'arquebuse_double', 'arquebuse_meche', 'hache_arquebuse', 'haquebute', 'jezail', 'tromblon', 'tromblon_meche', 'mortier_main', 'canon_ratling'],
};
const ARMES: ReadonlyMap<string, Arme> = new Map((Object.entries(FORMES) as [Arme, readonly string[]][]).flatMap(([arme, formes]) => formes.map((forme) => [forme, arme] as const)));

const dessinDeLArme = (p: Portee | undefined): ArmeDessinee | undefined => {
  if (p?.cle.champ !== 'apparence') return undefined;
  const { id, racine } = p.cle;
  const forme = racine === undefined || ARMES.has(id) ? id : racine;
  const arme = ARMES.get(forme);
  return arme ? { arme, forme, modele: p.cle.id, ...(p.mains === undefined ? {} : { mains: p.mains }) } : undefined;
};

/** Une pièce portée est sa monture : elle dessine ses jambes et règle sa hauteur, sauf qui chevauche une bête. */
const surUnePiece = (pieces: readonly DessinDeLaPiece[]) => pieces.some(({ dessins }) => dessins?.monture !== undefined);

const bouclierDe = (p: Portee | undefined): Bouclier | undefined => (p?.cle.champ === 'apparence' ? BOUCLIERS.get(p.cle.racine ?? p.cle.id) : undefined);

const AU_DOS = new Set(['dos', 'charge_dos', 'bandouliere']);
const A_LA_CEINTURE = new Set(['ceinture_d', 'ceinture_g', 'ceinture_avant', 'ceinture_avant_d', 'ceinture_arriere', 'cuisse_d', 'cuisse_g']);

/** Le métal d'un porteur dont la palette n'en nomme aucun. */
const ACIER = '#aab0ba';

/** La taille d'une tête dessinée sur le corps d'un humanoïde. */
const TAILLE_DE_LA_TETE = 0.94;
/** Les proportions d'un corps vu en grand, campé de face : sa tête plus petite, ses jambes plus longues ; le corps entier des petits peuples, plus grand. */
const ELANCE = { tete: 0.8, jambes: 1.16, petitsPeuples: 1.18 };
/** La taille de la tête des petits peuples, grosse sur des jambes courtes (`legs`), en scène comme en pion. */
const TETE_DES_PETITS_PEUPLES: ReadonlyMap<string, number> = new Map([['nain', 1.1], ['halfling', 1.28], ['gnome', 1.1]]);

/** Le trait `nom` du porteur `id` parmi `choix`, toujours le même ; le premier sans porteur. */
const traitDe = <T>(id: string | undefined, nom: string, choix: readonly T[]): T => choix[id === undefined ? 0 : hash32(nom, id) % choix.length];

/** Les cheveux et le teint que portent les gens de chaque race de rendu, celui de sa race d'abord, et les coiffures de
 *  chaque sexe ; `undefined`, les cheveux de la tête. */
const CHEVEUX = [undefined, '#2a2019', '#8a6a3c', '#7c3f1f', '#4a3626', '#8d8478'] as const;
const TEINTS = [undefined, '#c99778', '#e2b79c', '#b98663'] as const;
const COIFFURES = {
  M: [undefined, 'cheveux-en-bataille', 'queue-de-cheval', 'barbe-courte', 'cheveux-au-bol', 'bouc', 'cheveux-longs', 'favoris', 'crane-rase', 'moustache', 'tonsure', 'cheveux-en-bataille'],
  F: ['cheveux-longs', 'cheveux-nattes', 'chignon', 'cheveux-courts-de-femme', undefined, 'cheveux-boucles', 'queue-de-cheval'],
} as const;
/** La teinte que prennent en partie les étoffes et les cuirs d'un porteur, ou le pelage et la peau d'une créature. */
const NUANCES = [undefined, '#1f1a18', '#8f7a58', '#34424f', '#5c2a1e', '#48522c'] as const;
const NUANCES_DE_LA_PEAU = [undefined, '#1c1a1c', '#b9ad98', '#6b4a2e', '#3a3f34'] as const;
/** Les barbes des nains sans barbe de métier, et les coiffures des naines. */
const COIFFURES_NAINES = { M: ['barbe-tressee', 'barbe-fourchue', 'barbe-en-cascade'], F: ['nattes-naines', 'chignon-tresse'] } as const;
/** Ce que la stature et la carrure d'un porteur s'écartent de celles de sa race. */
const STATURES = [1, 0.93, 1.05, 0.97, 1.09] as const, CARRURES_DES_GENS = [1, 0.9, 1.12, 1.04, 0.95] as const;
const GENS: ReadonlySet<string> = new Set(['humain', 'nain', 'halfling', 'gnome']);

/** La portée `portee` aux traits de son porteur `id` : ses cheveux, son teint, et la coiffure d'un humain que sa tenue ne
 *  coiffe pas. */
function auxTraitsDe(portee: ApparenceDePion['portee'], id: string | undefined): ApparenceDePion['portee'] {
  const race = portee?.portees.find(({ cle }) => cle.champ === 'tete')?.cle.id;
  const deLaRace = teteDessineePortee(portee)?.palette;
  if (!portee || id === undefined || race === undefined) return portee;
  /** Les emplacements `slots` de la palette, chacun mêlé pour `part` de la teinte `nuance`. */
  const nuancee = (nuance: string | undefined, part: number, slots: readonly Slot[]) => Object.fromEntries(slots.flatMap((slot) => {
    const couleur = portee.palette?.[slot];
    return nuance && couleur ? [[slot, melange(couleur, nuance, part)]] : [];
  }));
  const vetements = nuancee(traitDe(id, 'vetements', NUANCES), 0.14, ['vet1', 'vet2', 'cuir']);
  /** Une couleur propre au porteur, autre que celle de sa race, reste la sienne. */
  const deSaRace = (slot: Slot) => portee.palette?.[slot] === deLaRace?.[slot];
  if (!GENS.has(race)) {
    const pelage = traitDe(id, 'pelage', NUANCES_DE_LA_PEAU), siens = (...slots: Slot[]) => slots.filter(deSaRace);
    return { ...portee, palette: { ...portee.palette, ...vetements, ...nuancee(pelage, 0.2, siens('peau')), ...nuancee(pelage, 0.5, [...siens('cheveux'), 'fourrure']) } };
  }
  const tiree = <T,>(slot: Slot, choix: readonly T[]) => (deSaRace(slot) ? traitDe(id, slot, choix) : undefined);
  const cheveux = tiree('cheveux', CHEVEUX), peau = tiree('peau', TEINTS);
  const portees = coiffuresDessineesPortees(portee);
  /** Une coiffure tirée pour qui n'en porte aucune, ou, sur un nain, aucune barbe. */
  const coiffure = race === 'humain' ? (portees.length ? undefined : traitDe(id, 'coiffure', COIFFURES[portee.sex]))
    : race === 'nain' && !portees.some(({ auVisage }) => auVisage === (portee.sex === 'M')) ? traitDe(id, 'coiffure', COIFFURES_NAINES[portee.sex]) : undefined;
  return {
    ...portee,
    palette: { ...portee.palette, ...vetements, ...(cheveux && { cheveux }), ...(peau && { peau }) },
    portees: coiffure ? [...portee.portees, { cle: { champ: 'coiffure', id: coiffure }, label: '' }] : portee.portees,
  };
}

function gabaritDe({ portee: commune, forme, id, deFace: vuDeFace, monture }: ApparenceDePion): Gabarit {
  const montee = dessinDuCorpsPorte(monture)?.montee, campe = vuDeFace || montee !== undefined;
  const portee = auxTraitsDe(commune, id);
  const portees = portee?.portees ?? [];
  const tete = teteDessineePortee(portee);
  const dessinees = piecesDessineesPortees(portee).filter(({ chausse }) => !(chausse && tete?.corps?.piedsNus)).sort((a, b) => a.rang - b.rang);
  /** Des pièces facultatives de sa tenue, le porteur en porte une au plus, toujours la même. */
  const choisie = traitDe(id, 'attribut', [...dessinees.filter(({ facultative }) => facultative), undefined]);
  const pieces = dessinees.filter((d) => !d.facultative || d === choisie);
  const armes = portees.filter(({ cle }) => cle.champ === 'apparence');
  const main = armes.find(({ point }) => point === 'main');
  const secondaire = armes.find(({ point }) => point === 'secondaire');
  const arme = dessinDeLArme(main);
  const armeSecondaire = dessinDeLArme(secondaire);
  const creature = dessinDuCorpsPorte(forme);
  const palette = forme?.corps?.palette ?? portee?.palette;
  const tenue = palette?.vet1 ?? '#8a684d';
  const peau = palette?.peau ?? '#d6b596';
  const torseNu = !pieces.some(({ couvreLeTorse }) => couvreLeTorse);
  const embleme = svgDeLEmblemePorte(portee);
  /** La couleur de l'emplacement de palette `slot`, l'étoffe principale sans elle, le métal en acier. */
  const couleur = (slot: Slot) => (slot === 'peau' ? peau : palette?.[slot] ?? (slot === 'metal' ? ACIER : tenue));
  /** La couleur des bras `manches` : celle de son emplacement de palette (`couleur`), ou sa couleur fixe. */
  const teinteDesManches = (manches: CouleurDesManches) => (typeof manches === 'string' ? couleur(manches) : manches.couleur);
  const declaree = <C extends 'manches' | 'mains'>(champ: C): DessinDeLaPiece[C] => [...pieces].reverse().find((d) => d[champ] !== undefined)?.[champ];
  const corpsDeRace = tete?.corps;
  const [manches, mains] = [declaree('manches'), declaree('mains') ?? corpsDeRace?.mains];
  /** Un bras nu n'a pas de manche à couper. */
  const coupeDesManches = manches === 'peau' ? undefined : [...pieces].reverse().find((d) => d.manches !== undefined)?.coupeDesManches;
  const [enMain, autreEnMain] = [...pieces].reverse().flatMap(({ dessins, geste, prise }) => (dessins?.main !== undefined && geste && prise ? [{ dessin: dessins.main, geste, prise }] : []));
  /** Une main prise par un objet n'empoigne plus un grand bouclier ; une targe reste sanglée à l'avant-bras. */
  const auBras = bouclierDe(secondaire), bouclier = enMain && auBras === 'grand' ? undefined : auBras;
  const facteurs = portee?.facteurs;
  const petit = TETE_DES_PETITS_PEUPLES.get(portees.find(({ cle }) => cle.champ === 'tete')?.cle.id ?? '');
  const stature = portee?.stature ?? (portee ? traitDe(id, 'stature', STATURES) : 1);
  /** Un grand a la jambe longue et la tête petite, un petit la jambe courte et la tête grosse. */
  const elan = portee?.stature ?? 1, monte = !montee && surUnePiece(pieces);
  const jambes = (corpsDeRace && !petit ? 1 : facteurs?.legs ?? 1) * (campe ? ELANCE.jambes : 1) * elan;
  const teteDeSonCorps = petit ?? (campe ? ELANCE.tete : TAILLE_DE_LA_TETE);

  const allure = tete?.allure ?? 'debout', taille = (forme?.echelle ?? 1) * (facteurs?.sl ?? 1) * stature * (campe && petit ? ELANCE.petitsPeuples : 1);

  const laBete = (monture?.echelle ?? 1) / taille;
  return {
    taille, carrure: (corpsDeRace ? 1 : facteurs?.st ?? 1) * (portee && portee.build === undefined ? traitDe(id, 'carrure', CARRURES_DES_GENS) : 1), jambes: montee ? (montee.selle * laBete) / -CARRURES[allure].hanche : monte ? 1 : jambes, bras: facteurs?.arms ?? 1, corpulence: ((portee?.build ?? BUILD_NEUTRE) - BUILD_NEUTRE) / BUILD_NEUTRE, chef: (facteurs?.head ?? 1) * (creature ? 1 : teteDeSonCorps) / Math.sqrt(elan), ...(campe ? { deFace: true } : {}),
    teinte: tenue, tenue: `url(#${idDuDegrade(tenue)})`, ombre: palette?.vet2 ?? assombrir(tenue), peau, accent: palette?.accent,
    manches: manches ? teinteDesManches(manches) : torseNu ? teinteDesManches(corpsDeRace?.manches ?? 'peau') : tenue, mains: mains ? couleur(mains) : peau,
    ...(coupeDesManches ? { coupeDesManches } : {}), ...(enMain ? { enMain } : {}), ...(autreEnMain ? { autreEnMain } : {}),
    carquois: pieces.some((d) => d.carquois),
    griffes: corpsDeRace?.griffes ?? false,
    corps: allure, enSelle: montee !== undefined || monte,
    ...(montee ? { monture: { ...montee.face, selle: montee.selle * laBete, ecart: montee.ecart * laBete, jambe: Math.min(1 / taille, jambes / ELANCE.jambes), unite: laBete, palette: { ...monture?.corps?.palette, ...(palette?.vet1 && { vet1: housse(palette.vet1) }) } } } : {}),
    ...(id === undefined ? {} : { id }), ...(arme ? { arme } : {}), ...(tete?.facture ? { facture: tete.facture } : {}), prise: (arme || armeSecondaire) && (main?.mains === 2 && !montee && !(enMain && arme?.arme === 'baton') ? 'deux-mains' : 'une-main'),
    secondaire: armeSecondaire, bouclier, bouclierAuDos: bouclierDe(armes.find((p) => p.point !== undefined && AU_DOS.has(p.point) && bouclierDe(p))), pieces, ...(tete ? { tete } : {}), ...(embleme ? { embleme } : {}), ...(creature ? { creature } : {}), ...(palette ? { palette } : {}),
    /** Un arc en main, aucun autre ne se range au dos. */
    rangees: armes.flatMap((p) => {
      if (!p.point || (!AU_DOS.has(p.point) && !A_LA_CEINTURE.has(p.point))) return [];
      const dessinee = dessinDeLArme(p);
      return dessinee && !(dessinee.arme === 'arc' && arme?.arme === 'arc') ? [{ ...dessinee, point: p.point }] : [];
    }),
  };
}

/** L'id du dégradé de l'étoffe de couleur `teinte`. */
const idDuDegrade = (teinte: string) => `f-${teinte.slice(1)}`;
/** Le dégradé d'une étoffe, la lumière en haut à gauche : sa couleur, son ombre puis son creux. */
const degradeDe = (teinte: string) => {
  const ombre = assombrir(teinte, 0.55);
  return `<defs><linearGradient id="${idDuDegrade(teinte)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${teinte}"/><stop offset=".55" stop-color="${ombre}"/><stop offset="1" stop-color="${assombrir(ombre)}"/></linearGradient></defs>`;
};
/** Le cadre de la figurine (son `viewBox`), le pied à l'origine : son bord gauche, son haut, sa largeur et sa hauteur. */
export const CADRE = { x: -50, y: -130, largeur: 100, hauteur: 150 };

/** Le document `svg` imbriqué dans la boîte de coin (`x`, `y`), de `largeur` × `hauteur`, rogné à cette boîte. */
const imbrique = (svg: string, x: number, y: number, largeur: number, hauteur: number) =>
  svg.replace(/^<svg\b/, `<svg x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${largeur}" height="${hauteur}"`);

/** L'emblème `svg` peint dans le carré de côté `cote` centré en (`x`, `y`). */
const emblemeEn = (svg: string, x: number, y: number, cote: number) => imbrique(svg, x - cote / 2, y - cote / 2, cote, cote);

/** L'arme `a` de `g`, debout, le poing à l'origine, à la facture de sa race. */
const dessinDe = (g: Gabarit, { arme, forme, modele, mains }: ArmeDessinee, auFourreau = false) =>
  dessinDArme(arme, { forme, modele, ...(mains === undefined ? {} : { mains }), ...(g.facture ? { facture: g.facture } : {}), ...(g.accent ? { accent: g.accent } : {}) }, auFourreau);

/** Le bouclier `forme` de `g`, son centre en (`x`, `y`). */
function bouclier(g: Gabarit, forme: Bouclier, x: number, y: number): string {
  if (forme === 'grand') {
    return `<g transform="translate(${n(x)},${n(y - 1)}) scale(1.3) translate(0,38)">${p('M-9.4,-50Q0,-52.6 9.4,-50V-38C9.4,-30 0,-24.4 0,-24.4C0,-24.4 -9.4,-30 -9.4,-38Z', g.tenue)}${p('M0,-51.4V-24.4C0,-24.4 9.4,-30 9.4,-38V-50Q4.6,-51.2 0,-51.4Z', '#e9dcc0', 'opacity=".85"')}${g.embleme ? emblemeEn(g.embleme, 0, -40, 10) : rond(0, -40, 2, BRONZE, C)}</g>`;
  }
  const k = forme === 'targe' ? 0.74 : 1;
  return `<ellipse cx="${n(x)}" cy="${y}" rx="${n(10.6 * k)}" ry="${n(12.6 * k)}" fill="${g.tenue}" ${C}/><ellipse cx="${n(x)}" cy="${y}" rx="${n(7.6 * k)}" ry="${n(9.4 * k)}" fill="none" stroke="${g.ombre}" stroke-width="1.1"/>`
    + (g.embleme ? emblemeEn(g.embleme, x, y, 12 * k) : rond(x, y, 2.8, '#9a9488', C));
}
/** Où `g` porte son bouclier, au bras gauche. */
const auBouclier = (g: Gabarit): [number, number] => [-13 * g.carrure, -37];

/** Le dessin d'une tête, tel quel. */
const dessinDroit = (svg: string) => svg.replace(/<\/?svg[^>]*>/g, '');

/** Le visage d'un gros, de 0 à 1 (`plein`) : ses joues et sa mâchoire s'arrondissent sous les yeux, son crâne ne change pas. */
const joufflu = (plein: number): Deformation => (x, y) => {
  const t = Math.min(1, Math.max(0, (y - 0.5) / 6.5)), retombe = Math.min(1, Math.max(0, (y - 9) / 8));
  return [x * (1 + 0.4 * plein * t * t * (3 - 2 * t) * (1 - retombe)), y];
};

/** La tête dessinée de `g` et ses coiffures, chacune imbriquée dans son repère et à l'humeur de sa tenue ; les cheveux de la tête sans couleur
 *  sous une coiffure qui les rase. */
function teteDessinee({ tete, id, deFace: campe, corps, corpulence }: Gabarit): [string, string] {
  if (!tete) return ['', ''];
  const { humeur, feminin } = tete, plein = campe && corps === 'debout' ? Math.max(0, corpulence) : 0, vers = plein ? (svg: string) => dessinDeforme(svg, joufflu(plein)) : campe ? dessinDroit : deTroisQuarts, tournee = (svg: string) => vers(humeur ? aLHumeur(svg, humeur, feminin) : svg), dessin = tournee(traitDe(id, 'visage', (campe && tete.visagesDeFace) || [tete.svg, ...(tete.visages ?? [])]));
  const menton = plein > 0.6 ? p('M-5.2,5Q-7,10.6 0,11.2Q7,10.6 5.2,5Z', 'var(--peau-ombre, #987661)', `stroke="${ENCRE}" stroke-width=".7" stroke-linejoin="round"`) : '';
  return [
    menton + (tete.coiffures.some(({ rase }) => rase) ? `<g style="--cheveux:initial;--cheveux-ombre:initial;--cheveux-contour:initial">${dessin}</g>` : dessin),
    tete.coiffures.flatMap(({ svg }) => (svg ? [tournee(svg)] : [])).join(''),
  ];
}

/** Les parties du corps qu'une pièce de garde-robe habille. */
const PARTIES = ['tete', 'torse', 'dos', 'jambes', 'monture', 'epaules'] as const;
type Partie = (typeof PARTIES)[number];

/** La partie du tronc dont chaque partie du corps prend la pose (`pose`) ; la tête n'en prend aucune. */
const TRONC_DE_LA_PARTIE = { tete: undefined, dos: 'torse', torse: 'torse', jambes: 'jambes', monture: 'jambes', epaules: 'epaule' } as const satisfies Record<Partie, Tronc | undefined>;

/** La coupe de `piece` sur le corps de `g`, partie par partie : sa coupe de l'allure de `g` pour une partie qu'elle
 *  dessine, sinon sa coupe debout, chacune avec la pose qui la porte sur ce corps (`pose`), la tête sans pose ; ses
 *  points et la taille de l'emblème, ceux de la coupe de l'allure de `g` qui en porte, sinon ceux de sa coupe debout,
 *  chaque point posé comme la première partie que dessine sa coupe. MyEdO/game#6485 */
function coupeSurLeCorps(g: Gabarit, piece: DessinDeLaPiece) {
  const deLAllure = g.corps === 'debout' ? undefined : piece.allures?.[g.corps];
  const poseDe = (nom: Partie, allure: Corps): Pose => {
    const tronc = TRONC_DE_LA_PARTIE[nom];
    return tronc ? pose(g, allure, tronc) : IDENTITE;
  };
  const dessin = (nom: Partie): [string, Pose] | undefined => {
    const coupe = nom === 'tete' || nom === 'monture' ? undefined : deLAllure?.dessins[nom];
    if (coupe !== undefined) return [coupe, poseDe(nom, g.corps)];
    const debout = piece.dessins?.[nom];
    return debout === undefined ? undefined : [debout, poseDe(nom, 'debout')];
  };
  const [dessins, points, taille, allure] = deLAllure?.points
    ? [deLAllure.dessins, deLAllure.points, deLAllure.tailleDeLEmbleme, g.corps]
    : [piece.dessins, piece.points, piece.tailleDeLEmbleme, 'debout' as const];
  const premiere = PARTIES.find((nom) => dessins?.[nom as keyof typeof dessins] !== undefined);
  const poseDesPoints = premiere ? poseDe(premiere, allure) : IDENTITE;
  const surLaTete = ({ x, y }: { x: number; y: number }) => {
    const [px, py] = g.deFace ? [x, y] : TROIS_QUARTS(x, y);
    return { x: n(px), y: n(py) };
  };
  const poses = Object.fromEntries(Object.entries(points ?? {}).map(([nom, point]) => [nom, premiere === 'tete' ? surLaTete(point) : auPoint(g, poseDesPoints, point)])) as NonNullable<DessinDeLaPiece['points']>;
  return { dessin, points: poses, taille, partieDesPoints: premiere };
}

/** Le point `nom` qu'offre une pièce de `g` sur son corps (`coupeSurLeCorps`), le premier de dessous à dessus. */
const pointOffert = (g: Gabarit, nom: NonNullable<DessinDeLaPiece['pose']>) => g.pieces.map((piece) => coupeSurLeCorps(g, piece).points[nom]).find((point) => point !== undefined);

/** Les pièces de `g` dessinées sur la partie `partie`, chacune à sa coupe sur son corps (`coupeSurLeCorps`), de dessous à
 *  dessus ; une pièce qui se `pose` au point qu'une autre offre, omise sans elle ; l'emblème du porteur au point
 *  `embleme` de la pièce qui l'offre, sur la partie que ce point suit. */
function partie(g: Gabarit, nom: Partie): string {
  let s = '';
  for (const piece of g.pieces) {
    const coupe = coupeSurLeCorps(g, piece);
    const dessin = coupe.dessin(nom);
    if (dessin === undefined) continue;
    const point = piece.pose && pointOffert(g, piece.pose);
    if (piece.pose && !point) continue;
    const trace = nom === 'tete' ? (g.deFace ? dessinDroit : deTroisQuarts)(dessin[0]) : posee(g, dessin[1], dessin[0], TRONC_DE_LA_PARTIE[nom] !== 'jambes');
    s += point ? `<g transform="translate(${n(point.x)},${n(point.y)})">${trace}</g>` : trace;
    const embleme = coupe.points.embleme;
    if (embleme && coupe.taille && g.embleme && coupe.partieDesPoints === nom) s += emblemeEn(g.embleme, embleme.x, embleme.y, coupe.taille);
  }
  return s;
}

/** Le haut de la tête de `g` au repère de sa tête : le plus haut du dessin de sa tête, de ses coiffures et des pièces
 *  dessinées sur sa tête, chacune au point où elle se pose ; le centre du visage sans rien. */
function sommetDeLaTete(g: Gabarit): number {
  return Math.min(
    0,
    ...(g.tete ? [g.tete.sommet, ...g.tete.coiffures.flatMap(({ sommet }) => (sommet === undefined ? [] : [sommet]))] : []),
    ...g.pieces.flatMap(({ sommet, pose }) => {
      const point = pose && pointOffert(g, pose);
      return sommet === undefined || (pose && !point) ? [] : [sommet + (point ? point.y : 0)];
    }),
  );
}

type Corps = Gabarit['corps'];
type Cote = 1 | -1;
const COTE_A_L_ECRAN = { [-1]: 'gauche', 1: 'droite' } as const satisfies Record<Cote, string>;

/** Un bras en deux couches : sa manche, que l'épaulière couvre, puis ce qui passe devant l'épaulière, l'arme et le poing. */
type Bras = readonly [manche: string, devant: string, renes?: readonly [number, number]];

/** L'arrière (`min`) puis l'avant (`max`) du tronc d'un corps au torse et aux jambes, au repère de la figurine.
 *  MyEdO/game#6485 */
type Flancs = Readonly<Record<'torse' | 'jambes', Readonly<{ min: number; max: number }>>>;

/** Le tronc dont une pose (`pose`) suit le squelette : le torse, les jambes, ou la largeur d'épaule. */
type Tronc = keyof Flancs | 'epaule';

/** Le squelette d'une allure humanoïde : le centre de son visage, l'ordonnée de sa hanche, au-dessus de laquelle tout se
 *  pose sur les jambes, son épaule droite, d'où pend un bras, la gauche en miroir, et les flancs de sa peau unie, tronc
 *  et jambes ; puis sa peau unie : ses jambes et son tronc. */
interface Carrure {
  visage: readonly [number, number];
  hanche: number;
  epaule: readonly [number, number];
  flancs: Flancs;
  jambes: (g: Gabarit) => string;
  tronc: (g: Gabarit) => string;
}

/** De combien le haut d'un corps humanoïde descend quand ses jambes s'allongent de `jambes` sous sa hanche. */
const leve = (g: Gabarit): number => +(CARRURES[g.corps].hanche * (g.jambes - 1)).toFixed(2);

/** De combien un corps vu de face, au dos rond ou aux épaules en bosse, rentre la tête dans ses épaules. */
const TETE_RENTREE: Partial<Record<Corps, number>> = { voute: 7, brute: 4 };

/** Où se tient la tête d'un corps : le `pointDeTete` d'une créature, le centre du visage d'un humanoïde, posé sur ses
 *  jambes. */
const tete = (g: Gabarit): readonly [number, number] => {
  if (g.creature) return [g.creature.pointDeTete.x, g.creature.pointDeTete.y];
  const [vx, vy] = CARRURES[g.corps].visage, [x, y] = posture(g)(g.deFace ? 0 : vx, vy);
  return [x + (g.deFace ? 0 : g.prise ? 1.8 : 0.8), y + leve(g) + (g.deFace ? 0.2 + (TETE_RENTREE[g.corps] ?? 0) : 0)];
};

const JAMBES = 'M-0.5,-36C-0.8,-29,-0.8,-24,-1.7,-19.4C-1,-15,-1.5,-9,-2.6,-4.6C-1.4,-2.8,-1.2,-1,-1.5,0H-10.6C-11.5,-1.7,-9.7,-3.3,-8,-4.6C-8.5,-9,-10.3,-13.6,-9,-19.2C-9.6,-25,-9.3,-31,-8.6,-36ZM.5,-36C.8,-29 .8,-24 1.7,-19.4C1,-15 1.5,-9 2.6,-4.6C1.4,-2.8 1.2,-1 1.5,0H10.6C11.5,-1.7 9.7,-3.3 8,-4.6C8.5,-9 10.3,-13.6 9,-19.2C9.6,-25 9.3,-31 8.6,-36Z';
const OMBRE_DES_JAMBES = 'M-0.5,-36C-0.8,-29,-0.8,-24,-1.7,-19.4C-1,-15,-1.5,-9,-2.6,-4.6L-1.5,0H-3.4C-3.2,-2,-3.8,-3.6,-4.6,-4.8C-3.2,-10,-3,-15,-3.6,-19.4C-2.8,-25,-3,-31,-3.2,-36ZM.5,-36C.8,-29 .8,-24 1.7,-19.4C1,-15 1.5,-9 2.6,-4.6L1.5,0H3.4C3.2,-2 3.8,-3.6 4.6,-4.8C3.2,-10 3,-15 3.6,-19.4C2.8,-25 3,-31 3.2,-36Z';
const GENOUX_ET_ORTEILS = 'M-3.4,-20.6Q-5.4,-18,-7.6,-20.4M-3.4,0V-1.5M-5.2,0V-1.8M-7,0V-1.8M-8.7,0V-1.5M3.4,-20.6Q5.4,-18 7.6,-20.4M3.4,0V-1.5M5.2,0V-1.8M7,0V-1.8M8.7,0V-1.5';
const HAUT = 'M-10,-55C-12.6,-48 -12,-40 -11,-34Q0,-32 11,-34C12,-40 12.6,-48 10,-55Q0,-58.4 -10,-55Z';

/** Les allures humanoïdes, chacune à son squelette et dans sa peau unie. */
const CARRURES: Readonly<Record<Corps, Carrure>> = {
  debout: {
    visage: [0, -62], hanche: -36, epaule: [10.5, -52.5], flancs: { torse: { min: -11.8, max: 11.9 }, jambes: { min: -9.4, max: 9.9 } },
    jambes: (g) => p(JAMBES, assombrir(g.peau, 0.94)) + p(OMBRE_DES_JAMBES, assombrir(g.peau, 0.74), 'stroke="none"') + trait(GENOUX_ET_ORTEILS, assombrir(g.peau, 0.5), 0.6),
    tronc: (g) => p(HAUT, g.peau) + p('M-10,-55C-12.6,-48 -12,-40 -11,-34Q-9,-33.4 -7,-33C-8.6,-40 -8.8,-48 -7,-56.2Z', assombrir(g.peau, 0.8), 'stroke="none"')
      + trait('M-7.6,-46.6Q-3.6,-43.6 0,-46.2Q3.6,-43.6 7.6,-46.6M0,-46V-39.4M-6.4,-54Q-3,-52.4 -1.2,-53M6.4,-54Q3,-52.4 1.2,-53M-4.4,-42Q-2.6,-41 -1,-41.6M4.4,-42Q2.6,-41 1,-41.6M0,-37.4V-36.6', assombrir(g.peau, 0.62), 0.6),
  },
  voute: {
    visage: [5, -56], hanche: -26, epaule: [10, -48], flancs: { torse: { min: -13, max: 14.9 }, jambes: { min: -10.2, max: 11.4 } },
    jambes: (g) => p('M-9,-26L-11,-3V0H-1.6L-2.6,-3L-2,-24ZM2,-24L3,-3V0H12.4L11,-3L10,-26Z', assombrir(g.peau, 0.8)),
    tronc: (g) => p('M-11,-27C-15.6,-37 -12,-49 -3,-53C5,-56 13,-51 14.6,-43C15.8,-35 13,-29 11.4,-25L9,-19L6,-24L3,-18L0,-24L-3,-18.6L-6,-24.6L-9,-20Z', g.peau)
      + trait('M-4,-44l5,3M1,-36l4,2', '#000', 0.8, 'opacity=".3"'),
  },
  brute: {
    visage: [0, -58], hanche: -30, epaule: [15, -51], flancs: { torse: { min: -18.6, max: 18.6 }, jambes: { min: -12.5, max: 12.3 } },
    jambes: (g) => p('M-11.6,-30L-13,-3V0H-1.4L-2.6,-3L-1.6,-28ZM1.6,-28L2.4,-3V0H14L12.6,-3L11.6,-30Z', assombrir(g.peau, 0.72)),
    tronc: (g) => p('M-17,-53C-21,-45 -17,-37 -12.6,-32Q0,-29 12.6,-32C17,-37 21,-45 17,-53C10,-59.6 -10,-59.6 -17,-53Z', g.peau)
      + trait('M-10,-45Q-5,-42 0,-45Q5,-42 10,-45M0,-44.6V-33', assombrir(g.peau, 0.72), 0.8),
  },
  os: {
    visage: [0, -62], hanche: -32, epaule: [9, -54], flancs: { torse: { min: -9.5, max: 9.5 }, jambes: { min: -6.9, max: 7 } },
    jambes: (g) => cerne('M-4,-32L-5,-16L-4.4,-3M4,-32L5,-16L5.4,-3', g.peau, 2.2) + cerne('M-5,-16.8V-15.4M5,-16.8V-15.4', g.peau, 3.2)
      + cerne('M-4.2,-3L-9.2,-1.2M-4.2,-3L-8,.2M-4.2,-3L-6,.9M-4.2,-3L-3.9,.9M5.2,-3L10.2,-1.2M5.2,-3L9,.2M5.2,-3L7,.9M5.2,-3L4.9,.9', g.peau, 0.9),
    tronc: (g) => cerne('M0,-55V-35', g.peau, 2.2) + cerne('M-7,-51Q0,-53.8 7,-51M-7.6,-47Q0,-49.8 7.6,-47M-7,-43Q0,-45.8 7,-43M-5.6,-39Q0,-41.6 5.6,-39', g.peau, 1.5)
      + (g.pieces.some(({ couvreLeTorse }) => couvreLeTorse) ? '' : cerne('M-9,-54.4H9', g.peau, 2.2)),
  },
};

/** Les pièces articulées d'une figurine campée de face, chacune sous celle qui la porte : `gauche` et `droite` à l'écran. */
const PIECES = {
  jambes: null, 'jambe-gauche': null, 'jambe-droite': null, bassin: null, monture: null, 'monture-fond': 'monture', 'monture-devant': 'monture', 'renes-gauche': 'monture-devant', 'renes-droite': 'monture-devant', buste: null, dos: 'buste', tete: 'buste', epaules: 'buste',
  'bras-gauche': 'buste', 'avant-bras-gauche': 'bras-gauche', 'main-gauche': 'avant-bras-gauche', 'arme-gauche': 'main-gauche', bouclier: 'avant-bras-gauche',
  'bras-droite': 'buste', 'avant-bras-droite': 'bras-droite', 'main-droite': 'avant-bras-droite', 'arme-droite': 'main-droite',
} as const satisfies Record<string, string | null>;
type Piece = keyof typeof PIECES;
/** Le dessin `s` d'une figurine campée de face, dans le groupe de sa pièce : son nom, la pièce qui la porte et le point où
 *  elle tourne, au repère du pied ; `s` seul sur un pion. */
const enPiece = (g: Gabarit, nom: Piece, [x, y]: readonly [number, number], s: string): string =>
  (!g.deFace || s === '' ? s : `<g data-piece="${nom}"${PIECES[nom] ? ` data-parent="${PIECES[nom]}"` : ''} data-pivot="${n(x)},${n(y)}">${s}</g>`);
/** `s`, posé au-dessus de la hanche, sur ses jambes allongées (`leve`). */
const surLesJambes = (g: Gabarit, s: string) => (leve(g) === 0 || s === '' ? s : `<g transform="translate(0,${leve(g)})">${s}</g>`);
/** Une pièce portée par le buste (`enPiece`), son pivot et son dessin au repère du corps sans ses jambes allongées. */
const enPieceDuHaut = (g: Gabarit, nom: Piece, [x, y]: readonly [number, number], s: string) => (g.deFace ? enPiece(g, nom, [x, y + leve(g)], surLesJambes(g, s)) : s);

/** L'allure étalon, au squelette de laquelle se dessinent les bras armés, les armes rangées et la coupe debout des
 *  pièces. */
const ETALON = CARRURES.debout;

/** Une transformation affine sans rotation : `x ↦ sx·x + tx`, `y ↦ sy·y + ty`. */
type Pose = readonly [sx: number, tx: number, sy: number, ty: number];
const IDENTITE: Pose = [1, 0, 1, 0];

/** Les flancs du corps de `g` : ceux du corps de sa race (`flancs`), sinon ceux de son allure. */
const flancsDuCorps = (g: Gabarit): Flancs => g.tete?.corps?.flancs ?? CARRURES[g.corps].flancs;

/** LA pose d'un dessin coupé au corps de l'allure `allure` sur le corps de `g`, au tronc `tronc` : en y, le squelette de
 *  `allure` sur celui de l'allure de `g`, l'épaule et la hanche au torse et à l'épaule, la hanche et le pied aux
 *  jambes ; en x, ses flancs de ce tronc sur ceux du corps de `g` (`flancsDuCorps`), et à l'épaule sa largeur d'épaule
 *  sur celle de l'allure de `g`. MyEdO/game#6485 */
function pose(g: Gabarit, allure: Corps, tronc: Tronc): Pose {
  const de = CARRURES[allure], vers = CARRURES[g.corps];
  const { min: a0, max: a1 } = tronc === 'epaule' ? { min: -de.epaule[0], max: de.epaule[0] } : de.flancs[tronc];
  const { min: b0, max: b1 } = tronc === 'epaule' ? { min: -vers.epaule[0], max: vers.epaule[0] } : flancsDuCorps(g)[tronc];
  const [y0, y1, z0, z1] = tronc === 'jambes' ? [de.hanche, 0, vers.hanche, 0] : [de.epaule[1], de.hanche, vers.epaule[1], vers.hanche];
  const sx = (b1 - b0) / (a1 - a0), sy = (z1 - z0) / (y1 - y0);
  return [sx, b0 - sx * a0, sy, z0 - sy * y0];
}

/** La jambe qu'un corps campé de face tient au repos : -1 la gauche, 1 la droite, plus ou moins franchement. */
const JAMBES_AU_REPOS = [0.5, -1, 1, -0.6, 0.8, 0] as const;

/** L'attitude de chaque allure : au repos, et en garde, l'arme au poing. */
const ATTITUDES: Readonly<Record<Corps, Readonly<Record<'repos' | 'garde', Attitude>>>> = {
  debout: {
    repos: { ecart: [1.2, 3], genou: 1.6, assise: 0.6, bassin: -1.4, penche: 0.6, tourne: 2.6, epaule: 1.6 },
    garde: { ecart: [4.6, 5], genou: 2.6, assise: 2.2, bassin: 0, penche: 2.4, tourne: 3.4, epaule: 1.8 },
  },
  voute: {
    repos: { ecart: [2, 2.6], genou: 1, assise: 0.6, bassin: 0, penche: 1, tourne: 1, epaule: 0 },
    garde: { ecart: [4.4, 4], genou: 1.6, assise: 1.6, bassin: 0, penche: 2.4, tourne: 1, epaule: 0 },
  },
  brute: {
    repos: { ecart: [1.4, 2.4], genou: 1, assise: 0.6, bassin: -1, penche: 1.4, tourne: 3, epaule: 2 },
    garde: { ecart: [4, 4], genou: 1.8, assise: 2, bassin: 0, penche: 4, tourne: 4, epaule: 2.4 },
  },
  os: {
    repos: { ecart: [1, 2.4], genou: 1, assise: 0.6, bassin: -1, penche: 1, tourne: 1.8, epaule: 1.6 },
    garde: { ecart: [4, 4.4], genou: 2, assise: 2, bassin: 0, penche: 2.6, tourne: 2, epaule: 1.8 },
  },
};

/** Ce qu'un corps décharné, puis un corps gros, ôte ou ajoute à sa largeur. */
const EMBONPOINT = { bras: [-0.42, 0.36], joues: [-0.07, 0.2], epaule: [-0.22, 0.26], ventre: [-0.32, 0.8], hanche: [-0.26, 0.5], genou: [-0.4, 0.34], pied: [-0.2, 0], mains: [-0.2, 0] } as const;
const selonLaCorpulence = ({ corpulence: c }: Gabarit, ou: keyof typeof EMBONPOINT) => 1 + Math.abs(c) * EMBONPOINT[ou][c < 0 ? 0 : 1];
/** La largeur du corps de `g` à sa corpulence, à chaque hauteur : du pied au genou, à la hanche, au ventre puis à l'épaule. */
const largeurDuCorps = (g: Gabarit): ((y: number) => number) => {
  if (g.corpulence === 0) return () => 1;
  const { hanche, epaule: [, epaule] } = CARRURES[g.corps];
  const etages = ([[0, 'pied'], [hanche / 2, 'genou'], [hanche, 'hanche'], [hanche + (epaule - hanche) * 0.35, 'ventre'], [epaule, 'epaule']] as const).map(([y, ou]) => [y, selonLaCorpulence(g, ou)] as const);
  return (y) => {
    const haut = etages.findIndex(([e]) => y > e);
    if (haut === 0) return etages[0]![1];
    if (haut === -1) return etages[etages.length - 1]![1];
    const [y0, l0] = etages[haut - 1]!, [y1, l1] = etages[haut]!, t = (y - y0) / (y1 - y0);
    return l0 + (l1 - l0) * t * t * (3 - 2 * t);
  };
};

/** La déformation du corps de `g` à sa corpulence (`largeurDuCorps`) puis (`postureDe`) à l'attitude de son allure, en garde s'il tient une arme ou montre ses griffes. */
const posture = (g: Gabarit): Deformation => {
  const { hanche, epaule } = CARRURES[g.corps], { min, max } = flancsDuCorps(g).torse;
  const squelette = { hanche, epaule: epaule[1], largeur: Math.max(-min, max) }, large = largeurDuCorps(g);
  const campe = g.deFace ? deFace({ ecart: g.corps === 'brute' ? 4 : 3, libre: traitDe(g.id, 'jambe', JAMBES_AU_REPOS) }, squelette) : postureDe(ATTITUDES[g.corps][g.prise || g.griffes ? 'garde' : 'repos'], squelette);
  return (x, y) => campe(x * large(y), y);
};

/** Le dessin `svg` sous la pose `[sx, tx, sy, ty]`, à la posture du corps de `g` ; `pan` : ce qui tombe sous sa hanche,
 *  basque ou cape, s'arrête à la même hauteur de ses jambes, courtes ou longues. */
const posee = (g: Gabarit, [sx, tx, sy, ty]: Pose, svg: string, pan = false) => {
  const f = posture(g), { hanche } = CARRURES[g.corps], ceinture = (hanche - ty) / sy;
  return dessinDeforme(svg, (x, y) => {
    const py = sy * y + ty;
    return f(sx * x + tx, pan && py > hanche ? hanche + ((y - ceinture) * hanche * (g.monture ? PAN_EN_SELLE : g.jambes)) / ceinture : py);
  });
};

/** Le point `point` sous la pose `[sx, tx, sy, ty]`. */
const auPoint = (g: Gabarit, [sx, tx, sy, ty]: Pose, { x, y }: { x: number; y: number }) => {
  const [px, py] = posture(g)(sx * x + tx, sy * y + ty);
  return { x: n(px), y: n(py) };
};

/** `s`, accroché au point `accroche` du corps étalon, porté par la pose du torse jusqu'au point du corps de `g` qui lui
 *  répond, sans être étiré ni écrasé. */
const accroche = (g: Gabarit, accroche: { x: number; y: number }, s: string) => {
  const { x, y } = auPoint(g, pose(g, 'debout', 'torse'), accroche);
  const [dx, dy] = [n(x - accroche.x), n(y - accroche.y)];
  return s === '' || (dx === 0 && dy === 0) ? s : `<g transform="translate(${dx},${dy})">${s}</g>`;
};

/** Le bouclier et les armes rangés au dos, accrochées au dos du corps de `g` (`accroche`) : à l'arrière de son torse, à mi-hauteur. */
function auDos(g: Gabarit): string {
  const rangees = g.rangees.filter(({ point }) => AU_DOS.has(point));
  const tir = !g.carquois && [g.arme, ...rangees].some((a) => a?.arme === 'arc' || a?.arme === 'arbalete');
  return accroche(g, { x: ETALON.flancs.torse.min, y: (ETALON.epaule[1] + ETALON.hanche) / 2 }, (g.bouclierAuDos ? `<g transform="rotate(-24 -13 -50)" data-rigide="">${bouclier(g, g.bouclierAuDos, -13, -50)}</g>` : '') + rangees.map((a, rang) =>
    `<g transform="translate(${a.arme === 'arc' ? -1 : -2 - rang * 4},-44) rotate(${a.arme === 'arc' ? 208 : -30}) scale(${a.arme === 'arc' ? 1 : 0.86})">${dessinDe(g, a, true)}</g>`).join('') + (tir ? CARQUOIS : ''));
}

/** L'échelle d'une arme rangée à la ceinture, où elle pend plus petite que dans la main. */
const ECHELLE_A_LA_CEINTURE = 0.56;

/** Les armes de fer au bout d'un manche, qu'on passe à la ceinture par lui : leur tête s'y arrête. */
const PAR_LE_MANCHE: ReadonlySet<Arme> = new Set(['hache', 'marteau', 'pioche', 'massue']);
/** À quelle part de sa longueur la ceinture serre le manche d'une telle arme, sous sa tête. */
const SOUS_LA_TETE = 0.56;

/** Les armes rangées à la ceinture, chacune accrochée à la hanche du corps de `g` (`accroche`), à son abscisse : la poignée
 *  à la hanche, le bout en bas, vers l'arrière à gauche, vers l'avant à droite, à une taille où il reste au-dessus du sol ;
 *  une arme à tête de fer, le manche en bas (`PAR_LE_MANCHE`). */
function aLaCeinture(g: Gabarit): string {
  const aLaHanche = (x: number, s: string) => accroche(g, { x, y: ETALON.hanche }, s);
  return g.rangees.filter(({ point }) => A_LA_CEINTURE.has(point)).map((a, rang) => {
    const cote = a.point === 'ceinture_g' || a.point === 'cuisse_g' ? -1 : 1, x = cote * (8 + rang * 4);
    const k = n(Math.min(ECHELLE_A_LA_CEINTURE, (-1 - CARRURES[g.corps].hanche) / Math.max(1, longueurDe(a.arme))));
    const parLeManche = PAR_LE_MANCHE.has(a.arme), dessin = dessinDe(g, a, true);
    return aLaHanche(x, `<g transform="translate(${n(x)},${ETALON.hanche}) rotate(${-9 * cote}) scale(${cote * k},${a.arme === 'fronde' || parLeManche ? k : -k})" data-rigide="">${parLeManche ? `<g transform="translate(0,${n(SOUS_LA_TETE * longueurDe(a.arme))})">${dessin}</g>` : dessin}</g>`);
  }).join('');
}

const HASTES: ReadonlySet<Arme> = new Set(['lance', 'hallebarde', 'baton']);
/** De combien une hampe descend sous le poing qui la tient (`dessinDArme`). */
const PIED_DE_HAMPE = 40;

/** L'épaisseur des bras de chaque allure, rapportée à celle de l'allure debout. */
const EPAISSEUR_DES_BRAS: Readonly<Record<Corps, number>> = { debout: 1, voute: 0.95, brute: 1.5, os: 0.5 };

/** Le dessin `dessin` d'un objet tenu, sa prise au poing (`x`, `y`). */
const objetEnMain = (dessin: string, [x, y]: readonly [number, number]) => `<g transform="translate(${n(x)},${n(y)})">${dessinDroit(dessin)}</g>`;

/** Les bras d'un humanoïde et ce qu'ils tiennent : `[le bras arrière, le bras avant]`, chacun en ses deux couches, partis
 *  des épaules de son corps à sa posture (`posture`). Chaque bras s'allonge des `bras` de `g` depuis son épaule, l'arme
 *  qu'il tient suit son poing sans changer de taille. */
function enArmes(g: Gabarit): [Bras, Bras] {
  const { epaule: [ex, ey] } = CARRURES[g.corps], e = EPAISSEUR_DES_BRAS[g.corps] * selonLaCorpulence(g, 'bras'), f = posture(g);
  const epaules = { [-1]: f(-ex * g.carrure + 0.4, ey + 1.6 * e), 1: f(ex * g.carrure - 1.4, ey + 2) } as Record<Cote, readonly [number, number]>;
  const ampleur = g.bras * (g.corps === 'brute' ? 1.2 : g.corps === 'voute' ? 0.9 : 1);
  const depuis = (cote: Cote, [x, y]: readonly [number, number]): [number, number] => [n(epaules[cote][0] + ampleur * x), n(epaules[cote][1] + ampleur * y)];
  /** Le poignet que nulle étoffe ne serre : la peau de la main se fond dans celle du bras. */
  const poignetNu = g.coupeDesManches === 'amples' || g.coupeDesManches === 'retroussees' || g.coupeDesManches === 'courtes' || g.manches === g.mains;
  const echelleDeLaMain = (0.5 + 0.52 * Math.max(0.7, EPAISSEUR_DES_BRAS[g.corps])) * selonLaCorpulence(g, 'mains');
  /** La manche du bras `cote` par son coude jusqu'à son poing, et son revers au poignet d'une main d'une autre couleur. */
  const mancheDe = (cote: Cote, coude: readonly [number, number], poing: readonly [number, number]) => mancheEn(epaules[cote], coude, poing, cote === -1, (_, s) => s);
  const mancheEn = ([x, y]: readonly [number, number], coude: readonly [number, number], poing: readonly [number, number], cousue: boolean, de: Segment) => {
    const [cx, cy] = coude, [px, py] = poing;
    if (g.corps === 'os') return de('bras', cerne(`M${n(x)},${n(y)}L${n(cx)},${n(cy)}`, g.manches, 2)) + de('avant-bras', cerne(`M${n(cx)},${n(cy)}L${n(px)},${n(py)}`, g.manches, 2));
    const l = Math.hypot(px - cx, py - cy) || 1, [ux, uy] = [(px - cx) / l, (py - cy) / l];
    const [rx, ry] = [px - 4.2 * e * ux, py - 4.2 * e * uy];
    const revers = (demi: number, couleur: string, epais: number) => trait(`M${n(rx - demi * uy)},${n(ry + demi * ux)}L${n(rx + demi * uy)},${n(ry - demi * ux)}`, couleur, epais);
    /** Un gros bras s'affine de l'épaule au poignet, et ne gonfle pas une manche ballon d'autant. */
    const affine = e / Math.max(1, selonLaCorpulence(g, 'bras')) ** 0.7, ballon = g.coupeDesManches === 'bouffantes' || g.coupeDesManches === 'crevees';
    /** Un avant-bras nu finit où commence la main, à la largeur de son poignet. */
    const auPoignet: Jointure = poignetNu ? [n(px - 4.2 * echelleDeLaMain * ux), n(py - 4.2 * echelleDeLaMain * uy), 1.8 * echelleDeLaMain] : [px, py, 1.9 * affine];
    const jointures = [[x, y, 4 * (ballon ? affine : e)], [cx, cy, 2.9 * affine], auPoignet] as const;
    if (g.coupeDesManches && g.corps !== 'voute') return mancheCoupee(jointures, g.coupeDesManches, { etoffe: g.manches, doublure: g.ombre, peau: g.peau }, cousue, de);
    return manche(jointures, g.manches, cousue, de)
      + (g.manches === g.peau ? plisDuBras(jointures, assombrir(g.peau, 0.5), de) : '')
      + de('avant-bras', g.manches === g.mains && nue ? '' : revers(1.9 * e, ENCRE, 2.9 * e) + revers(1.8 * e, assombrir(g.manches === g.peau ? g.mains : g.manches, 0.82), 1.6 * e));
  };
  const nue = g.mains === g.peau, gant = g.manches === g.mains && !nue ? assombrir(g.mains, 0.88) : g.mains;
  /** La main de centre (`x`, `y`), au bout d'un avant-bras venu du coude `coude`. Vide, elle prolonge l'avant-bras, les
   *  doigts tendus et le pouce du côté du corps, `cote` le sien ; sur une arme penchée de `pente`, elle se ferme sur
   *  elle, son poignet du côté du coude, vue de dos quand le bras croise le corps, côté paume quand il s'en écarte ; sur
   *  un objet, elle a la prise `prise` ; `derriere` : la part d'elle qu'il cache. */
  const mainEnPlace = ([x, y]: readonly [number, number], [cx, cy]: readonly [number, number], cote: Cote, pente?: number, prise: PriseEnMain = 'poing', derriere = false) => {
    if (prise === 'moignon') return '';
    const k = echelleDeLaMain, axe = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
    const [creux, pli] = [assombrir(gant, 0.7), assombrir(gant, 0.4)], contour = `stroke="${ENCRE}" stroke-width="${n(0.9 / k)}" stroke-linejoin="round" stroke-linecap="round"`;
    if (prise === 'pouce') return `<g transform="translate(${n(x)},${n(y)}) rotate(${n(axe)}) scale(${n(k)},${n(cote * k)})">${derriere
      ? (g.griffes ? GRIFFES_TENDUES : '') + p(MAIN_QUI_PINCE.doigts, gant, contour) + p(MAIN_QUI_PINCE.ombre, creux, 'opacity=".5"') + trait(MAIN_QUI_PINCE.plis, pli, 0.42)
      : (g.griffes ? griffes(MAIN_QUI_PINCE.griffe) : '') + p(MAIN_QUI_PINCE.talon, gant, '') + trait(MAIN_QUI_PINCE.repli, pli, 0.6) + (poignetNu ? '' : trait(MAIN_QUI_PINCE.poignet, ENCRE, 0.9 / k)) + p(MAIN_QUI_PINCE.pouce, gant, contour) + p(MAIN_QUI_PINCE.ongle, assombrir(gant, 0.86), '')}</g>`;
    if (prise !== 'poing') {
      const { formes, plis, griffes: ongles } = MAINS_LIBRES[prise];
      return `<g transform="translate(${n(x)},${n(y)}) scale(${n(-cote * k)},${n(k)})">${g.griffes ? griffes(ongles) : ''}${formes.map((d) => p(d, gant, contour)).join('')}${trait(plis, pli, 0.42)}</g>`;
    }
    const osseuse = g.corps === 'os' && gant === g.peau && !g.griffes;
    /** Une main, le tracé `d` fermé à son poignet : au bout d'un bras nu, nul trait ne l'en sépare. */
    const paumeDe = (d: string) => (poignetNu ? p(d, gant, '') + p(d.replace(/Z$/, ''), 'none', contour) : p(d, gant, contour));
    if (pente === undefined && osseuse) return `<g transform="translate(${n(x)},${n(y)}) rotate(${n(axe)}) scale(${n(k)},${n(-cote * k)})">${cerne(MAIN_D_OS.vide, gant, 0.8)}</g>`;
    if (pente === undefined) return `<g transform="translate(${n(x)},${n(y)}) rotate(${n(axe)}) scale(${n(k)},${n(-cote * k)})">${g.griffes ? GRIFFES_TENDUES : ''}${
      paumeDe(MAIN_VIDE.paume) + p(MAIN_VIDE.ombre, creux, 'opacity=".5"') + trait(MAIN_VIDE.plis, pli, 0.42) + p(MAIN_VIDE.pouce, gant, contour)}</g>`;
    /** Une arme pointée vers le bas par un bras qui croise le corps se tient le pouce au pommeau. */
    const auPouce = Math.cos((pente * Math.PI) / 180) < 0 && (x - cx) * cote < 0 ? pente + 180 : pente;
    const r = (auPouce * Math.PI) / 180, long = Math.hypot(cx - x, cy - y) || 1, enTravers = ((cx - x) * Math.cos(r) + (cy - y) * Math.sin(r)) / long;
    /** D'où vient l'avant-bras, au repère de la main : à sa gauche, plus ou moins vers le bas ou le haut de l'arme. */
    const [vx, vy] = [-Math.abs(enTravers), ((cy - y) * Math.cos(r) - (cx - x) * Math.sin(r)) / long];
    const poignet = (bord: Cote) => `${n(4.6 * vx + 1.9 * bord * vy)},${n(4.6 * vy - 1.9 * bord * vx)}`;
    if (osseuse) return `<g transform="translate(${n(x)},${n(y)}) rotate(${n(auPouce)}) scale(${n((enTravers > 0 ? -1 : 1) * k)},${n(k)})">${
      cerne(MAIN_D_OS.phalanges.map(([a, b, c]) => `M${n(4.6 * vx)},${n(4.6 * vy)}L${a},${b}H${c}`).join('') + MAIN_D_OS.pouce, gant, 0.8)}</g>`;
    const { dos, paume } = POING, devant = g.griffes ? GRIFFES_REPLIEES : '';
    return `<g transform="translate(${n(x)},${n(y)}) rotate(${n(auPouce)}) scale(${n((enTravers > 0 ? -1 : 1) * k)},${n(k)})">${enTravers * cote < 0
      ? paumeDe(`M${poignet(-1)}Q-2.6,-3.4 .6,-3.6V3.6Q-2.4,3.4 ${poignet(1)}Z`) + p(paume.doigts, gant, contour) + trait(paume.joints, pli, 0.5) + p(paume.pouce, gant, contour) + trait(paume.plis, pli, 0.4) + devant
      : p(dos.pouce, gant, contour) + paumeDe(`M${poignet(-1)}${dos.doigts}${poignet(1)}Z`) + p(dos.ombre, creux, 'opacity=".55"') + trait(dos.joints, pli, 0.5) + devant}</g>`;
  };
  const echelleDesArmes = n(Math.max(1, e * 0.82));
  /** L'arme `a` au poing (`x`, `y`), penchée de `pente` : une fronde toujours pendante, le pied d'une hampe dressée posé au
   *  sol, le poing plus ou moins haut sur elle. */
  const poser = (a: ArmeDessinee, [x, y]: readonly [number, number], pente: number) => {
    const r = (pente * Math.PI) / 180, dressee = HASTES.has(a.arme) && Math.abs(pente) < 35;
    const montee = dressee ? (y + leve(g) + (g.monture ? etrier(g.monture) : 0) + PIED_DE_HAMPE * echelleDesArmes * Math.cos(r)) / Math.cos(r) : 0;
    return `<g transform="translate(${n(x + montee * Math.sin(r))},${n(y - montee * Math.cos(r))}) rotate(${a.arme === 'fronde' ? 0 : n(pente)}) scale(${echelleDesArmes})">${dessinDe(g, a)}</g>`;
  };
  /** Le bras `cote` au geste `geste`, l'arme `a` au poing s'il en tient une : la manche, l'arme devant elle, puis le
   *  poing qui l'enserre. */
  const auGeste = (cote: Cote, geste: Geste, a?: ArmeDessinee): Bras => {
    const poing = depuis(cote, geste.poing);
    return [mancheDe(cote, depuis(cote, geste.coude), poing), (a ? poser(a, poing, geste.pente) : '') + mainEnPlace(poing, depuis(cote, geste.coude), cote, a ? geste.pente : undefined)];
  };
  const { arme: a, secondaire } = g;
  if (g.deFace) {
    const auxRenes: Geste = DE_FACE[g.corps === 'os' ? 'renesDeSquelette' : 'renes'];
    const bras = (cote: Cote, geste: Geste, tenue?: ArmeDessinee, glisse = 0, objet?: ObjetTenu): Bras => {
      const { coude, poing, pente } = geste;
      const x = cote * epaules[cote][0], y = epaules[cote][1], vers = ([dx, dy]: readonly [number, number]): [number, number] => [n(x + ampleur * dx), n(y + ampleur * dy)];
      const main = vers(poing), auCoude = vers(coude), aMain: [number, number] = [cote * main[0], main[1]], bord = COTE_A_L_ECRAN[cote];
      const segmentEn: Segment = (nom, s) => enPieceDuHaut(g, `${nom}-${bord}`, nom === 'bras' ? epaules[cote] : [cote * auCoude[0], auCoude[1]], `<g transform="scale(${-cote},1)">${s}</g>`);
      /** Ce qui porte sous l'aisselle passe derrière le bras, tourné vers le corps. */
      const sousLeBras = objet?.geste === 'appui', dessinTenu = objet ? objetEnMain(objet.dessin, sousLeBras ? [0, 0] : aMain) : '';
      const enMain = objet ? enPieceDuHaut(g, `arme-${bord}`, aMain, sousLeBras ? `<g transform="translate(${aMain}) scale(${cote},1)">${dessinTenu}</g>` : dessinTenu) : '';
      return [(sousLeBras ? enMain : '') + mancheEn([-x, y], [-auCoude[0], auCoude[1]], [-main[0], main[1]], true, segmentEn),
        (tenue ? armeEn(cote, tenue, aMain, cote * pente, glisse) : objet && !sousLeBras ? (objet.prise === 'pouce' ? mainEn(cote, aMain, [cote * auCoude[0], auCoude[1]], 0, 'pouce', true) : '') + enMain : '')
          + mainEn(cote, aMain, [cote * auCoude[0], auCoude[1]], tenue || geste === auxRenes ? cote * pente : objet ? 0 : undefined, objet?.prise), geste === auxRenes ? [aMain[0], n(aMain[1] + leve(g))] : undefined];
    };
    const armeEn = (cote: Cote, tenue: ArmeDessinee, au: [number, number], pente: number, glisse = 0) => enPieceDuHaut(g, `arme-${COTE_A_L_ECRAN[cote]}`, au, poser(tenue, [au[0], n(au[1] + glisse)], pente));
    const mainEn = (cote: Cote, au: [number, number], coude: readonly [number, number], pente?: number, prise?: PriseEnMain, derriere?: boolean) => enPieceDuHaut(g, `main-${COTE_A_L_ECRAN[cote]}`, au, mainEnPlace(au, coude, cote, pente, prise, derriere));
    /** Les deux bras sur l'arme `a`, qui traverse le corps : le poing gauche au bas d'elle, le droit plus haut, tous deux
     *  sous sa garde si elle en a une. */
    const saisie = (a: ArmeDessinee, { milieu: [mx, auMilieu], ecart, pente, coude }: PriseADeuxMains): [Bras, Bras] => {
      /** Sous la tête pendante d'un corps voûté, les deux poings et leurs coudes descendent. */
      const abaisse = g.corps === 'voute' ? 5 : 0, my = auMilieu + abaisse;
      const r = (pente * Math.PI) / 180, [sx, sy] = [(epaules[-1][0] + epaules[1][0]) / 2 + ampleur * mx, (epaules[-1][1] + epaules[1][1]) / 2 + ampleur * my];
      const auLong = (d: number): [number, number] => [n(sx + ampleur * d * Math.sin(r)), n(sy - ampleur * d * Math.cos(r))];
      const poignee = poigneeADeuxMains(a.arme)?.map((y) => (y * echelleDesArmes) / ampleur), demi = poignee ? (poignee[0]! - poignee[1]!) / 2 : ecart / 2;
      const [bas, haut] = [auLong(-demi), auLong(demi)];
      const COUDES = { [-1]: [4.6, 9.8 + abaisse / 2], 1: [coude[0], coude[1] + abaisse] } as const;
      const coudeDe = (cote: Cote): [number, number] => [n(epaules[cote][0] + cote * ampleur * COUDES[cote][0]), n(epaules[cote][1] + ampleur * COUDES[cote][1])];
      const [mancheG] = bras(-1, { coude: COUDES[-1], poing: [-(bas[0] - epaules[-1][0]) / ampleur, (bas[1] - epaules[-1][1]) / ampleur], pente: 0 });
      const [mancheD] = bras(1, { coude: COUDES[1], poing: [(haut[0] - epaules[1][0]) / ampleur, (haut[1] - epaules[1][1]) / ampleur], pente: 0 });
      return [[mancheG, ''], [mancheD, armeEn(1, a, auLong((poignee?.[0] ?? 0) - demi), pente) + mainEn(-1, bas, coudeDe(-1), pente) + mainEn(1, haut, coudeDe(1), pente)]];
    };
    const campe = traitDe(g.id, 'campe', LOURDES.has(a?.arme ?? 'epee') ? CAMPES_D_UNE_LOURDE : CAMPES);
    /** Une main prise par un objet n'est pas au pommeau, et une arme ne se plante pas devant une selle. */
    const garde = (g.enMain || g.enSelle) && campe === 'plantee' ? 'basse' : campe;
    /** Le geste du bras qui ne tient rien, chaque porteur le sien. */
    const auRepos = g.monture ? auxRenes : g.griffes ? DE_FACE.griffe : DE_FACE[traitDe(g.id, 'repos', BRAS_AU_REPOS)];
    /** Une hampe se plante sur le socle : plus l'épaule est large, plus la main la ramène vers le corps. */
    const serre = Math.max(0, 14 * (selonLaCorpulence(g, 'epaule') - 1)), haste: Geste = { ...DE_FACE.haste, coude: [DE_FACE.haste.coude[0] - 0.7 * serre, DE_FACE.haste.coude[1] + 0.6 * serre], poing: [DE_FACE.haste.poing[0] - serre, DE_FACE.haste.poing[1] - 0.8 * serre] };
    const gesteDe = ({ geste }: ObjetTenu) => ({ leve: DE_FACE.offerte, bas: DE_FACE.serre, hampe: haste, appui: DE_FACE.appui })[geste];
    /** Le bras gauche sans arme : au repos, ou l'objet de `enMain` en main. */
    const brasLibre = (): Bras => bras(-1, g.enMain ? gesteDe(g.enMain) : auRepos, undefined, 0, g.enMain);
    const brasAuBouclier = (): Bras => (g.bouclier && !g.enMain ? bras(-1, DE_FACE[g.corps === 'debout' ? 'serre' : 'auBouclier']) : brasLibre());
    if (!a) return [brasLibre(), g.autreEnMain ? bras(1, gesteDe(g.autreEnMain), undefined, 0, g.autreEnMain) : bras(1, g.monture ? auxRenes : g.griffes ? DE_FACE.griffe : DE_FACE.ballant)];
    /** Ce qu'il reste sous l'épaule quand la pointe touche le sol : la longueur de l'arme ôtée de la hauteur de l'épaule. */
    const auSol = (redresse: number) => (-leve(g) - epaules[1][1] - longueurDe(a.arme) * echelleDesArmes * redresse) / ampleur;
    /** La tête d'un corps voûté ou d'une brute pend devant ses épaules : une arme y passe au large, ni en travers du visage ni sous le menton. */
    const auLarge = g.corps === 'voute' || g.corps === 'brute';
    if (g.prise === 'deux-mains' && a.arme !== 'arc' && !estUnBatonDArcane(a.modele)) return saisie(a, A_DEUX_MAINS[HASTES.has(a.arme) ? (auLarge ? 'hasteAuLarge' : 'haste') : a.arme === 'arbalete' || a.arme === 'fusil' ? (auLarge ? 'tirAuLarge' : 'tir') : 'enTravers']);
    if (HASTES.has(a.arme)) return [brasAuBouclier(), bras(1, haste, a)];
    if (a.arme === 'arc') return [brasLibre(), bras(1, DE_FACE[g.monture ? 'arcEnSelle' : 'arc'], a)];
    if (a.arme === 'arbalete' || a.arme === 'fusil') return [brasLibre(), bras(1, DE_FACE[auLarge ? 'offerte' : 'dressee'], a)];
    /** Plantée, une arme se tient au bout de son manche, qui ne dépasse pas des deux mains. */
    const glisse = mancheSousLaMain(a.arme) * echelleDesArmes, sol = auSol(1) - glisse / ampleur, appui = Math.min(16.6, sol);
    if (garde === 'plantee' && !auLarge && appui > 8 && !secondaire && !g.bouclier && !COURTES.has(a.arme) && (LOURDES.has(a.arme) ? sol < 18 : !BRANDIES.has(a.arme))) {
      const plantee: Geste = { ...DE_FACE.plantee, coude: [DE_FACE.plantee.coude[0], n(Math.max(8, appui - 4.6))], poing: [DE_FACE.plantee.poing[0], n(Math.max(5, appui))] };
      const [mancheD, armee] = bras(1, { ...plantee, poing: [-epaules[1][0] / ampleur, plantee.poing[1]] }, a, glisse);
      const [mancheG, poingG] = bras(-1, { ...plantee, poing: [(epaules[-1][0] + 1.8) / ampleur, plantee.poing[1] + (epaules[1][1] - epaules[-1][1]) / ampleur] });
      return [[mancheG, ''], [mancheD, armee + poingG]];
    }
    const autre = secondaire ? bras(-1, COURTES.has(secondaire.arme) ? traitDe(g.id, 'seconde', auLarge ? [DE_FACE.basse, DE_FACE.offerte] : [DE_FACE.basse, DE_FACE.enTravers, DE_FACE.offerte]) : DE_FACE.basse, secondaire) : brasAuBouclier();
    /** Baissée ou en repos, une arme ne passe ni sous le sol ni en travers d'une monture : elle s'épaule. */
    const bas = !g.enSelle && auSol(Math.cos(((180 - DE_FACE.basse.pente) * Math.PI) / 180)) > DE_FACE.basse.poing[1] && a.arme !== 'fleau';
    const geste = garde === 'plantee' || (garde === 'epaulee' && COURTES.has(a.arme)) ? 'basse' : garde;
    const tenue = g.monture ? 'brandieEnSelle' : geste === 'basse' && !bas ? (COURTES.has(a.arme) ? 'offerte' : 'epaulee') : geste;
    return [autre, bras(1, DE_FACE[g.corps === 'os' && (tenue === 'offerte' || tenue === 'epaulee') ? 'offerteAuLarge' : auLarge && tenue === 'epaulee' ? 'offerte' : tenue], a)];
  }
  const objet = g.enMain;
  /** Le bras `cote` et l'objet `o` qu'il tient, à son coude et à son poing. */
  const tenir = (cote: Cote, o: ObjetTenu, coude: readonly [number, number], poing: readonly [number, number]): Bras => {
    const [auCoude, auPoing] = [depuis(cote, coude), depuis(cote, poing)];
    return [mancheDe(cote, auCoude, auPoing), (o.prise === 'pouce' ? mainEnPlace(auPoing, auCoude, cote, 0, 'pouce', true) : '') + objetEnMain(o.dessin, auPoing) + mainEnPlace(auPoing, auCoude, cote, 0, o.prise)];
  };
  const auGesteDe = objet && GESTES[objet.geste === 'bas' || objet.geste === 'appui' ? 'bas' : 'leve'];
  const arriere: Bras = objet && auGesteDe && !secondaire ? tenir(-1, objet, auGesteDe.coude, auGesteDe.poing) : secondaire
    ? auGeste(-1, COURTES.has(secondaire.arme) ? GESTES.dague : GESTES.seconde, secondaire)
    : auGeste(-1, g.prise ? GESTES[g.bouclier ? 'pret' : traitDe(g.id, 'libre', BRAS_LIBRES)] : g.griffes ? GESTES.griffeArriere : GESTES.aLaHanche);
  if (!a) return [arriere, g.autreEnMain ? tenir(1, g.autreEnMain, GESTES.pendant.coude, GESTES.pendant.poing) : auGeste(1, g.griffes ? GESTES.griffeAvant : GESTES.pendant)];
  if (g.prise === 'une-main' && a.arme !== 'arc') return [arriere, auGeste(1, BRANDIES.has(a.arme) ? GESTES.brandie : COURTES.has(a.arme) ? GESTES.courte : GESTES[traitDe(g.id, 'garde', HASTES.has(a.arme) ? GARDES_DE_HAMPE : g.corps === 'voute' ? GARDES_VOUTEES : GARDES)], a)];
  if (a.arme === 'arc') {
    const poing = depuis(1, [13, 2]), corde = depuis(-1, [10, 3.4]), coudes = { [-1]: depuis(-1, [-3, 6]), 1: depuis(1, [6.4, 3.6]) };
    return [[mancheDe(-1, coudes[-1], corde), mainEnPlace(corde, coudes[-1], -1, 0)], [mancheDe(1, coudes[1], poing), poser(a, poing, 0) + mainEnPlace(poing, coudes[1], 1, 0)]];
  }
  /** L'arme à deux mains, tenue des deux poings le long d'elle : l'un au bas, au bras arrière, l'autre plus haut. */
  const tir = a.arme === 'arbalete' || a.arme === 'fusil', haste = HASTES.has(a.arme);
  const pente = tir ? 82 : haste ? 12 : 32, r = (pente * Math.PI) / 180, ecart = tir ? 12 : haste ? 14 : 12;
  const bas: [number, number] = tir ? depuis(1, [-6, 4.6]) : haste ? depuis(1, [2.4, 14]) : depuis(1, [-1, 13.4]);
  const haut: [number, number] = [n(bas[0] + ecart * Math.sin(r)), n(bas[1] - ecart * Math.cos(r))];
  const coudes = { [-1]: depuis(-1, tir ? [-5, 8.6] : [-3, 11.4]), 1: depuis(1, haste ? [9.4, 6] : tir ? [6, 8] : [8, 9]) };
  return [[mancheDe(-1, coudes[-1], bas), ''], [mancheDe(1, coudes[1], haut),
    poser(a, bas, pente) + mainEnPlace(haut, coudes[1], 1, pente) + mainEnPlace(bas, coudes[-1], -1, pente)]];
}

/** L'ombre que la tête porte sur la poitrine. */
const ombreDeLaTete = (g: Gabarit): string => {
  if (g.corps === 'os') return '';
  const ombre = p('M-7,-55.6Q-6,-49.4 1.4,-48.6Q7,-49.6 7.4,-55.4Q0,-58 -7,-55.6Z', '#000', 'opacity=".26"');
  if (!g.deFace || g.corps === 'debout') return posee(g, pose(g, 'debout', 'torse'), ombre);
  const [x, y] = tete(g);
  return `<g transform="translate(${n(x)},${n(y - leve(g) - CARRURES.debout.visage[1])})">${ombre}</g>`;
};

/** Les couches d'un corps humanoïde : derrière la tenue, les jambes sous la hanche, puis la tenue. */
interface Couches {
  dos: string;
  jambes: string;
  tenue: string;
}

/** Le corps humanoïde de `g` sous les pièces qu'il porte : le dos, les jambes, puis le torse, chacun sous les pièces
 *  dessinées sur sa partie (`partie`). La peau
 *  de chaque partie est le dessin qu'en donne le corps de sa race, au repère de la figurine, sinon la peau unie de son
 *  allure. */
function corps(g: Gabarit): Couches {
  const { jambes, tronc } = CARRURES[g.corps];
  const dessins = g.tete?.corps?.dessins;
  const peau = (nom: 'dos' | 'torse' | 'jambes', unie = '') => {
    const dessin = dessins?.[nom];
    return posee(g, IDENTITE, dessin ?? unie);
  };
  /** Sous une pièce qui cache les pieds, le corps s'arrête à la cheville, au genou sous un pilon : rien n'en sort. */
  const caches = [...new Set(g.pieces.flatMap(({ cacheDuCorps }) => cacheDuCorps ?? []))], jambesNues = peau('jambes', jambes(g));
  return {
    dos: peau('dos') + partie(g, 'dos') + auDos(g),
    jambes: !g.monture && surUnePiece(g.pieces) ? '' : caches.reduce((s, c) => `<g clip-path="url(#f-sans-${c})">${s}</g>`, jambesNues) + partie(g, 'jambes'),
    tenue: peau('torse', tronc(g)) + partie(g, 'torse') + ombreDeLaTete(g) + aLaCeinture(g),
  };
}

/** Un humanoïde : ses jambes allongées sous sa hanche, le reste posé dessus (`leve`), sa tête dessinée à son point de
 *  tête, à la taille de sa tête, ses coiffures et les pièces de sa tête par-dessus. */
function humanoide(g: Gabarit): string {
  const [hx, hy] = tete(g), c = g.carrure, { hanche, epaule } = CARRURES[g.corps], sur = (s: string) => surLesJambes(g, s);
  const { dos, jambes, tenue } = corps(g);
  const [dessin, coiffures] = teteDessinee(g);
  const figure = `<g transform="translate(${n(hx)},${n(hy)}) rotate(${g.deFace ? 0 : g.prise ? 5 : 2}) scale(${n(g.chef * selonLaCorpulence(g, 'joues'))},${n(g.chef)})">${dessin}${coiffures}${partie(g, 'tete')}</g>`;
  const large = (s: string) => (c === 1 || s === '' ? s : `<g transform="scale(${c},1)">${s}</g>`);
  const bas = (s: string) => (s === '' || (c === 1 && g.jambes === 1) ? s : `<g transform="scale(${c},${g.jambes})">${s}</g>`);
  const epaules = large(partie(g, 'epaules')), monture = g.monture ? '' : bas(partie(g, 'monture'));
  const [[mancheG, gauche, renesG], [mancheD, droit, renesD]] = enArmes(g);
  if (g.deFace) {
    const taille = [0, hanche] as const, ecart = { jambes: 0, bassin: 0, 'jambe-gauche': 0.13, 'jambe-droite': -0.13 };
    const deLaMonture = (couche: 'fond' | 'tronc' | 'devant') => (g.monture ? enPiece(g, couche === 'tronc' ? 'monture' : `monture-${couche}`, [0, 0], `<g transform="scale(${n(g.monture.unite)})" style="${variablesDeLaPalette(g.monture.palette)}">${dessinDroit(g.monture[couche])}</g>`) : '');
    /** Chaque rêne va à la main de son côté qui la tient, sinon à l'autre, sinon sur le garrot. */
    const reneDe = (cote: Cote) => {
      if (!g.monture) return '';
      const { mors, garrot, unite, palette } = g.monture, bouche = mors[cote < 0 ? 0 : 1], main = cote < 0 ? renesG ?? renesD : renesD ?? renesG, au = main ?? [garrot.x * unite, garrot.y * unite] as const;
      return enPiece(g, `renes-${COTE_A_L_ECRAN[cote]}`, au, `<g style="${variablesDeLaPalette(palette)}">${rene([bouche.x * unite, bouche.y * unite], au, cote, unite, !main)}</g>`);
    };
    const surSaMonture = (nom: keyof typeof ecart, dessin: string) => (nom === 'jambe-gauche' || nom === 'jambe-droite' ? jambeEnSelle(dessin, nom === 'jambe-gauche' ? -1 : 1, hanche, g.monture!, c)
      : `<g transform="translate(0,${leve(g)}) scale(${c},1)">${etoffeEnSelle(dessin, hanche, g.monture!, c)}</g>`);
    const membres = jambesSeparees(jambes, hanche, g.monture !== undefined).map(({ nom, dessin }) => enPiece(g, nom, [ecart[nom] * hanche * c, hanche * g.jambes], g.monture ? surSaMonture(nom, dessin) : bas(dessin))).join('');
    return enPieceDuHaut(g, 'dos', taille, large(dos)) + deLaMonture('fond') + deLaMonture('tronc') + membres + enPiece(g, 'monture', [0, hanche * g.jambes], monture) + enPieceDuHaut(g, 'buste', taille, large(tenue)) + mancheG + mancheD
      + enPieceDuHaut(g, 'epaules', [0, epaule[1]], epaules) + enPiece(g, 'tete', [hx, hy + 8 * g.chef], figure) + reneDe(1) + deLaMonture('devant') + reneDe(-1) + gauche
      + (g.bouclier ? enPieceDuHaut(g, 'bouclier', auBouclier(g), bouclier(g, g.bouclier, ...auBouclier(g))) : '') + droit;
  }
  return sur(large(dos)) + bas(jambes) + monture + sur(mancheD + large(tenue)) + figure
    + sur(mancheG + epaules + gauche + (g.bouclier ? bouclier(g, g.bouclier, ...auBouclier(g)) : '') + droit);
}

/** Le corps d'une créature, dans le repère de la figurine. */
const corpsDeCreature = ({ svg }: DessinDuCorps) => imbrique(svg.replace(/^<svg\b/, '<svg overflow="visible"'), CADRE.x, CADRE.y, CADRE.largeur, CADRE.hauteur);

/** Chaque emplacement de palette (`SLOTS`), son ombre et le contour de ce qu'elle remplit en variables CSS : sa couleur, `initial` sans elle, pour que le
 *  repli de chaque `var()` d'un dessin joue au lieu d'une variable de la page. */
const variablesDeLaPalette = (palette: Palette | undefined) => SLOTS.map((slot) => {
  const couleur = palette?.[slot];
  return `--${slot}:${couleur ?? 'initial'};--${slot}-ombre:${couleur ? assombrir(couleur, 0.7) : 'initial'};--${slot}-contour:${couleur ? ENCRE : 'initial'}`;
}).join(';');

/** La figure de `g`, tournée vers la droite (héros) ou la gauche, à l'échelle `taille`, ses couleurs posées. */
const figure = (g: Gabarit, camp: CampEnVue) =>
  `<g transform="${camp !== 'groupe' ? 'scale(-1,1) ' : ''}scale(${g.taille})" style="${variablesDeLaPalette(g.palette)}">${g.creature ? corpsDeCreature(g.creature) : humanoide(g)}</g>`;

/** Le dessin du véhicule entier `vue` dans le cadre de son empreinte (`cadreDuDessin`), retourné s'il le demande. */
const vehicule = ({ svg, miroir }: VueDuVehicule) => {
  const [x, y, largeur, hauteur] = cadreDuDessin(svg);
  return `<g transform="scale(${miroir ? -1 : 1},1)">${imbrique(svg, x, y, largeur, hauteur)}</g>`;
};

/** Le jeton d'un corps que le plateau dessine lui-même (`TerrainEnVue.parLeMonde`) : son seul halo, à la largeur de
 *  son dessin entier s'il en a un, qui s'allume quand il agit ou qu'on le vise, sans figure ni socle. MyEdO/game#6522 */
export function jeton(apparence: ApparenceDePion): string {
  const rx = apparence.vue ? cadreDuDessin(apparence.vue.svg)[2] / 4 : 42;
  return `<svg class="figurine" viewBox="${CADRE.x} ${CADRE.y} ${CADRE.largeur} ${CADRE.hauteur}" aria-hidden="true"><ellipse class="halo" cx="0" cy="0" rx="${rx}" ry="${rx / 2}"/></svg>`;
}

/** Ce que tient un humanoïde à l'échelle 1 dans son cadre, en unités : la largeur de son corps, la hauteur de sa tête au-dessus du pied. */
const AU_GABARIT = { largeur: 68, hauteur: 98 };
/** Combien de fois la figurine de `apparence` passe ce gabarit, en largeur (`--ampleur`) et en hauteur (`--stature`), 1 au moins : ce dont
 *  la place où elle se montre en pied la réduit. */
function gabaritEnStyle(apparence: ApparenceDePion): string {
  const g = apparence.vue ? undefined : gabaritDe(apparence);
  const largeur = apparence.vue ? cadreDuDessin(apparence.vue.svg)[2] : (g!.creature ? CADRE.largeur : AU_GABARIT.largeur) * g!.taille;
  const fois = (mesure: number, gabarit: number) => +Math.max(1, mesure / gabarit).toFixed(2);
  return `--ampleur:${fois(largeur, AU_GABARIT.largeur)};--stature:${fois(hauteurDeLaFigurine(apparence), AU_GABARIT.hauteur)}`;
}

/** De combien le socle d'une monture s'élargit sous ses quatre pieds. */
const SOCLE_D_UN_CAVALIER = 1.3;
/** La figurine sur son socle : un `<svg>` dont le pied est au bas, tournée vers la droite (héros) ou la gauche ; celle
 *  d'un véhicule, son dessin entier à son cap, sans socle, sur un halo à la largeur de son empreinte ; `basse` : une bête plus longue
 *  que haute. MyEdO/game#6491 */
export function figurine(apparence: ApparenceDePion, camp: CampEnVue): string {
  if (apparence.vue) {
    const largeur = cadreDuDessin(apparence.vue.svg)[2];
    return `<svg class="figurine" viewBox="${CADRE.x} ${CADRE.y} ${CADRE.largeur} ${CADRE.hauteur}" style="${gabaritEnStyle(apparence)}" aria-hidden="true">
    <ellipse class="halo" cx="0" cy="0" rx="${largeur / 4}" ry="${largeur / 8}"/>
    <g class="corps">${vehicule(apparence.vue)}</g>
  </svg>`;
  }
  const g = gabaritDe(apparence), socle = g.monture ? SOCLE_D_UN_CAVALIER : g.taille;
  return `<svg class="figurine${g.creature && -g.creature.sommet < CADRE.largeur * .75 ? ' basse' : ''}" viewBox="${CADRE.x} ${CADRE.y} ${CADRE.largeur} ${CADRE.hauteur}" style="${gabaritEnStyle(apparence)}" aria-hidden="true">${degradeDe(g.teinte)}
    <ellipse class="halo" cx="0" cy="0" rx="42" ry="20"/>
    <g${socle > 1 ? ` transform="scale(${n(socle)})"` : ''}><ellipse cx="7" cy="7" rx="29" ry="12" fill="#000" opacity=".5"/>
      <path d="M-24,0v5a24,11 0 0 0 48,0v-5z" fill="#0b0807"/>
      <ellipse class="socle" cx="0" cy="0" rx="24" ry="11" fill="var(--plateau-${camp})" stroke="var(--socle-${camp})" stroke-width="2.6"/>
      <ellipse cx="0" cy="0" rx="17.5" ry="7.8" fill="none" stroke="#000" stroke-opacity=".3"/></g>
    <g class="corps">${figure(g, camp)}</g>
  </svg>`;
}

/** La tête de la figurine de `apparence` dans le repère de son pied, tournée vers la droite (héros) ou la gauche, à
 *  l'échelle de sa figure (`figurine`). */
export function teteDeLaFigurine(apparence: ApparenceDePion, camp: CampEnVue): [number, number] {
  if (apparence.vue) return [0, -hauteurDeLaFigurine(apparence)];
  const g = gabaritDe(apparence);
  const [hx, hy] = tete(g);
  return [(camp !== 'groupe' ? -hx : hx) * g.taille, hy * g.taille];
}

/** La hauteur de la figurine de `apparence` au-dessus de son pied, à l'échelle de sa figure : jusqu'au `sommet` du dessin
 *  d'une créature ou d'un véhicule, jusqu'au haut de la tête d'un humanoïde (`sommetDeLaTete`), à la taille de sa tête. */
export function hauteurDeLaFigurine(apparence: ApparenceDePion): number {
  if (apparence.vue) return -apparence.vue.sommet;
  const g = gabaritDe(apparence);
  return -(g.creature ? g.creature.sommet : tete(g)[1] + g.chef * sommetDeLaTete(g)) * g.taille;
}

/** L'emprise de la figurine de `apparence`, aux unités de son cadre : le cadre, élargi de sa figure à son échelle (la figure
 *  se dessine dans le cadre, centrée sur le pied), et rehaussé de sa hauteur au-dessus du pied (`hauteurDeLaFigurine`). */
export function empriseDeLaFigurine(apparence: ApparenceDePion): { largeur: number; hauteur: number } {
  if (apparence.vue) return { largeur: cadreDuDessin(apparence.vue.svg)[2], hauteur: CADRE.hauteur + Math.max(0, CADRE.y - apparence.vue.sommet) };
  return {
    largeur: CADRE.largeur * Math.max(1, gabaritDe(apparence).taille),
    hauteur: CADRE.hauteur + Math.max(0, hauteurDeLaFigurine(apparence) + CADRE.y),
  };
}

/** Le cadre du buste d'un humanoïde, au repère de sa tête : de combien il monte au-dessus du haut de sa tête, son
 *  demi-côté le plus petit, et jusqu'où il descend au moins sous le centre du visage. */
const BUSTE = { marge: 6, rayon: 19, bas: 20 };
/** La hauteur du cadre d'un buste, en demi-côtés. */
const HAUTEUR_DU_BUSTE = 2.3;

/** Le buste d'une figurine : la même figure, cadrée sur sa tête, pour les portraits ; celle d'un humanoïde depuis le haut
 *  de sa tête (`sommetDeLaTete`), où montent cornes, crêtes et coiffes ; un véhicule entier, de son sommet au bas de son
 *  cadre. */
export function buste(apparence: ApparenceDePion, camp: CampEnVue): string {
  if (apparence.vue) {
    const [x, y, largeur, hauteur] = cadreDuDessin(apparence.vue.svg);
    const haut = apparence.vue.sommet;
    return `<svg class="buste-fig" viewBox="${x} ${haut} ${largeur} ${y + hauteur - haut}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${vehicule(apparence.vue)}</svg>`;
  }
  const g = gabaritDe(apparence);
  const t = g.taille, sens = camp !== 'groupe' ? -1 : 1, k = g.chef;
  const [hx, hy] = tete(g);
  const sommet = sommetDeLaTete(g) - BUSTE.marge;
  const [haut, r] = g.creature ? [hy - 15 * k, 19 * k] : [hy + sommet * k, Math.max(BUSTE.rayon, (BUSTE.bas - sommet) / HAUTEUR_DU_BUSTE) * k];
  return `<svg class="buste-fig" viewBox="${(hx * sens - r) * t} ${haut * t} ${2 * r * t} ${HAUTEUR_DU_BUSTE * r * t}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${degradeDe(g.teinte)}${figure(g, camp)}</svg>`;
}

/** L'arme que tient une figurine, peinte seule (`armePeinte`) ; `undefined` les mains nues. */
export function armeEnMain(apparence: ApparenceDePion): string | undefined {
  if (apparence.vue) return undefined;
  const g = gabaritDe(apparence);
  return g.arme && armePeinte(dessinDe(g, g.arme), longueurDe(g.arme.arme));
}

export const DEGRADES_DES_FIGURINES = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
  + '<clipPath id="f-sans-pieds"><path d="M-60,-140H60V-4.4H-60Z"/></clipPath><clipPath id="f-sans-jambe-gauche"><path d="M-60,-140H60V-4.4H0V-15H-60Z"/></clipPath>'
  + '<linearGradient id="f-acier" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c0c4cc"/><stop offset=".55" stop-color="#4a4e56"/><stop offset="1" stop-color="#303338"/></linearGradient>'
  /* La lumière d'une figurine montrée en grand : une lampe devant sa tête, dont l'éclat tombe vers les pieds, et le
     contre-jour vert de la pierre sur ses bords. */
  + '<filter id="f-scene" x="-20%" y="-10%" width="140%" height="120%" color-interpolation-filters="sRGB">'
  + '<feGaussianBlur in="SourceAlpha" stdDeviation="2.8" result="flou"/>'
  + '<feDiffuseLighting in="flou" surfaceScale="7" diffuseConstant="1.6" lighting-color="#ffe6c6" result="eclat"><fePointLight x="16" y="-104" z="46"/></feDiffuseLighting>'
  + '<feGaussianBlur in="eclat" stdDeviation="1.3" result="volume"/>'
  + '<feColorMatrix in="SourceGraphic" type="saturate" values=".85" result="terne"/>'
  + '<feComposite in="terne" in2="volume" operator="arithmetic" k1=".94" k2=".06" k3="0" k4="0" result="modele"/>'
  + '<feGaussianBlur in="SourceAlpha" stdDeviation=".7"/><feOffset dy=".9" result="descendu"/>'
  + '<feFlood flood-color="#8ff06a"/><feComposite in2="descendu" operator="out" result="lueur"/>'
  + '<feComposite in="lueur" in2="modele" operator="atop"/></filter>'
  + '</defs></svg>';
