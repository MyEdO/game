/**
 * LE COMPTOIR EN SCÈNE (MyEdO/game#7875) : ce que montre l'échoppe ouverte, dans les mots du joueur. Ce qu'elle vend, rangé par famille
 * et par groupe, ce que chaque membre y gagne, le panier et ses commandes ; ce que la bande peut vendre, faire réparer ou troquer ; la
 * pièce magique qu'elle commande et ce qu'elle engage ; les gestes de chaque page et le principal. Ce que le joueur regarde (`RegardAuComptoir`) est tenu par sa page. Lecteur PUR.
 */
import {
  acheteurDeLEtal,
  biensALaVente,
  bourseDeLaCompagnie,
  catalogueDu,
  chercheurAuComptoir,
  codexLookupById,
  coutDeReparation,
  damageString,
  dayIndex,
  dossierDuBien,
  enseigneDuComptoir,
  entreeDe,
  essaisDeLArticle,
  essaisDuBien,
  estUneRarete,
  argentEnMots,
  fromBrass,
  groupeDeLObjet,
  humanizeOp,
  humanizeRefus,
  isWearable,
  itemLabel,
  joursParSemaine,
  marchandeurAuComptoir,
  variationDuMarchandage,
  marchandEnVue,
  membreParId,
  nomDuMembre,
  objetAuComptoir,
  uniteAuComptoir,
  objetDuNarratif,
  objetsAReparer,
  passifsDeLaFiche,
  ouvragesALEchoppe,
  pieceEnVue,
  preferencesDuBien,
  rangeSpecLabel,
  refLabelSousCatalogue,
  reglageDuChoixDeFenetre,
  toBrass,
  refusDeLaCaisse,
  renvoyable,
  type Catalogue,
  type EssaiDeLArticle,
  type EssaiDUnMembre,
  type IssueDeLaPiece,
  type Jeu,
  type Money,
  type ObjetAuComptoir,
  type UniteAuComptoir,
  type PieceEnVue,
  type SensDuPrix,
  qualitesSues,
} from '../noyau/index';
import { documentsDe } from '../data/schemas/catalogue/catalogue';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { metierDAcheteurSchema } from '../data/schemas/grammaire/offreDuMarchand';
import { enTete, listeEt, nomEtNombre, t, type MsgKey } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { chargeDuMembre, type ChargeDuMembre } from './charge';
import type { Apercu, Appel, Jeu as JeuDeLHote } from './elements';
import { apercuDuRenvoyable } from './ficheDePnj';
import type { Pastille } from './pastille';
import { ecrireLaTraction, profilDuVehicule } from './profilDuVehicule';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Marchand = NonNullable<Jeu['merchant']>;
type Objet = ObjetAuComptoir['objet'];

export type ModeDuComptoir = 'acheter' | 'vendre' | 'reparer' | 'magique' | 'troquer';
/** Ce que le joueur regarde : sa page, son onglet, la chose choisie, s'il voit aussi ce que nul de sa bande ne manie, et si une pièce prend plusieurs magies. */
export interface RegardAuComptoir { mode: ModeDuComptoir; onglet: string | null; choisi: string | null; tout: boolean; plusieurs: boolean }
export const REGARD_NEUF: RegardAuComptoir = { mode: 'acheter', onglet: null, choisi: null, tout: false, plusieurs: false };

/** Une valeur qui change le regard. */
export interface VueAuComptoir { nom: string; tenue: boolean; regard: Partial<RegardAuComptoir> }
/** Une chose au rayon ; `apercu` : ce qu'en dit le livre ; `mention` : ce qui la distingue de ce qui se prend en rayon ; `pale` : elle n'est pas à prendre. */
export interface TuileAuComptoir { id: string; nom: string; precision: string | null; prix: Money | null; mention: string | null; tenue: boolean; pale: boolean; apercu?: Apercu; jeu?: JeuDeLHote }
export interface RayonAuComptoir { nom: string; tuiles: TuileAuComptoir[] }
/** Un chiffre d'un membre, l'objet en main ; `ecart` : ce qu'il y gagne ou y perd sur ce qu'il a, « 0 » quand rien ne change, `null` sans rien à comparer. */
export interface ChiffreDuMembre { valeur: string; nom: string; ecart: string | null; ton: 'mieux' | 'mal' | null }
export interface MembreAuComptoir { id: string; nom: string; porte: string | null; charge: ChargeDuMembre; chiffres: ChiffreDuMembre[]; tenu: boolean; combien: number; jeu: JeuDeLHote | null; refus: string | null }
/** Un geste d'un mot, ce qui s'en dit ou ce qui l'empêche, et le `prix` qu'il paie ou rapporte ; `regard` : il change seulement ce que la page montre. */
export interface GesteAuComptoir { touche?: string; nom: string; precision: string | null; prix?: Money | null; jeu?: JeuDeLHote; regard?: Partial<RegardAuComptoir>; refus: string | null; tenu?: boolean }
export interface LigneAuComptoir { nom: string; precision: string; montant: Money | null; gestes: { nom: string; signe: string; jeu: JeuDeLHote }[] }
/** Un choix à plusieurs valeurs. */
export interface ChoixAuComptoir { nom: string; valeurs: GesteAuComptoir[] }

/** Ce que dit une commande avant de la payer : ses délais et ses dettes, puis les chances de chaque issue. */
export interface ContratAuComptoir { termes: { nom: string; valeur: string }[]; issues: { titre: string; liste: { nom: string; valeur: string }[] } }

export interface ComptoirEnScene {
  titre: string;
  lieu: string | null;
  bourse: Money;
  modes: VueAuComptoir[];
  onglets: VueAuComptoir[];
  /** `cote` : un rayon par colonne ; sinon ils se suivent de colonne en colonne. */
  rayons: { liste: RayonAuComptoir[]; cote: boolean };
  /** Ce qui se dit d'un rayon sans rien à montrer. */
  vide: string | null;
  /** `contrat` : ce qu'une commande engage, avant les membres. */
  choisi: { cle: string; nom: string; /** Ce qu'une phrase en dit, `null` : rien. */ faits: string | null; /** Ses effets, ses mesures, ses Atouts et ses Défauts. */ mesures: Pastille[]; /** Le texte du livre d'une chose que ses chiffres ne disent pas. */ texte?: string; contrat?: ContratAuComptoir; membres: { titre: string; liste: MembreAuComptoir[] } | null; gestes: GesteAuComptoir[] } | null;
  /** Le panier, le lot, ou ce qui reste à donner. */
  lignes: { titre: string; liste: LigneAuComptoir[]; choix: ChoixAuComptoir[]; vider: JeuDeLHote | null } | null;
  /** Les commandes passées, qui attendent leur livraison. */
  commandes: string[];
  gestes: GesteAuComptoir[];
  annonce: string | null;
  suite: GesteAuComptoir | null;
  sortie: JeuDeLHote;
}

const choix = (axe: string, valeur: unknown, qui?: string): Appel => ({ type: NOM_DE_VERBE.fenetreChoisir, args: ['marchand', axe, valeur, ...(qui === undefined ? [] : [qui])] });
export const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

