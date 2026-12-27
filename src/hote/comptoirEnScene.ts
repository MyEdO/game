/**
 * LE COMPTOIR EN SCÈNE (MyEdO/game#7875) : ce que montre l'échoppe ouverte, dans les mots du joueur. Ce qu'elle vend, rangé par famille
 * et par groupe, ce que chaque membre y gagne, le panier et ses commandes ; ce que la bande peut vendre, faire réparer ou troquer ; les
 * gestes de chaque page et le principal. Ce que le joueur regarde (`RegardAuComptoir`) est tenu par sa page. Lecteur PUR.
 */
import {
  biensALaVente,
  bourseDeLaCompagnie,
  catalogueDu,
  chercheurAuComptoir,
  coutDeReparation,
  damageString,
  enseigneDuComptoir,
  essaisDeLArticle,
  essaisDuBien,
  formatMoney,
  fromBrass,
  groupeDeLObjet,
  humanizeRefus,
  itemLabel,
  marchandeurAuComptoir,
  marchandEnVue,
  membreParId,
  nomDuMembre,
  objetAuComptoir,
  objetDuNarratif,
  objetsAReparer,
  rangeSpecLabel,
  refLabelSousCatalogue,
  reglageDuChoixDeFenetre,
  toBrass,
  type Catalogue,
  type EssaiDeLArticle,
  type EssaiDUnMembre,
  type Jeu,
  type Money,
  type ObjetAuComptoir,
} from '../noyau/index';
import { accorder, listeEt, nomEtNombre, t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Appel, Jeu as JeuDeLHote } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Marchand = NonNullable<Jeu['merchant']>;
type Objet = ObjetAuComptoir['objet'];

export type ModeDuComptoir = 'acheter' | 'vendre' | 'reparer' | 'troquer';
/** Ce que le joueur regarde : sa page, son onglet, la chose choisie, et s'il voit aussi ce que nul de sa bande ne manie. */
export interface RegardAuComptoir { mode: ModeDuComptoir; onglet: string | null; choisi: string | null; tout: boolean }
export const REGARD_NEUF: RegardAuComptoir = { mode: 'acheter', onglet: null, choisi: null, tout: false };

/** Une valeur qui change le regard. */
export interface VueAuComptoir { nom: string; tenue: boolean; regard: Partial<RegardAuComptoir> }
/** Une chose au rayon ; `mention` : ce qui la distingue de ce qui se prend en rayon ; `pale` : elle n'est pas à prendre. */
export interface TuileAuComptoir { id: string; nom: string; precision: string | null; prix: Money | null; mention: string | null; tenue: boolean; pale: boolean; jeu?: JeuDeLHote }
export interface RayonAuComptoir { nom: string; tuiles: TuileAuComptoir[] }
/** Un chiffre d'un membre : `ton` dit s'il y gagne, y perd, ou s'il ne sait pas s'en servir. */
export interface ChiffreDuMembre { valeur: string; nom: string; ton: 'mieux' | 'mal' | null }
export interface MembreAuComptoir { id: string; nom: string; porte: string | null; charge: { texte: string; mal: boolean }; chiffres: ChiffreDuMembre[]; tenu: boolean; combien: number; jeu: JeuDeLHote | null; refus: string | null }
/** Un geste d'un mot, et ce qu'il coûte ou ce qui l'empêche ; `regard` : il change seulement ce que la page montre. */
export interface GesteAuComptoir { touche?: string; nom: string; precision: string | null; jeu?: JeuDeLHote; regard?: Partial<RegardAuComptoir>; refus: string | null; tenu?: boolean }
export interface LigneAuComptoir { nom: string; precision: string; montant: Money | null; gestes: { nom: string; signe: string; jeu: JeuDeLHote }[] }
/** Un choix à plusieurs valeurs. */
export interface ChoixAuComptoir { nom: string; valeurs: GesteAuComptoir[] }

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
  choisi: { cle: string; nom: string; faits: string; membres: { titre: string; liste: MembreAuComptoir[] } | null; gestes: GesteAuComptoir[] } | null;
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
/** L'onglet d'une famille : son nom en un mot quand le sien est trop long pour une rangée d'onglets. */
const COURTES: Record<string, MsgKey> = { melee: 'ecran.comptoir.famille.melee', ranged: 'ecran.comptoir.famille.ranged', unites: 'ecran.comptoir.famille.unites' };
const enUnMot = (f: { id: string; nom: string }): string => (COURTES[f.id] ? t(COURTES[f.id]) : f.nom);
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const ZONES = ['tete', 'corps', 'membres'] as const;
/** La zone du corps que couvre l'armure `it` : son buste, sinon sa tête, sinon ses membres. */
const zoneDe = ({ locs = [] }: Objet): (typeof ZONES)[number] => (locs.includes('corps') ? 'corps' : locs.includes('tete') ? 'tete' : 'membres');
const partiesDe = ({ locs = [] }: Objet): string => listeEt((['tete', 'corps', 'brasD', 'jambeD'] as const).filter((l) => locs.includes(l)).map((l) => t(`ecran.comptoir.partie.${l}`)));