interface Rayon { cle: string; nom: string }
/** Les tuiles des choses `choses`, au rayon de chacune, les rayons `dabord` en tête et même vides. */
function enRayons<T>(choses: readonly T[], rayonDe: (x: T) => Rayon, tuileDe: (x: T) => TuileAuComptoir, dabord: readonly Rayon[] = []): { nom: string; tuiles: TuileAuComptoir[] }[] {
  const rayons = new Map(dabord.map(({ cle, nom }) => [cle, { nom, tuiles: [] as TuileAuComptoir[] }]));
  for (const x of choses) {
    const { cle, nom } = rayonDe(x);
    if (!rayons.has(cle)) rayons.set(cle, { nom, tuiles: [] });
    rayons.get(cle)!.tuiles.push(tuileDe(x));
  }
  return [...rayons.values()];
}

const ZONES = ['tete', 'corps', 'membres'] as const;
/** La zone du corps que couvre l'armure `it` : son buste, sinon sa tête, sinon ses membres. */
const zoneDe = ({ locs = [] }: Objet): (typeof ZONES)[number] => (locs.includes('corps') ? 'corps' : locs.includes('tete') ? 'tete' : 'membres');
const partiesDe = ({ locs = [] }: Objet): string => listeEt((['tete', 'corps', 'brasD', 'jambeD'] as const).filter((l) => locs.includes(l)).map((l) => t(`ecran.comptoir.partie.${l}`)));

/** Les Dégâts de `it` ; aucun pour ce qui n'en fait pas. */
const degatsDe = (it: Objet): string | null => (it.damage && !('aucun' in it.damage) ? damageString(it.damage).replace(/^\+(?=BF)/, '') : null);
/** Les Dégâts de `it` dits en toutes lettres : ce que la Force y met, puis ce que l'arme ajoute. */
const degatsEnMots = (it: Objet): string => (it.damage && 'plusBF' in it.damage && it.damage.plusBF ? t('ecran.comptoir.degatsDeForce', { plat: it.damage.flat ? ` ${avecSigne(it.damage.flat)}` : '' }) : degatsDe(it)!);
const auLivre = (collection: 'qualities' | 'spells', id: string, nom: string, cat: Catalogue): { apercu: Apercu | undefined } => ({ apercu: apercuDuRenvoyable(renvoyable(collection, id, nom, cat), cat) });
const qualitesDe = (it: Objet, cat: Catalogue): Pastille[] => qualitesSues(it).map((q) => {
  const nom = refLabelSousCatalogue('qualities', q, undefined, cat), mal = entreeDe('qualities', q.id, cat)?.polarite === 'defaut';
  return { nom, ...auLivre('qualities', q.id, nom, cat), ...(mal ? { icone: 'interface/attention', mal } : { icone: 'interface/etoile' }) };
});

/** Ce qu'une chose dit d'elle sous son nom, au rayon. */
function enBref({ objet: it, sorte }: ObjetAuComptoir): string {
  const lot = (it.qty ?? 1) > 1 ? [t('ecran.comptoir.par', { n: it.qty! })] : [];
  if (sorte === 'armure') return [...(it.pa ? [t('ecran.comptoir.pa', { pa: it.pa })] : []), ...(zoneDe(it) === 'tete' ? [] : [partiesDe(it)])].join(', ');
  if (sorte === 'autre' || sorte === 'munition') return [...lot, ...(it.enc ? [t('ecran.comptoir.encombrement', { n: it.enc })] : [])].join(', ');
  const portee = typeof it.range === 'number' ? rangeSpecLabel(it.range) : null;
  return [...(portee ? [portee] : []), ...(degatsDe(it) ? [degatsDe(it)!] : []), ...(it.hands === 2 && !portee ? [t('ecran.comptoir.deuxMains')] : []), ...lot].join(', ');
}

const encombrementDe = ({ enc }: Objet): Pastille => ({ icone: 'objet/sac', nom: t('ecran.bien.encombrement'), valeur: String(enc) });

/** Ce qu'une chose dit d'elle une fois choisie : ce qu'elle donne à qui l'a sur lui, ou à qui la porte quand elle se porte (`isWearable`), puis ses mesures, ses Atouts et ses Défauts. MyEdO/game#5215 */
function enDetail({ objet: it, sorte, groupe }: Omit<ObjetAuComptoir, 'manie'>, cat: Catalogue): Pastille[] {
  const portee = { icone: 'action/viser', nom: t('ecran.fiche.portee') };
  return [
    ...passifsDeLaFiche(it).map((op) => ({ icone: 'interface/etoile', nom: enTete(humanizeOp(op, cat)), dit: t(isWearable(it, cat) ? 'ecran.comptoir.effetPorte' : 'ecran.comptoir.effetPossede') })),
    ...(sorte === 'armure' ? [{ icone: 'objet/bouclier', nom: t('ecran.comptoir.protege', { ou: partiesDe(it) }), valeur: String(it.pa ?? 0), ...(groupe && { dit: groupe.nom }) }] : []),
    ...(degatsDe(it) && sorte !== 'bouclier' ? [{ icone: 'action/attaquer', nom: t('ecran.comptoir.nomDesDegats'), valeur: degatsEnMots(it) }] : []),
    ...(typeof it.range === 'number' ? [{ ...portee, valeur: rangeSpecLabel(it.range)! }] : it.range ? [{ ...portee, valeur: t('ecran.comptoir.porteeDuBras', { n: it.range.bf }) }] : it.reach ? [{ icone: 'melee/au-contact', nom: t('ecran.comptoir.allonge'), valeur: it.reach.toLowerCase() }] : []),
    ...(it.hands === 2 ? [{ icone: 'objet/main', nom: enTete(t('ecran.comptoir.deuxMains')) }] : []),
    encombrementDe(it), ...qualitesDe(it, cat),
  ];
}

/** Ce qu'une unité dit d'elle une fois choisie. */
function mesuresDeLUnite(u: UniteAuComptoir, cat: Catalogue): Pastille[] {
  if (u.nature === 'engin') return enDetail({ objet: u.piece, sorte: 'distance', groupe: null }, cat);
  if (u.nature === 'bete') return [[t('ecran.jauge.mouvement'), u.mouvement] as const, [t('ecran.bien.compteur.charge'), u.capacite] as const].flatMap(([nom, n]) => (n === undefined ? [] : [{ nom, valeur: String(n) }]));
  const traction = u.vehicule.traction;
  return [
    ...profilDuVehicule(u, undefined).map((p) => ({ nom: p.detail!, valeur: p.valeur! })),
    ...(traction ? [{ nom: t(`ecran.bien.traction.${traction.par}.dit`, ecrireLaTraction(traction)) }] : []),
  ];
}

/** Ce que l'essai `e` montre d'un membre. */
function membre(e: EssaiDUnMembre, { sorte, groupe }: Pick<ObjetAuComptoir, 'sorte' | 'groupe'>, cat: Catalogue): Pick<MembreAuComptoir, 'id' | 'nom' | 'porte' | 'charge' | 'chiffres'> {
  const chiffre = ([avant, apres]: [number | null, number], nom: string): ChiffreDuMembre =>
    ({ valeur: String(apres), nom, ecart: avant === null ? null : avecSigne(apres - avant), ton: avant === null || apres === avant ? null : apres > avant ? 'mieux' : 'mal' });
  return {
    id: e.id, nom: e.nom,
    porte: e.test?.sait === false ? t('ecran.comptoir.neSaitPas')
      : e.porte ? t(`ecran.comptoir.porte.${e.porte.accord}`, { nom: minuscule(e.porte.nom) }) + (e.reste === null ? '' : t('ecran.comptoir.reste', { n: e.reste }))
        : e.frappe ? t('ecran.comptoir.frappe', { nom: minuscule(e.frappe) }) : sorte === 'autre' ? null : t(`ecran.comptoir.rien.${sorte}`),
    charge: chargeDuMembre(e.charge, cat),
    chiffres: [
      ...(e.test ? [chiffre(e.test.valeurs, groupe?.nom ?? '')] : []),
      ...(e.degats ? [chiffre(e.degats, t('ecran.comptoir.nomDesDegats'))] : []),
      ...(e.armure ? [chiffre(e.armure, t('ecran.bande.armure'))] : []),
    ],
  };
}

/** À qui irait l'article si le joueur ne désigne personne : à qui le peut, en sait l'usage et y gagne le plus, sans se surcharger. */
const premierServi = (essais: readonly EssaiDeLArticle[], cat: Catalogue): EssaiDeLArticle | undefined => {
  const deborde = ({ porte, limite }: ChargeDuMembre) => porte > limite;
  const note = (e: EssaiDeLArticle) => [e.refus ? 0 : 1, e.test?.sait === false ? 0 : 1, deborde(chargeDuMembre(e.charge, cat)) ? 0 : 1, e.gain];
  return [...essais].sort((a, b) => note(b).reduce((d, n, i) => d || n - note(a)[i], 0))[0];
};

/** Les valeurs du choix `axe`, chacune à son refus. */
const valeursDe = (s: Partie, axe: Parameters<typeof reglageDuChoixDeFenetre>[2], cat: Catalogue) => {
  const { valeurs, courant, bornes } = reglageDuChoixDeFenetre(s, 'marchand', axe, undefined, cat);
  return { courant, bornes, valeurs: (valeurs ?? []).map((v) => ({ valeur: v.valeur, nom: v.libelle, refus: humanizeRefus(v.refus ?? null, cat) })) };
};
const refusDe = (s: Partie, axe: Parameters<typeof reglageDuChoixDeFenetre>[2], valeur: unknown, cat: Catalogue): string | null | undefined => valeursDe(s, axe, cat).valeurs.find((v) => v.valeur === valeur)?.refus;

const resteApres = (s: Partie, prix: Money): string | null => {
  const apres = toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) - toBrass(prix);
  return apres < 0 ? null : t('ecran.comptoir.restera', { reste: argentEnMots(fromBrass(apres)) });
};

/** Voir tout l'étal, ou ce que la bande manie. */
const voirToutLEtal = ({ tout }: RegardAuComptoir, onglet: string | null): GesteAuComptoir => ({
  touche: 'F', nom: t(tout ? 'ecran.comptoir.toutLEtal' : 'ecran.comptoir.ceQuOnManie'), precision: t(tout ? 'ecran.comptoir.voirCeQuOnManie' : 'ecran.comptoir.voirToutLEtal'), regard: { tout: !tout, onglet, choisi: null }, refus: null,
});

/** Ce que le Marchandage de la visite a changé au prix dans le sens `sens`, `null` avant lui. */
function prixConvenu(m: Marchand, sens: SensDuPrix): string | null {
  const issue = sens === 'achat' ? m.bargainBuy : m.bargainSell;
  if (!issue) return null;
  const n = Math.round(Math.abs(variationDuMarchandage(issue, sens)));
  return n ? t(`ecran.comptoir.convenu.${sens}`, { n }) : t('ecran.comptoir.convenu.rien');
}

/** Marchander, ou lever le marché conclu ; `poser` met d'abord en jeu l'objet que le joueur regarde quand rien n'y est encore, `ferme` dit pourquoi il ne le peut pas. */
function marchander(s: Partie, m: Marchand, sens: SensDuPrix, poser: Appel[], ferme: string | null, cat: Catalogue): GesteAuComptoir {
  const convenu = prixConvenu(m, sens);
  if (convenu) return { touche: 'M', nom: t('ecran.comptoir.refuserLePrix'), precision: t('ecran.comptoir.leFache'), jeu: choix('refuser', sens), refus: null };
  const qui = marchandeurAuComptoir(s, m, sens, cat);
  const refus = refusDe(s, 'marchander', sens, cat) ?? ferme;
  return {
    touche: 'M', nom: t('ecran.comptoir.marchander'), jeu: { suite: [...poser, choix('marchander', sens)] }, refus,
    precision: qui && t(sens === 'achat' ? 'ecran.comptoir.moinsCher' : 'ecran.comptoir.plusCher', { nom: qui.nom, valeur: qui.valeur, min: qui.gain[0], max: qui.gain[1] }),
  };
}

type Page = Pick<ComptoirEnScene, 'onglets' | 'rayons' | 'vide' | 'choisi' | 'lignes' | 'gestes' | 'annonce' | 'suite'>;

/** Ce qu'il faut donner avant tout : ce qui est payé sans destinataire. */
function aDonner(s: Partie, m: Marchand, cat: Catalogue): Pick<Page, 'lignes' | 'annonce' | 'suite'> | null {
  if (!m.pendingDistribution?.length) return null;
  const receveurs = reglageDuChoixDeFenetre(s, 'marchand', 'repartition', undefined, cat);
  return {
    lignes: {
      titre: t('ecran.comptoir.aDonner'), liste: [], vider: null,
      choix: (receveurs.valeurs ?? []).map(({ valeur, libelle }) => ({
        nom: libelle,
        valeurs: s.party.flatMap((h) => {
          const v = reglageDuChoixDeFenetre(s, 'marchand', 'repartition', h.id, cat).valeurs?.find((x) => x.valeur === valeur);
          return v ? [{ nom: nomDuMembre(s, h), precision: null, jeu: choix('repartition', valeur, h.id), refus: humanizeRefus(v.refus ?? null, cat), tenu: m.pendingDistribution!.some((d) => d.uid === valeur && d.heroId === h.id) }] : [];
        }),
      })),
    },
    annonce: null,
    suite: { touche: 'Entrée', nom: t('ecran.comptoir.donner'), precision: null, jeu: { type: NOM_DE_VERBE.fenetreValider, args: ['marchand'] }, refus: null },
  };
}