/** Les Dégâts de `it` ; aucun pour ce qui n'en fait pas. */
const degatsDe = (it: Objet): string | null => (it.damage && !('aucun' in it.damage) ? damageString(it.damage).replace(/^\+(?=BF)/, '') : null);
const atouts = (it: Objet, cat: Catalogue): string[] => (it.qualities ?? []).map((q) => refLabelSousCatalogue('qualities', q, undefined, cat));

/** Ce qu'une chose dit d'elle sous son nom, au rayon. */
function enBref({ objet: it, sorte }: ObjetAuComptoir): string {
  const lot = (it.qty ?? 1) > 1 ? [t('ecran.comptoir.par', { n: it.qty! })] : [];
  if (sorte === 'armure') return [...(it.pa ? [t('ecran.comptoir.pa', { pa: it.pa })] : []), ...(zoneDe(it) === 'tete' ? [] : [partiesDe(it)])].join(', ');
  if (sorte === 'autre' || sorte === 'munition') return [...lot, ...(it.enc ? [t('ecran.comptoir.encombrement', { n: it.enc })] : [])].join(', ');
  const portee = typeof it.range === 'number' ? rangeSpecLabel(it.range) : null;
  return [...(portee ? [portee] : []), ...(degatsDe(it) ? [degatsDe(it)!] : []), ...(it.hands === 2 && !portee ? [t('ecran.comptoir.deuxMains')] : []), ...lot].join(', ');
}

/** Ce qu'une chose dit d'elle une fois choisie. */
function enDetail({ objet: it, sorte, groupe }: ObjetAuComptoir, cat: Catalogue): string {
  const qualites = atouts(it, cat);
  return [
    ...(sorte === 'armure' ? [groupe?.nom ?? '', t('ecran.comptoir.protege', { pa: it.pa ?? 0, ou: partiesDe(it) })] : []),
    ...(typeof it.range === 'number' ? [t('ecran.comptoir.porteeEnMots', { portee: rangeSpecLabel(it.range)! })] : it.range ? [t('ecran.comptoir.porteeDuBras', { n: it.range.bf })] : it.reach ? [t('ecran.comptoir.allonge', { allonge: it.reach.toLowerCase() })] : []),
    ...(degatsDe(it) && sorte !== 'bouclier' ? [t('ecran.comptoir.degats', { degats: degatsDe(it)! })] : []),
    ...(it.hands === 2 ? [majuscule(t('ecran.comptoir.deuxMains'))] : []),
    ...(qualites.length ? [majuscule(qualites.map(minuscule).join(', '))] : []),
    t('ecran.comptoir.encombrement', { n: it.enc }),
  ].filter(Boolean).join('. ');
}