/** Au-delà, les trouvailles d'une recherche se comptent. */
const TROUVAILLES_DITES = 3;
function acheter(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const vue = garanti(marchandEnVue(s, cat), m.entityId, 'échoppe ouverte');
  const parFamille = vue.etal.map((f) => ({ ...f, articles: f.articles.map((a) => ({ ...a, chose: objetAuComptoir(s, m, a.id, cat) })) }));
  type Article = (typeof parFamille)[number]['articles'][number];
  const montre = (a: Article) => regard.tout || a.chose?.manie !== false;
  const inconnu = (a: Article) => a.chose?.objet.identified === false;
  const famille = parFamille.find((f) => f.id === regard.onglet) ?? parFamille.find((f) => f.articles.some(montre)) ?? parFamille[0];
  const articles = (famille?.articles ?? []).filter((a) => montre(a) || a.auPanier > 0).sort((a, b) => toBrass(a.prix ?? fromBrass(0)) - toBrass(b.prix ?? fromBrass(0)) || a.nom.localeCompare(b.nom));
  const choisi = articles.find((a) => a.id === regard.choisi) ?? articles.find((a) => !a.surCommande && !a.recoursDeGuilde) ?? articles[0];
  const parZone = articles.length > 0 && articles.every((a) => a.chose?.sorte === 'armure');
  const duRayon = (z: (typeof ZONES)[number]): Rayon => ({ cle: z, nom: t(`ecran.comptoir.zone.${z}`) });
  const rayonDe = (a: (typeof articles)[number]): Rayon => {
    if (parZone) return duRayon(zoneDe(a.chose!.objet));
    const { id, nom } = a.chose?.groupe ?? famille!;
    return a.surCommande === 'jamaisEnRayon' ? { cle: `${id}/surCommande`, nom: t('ecran.comptoir.rayonSurCommande', { nom }) } : { cle: id, nom };
  };
  const recherche = refusDe(s, 'chercher', true, cat);
  const arrivages = recherche ? s.merchantStocks[m.entityId]?.arrivages : undefined;
  const rayons = enRayons(articles, rayonDe, (a) => ({
      id: a.id, nom: a.nom, precision: a.chose ? enBref(a.chose) || null : null, prix: a.prix, tenue: a.id === choisi?.id, pale: false,
      mention: a.surCommande ? t(a.surCommande === 'epuise' ? 'ecran.comptoir.epuise' : 'ecran.comptoir.surCommande') : a.recoursDeGuilde ? t('ecran.comptoir.parLaGuilde')
        : inconnu(a) ? t('ecran.comptoir.magiqueInconnue') : estUneRarete(m, a.id, cat) ? t('ecran.comptoir.rarete') : arrivages?.includes(a.id) ? t('ecran.comptoir.trouve') : null,
  }), parZone ? ZONES.map(duRayon) : []);
  const plein = m.cart.length > 0;
  const unite = choisi && !choisi.chose ? uniteAuComptoir(choisi.id, cat) : null;
  const essais = choisi ? essaisDeLArticle(s, m, choisi.id, cat) : [];
  const servi = premierServi(essais, cat);
  const pour = (e: EssaiDeLArticle): Appel[] => [choix('destinataire', e.id), choix('ajouterAuPanier', choisi!.id)];
  const devis = vue.panier, conclu = [prixConvenu(m, 'achat') ?? []].flat();
  const commandants = m.cart.flatMap((c) => (c.commande ? (c.pour ?? []) : []));
  const semaineDe = (ids: readonly string[]) => ids.flatMap((id) => { const h = membreParId(s, id); return h ? [t('ecran.comptoir.passeSaSemaine', { nom: nomDuMembre(s, h) })] : []; });
  const auPanier: Appel[] = servi ? pour(servi) : choisi ? [choix('destinataire', null), choix('ajouterAuPanier', choisi.id)] : [];
  const refusDuChoisi = humanizeRefus((servi ? servi.refus : choisi?.ajouter.refus) ?? null, cat);
  const prixDuChoisi = servi?.prix ?? choisi?.prix ?? null;
  const donner = aDonner(s, m, cat);
  const chercheur = chercheurAuComptoir(s, cat);
  const trouves = parFamille.flatMap((f) => f.articles).filter((a) => arrivages?.includes(a.id)).map((a) => a.nom);
  const secondaires = (['payeur', 'beneficiaireDuRabais', 'articleAuRabais'] as const).flatMap((axe): ChoixAuComptoir[] => {
    const { valeurs, courant } = valeursDe(s, axe, cat);
    return valeurs.length > 2 || (axe !== 'payeur' && valeurs.length > 1)
      ? [{ nom: t(`verbe.marchand.${axe}`), valeurs: valeurs.map((v) => ({ nom: v.nom, precision: null, jeu: choix(axe, v.valeur), refus: v.refus, tenu: v.valeur === courant })) }] : [];
  });
  return {
    onglets: parFamille.map((f) => ({ nom: f.nomCourt ?? f.nom, tenue: f.id === famille?.id, regard: { onglet: f.id, choisi: null } })),
    rayons: { liste: rayons, cote: parZone },
    vide: articles.length ? null : t(famille ? 'ecran.comptoir.rienAManier' : 'ecran.comptoir.etalVide'),
    choisi: choisi ? {
      cle: choisi.id, nom: choisi.nom,
      faits: choisi.surCommande ? t('ecran.comptoir.delai') : inconnu(choisi) ? t('ecran.comptoir.magiqueSansGarantie') : null,
      mesures: choisi.chose && !inconnu(choisi) ? enDetail(choisi.chose, cat) : unite ? mesuresDeLUnite(unite, cat) : [],
      ...(choisi.chose?.sorte === 'autre' && choisi.chose.objet.trappingId && !inconnu(choisi) ? { texte: entreeDe('trappings', choisi.chose.objet.trappingId, cat)?.desc } : {}),
      membres: essais.length ? {
        titre: t('ecran.comptoir.pourQui'),
        liste: essais.map((e) => ({
          ...membre(e, choisi.chose!, cat), tenu: e.auPanier > 0 || (!plein && e === servi), combien: e.auPanier,
          jeu: { suite: pour(e) }, refus: humanizeRefus(e.refus, cat),
        })),
      } : null,
      gestes: [
        ...(choisi.jugement ? [{ nom: t(`ecran.echoppe.${choisi.jugement.sujet}.juger`, { nom: choisi.nom }), precision: choisi.jugement.reconnus && (choisi.jugement.reconnus.join(', ') || t(`ecran.echoppe.${choisi.jugement.sujet}.aucun`)), jeu: choix('jugerLArticle', choisi.id), refus: humanizeRefus(choisi.jugement.juger.refus, cat) }] : []),
        ...(!essais.length && plein ? [{ nom: t('verbe.marchand.ajouterAuPanier'), precision: null, jeu: { suite: [choix('destinataire', null), choix('ajouterAuPanier', choisi.id)] }, refus: humanizeRefus(choisi.ajouter.refus, cat) }] : []),
      ],
    } : null,
    lignes: donner?.lignes ?? (plein ? {
      titre: t('ecran.comptoir.auPanier'), choix: secondaires, vider: m.cart.length > 1 ? choix('viderLePanier', true) : null,
      liste: devis.lignes.map((l) => {
        const c = garanti(m.cart.find((x) => x.id === l.id), l.id, 'ligne du panier');
        const noms = [...new Set(c.pour ?? [])].flatMap((id) => { const h = membreParId(s, id); return h ? [nomDuMembre(s, h)] : []; });
        return {
          nom: nomEtNombre({ nom: l.nom, nombre: l.qty }), montant: l.sousTotal,
          precision: [...(c.commande ? [t('ecran.comptoir.surCommandeEnPhrase')] : []), ...noms].join(', '),
          gestes: [{ nom: t('verbe.marchand.oterDuPanier'), signe: '−', jeu: choix('oterDuPanier', l.id) }, ...(l.qty > 1 ? [{ nom: t('verbe.marchand.retirerDuPanier'), signe: '×', jeu: choix('retirerDuPanier', l.id) }] : [])],
        };
      }),
    } : null),
    gestes: [
      ...(plein ? [marchander(s, m, 'achat', [], null, cat)] : choisi && !choisi.recoursDeGuilde ? [marchander(s, m, 'achat', auPanier, refusDuChoisi, cat)] : []),
      ...(recherche === undefined ? [] : [{ touche: 'C', nom: t('ecran.comptoir.chercher'), precision: chercheur && t(s.tourDeCampagne ? 'ecran.comptoir.chercheurParSemaine' : 'ecran.comptoir.chercheur', { ...chercheur }), jeu: choix('chercher', true),
        refus: arrivages ? t(trouves.length ? 'ecran.comptoir.trouvailles' : 'ecran.comptoir.sansTrouvaille', { noms: listeEt(trouves.length > TROUVAILLES_DITES ? [...trouves.slice(0, TROUVAILLES_DITES), t('ecran.comptoir.autresTrouvailles', { n: trouves.length - TROUVAILLES_DITES })] : trouves) }) : recherche }]),
      voirToutLEtal(regard, famille?.id ?? null),
    ],
    ...(donner ?? (plein ? {
      annonce: [...conclu, ...semaineDe(commandants), ...(resteApres(s, devis.total) ? [resteApres(s, devis.total)!] : [])].join(' ') || null,
      suite: { touche: 'Entrée', nom: t('ecran.comptoir.payer'), precision: null, prix: devis.total, jeu: choix('payer', true), refus: humanizeRefus(devis.payer.refus, cat) },
    } : choisi ? {
      annonce: [...conclu, ...(choisi.surCommande && servi && !servi.refus ? semaineDe([servi.id]) : []), ...(prixDuChoisi && resteApres(s, prixDuChoisi) ? [resteApres(s, prixDuChoisi)!] : [])].join(' ') || null,
      suite: choisi.recoursDeGuilde
        ? { touche: 'Entrée', nom: t('ecran.comptoir.demanderALaGuilde'), precision: null, jeu: choix('ajouterAuPanier', choisi.id), refus: humanizeRefus(choisi.ajouter.refus, cat) }
        : {
          touche: 'Entrée', precision: null, nom: t(choisi.surCommande ? 'ecran.comptoir.commander' : 'ecran.comptoir.acheter'), prix: prixDuChoisi,
          jeu: { suite: [...auPanier, choix('payer', true)] }, refus: refusDuChoisi,
        },
    } : { annonce: null, suite: null })),
  };
}

/** L'état de l'unité `uid` à reprendre : les Blessures de sa coque ou de sa bête. */
function etatDeLUnite(s: Partie, uid: string): string {
  const blessures = dossierDuBien(s, garanti(s.possessions.find((p) => p.uid === uid), uid, 'unité à reprendre').ownerId, uid)?.blessures;
  return blessures ? t('ecran.comptoir.blessures', { n: blessures.current, max: blessures.max }) : '';
}

function vendre(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const vue = garanti(marchandEnVue(s, cat), m.entityId, 'échoppe ouverte');
  const possessions = new Map(vue.vente.heros.flatMap((h) => h.possessions.map((p) => [p.uid, p] as const)));
  const objets = biensALaVente(s, m, cat).flatMap((b) => { const p = possessions.get(b.objet.uid); return p ? [{ ...b, p, onglet: b.surSoi ? 'surSoi' : null }] : []; });
  const unites = vue.vente.heros.flatMap((h) => h.possessions.filter((p) => p.unite).map((p) => ({ porteur: garanti(membreParId(s, h.id), h.id, 'propriétaire'), objet: undefined, deTrop: false, p, onglet: 'unites' })));
  const biens = [...objets, ...unites];
  const onglet = regard.onglet === null && unites.length && !objets.some((b) => b.onglet === null) ? 'unites' : regard.onglet;
  const cotes = biens.filter((b) => b.onglet === onglet);
  const choisi = cotes.find((b) => b.p.uid === regard.choisi) ?? cotes.find((b) => b.deTrop) ?? cotes.find((b) => !b.p.refus) ?? cotes[0];
  const rayons = enRayons(cotes, ({ porteur }) => ({ cle: porteur.id, nom: nomDuMembre(s, porteur) }), ({ p, objet, deTrop }) => ({
      id: p.uid, nom: nomEtNombre({ nom: p.nom, nombre: p.uids.length }), prix: p.refus ? null : p.gain, tenue: p === choisi?.p, pale: !!p.refus,
      precision: p.refus ? humanizeRefus(p.refus, cat) : objet?.identified === false ? t('ecran.comptoir.valeurInconnue') : deTrop ? t('ecran.comptoir.deTrop') : null,
      mention: p.auLot ? t('ecran.comptoir.auLot') : objet?.identified === false ? t('ecran.comptoir.aEvaluer') : null,
  }));
  const lot = biens.filter((b) => b.p.auLot || m.sellCart?.some((c) => c.uid === b.p.uid));
  const parUid = new Map(s.party.flatMap((h) => (h.items ?? []).map((it) => [it.uid, { it, h }] as const)));
  const libres = biens.filter((b) => b.deTrop && !b.p.auLot);
  const essais = choisi?.objet ? essaisDuBien(s, m, choisi.porteur.id, choisi.objet, cat) : [];
  const brader = choisi?.objet ? refusDe(s, 'baisserLePrix', choisi.p.uid, cat) : undefined;
  const relever = choisi?.objet ? refusDe(s, 'releverLePrix', choisi.p.uid, cat) : undefined;
  const objet = choisi?.objet;
  const cours = objet && vue.vente.cours.find((c) => c.objet === itemLabel(objet, cat));
  const plein = !!m.sellCart?.length;
  const total = plein ? vue.vente.total : choisi && !choisi.p.refus ? choisi.p.gain : null;
  const apres = total && t('ecran.comptoir.aurez', { bourse: argentEnMots(fromBrass(toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) + toBrass(total))) });
  const partDuNeuf = Math.round(m.resaleRate * (m.bargainSell?.won ? 100 : 50));
  const preferences = objet && preferencesDuBien(s, m, objet, cat);
  const abime = objet && (objet.damageTaken || objet.usure);
  return {
    onglets: [
      { nom: t('ecran.comptoir.dansLesSacs'), tenue: onglet === null, regard: { onglet: null, choisi: null } },
      { nom: t('ecran.comptoir.surEux'), tenue: onglet === 'surSoi', regard: { onglet: 'surSoi', choisi: null } },
      ...(unites.length ? [{ nom: t('ecran.comptoir.aEux'), tenue: onglet === 'unites', regard: { onglet: 'unites', choisi: null } }] : []),
    ],
    rayons: { liste: rayons, cote: false },
    vide: cotes.length ? null : t(acheteurDeLEtal(s, m, cat)?.exclusif ? 'ecran.comptoir.rienDeRecherche' : 'ecran.comptoir.rienAVendre'),
    choisi: choisi ? {
      cle: choisi.p.uid, nom: choisi.p.nom,
      faits: objet ? [...(cours ? [t('ecran.echoppe.cours', { objet: cours.objet, part: cours.part })] : []),
        ...(preferences && preferences.ici > 1 ? [t('ecran.comptoir.recherche', { n: preferences.ici })] : []),
        ...(preferences?.ailleurs.length ? [t('ecran.comptoir.mieuxAilleurs', { preneurs: listeEt(preferences.ailleurs.map((p) => t('ecran.comptoir.preneur', { preneur: libelleDeValeur(metierDAcheteurSchema, p.acheteur), n: p.facteur }))) })] : [])].join('. ') || null : etatDeLUnite(s, choisi.p.uid),
      mesures: objet ? [abime ? { icone: 'interface/attention', nom: t('ecran.comptoir.abime'), mal: true } : { icone: 'interface/fait', nom: t('ecran.comptoir.enBonEtat') }, encombrementDe(objet), ...qualitesDe(objet, cat)] : [],
      membres: objet && essais.length ? { titre: t('ecran.comptoir.quelquUn'), liste: essais.map((e) => ({ ...membre(e, { sorte: 'autre', groupe: groupeDeLObjet(objet, cat) }, cat), porte: e.porte && t(`ecran.comptoir.porte.${e.porte.accord}`, { nom: minuscule(e.porte.nom) }), tenu: false, combien: 0, jeu: null, refus: null })) } : null,
      gestes: [
        ...(choisi.p.refus ? [] : [{ nom: t(choisi.p.auLot ? 'ecran.comptoir.sortirDuLot' : 'ecran.comptoir.mettreAuLot'), precision: null, jeu: choix(choisi.p.auLot ? 'retirerDeLaVente' : 'ajouterALaVente', choisi.p.uid), refus: null }]),
        ...(objet?.identified === false ? [{ nom: t('ecran.comptoir.evaluer'), precision: null, jeu: { type: NOM_DE_VERBE.evaluerLObjet, args: [choisi.p.uid] }, refus: null }] : []),
        ...(brader === undefined || brader !== null ? [] : [{ nom: t('verbe.marchand.baisserLePrix'), precision: null, jeu: choix('baisserLePrix', choisi.p.uid), refus: null }]),
        ...(relever === undefined ? [] : [{ nom: t('verbe.marchand.releverLePrix'), precision: null, jeu: choix('releverLePrix', choisi.p.uid), refus: relever }]),
      ],
    } : null,
    lignes: plein ? {
      titre: t('ecran.comptoir.leLot'), choix: [], vider: m.sellCart!.length > 1 ? choix('viderLaVente', true) : null,
      liste: m.sellCart!.flatMap(({ uid }) => {
        const x = parUid.get(uid), p = possessions.get(uid) ?? lot.find((b) => b.p.nom === (x && itemLabel(x.it, cat)))?.p, unite = unites.find((u) => u.p.uid === uid);
        const h = x?.h ?? unite?.porteur;
        return h ? [{ nom: x ? itemLabel(x.it, cat) : unite!.p.nom, precision: nomDuMembre(s, h), montant: p?.gain ?? null, gestes: [{ nom: t('ecran.comptoir.sortirDuLot'), signe: '−', jeu: choix('retirerDeLaVente', uid) }] }] : [];
      }),
    } : null,
    gestes: [
      ...(plein ? [marchander(s, m, 'vente', [], null, cat)] : choisi ? [marchander(s, m, 'vente', [choix('ajouterALaVente', choisi.p.uid)], humanizeRefus(choisi.p.refus, cat), cat)] : []),
      { touche: 'T', nom: t('ecran.comptoir.troquer'), precision: t('ecran.comptoir.sansArgent'), regard: { mode: 'troquer', onglet: null, choisi: null }, refus: null },
      { touche: 'L', nom: t('ecran.comptoir.toutAuLot'), refus: libres.length ? null : t('ecran.comptoir.rienDeTrop'),
        precision: t('ecran.comptoir.combienAuLot', { n: libres.reduce((n, b) => n + b.p.uids.length, 0), prix: argentEnMots(fromBrass(libres.reduce((n, b) => n + toBrass(b.p.gain) * b.p.uids.length, 0))) }),
        jeu: { suite: libres.flatMap((b) => b.p.uids.map((uid) => choix('ajouterALaVente', uid))) } },
    ],
    annonce: apres && [prixConvenu(m, 'vente') ?? t('ecran.comptoir.partDuNeuf', { part: partDuNeuf }), apres, vue.vente.caisse && t('ecran.comptoir.saCaisse', { caisse: argentEnMots(vue.vente.caisse) })].filter(Boolean).join(' '),
    suite: plein ? { touche: 'Entrée', nom: t('ecran.comptoir.vendreLeLot'), precision: null, prix: vue.vente.total, jeu: choix('vendre', true), refus: humanizeRefus(vue.vente.vendre.refus, cat) }
      : choisi ? { touche: 'Entrée', nom: t('ecran.comptoir.vendre'), precision: null, prix: total, jeu: { suite: [choix('ajouterALaVente', choisi.p.uid), choix('vendre', true)] }, refus: humanizeRefus(choisi.p.refus ?? refusDeLaCaisse(m, choisi.p.gain), cat) } : null,
  };
}