/** Ce que l'essai `e` montre d'un membre. */
function membre(e: EssaiDUnMembre, { sorte, groupe }: Pick<ObjetAuComptoir, 'sorte' | 'groupe'>): Pick<MembreAuComptoir, 'id' | 'nom' | 'porte' | 'charge' | 'chiffres'> {
  const [avant, apres, limite] = e.charge;
  const passe = (de: number | null, a: number, nom: string): ChiffreDuMembre => ({ valeur: de === null || de === a ? String(a) : `${de} → ${a}`, nom, ton: de === null || a === de ? null : a > de ? 'mieux' : 'mal' });
  return {
    id: e.id, nom: e.nom,
    porte: e.test?.sait === false ? t('ecran.comptoir.neSaitPas')
      : e.porte ? t(`ecran.comptoir.porte.${e.porte.accord}`, { nom: minuscule(e.porte.nom) }) + (e.reste === null ? '' : t('ecran.comptoir.reste', { n: e.reste }))
        : sorte === 'autre' ? null : t(`ecran.comptoir.rien.${sorte}`),
    charge: { texte: t(apres > limite ? 'ecran.comptoir.surcharge' : 'ecran.comptoir.charge', { avant, apres, limite }), mal: apres > limite },
    chiffres: [
      ...(e.test ? [{ valeur: String(e.test.valeur), nom: groupe?.nom ?? '', ton: e.test.sait ? null : 'mal' } satisfies ChiffreDuMembre] : []),
      ...(e.degats ? [passe(e.degats[0], e.degats[1], t('ecran.comptoir.nomDesDegats'))] : []),
      ...(e.armure ? [passe(e.armure[0], e.armure[1], t('ecran.bande.armure'))] : []),
    ],
  };
}

/** À qui irait l'article si le joueur ne désigne personne : à qui le peut, en sait l'usage et y gagne le plus, sans se surcharger. */
const premierServi = (essais: readonly EssaiDeLArticle[]): EssaiDeLArticle | undefined => {
  const note = (e: EssaiDeLArticle) => [e.refus ? 0 : 1, e.test?.sait === false ? 0 : 1, e.charge[1] > e.charge[2] ? 0 : 1, e.gain];
  return [...essais].sort((a, b) => note(b).reduce((d, n, i) => d || n - note(a)[i], 0))[0];
};

/** Les valeurs du choix `axe`, chacune à son refus. */
const valeursDe = (s: Partie, axe: Parameters<typeof reglageDuChoixDeFenetre>[2], cat: Catalogue) => {
  const { valeurs, courant, bornes } = reglageDuChoixDeFenetre(s, 'marchand', axe, undefined, cat);
  return { courant, bornes, valeurs: (valeurs ?? []).map((v) => ({ valeur: v.valeur, nom: v.libelle, refus: humanizeRefus(v.refus ?? null, cat) })) };
};
const refusDe = (s: Partie, axe: Parameters<typeof reglageDuChoixDeFenetre>[2], valeur: unknown, cat: Catalogue): string | null | undefined => valeursDe(s, axe, cat).valeurs.find((v) => v.valeur === valeur)?.refus;

const reste = (s: Partie, prix: Money): string | null => {
  const apres = toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) - toBrass(prix);
  return apres < 0 ? null : t('ecran.comptoir.restera', { reste: formatMoney(fromBrass(apres)) });
};