function reparer(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const travaux = objetsAReparer(s, m, resoudre, cat).filter((x) => x.refus?.motif !== 'bienDeLHomme').map((x) => ({ ...x, prix: coutDeReparation(s, x.item, resoudre, cat, x.pour, x.aRabais) }));
  const choisi = travaux.find((x) => x.cle === regard.choisi) ?? travaux.find((x) => !x.refus) ?? travaux[0];
  const rayons = enRayons(travaux, ({ hero }) => ({ cle: hero.id, nom: nomDuMembre(s, hero) }), (x) => {
    const sansRemede = x.refus?.motif === 'irreparable';
    return { id: x.cle, nom: itemLabel(x.item, cat), prix: sansRemede ? null : x.prix, precision: t(sansRemede ? 'ecran.comptoir.irreparable' : x.pour ? 'ecran.comptoir.aAjuster' : x.aRabais ? 'ecran.comptoir.aRabais' : 'ecran.comptoir.abime'), mention: null, tenue: x === choisi, pale: sansRemede };
  });
  return {
    onglets: [], rayons: { liste: rayons, cote: false }, vide: travaux.length ? null : t('ecran.comptoir.rienAReparer'),
    choisi: choisi ? { cle: choisi.cle, nom: itemLabel(choisi.item, cat), faits: t(choisi.pour ? 'ecran.comptoir.ajustee' : choisi.aRabais ? 'ecran.comptoir.rafistolee' : 'ecran.comptoir.remiseANeuf', { nom: nomDuMembre(s, choisi.hero) }), mesures: qualitesDe(choisi.item, cat), membres: null, gestes: [] } : null,
    lignes: null, gestes: [], annonce: choisi ? resteApres(s, choisi.prix) : null,
    suite: choisi ? { touche: 'Entrée', nom: t(choisi.pour ? 'ecran.comptoir.ajuster' : 'ecran.comptoir.reparer'), precision: null, prix: choisi.prix, jeu: choix('reparer', choisi.cle), refus: humanizeRefus(choisi.refus, cat) } : null,
  };
}

function troquer(s: Partie, cat: Catalogue): Page {
  const ceder = valeursDe(s, 'trocCeder', cat), prendre = valeursDe(s, 'trocRecevoir', cat), quantite = valeursDe(s, 'trocQuantite', cat);
  const tuile = (axe: 'trocCeder' | 'trocRecevoir', v: (typeof ceder.valeurs)[number], tenue: boolean): TuileAuComptoir =>
    ({ id: String(v.valeur), nom: v.nom, precision: v.refus, prix: null, mention: null, tenue, pale: v.refus !== null, jeu: v.refus === null ? choix(axe, v.valeur) : undefined });
  const nomDe = ({ valeurs, courant }: typeof ceder) => valeurs.find((v) => v.valeur === courant)?.nom;
  const cede = nomDe(ceder), pris = nomDe(prendre), n = Number(quantite.courant ?? 1);
  const conclure = refusDe(s, 'troquer', true, cat);
  return {
    onglets: [], vide: ceder.valeurs.length ? null : t('ecran.comptoir.rienATroquer'),
    rayons: { cote: true, liste: ceder.valeurs.length ? [
      { nom: t('ecran.comptoir.vousCedez'), tuiles: ceder.valeurs.filter((v) => v.refus === null || v.valeur === ceder.courant).map((v) => tuile('trocCeder', v, v.valeur === ceder.courant)) },
      { nom: t('ecran.comptoir.vousPrenez'), tuiles: prendre.valeurs.filter((v) => v.refus === null || v.valeur === prendre.courant).map((v) => tuile('trocRecevoir', v, v.valeur === prendre.courant)) },
    ] : [] },
    choisi: { cle: 'troc', nom: t('ecran.comptoir.echange'), faits: t('ecran.comptoir.sansArgent'), mesures: [], membres: null, gestes: [] },
    lignes: { titre: t('ecran.comptoir.leMarche'), choix: [], vider: null, liste: [
      { nom: cede ?? t('ecran.comptoir.choisirCede'), precision: cede ? t('ecran.comptoir.vousCedez') : '', montant: null, gestes: [] },
      { nom: pris ? nomEtNombre({ nom: pris, nombre: n }) : t('ecran.comptoir.choisirPris'), precision: pris ? t('ecran.comptoir.vousPrenez') : '', montant: null,
        gestes: quantite.bornes ? [...(n > quantite.bornes.min ? [{ nom: t('verbe.marchand.oterDuPanier'), signe: '−', jeu: choix('trocQuantite', n - 1) }] : []), ...(n < quantite.bornes.max ? [{ nom: t('ecran.comptoir.unDePlus'), signe: '+', jeu: choix('trocQuantite', n + 1) }] : [])] : [] },
    ] },
    gestes: [], annonce: null,
    suite: { touche: 'Entrée', nom: t('verbe.marchand.troquer'), precision: null, jeu: choix('troquer', true), refus: conclure === undefined ? t('ecran.comptoir.troisChoix') : conclure },
  };
}

const AXES_DE_LA_PIECE = ['pieceCapacite', 'pieceSort', 'pieceGroupe'] as const;
type AxeDeLaPiece = (typeof AXES_DE_LA_PIECE)[number];
const COLLECTION_DE: Partial<Record<AxeDeLaPiece, 'qualities' | 'spells'>> = { pieceCapacite: 'qualities', pieceSort: 'spells' };
const ISSUES = ['reussie', 'enRetard', 'etrange', 'recommencee', 'perdue'] as const satisfies readonly IssueDeLaPiece[];

/** Ce que demande encore la pièce en cours à l'étal `m` après son ouvrage : sa magie, son Sort ou qui elle vise ; rien d'un objet qui a la sienne. */
function choixDeLaPiece(s: Partie, m: Marchand, cat: Catalogue): { axe: AxeDeLaPiece; valeurs: ReturnType<typeof valeursDe>['valeurs']; courant: unknown } | null {
  for (const axe of AXES_DE_LA_PIECE) {
    const { valeurs, courant } = valeursDe({ ...s, merchant: m }, axe, cat);
    if (valeurs.length) return { axe, valeurs, courant };
  }
  return null;
}

/** Les délais, les dettes et les chances de la pièce que `servi` commande. */
function contratDe(s: Partie, vue: PieceEnVue, servi: EssaiDeLArticle | undefined): ContratAuComptoir {
  const n = (cle: MsgKey, combien: number) => t(cle, { n: combien });
  return {
    termes: [
      ...(vue.semaines === null ? [] : [{ nom: t('ecran.comptoir.piece.prete'), valeur: n('ecran.comptoir.piece.nSemaines', vue.semaines) }]),
      ...(servi && vue.activites ? [{ nom: t('ecran.comptoir.piece.temps', { nom: servi.nom }), valeur: n(s.tourDeCampagne ? 'ecran.comptoir.piece.nSemaines' : 'ecran.comptoir.piece.nActivites', vue.activites) }] : []),
      ...(servi && vue.faveur ? [{ nom: t('ecran.comptoir.piece.faveur', { nom: servi.nom }), valeur: t('ecran.faveur.nom', { niveau: minuscule(t(`ecran.faveur.${vue.faveur}`)) }) }] : []),
    ],
    issues: { titre: t('ecran.comptoir.piece.issues'), liste: ISSUES.map((i) => ({ nom: t(`ecran.comptoir.piece.issue.${i}`), valeur: String(Math.round(vue.chances[i])) })) },
  };
}