/** Marchander, ou lever le marché conclu. */
function marchander(s: Partie, m: Marchand, sens: 'achat' | 'vente', vide: boolean, cat: Catalogue): GesteAuComptoir {
  if (sens === 'achat' ? m.bargainBuy : m.bargainSell) return { touche: 'M', nom: t('ecran.comptoir.refuserLePrix'), precision: t('ecran.comptoir.prixConvenu'), jeu: choix('refuser', sens), refus: null };
  const qui = marchandeurAuComptoir(s, m, sens, cat);
  const refus = refusDe(s, 'marchander', sens, cat) ?? (vide ? t(sens === 'achat' ? 'ecran.comptoir.panierDAbord' : 'ecran.comptoir.lotDAbord') : null);
  return {
    touche: 'M', nom: t('ecran.comptoir.marchander'), jeu: choix('marchander', sens), refus,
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

function acheter(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const vue = garanti(marchandEnVue(s, cat), m.entityId, 'échoppe ouverte');
  const parFamille = vue.etal.map((f) => ({ ...f, articles: f.articles.map((a) => ({ ...a, chose: objetAuComptoir(s, m, a.id, cat) })) }));
  const montre = (a: (typeof parFamille)[number]['articles'][number]) => regard.tout || a.chose?.manie !== false;
  const famille = parFamille.find((f) => f.id === regard.onglet) ?? parFamille.find((f) => f.articles.some(montre)) ?? parFamille[0];
  const articles = (famille?.articles ?? []).filter((a) => montre(a) || a.auPanier > 0).sort((a, b) => toBrass(a.prix ?? fromBrass(0)) - toBrass(b.prix ?? fromBrass(0)) || a.nom.localeCompare(b.nom));
  const choisi = articles.find((a) => a.id === regard.choisi) ?? articles.find((a) => !a.surCommande && !a.recoursDeGuilde) ?? articles[0];
  const parZone = articles.length > 0 && articles.every((a) => a.chose?.sorte === 'armure');
  const rayonDe = (a: (typeof articles)[number]): string => {
    if (parZone) return t(`ecran.comptoir.zone.${zoneDe(a.chose!.objet)}`);
    const nom = a.chose?.groupe?.nom ?? famille!.nom;
    return a.surCommande === 'jamaisEnRayon' ? t('ecran.comptoir.rayonSurCommande', { nom }) : nom;
  };
  const rayons = new Map<string, TuileAuComptoir[]>(parZone ? ZONES.map((z) => [t(`ecran.comptoir.zone.${z}`), []]) : []);
  for (const a of articles) {
    const nom = rayonDe(a);
    rayons.set(nom, [...(rayons.get(nom) ?? []), {
      id: a.id, nom: a.nom, precision: a.chose ? enBref(a.chose) || null : null, prix: a.prix, tenue: a.id === choisi?.id, pale: false,
      mention: a.surCommande ? t(a.surCommande === 'epuise' ? 'ecran.comptoir.epuise' : 'ecran.comptoir.surCommande') : a.recoursDeGuilde ? t('ecran.comptoir.parLaGuilde') : null,
    }]);
  }
  const plein = m.cart.length > 0;
  const essais = choisi ? essaisDeLArticle(s, m, choisi.id, cat) : [];
  const servi = premierServi(essais);
  const pour = (e: EssaiDeLArticle): Appel[] => [choix('destinataire', e.id), choix('ajouterAuPanier', choisi!.id)];
  const devis = vue.panier;
  const commandants = m.cart.flatMap((c) => (c.commande ? (c.pour ?? []) : []));
  const semaineDe = (ids: readonly string[]) => ids.flatMap((id) => { const h = membreParId(s, id); return h ? [t('ecran.comptoir.passeSaSemaine', { nom: nomDuMembre(s, h) })] : []; });
  const prixDuChoisi = servi?.prix ?? choisi?.prix ?? null;
  const donner = aDonner(s, m, cat);
  const chercheur = chercheurAuComptoir(s, cat);
  const recherche = refusDe(s, 'chercher', true, cat);
  const secondaires = (['payeur', 'beneficiaireDuRabais', 'articleAuRabais'] as const).flatMap((axe): ChoixAuComptoir[] => {
    const { valeurs, courant } = valeursDe(s, axe, cat);
    return valeurs.length > 2 || (axe !== 'payeur' && valeurs.length > 1)
      ? [{ nom: t(`verbe.marchand.${axe}`), valeurs: valeurs.map((v) => ({ nom: v.nom, precision: null, jeu: choix(axe, v.valeur), refus: v.refus, tenu: v.valeur === courant })) }] : [];
  });
  return {
    onglets: parFamille.map((f) => ({ nom: enUnMot(f), tenue: f.id === famille?.id, regard: { onglet: f.id, choisi: null } })),
    rayons: { liste: [...rayons].map(([nom, tuiles]) => ({ nom, tuiles })), cote: parZone },
    vide: articles.length ? null : t(famille ? 'ecran.comptoir.rienAManier' : 'ecran.comptoir.etalVide'),
    choisi: choisi ? {
      cle: choisi.id, nom: choisi.nom,
      faits: [...(choisi.chose ? [enDetail(choisi.chose, cat)] : []), ...(choisi.surCommande ? [t('ecran.comptoir.delai')] : [])].join('. '),
      membres: essais.length ? {
        titre: t('ecran.comptoir.pourQui'),
        liste: essais.map((e) => ({
          ...membre(e, choisi.chose!), tenu: e.auPanier > 0 || (!plein && e === servi), combien: e.auPanier,
          jeu: { suite: pour(e) }, refus: humanizeRefus(e.refus, cat),
        })),
      } : null,
      gestes: [
        ...(choisi.dressage ? [{ nom: t('ecran.echoppe.jugerLeDressage', { nom: choisi.nom }), precision: choisi.dressage.reconnus && (choisi.dressage.reconnus.join(', ') || t('ecran.echoppe.dressage.aucun')), jeu: choix('jugerLeDressage', choisi.id), refus: humanizeRefus(choisi.dressage.juger.refus, cat) }] : []),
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
      marchander(s, m, 'achat', !plein, cat),
      ...(recherche === undefined ? [] : [{ touche: 'C', nom: t('ecran.comptoir.chercher'), precision: chercheur && t(s.tourDeCampagne ? 'ecran.comptoir.chercheurParSemaine' : 'ecran.comptoir.chercheur', { ...chercheur }), jeu: choix('chercher', true), refus: recherche }]),
      { touche: 'F', nom: t(regard.tout ? 'ecran.comptoir.toutLEtal' : 'ecran.comptoir.ceQuOnManie'), precision: t(regard.tout ? 'ecran.comptoir.voirCeQuOnManie' : 'ecran.comptoir.voirToutLEtal'), regard: { tout: !regard.tout, onglet: famille?.id ?? null, choisi: null }, refus: null },
    ],
    ...(donner ?? (plein ? {
      annonce: [...semaineDe(commandants), ...(reste(s, devis.total) ? [reste(s, devis.total)!] : [])].join(' ') || null,
      suite: { touche: 'Entrée', nom: t('ecran.comptoir.payer', { prix: formatMoney(devis.total) }), precision: null, jeu: choix('payer', true), refus: humanizeRefus(devis.payer.refus, cat) },
    } : choisi ? {
      annonce: [...(choisi.surCommande && servi && !servi.refus ? semaineDe([servi.id]) : []), ...(prixDuChoisi && reste(s, prixDuChoisi) ? [reste(s, prixDuChoisi)!] : [])].join(' ') || null,
      suite: choisi.recoursDeGuilde
        ? { touche: 'Entrée', nom: t('ecran.comptoir.demanderALaGuilde'), precision: null, jeu: choix('ajouterAuPanier', choisi.id), refus: humanizeRefus(choisi.ajouter.refus, cat) }
        : {
          touche: 'Entrée', precision: null, nom: t(choisi.surCommande ? 'ecran.comptoir.commander' : 'ecran.comptoir.acheter', { prix: prixDuChoisi ? formatMoney(prixDuChoisi) : '' }),
          jeu: { suite: [...(servi ? pour(servi) : [choix('destinataire', null), choix('ajouterAuPanier', choisi.id)]), choix('payer', true)] },
          refus: humanizeRefus(servi ? servi.refus : choisi.ajouter.refus, cat),
        },
    } : { annonce: null, suite: null })),
  };
}

function vendre(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const vue = garanti(marchandEnVue(s, cat), m.entityId, 'échoppe ouverte');
  const possessions = new Map(vue.vente.heros.flatMap((h) => h.possessions.map((p) => [p.uid, p] as const)));
  const biens = biensALaVente(s, m, cat).flatMap((b) => { const p = possessions.get(b.objet.uid); return p ? [{ ...b, p }] : []; });
  const surSoi = regard.onglet === 'surSoi';
  const cotes = biens.filter((b) => b.surSoi === surSoi);
  const choisi = cotes.find((b) => b.p.uid === regard.choisi) ?? cotes.find((b) => b.deTrop) ?? cotes.find((b) => !b.p.refus) ?? cotes[0];
  const rayons = new Map<string, TuileAuComptoir[]>();
  for (const { p, objet, porteur, deTrop } of cotes) {
    const nom = nomDuMembre(s, porteur);
    rayons.set(nom, [...(rayons.get(nom) ?? []), {
      id: p.uid, nom: nomEtNombre({ nom: p.nom, nombre: p.uids.length }), prix: p.refus ? null : p.gain, tenue: p === choisi?.p, pale: !!p.refus,
      precision: p.refus ? humanizeRefus(p.refus, cat) : objet.identified === false ? t('ecran.comptoir.valeurInconnue') : deTrop ? t('ecran.comptoir.deTrop') : null,
      mention: p.auLot ? t('ecran.comptoir.auLot') : objet.identified === false ? t('ecran.comptoir.aEvaluer') : null,
    }]);
  }
  const lot = biens.filter((b) => b.p.auLot || m.sellCart?.some((c) => c.uid === b.p.uid));
  const parUid = new Map(s.party.flatMap((h) => (h.items ?? []).map((it) => [it.uid, { it, h }] as const)));
  const libres = biens.filter((b) => b.deTrop && !b.p.auLot);
  const essais = choisi ? essaisDuBien(s, m, choisi.porteur.id, choisi.objet, cat) : [];
  const brader = choisi ? refusDe(s, 'baisserLePrix', choisi.p.uid, cat) : undefined;
  const relever = choisi ? refusDe(s, 'releverLePrix', choisi.p.uid, cat) : undefined;
  const cours = choisi && vue.vente.cours.find((c) => c.objet === itemLabel(choisi.objet, cat));
  const plein = !!m.sellCart?.length;
  const total = plein ? vue.vente.total : choisi && !choisi.p.refus ? choisi.p.gain : null;
  const apres = total && t('ecran.comptoir.aurez', { bourse: formatMoney(fromBrass(toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) + toBrass(total))) });
  const partDuNeuf = Math.round(m.resaleRate * (m.bargainSell?.won ? 100 : 50));
  const abime = choisi && (choisi.objet.damageTaken || choisi.objet.usure);
  return {
    onglets: [
      { nom: t('ecran.comptoir.dansLesSacs'), tenue: !surSoi, regard: { onglet: null, choisi: null } },
      { nom: t('ecran.comptoir.surEux'), tenue: surSoi, regard: { onglet: 'surSoi', choisi: null } },
    ],
    rayons: { liste: [...rayons].map(([nom, tuiles]) => ({ nom, tuiles })), cote: false },
    vide: cotes.length ? null : t('ecran.comptoir.rienAVendre'),
    choisi: choisi ? {
      cle: choisi.p.uid, nom: choisi.p.nom,
      faits: [t('ecran.comptoir.encombrement', { n: choisi.objet.enc }), t(abime ? 'ecran.comptoir.abime' : 'ecran.comptoir.enBonEtat'), ...(cours ? [t('ecran.echoppe.cours', { objet: cours.objet, part: cours.part })] : [])].join('. '),
      membres: essais.length ? { titre: t('ecran.comptoir.quelquUn'), liste: essais.map((e) => ({ ...membre(e, { sorte: 'autre', groupe: groupeDeLObjet(choisi.objet, cat) }), porte: e.porte && t(`ecran.comptoir.porte.${e.porte.accord}`, { nom: minuscule(e.porte.nom) }), tenu: false, combien: 0, jeu: null, refus: null })) } : null,
      gestes: [
        ...(choisi.p.refus ? [] : [{ nom: t(choisi.p.auLot ? 'ecran.comptoir.sortirDuLot' : 'ecran.comptoir.mettreAuLot'), precision: null, jeu: choix(choisi.p.auLot ? 'retirerDeLaVente' : 'ajouterALaVente', choisi.p.uid), refus: null }]),
        ...(choisi.objet.identified === false ? [{ nom: t('ecran.comptoir.evaluer'), precision: null, jeu: { type: NOM_DE_VERBE.evaluerLObjet, args: [choisi.p.uid] }, refus: null }] : []),
        ...(brader === undefined || brader !== null ? [] : [{ nom: t('verbe.marchand.baisserLePrix'), precision: null, jeu: choix('baisserLePrix', choisi.p.uid), refus: null }]),
        ...(relever === undefined ? [] : [{ nom: t('verbe.marchand.releverLePrix'), precision: null, jeu: choix('releverLePrix', choisi.p.uid), refus: relever }]),
      ],
    } : null,
    lignes: plein ? {
      titre: t('ecran.comptoir.leLot'), choix: [], vider: m.sellCart!.length > 1 ? choix('viderLaVente', true) : null,
      liste: m.sellCart!.flatMap(({ uid }) => {
        const x = parUid.get(uid), p = possessions.get(uid) ?? lot.find((b) => b.p.nom === (x && itemLabel(x.it, cat)))?.p;
        return x ? [{ nom: itemLabel(x.it, cat), precision: nomDuMembre(s, x.h), montant: p?.gain ?? null, gestes: [{ nom: t('ecran.comptoir.sortirDuLot'), signe: '−', jeu: choix('retirerDeLaVente', uid) }] }] : [];
      }),
    } : null,
    gestes: [
      marchander(s, m, 'vente', !plein, cat),
      { touche: 'T', nom: t('ecran.comptoir.troquer'), precision: t('ecran.comptoir.sansArgent'), regard: { mode: 'troquer', onglet: null, choisi: null }, refus: null },
      { touche: 'L', nom: t('ecran.comptoir.toutAuLot'), refus: libres.length ? null : t('ecran.comptoir.rienDeTrop'),
        precision: accorder(t('ecran.comptoir.combienAuLot', { n: libres.reduce((n, b) => n + b.p.uids.length, 0), prix: formatMoney(fromBrass(libres.reduce((n, b) => n + toBrass(b.p.gain) * b.p.uids.length, 0))) })),
        jeu: { suite: libres.flatMap((b) => b.p.uids.map((uid) => choix('ajouterALaVente', uid))) } },
    ],
    annonce: apres && `${t('ecran.comptoir.partDuNeuf', { part: partDuNeuf })} ${apres}`,
    suite: plein ? { touche: 'Entrée', nom: t('ecran.comptoir.vendreLeLot', { prix: formatMoney(vue.vente.total) }), precision: null, jeu: choix('vendre', true), refus: humanizeRefus(vue.vente.vendre.refus, cat) }
      : choisi ? { touche: 'Entrée', nom: t('ecran.comptoir.vendre', { prix: total ? formatMoney(total) : '' }), precision: null, jeu: { suite: [choix('ajouterALaVente', choisi.p.uid), choix('vendre', true)] }, refus: humanizeRefus(choisi.p.refus, cat) } : null,
  };
}

function reparer(s: Partie, m: Marchand, regard: RegardAuComptoir, cat: Catalogue): Page {
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const travaux = objetsAReparer(s, m, resoudre, cat).filter((x) => x.refus?.motif !== 'bienDeLHomme').map((x) => ({ ...x, prix: coutDeReparation(s, x.item, resoudre, cat, x.pour) }));
  const choisi = travaux.find((x) => x.cle === regard.choisi) ?? travaux.find((x) => !x.refus) ?? travaux[0];
  const rayons = new Map<string, TuileAuComptoir[]>();
  for (const x of travaux) {
    const nom = nomDuMembre(s, x.hero), sansRemede = x.refus?.motif === 'irreparable';
    rayons.set(nom, [...(rayons.get(nom) ?? []), { id: x.cle, nom: itemLabel(x.item, cat), prix: sansRemede ? null : x.prix, precision: t(sansRemede ? 'ecran.comptoir.irreparable' : x.pour ? 'ecran.comptoir.aAjuster' : 'ecran.comptoir.abime'), mention: null, tenue: x === choisi, pale: sansRemede }]);
  }
  return {
    onglets: [], rayons: { liste: [...rayons].map(([nom, tuiles]) => ({ nom, tuiles })), cote: false }, vide: travaux.length ? null : t('ecran.comptoir.rienAReparer'),
    choisi: choisi ? { cle: choisi.cle, nom: itemLabel(choisi.item, cat), faits: [t(choisi.pour ? 'ecran.comptoir.ajustee' : 'ecran.comptoir.remiseANeuf', { nom: nomDuMembre(s, choisi.hero) })].join(''), membres: null, gestes: [] } : null,
    lignes: null, gestes: [], annonce: choisi ? reste(s, choisi.prix) : null,
    suite: choisi ? { touche: 'Entrée', nom: t(choisi.pour ? 'ecran.comptoir.ajuster' : 'ecran.comptoir.reparer', { prix: formatMoney(choisi.prix) }), precision: null, jeu: choix('reparer', choisi.cle), refus: humanizeRefus(choisi.refus, cat) } : null,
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
    choisi: { cle: 'troc', nom: t('ecran.comptoir.echange'), faits: t('ecran.comptoir.sansArgent'), membres: null, gestes: [] },
    lignes: { titre: t('ecran.comptoir.leMarche'), choix: [], vider: null, liste: [
      { nom: cede ?? t('ecran.comptoir.choisirCede'), precision: cede ? t('ecran.comptoir.vousCedez') : '', montant: null, gestes: [] },
      { nom: pris ? nomEtNombre({ nom: pris, nombre: n }) : t('ecran.comptoir.choisirPris'), precision: pris ? t('ecran.comptoir.vousPrenez') : '', montant: null,
        gestes: quantite.bornes ? [...(n > quantite.bornes.min ? [{ nom: t('verbe.marchand.oterDuPanier'), signe: '−', jeu: choix('trocQuantite', n - 1) }] : []), ...(n < quantite.bornes.max ? [{ nom: t('ecran.comptoir.unDePlus'), signe: '+', jeu: choix('trocQuantite', n + 1) }] : [])] : [] },
    ] },
    gestes: [], annonce: null,
    suite: { touche: 'Entrée', nom: t('verbe.marchand.troquer'), precision: null, jeu: choix('troquer', true), refus: conclure === undefined ? t('ecran.comptoir.troisChoix') : conclure },
  };
}

const PAGES = { acheter, vendre, reparer, troquer: (s: Partie, _m: Marchand, _regard: RegardAuComptoir, cat: Catalogue) => troquer(s, cat) } satisfies Record<ModeDuComptoir, unknown>;

/** Les commandes en cours de la bande : quoi, pour qui, et quand. */
const commandesEnCours = (s: Partie, cat: Catalogue): string[] => s.pendingOrders.flatMap((o) => {
  const h = o.genre === 'commande' && membreParId(s, o.heroId);
  return o.genre === 'commande' && h ? [t('ecran.comptoir.commandeEnCours', { nom: refLabelSousCatalogue('trappings', { id: o.articleId }, undefined, cat), qui: nomDuMembre(s, h), quand: t(o.aSolder ? 'ecran.comptoir.pretePlusTard' : 'ecran.comptoir.preteBientot') })] : [];
});

/** L'échoppe ouverte, au `regard` du joueur ; `null` sans elle. */
export function comptoirEnScene(s: Partie, regard: RegardAuComptoir): ComptoirEnScene | null {
  const m = s.merchant, cat = catalogueDu(s);
  if (!m) return null;
  const { nom, lieu } = enseigneDuComptoir(s, m);
  const page = PAGES[regard.mode](s, m, regard, cat);
  return {
    titre: nom, lieu, bourse: bourseDeLaCompagnie(s, s.compagnieDuGroupe),
    modes: (['acheter', 'vendre', 'reparer'] as const).map((mode) => ({ nom: t(`ecran.comptoir.mode.${mode}`), tenue: mode === regard.mode || (mode === 'vendre' && regard.mode === 'troquer'), regard: { mode, onglet: null, choisi: null } })),
    ...page, commandes: regard.mode === 'acheter' ? commandesEnCours(s, cat) : [],
    sortie: { type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] },
  };
}