/** Commander une pièce magique : l'objet, puis sa magie, et ce qu'elle engage avant de payer. ADE II 21 l.79-115 */
function magique(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const enCours = garanti(pieceEnVue(s, m, cat), m.entityId, 'échoppe qui fait des pièces magiques');
  const ouvrages = ouvragesALEchoppe(s, m, cat).map((o) => ({ ...o, chose: garanti(objetAuComptoir(s, m, o.trapping.id, cat), o.trapping.id, 'ouvrage au catalogue') }));
  const montrables = ouvrages.filter((o) => regard.tout || o.chose.manie);
  const genres = [...new Map(ouvrages.map((o) => [o.genre.id, o.genre]))].map(([, g]) => g);
  const genre = genres.find((g) => g.id === regard.onglet) ?? genres.find((g) => montrables.some((o) => o.genre.id === g.id)) ?? genres[0];
  const duGenre = montrables.filter((o) => o.genre.id === genre?.id).sort((a, b) => (a.prix ?? 0) - (b.prix ?? 0) || a.trapping.label.localeCompare(b.trapping.label));
  const pris = ouvrages.find((o) => o.trapping.id === enCours.composition.ouvrage);
  const choisi = pris ?? duGenre.find((o) => o.trapping.id === regard.choisi) ?? duGenre[0];
  const etal = choisi && !pris ? { ...m, piece: { ...enCours.composition, ouvrage: choisi.trapping.id } } : m;
  const vue = etal === m ? enCours : garanti(pieceEnVue(s, etal, cat), m.entityId, 'pièce à composer');
  const suivant = choisi ? choixDeLaPiece(s, etal, cat) : null;
  const essais = vue.objet ? vue.essais : choisi ? essaisDeLArticle(s, m, choisi.trapping.id, cat).map((e) => ({ ...e, refus: vue.essais.find((x) => x.id === e.id)?.refus ?? null })) : [];
  const servi = essais.find((e) => e.id === m.destinataire && !e.refus) ?? premierServi(essais, cat);
  const nomDeLaPiece = (c: NonNullable<typeof choisi>) => (vue.objet ? itemLabel(vue.objet, cat) : c.trapping.label);
  const collection = suivant && COLLECTION_DE[suivant.axe];
  const texteDe = (id: string) => (collection ? codexLookupById(collection, id, documentsDe(cat), cat)?.desc : undefined);
  const retenus = pris && suivant ? suivant.valeurs.filter((v) => (suivant.axe === 'pieceCapacite' ? vue.composition.atouts.includes(v.valeur as string) : v.valeur === suivant.courant)) : [];
  const poser = (v: { valeur: unknown }): JeuDeLHote | undefined => {
    if (suivant!.axe !== 'pieceCapacite') return choix(suivant!.axe, v.valeur);
    if (regard.plusieurs) return choix('pieceCapacite', v.valeur);
    return retenus.length === 1 && retenus[0].valeur === v.valeur ? undefined : { suite: [...retenus.filter((r) => r.valeur !== v.valeur), ...(retenus.some((r) => r.valeur === v.valeur) ? [] : [v])].map((r) => choix('pieceCapacite', r.valeur)) };
  };
  const domaineDe = (id: string) => { const sort = entreeDe('spells', id, cat); return sort?.domain ? garanti(entreeDe('domains', sort.domain.id, cat), id, 'Domaine du Sort').label : garanti(sort, id, 'Sort au catalogue').ecole; };
  const rayons = new Map<string, TuileAuComptoir[]>();
  const auRayon = (nom: string, tuile: TuileAuComptoir) => rayons.set(nom, [...(rayons.get(nom) ?? []), tuile]);
  if (pris && suivant) for (const v of suivant.valeurs) {
    auRayon(suivant.axe === 'pieceSort' ? domaineDe(v.valeur as string) : t(`ecran.comptoir.piece.rayon.${suivant.axe}`), { id: String(v.valeur), nom: enTete(v.nom), precision: regard.plusieurs || suivant.axe !== 'pieceCapacite' ? v.refus : null, prix: null, mention: null, tenue: retenus.includes(v), pale: regard.plusieurs && !!v.refus,
      ...(collection ? { ...auLivre(collection, String(v.valeur), enTete(v.nom), cat) } : {}), jeu: poser(v) });
  } else for (const o of duGenre) {
    auRayon(o.chose.groupe?.nom ?? o.genre.label, { id: o.trapping.id, nom: o.trapping.label, precision: enBref(o.chose) || null, prix: o.prix === undefined ? null : fromBrass(o.prix), mention: null, tenue: o === choisi, pale: false });
  }
  const reste = servi?.prix && resteApres(s, servi.prix);
  return {
    onglets: pris ? [] : genres.map((g) => ({ nom: g.label.replace(/ magique$/, ''), tenue: g === genre, regard: { onglet: g.id, choisi: null } })),
    rayons: { liste: [...rayons].map(([nom, tuiles]) => ({ nom, tuiles })), cote: false },
    vide: rayons.size ? null : t('ecran.comptoir.rienAManier'),
    choisi: choisi ? {
      cle: `${choisi.trapping.id}/${retenus.map((r) => r.valeur).join('+')}`, nom: nomDeLaPiece(choisi),
      faits: retenus.flatMap((r) => texteDe(String(r.valeur)) ?? []).join(' ') || null, mesures: vue.objet && suivant ? qualitesDe(vue.objet, cat) : enDetail(vue.objet ? { ...choisi.chose, objet: vue.objet } : choisi.chose, cat),
      ...(vue.objet ? { contrat: contratDe(s, vue, servi) } : {}),
      membres: essais.length ? {
        titre: t('ecran.comptoir.pourQui'),
        liste: essais.map((e) => ({ ...membre(e, choisi.chose, cat), tenu: e === servi, combien: 0, jeu: choix('destinataire', e.id), refus: humanizeRefus(e.refus, cat) })),
      } : null,
      gestes: [],
    } : null,
    lignes: null,
    gestes: pris ? [
      { touche: 'R', nom: t('ecran.comptoir.piece.autre'), precision: t('ecran.comptoir.piece.revenir'), jeu: choix('pieceOuvrage', null), refus: null },
      ...(suivant?.axe === 'pieceCapacite' ? [{ touche: 'P', nom: t(regard.plusieurs ? 'ecran.comptoir.piece.plusieurs' : 'ecran.comptoir.piece.uneSeule'), precision: t(regard.plusieurs ? 'ecran.comptoir.piece.nEnPrendreQuUne' : 'ecran.comptoir.piece.enPrendrePlusieurs'), regard: { plusieurs: !regard.plusieurs }, refus: null }] : []),
    ] : [voirToutLEtal(regard, genre?.id ?? null)],
    annonce: vue.objet ? reste ?? null : t('ecran.comptoir.piece.neuve'),
    suite: !choisi ? null : pris || !suivant ? {
      touche: 'Entrée', precision: null, nom: t(servi?.prix ? 'ecran.comptoir.commander' : 'verbe.marchand.commanderLaPiece'), prix: servi?.prix,
      jeu: { suite: [...(pris ? [] : [choix('pieceOuvrage', choisi.trapping.id)]), ...(servi ? [choix('destinataire', servi.id)] : []), choix('commanderLaPiece', true)] },
      refus: humanizeRefus(servi?.refus ?? (vue.refus?.motif === 'commandeSansNom' ? null : vue.refus), cat),
    } : { touche: 'Entrée', nom: t(`ecran.comptoir.piece.choisir.${suivant.axe}`), precision: null, jeu: choix('pieceOuvrage', choisi.trapping.id), refus: null },
  };
}

const PAGES = { acheter, vendre, reparer, magique, troquer: (s: Partie, _m: Marchand, _regard: RegardAuComptoir, cat: Catalogue) => troquer(s, cat) } satisfies Record<ModeDuComptoir, unknown>;

type Commande = Extract<Partie['pendingOrders'][number], { genre: 'commande' | 'ouvrage' }>;
/** Les commandes de la bande que des artisans ou des marchands lui doivent. */
export const commandesDe = (s: Partie): Commande[] => s.pendingOrders.filter((o): o is Commande => o.genre === 'commande' || o.genre === 'ouvrage');
export const nomDeLaCommande = (o: Commande, cat: Catalogue): string => (o.genre === 'ouvrage' ? itemLabel(o.objet, cat) : refLabelSousCatalogue('trappings', { id: o.articleId }, undefined, cat));

/** Les commandes en cours de la bande : quoi, pour qui, et quand. */
const commandesEnCours = (s: Partie, cat: Catalogue): string[] => commandesDe(s).flatMap((o) => {
  const h = membreParId(s, o.heroId);
  if (!h) return [];
  const semaines = o.genre === 'ouvrage' ? Math.max(o.aSolder ?? 0, Math.ceil((o.pretLe - dayIndex(s.gameTime)) / joursParSemaine(cat))) : 0;
  return [t('ecran.comptoir.commandeEnCours', {
    nom: nomDeLaCommande(o, cat), qui: nomDuMembre(s, h),
    quand: semaines > 1 ? t('ecran.comptoir.preteDans', { n: semaines }) : t(o.genre === 'commande' && o.aSolder ? 'ecran.comptoir.pretePlusTard' : 'ecran.comptoir.preteBientot'),
  })];
});

/** L'échoppe ouverte, au `regard` du joueur ; `null` sans elle. */
export function comptoirEnScene(s: Partie, regard: RegardAuComptoir): ComptoirEnScene | null {
  const m = s.merchant, cat = catalogueDu(s);
  if (!m) return null;
  const { nom, lieu } = enseigneDuComptoir(s, m);
  const neFaitQuAcheter = !!acheteurDeLEtal(s, m, cat)?.exclusif;
  const tenu: ModeDuComptoir = neFaitQuAcheter && regard.mode !== 'troquer' ? 'vendre' : regard.mode;
  const page = PAGES[tenu](s, m, regard, cat);
  return {
    titre: nom, lieu, bourse: bourseDeLaCompagnie(s, s.compagnieDuGroupe),
    modes: (neFaitQuAcheter ? ['vendre' as const] : ['acheter' as const, 'vendre' as const, 'reparer' as const, ...(pieceEnVue(s, m, cat) ? ['magique' as const] : [])]).map((mode) => ({ nom: t(`ecran.comptoir.mode.${mode}`), tenue: mode === tenu || (mode === 'vendre' && tenu === 'troquer'), regard: { mode, onglet: null, choisi: null } })),
    ...page, commandes: tenu === 'acheter' || tenu === 'magique' ? commandesEnCours(s, cat) : [],
    sortie: { type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] },
  };
}
