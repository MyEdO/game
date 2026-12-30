/**
 * LE COMMERCE EN ZONES (#4411, #7160) : la halle, le port et ses services aux zones que le gabarit `commerce` du kit dessine
 * (`commerce.services`, `commerce.rumeur`, `exploration.lieu`), sur le marché ouvert ou resté ouvert sous la séquence qui en
 * règle l'achat, et la fenêtre de son jet (`fenetreDuCombat`). Ce que le joueur prépare à quai avant de le jouer (des
 * recrues, des vivres) est tenu par sa page (`TenueAuCommerce`) et chiffré par le noyau (`escaleEnVue`, `avitaillementEnVue`). Lecteur PUR.
 */
import {
  avitaillementEnVue,
  catalogueDu,
  escaleEnVue,
  fenetreDuJeu,
  formatMoney,
  humanizeRefus,
  marcheSousLaSequence,
  partsDuGroupe,
  type CompositionAQuai,
  type Catalogue,
  type GesteFermable,
  type IconId,
  type Jeu,
  type MarcheEnVue,
  type PartDuGroupe,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { deElide, t } from '../i18n';
import { pucesDeContrebande } from './ecran/commerce';
import { type ZonesDeLEcran } from './ecran/zones';
import {
  bouton,
  boutonDeGeste,
  boutonDuNoyau,
  choix,
  entite,
  formulaireDuNoyau,
  jauge,
  ligne,
  puce,
  puceDeBourse,
  saisieDeValeurs,
  type Bouton,
  type Curseur,
  type Element,
  type Entite,
  type Jauge,
  type Jeu as JeuDeLElement,
  type Puce,
  type Choix,
} from './elements';
import { fenetreDuCombat } from './fenetreDeCombat';
import type { FenetreADessiner } from './gestes';
import type { Projection } from './projection';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type FenetreDuMarche = NonNullable<ReturnType<typeof marcheSousLaSequence>>['cle'];
type Escale = NonNullable<ReturnType<typeof escaleEnVue>>;
type Offre = MarcheEnVue['offres'][number];
type Lot = MarcheEnVue['cargaison'][number]['lots'][number];
type Porteur = MarcheEnVue['porteurs'][number];

/** Ce que la page du commerce tient hors de la partie : le service ouvert, la chose montrée, la voie prise, ce qui se prépare à
 *  quai ou au lieu tenu (`./lieuTenu`), le choix retenu avant de se jouer, ce que les autres services du conseil reprennent (`sujet`). */
export interface TenueAuCommerce extends Omit<CompositionAQuai, 'embauche'> { service?: string; choisi?: string; voie?: string; recrues?: number; hommes?: number; retenue?: string; sujet?: { choisi?: string | undefined; voie?: string | undefined } }

/** La tenue `tenue` à l'ouverture du service `service` : l'affaire que l'on quitte et sa décision restent le `sujet` des autres (`./villeGouvernee`). */
export const auService = ({ service: avant, choisi, voie, sujet }: TenueAuCommerce, service: string): TenueAuCommerce => {
  const reste = avant === undefined || avant === 'affaires' ? { choisi, voie } : sujet;
  return { service, ...(service === 'affaires' ? reste : {}), ...(reste ? { sujet: reste } : {}) };
};

/** Le verbe d'un réglage que la page tient (`TenueAuCommerce`) : `recrues`, `hommes`, `tonneaux`, ou les rations du vivre, l'Enc du carburant nommé. */
export const PREPARER = 'preparerAQuai';

/** La tenue `tenue` après le réglage `jeu` ; `null` : il se joue dans la partie. */
export function preparerAQuai(tenue: TenueAuCommerce, jeu: JeuDeLElement): TenueAuCommerce | null {
  if (!('type' in jeu) || jeu.type !== PREPARER) return null;
  const [quoi, ...reste] = jeu.args;
  const nombre = Number(reste[reste.length - 1]);
  return quoi === 'vivres' || quoi === 'carburants' ? { ...tenue, [quoi]: { ...tenue[quoi], [String(reste[0])]: nombre } } : { ...tenue, [String(quoi)]: nombre };
}

const enc = (n: number) => t('ecran.marche.enc', { enc: n });
/** La page d'un service : son ruban `titre`, son nom, sous lui `sous`, ses `elements`, la `note` de ses gestes. */
export const page = (nom: string, titre: string, sous: string, elements: Element[], note?: string): Entite =>
  entite('page', nom, [ligne('titre', titre), ligne('sous', sous), ...(note ? [ligne('note', note)] : []), ...elements]);
/** `e` au dessin `icone`, s'il en a un. */
export const avecIcone = <E extends Entite | Bouton | Puce>(e: E, icone: IconId | undefined): E => (icone ? { ...e, icone } : e);
/** Une voie : ce que l'on fait, son dessin, ce qu'elle demande, sa `condition` dite même quand elle se ferme, ce qu'elle rapporte ou coûte, et ce qui la ferme s'il se dit autrement que son refus ;
 *  `grave` : on ne la met jamais en avant. */
export interface Voie { id: string; nom: string; dessin: IconId; geste: GesteFermable; exige: string; condition?: string; prix: string; aide?: string; ferme?: string; grave?: true }
/** Les voies `voies`, la première que rien ne ferme mise en avant, hors des voies `grave` ; à défaut, la première s'il en est une. */
export function voiesDuNoyau(libelle: string, voies: readonly Voie[], cat: Catalogue): Choix {
  const premiere = voies.find((v) => !v.grave && v.geste.refus === null && v.ferme === undefined) ?? (voies.some((v) => v.grave) ? voies[0] : undefined);
  return choix('voies', libelle, voies.map((v): Bouton => {
    const refus = v.ferme ?? (v.geste.refus && humanizeRefus(v.geste.refus, cat));
    return { ...boutonDuNoyau(v.id, { ...v.geste, libelle: v.nom }, cat), refus, presse: v === premiere, dessin: v.dessin, exige: v.condition ?? refus ?? v.exige, prix: v.prix, detail: v.aide ?? v.exige };
  }));
}
/** Un nombre à régler, de `min` à `max` ; `jeu`, le geste qui le retient. */
export const curseur = (id: string, libelle: string, [valeur, min, max]: [number, number, number], jeu: { type: string; args: unknown[] }, plus: Partial<Curseur> = {}): Curseur =>
  ({ type: 'curseur', id, ton: 'neutre', libelle, valeur, min, max, pas: 1, verbe: jeu.type, arguments: jeu.args, refus: null, ...plus });

/** La charge d'un porteur, sa place libre en texte ; `ajout`, ce que l'achat y mettrait. */
const charge = ({ libre, capacite }: Porteur, ajout = 0): Jauge => ({
  ...jauge('charge', t(libre >= capacite ? 'ecran.commerce.vide' : libre <= 0 ? 'ecran.commerce.pleine' : 'ecran.commerce.chargee'), [capacite - libre, capacite], t('ecran.commerce.libres', { libre, capacite })), ajout,
});
/** Les parts des bourses du groupe et leur total `montant`. */
const parts = (lignes: readonly PartDuGroupe[], montant: string): Puce[] => [
  ...lignes.map((p) => puce(`part/${p.heros}`, p.nom, formatMoney(p.part), formatMoney(p.bourse))), puce('part/total', t('ecran.commerce.total'), montant)];

/* ───────── le négoce ───────── */

const ICONE_DU_PORTEUR = 'voyage/en-selle';
const NOTE_DU_LOT = { port: 'ecran.commerce.noteDuPort', marcheDeTerre: 'ecran.commerce.noteDeLaHalle' } as const;
const AIDE_DE_LA_BRADERIE = { port: 'ecran.commerce.braderAuPort', marcheDeTerre: 'ecran.commerce.braderALaHalle' } as const;

/** L'offre `o` d'un négociant ; l'achat qui s'y compose à sa page. */
function offre(cat: Catalogue, cle: FenetreDuMarche, m: MarcheEnVue, o: Offre, reglages: ZonesDeLEcran['fenetre.reglages']): Entite {
  const { achat } = m;
  const compose = achat && o.acheter.compose ? achat : null;
  const sous = o.nature !== null ? t('ecran.commerce.contrebandier', { nature: o.nature }) : o.qualite ? t('ecran.commerce.vigneron', { qualite: o.qualite.fiable ? o.qualite.nom : t('ecran.marche.incertaine', { qualite: o.qualite.nom }) })
    : t(o.evaluer ? 'ecran.commerce.vigneronSansAvis' : cle === 'port' ? 'ecran.commerce.negociantDuQuai' : 'ecran.commerce.negociant');
  const e = avecIcone(entite(`offre/${o.id}`, o.nom, [
    ligne('sous', sous), ...(o.nature !== null || o.surplus ? [puce('marque', t(o.nature !== null ? 'ecran.marche.nature' : 'ecran.commerce.surplus'), null)] : []),
    puce('dispo', t('ecran.marche.dispo'), enc(o.dispo)), puce('prix', t('ecran.marche.prix'), t('ecran.marche.parEnc', { prix: formatMoney(o.prixParEnc) })),
    puce('estimation', t('ecran.commerce.estimation'), formatMoney(o.acheter.estimation)),
    ...(o.evaluer ? [boutonDuNoyau('evaluer', { ...o.evaluer, libelle: t('ecran.marche.evaluer') }, cat)] : []),
    boutonDeGeste('acheter', t('ecran.marche.acheter'), o.acheter.geste, null, o.acheter.compose),
  ]), o.icone);
  return compose ? { ...e, page: achatEnComposition(cat, cle, m, o, compose, reglages) } : e;
}

/** Le réglage `axe` du marché `cle` parmi `reglages`. */
const reglageDe = (reglages: ZonesDeLEcran['fenetre.reglages'], cle: FenetreDuMarche, axe: string) => reglages.find((r) => r.id === `${NOM_DE_VERBE.fenetreChoisir}@${cle}#${axe}`);

/** La page de l'achat `a` de l'offre `o` : le porteur qui la charge, l'Enc, le compte, les parts, la conclusion ou ce qui la
 *  refuse. */
function achatEnComposition(cat: Catalogue, cle: FenetreDuMarche, m: MarcheEnVue, o: Offre, a: NonNullable<MarcheEnVue['achat']>, reglages: ZonesDeLEcran['fenetre.reglages']): Entite {
  const porteurs = reglageDe(reglages, cle, 'porteur'), conclure = reglageDe(reglages, cle, 'acheter'), quantite = reglageDe(reglages, cle, 'encombrement');
  const offerts = porteurs?.type === 'choix' || porteurs?.type === 'liste' ? porteurs.valeurs : [];
  const prises = [...m.porteurs].flatMap((p): Bouton[] => {
    const b = offerts.find((v) => 'args' in v.jeu && v.jeu.args[2] === p.id);
    return b || p.id === a.porteur ? [{ ...(b ?? bouton('porteur', p.nom, { type: NOM_DE_VERBE.fenetreChoisir, args: [cle, 'porteur', p.id] })), libelle: p.nom, presse: p.id === a.porteur, dessin: p.icone ?? ICONE_DU_PORTEUR, jauge: charge(p, p.id === a.porteur ? a.enc : 0) }] : [];
  });
  const borne = quantite?.type === 'formulaire' ? quantite.champs.find((c) => c.type === 'saisieNombre') : undefined;
  const signe = (v: typeof a.variations[number]) => (v.signe < 0 ? '−' : '') + formatMoney(v.montant);
  return page(o.nom, t('ecran.commerce.chargement'), t('ecran.commerce.enComposition'), [
    choix('porteur', t('ecran.marche.porteur'), prises),
    ...(borne?.type === 'saisieNombre' ? [curseur('encombrement', t('ecran.commerce.encAAcheter'), [a.enc, borne.min, borne.max], { type: NOM_DE_VERBE.fenetreChoisir, args: [cle, 'encombrement'] }, { texte: enc(a.enc), refus: quantite?.refus ?? null })] : []),
    ...(o.acheter.surcharge ? [ligne('surcharge', t('ecran.marche.surcharge'), 'alerte')] : []),
    puce('base', t('ecran.marche.prix'), formatMoney(a.base), t('ecran.commerce.encA', { enc: a.enc, prix: formatMoney(o.prixParEnc) })),
    ...a.variations.map((v) => puce(v.genre, t(`ecran.commerce.variation.${v.genre}`), signe(v), `${avecSigne(v.pourcent)} %`)),
    ...(a.drDuVendeur ? [puce('vendeur', t('ecran.commerce.marchandageDuVendeur'), t('ecran.commerce.dr', { dr: avecSigne(a.drDuVendeur) }))] : []),
    puce('total', t('ecran.commerce.estimationCourte'), formatMoney(a.total)), ...parts(a.parts, formatMoney(a.total)),
    ...(!conclure && o.acheter.refus ? [bouton(`${NOM_DE_VERBE.fenetreChoisir}@${cle}#acheter/true`, t('ecran.commerce.conclure'), { type: NOM_DE_VERBE.fenetreChoisir, args: [cle, 'acheter', true] }, false, humanizeRefus(o.acheter.refus, cat))] : []),
    ...(conclure?.type === 'choix' || conclure?.type === 'liste' ? conclure.valeurs : conclure?.type === 'bouton' ? [conclure] : []).map((b) => ({ ...b, libelle: t('ecran.commerce.conclure') })),
  ], t('ecran.commerce.noteDeLAchat'));
}

/** Le lot `l` du porteur `p`, et ses voies à sa page : le vendre, le brader, le déplacer. */
function lot(cat: Catalogue, cle: FenetreDuMarche, p: Porteur, l: Lot): Entite {
  const { devis } = l;
  const [premier] = l.deplacer.vers;
  const base = formatMoney(l.prixDeBase);
  const voies: Bouton[] = [
    { ...boutonDuNoyau('vendre', { ...l.vendre, libelle: t('ecran.marche.vendre') }, cat), dessin: 'interface/balance', detail: t('ecran.commerce.vendre'),
      ...(devis ? { exige: devis.cible === null ? t('ecran.marche.acheteurConnu') : t(devis.ragot ? 'ecran.commerce.ragot' : 'ecran.commerce.acheteur', { cible: devis.cible }), prix: formatMoney(devis.estimation) } : {}) },
    { ...boutonDuNoyau('brader', { ...l.brader, libelle: t('ecran.marche.brader') }, cat), dessin: 'interface/partiel', detail: t(AIDE_DE_LA_BRADERIE[cle]), exige: t('ecran.commerce.sansTest'), ...(devis?.braderie ? { prix: formatMoney(devis.braderie) } : {}) },
    ...(premier || l.deplacer.refus ? [{ ...boutonDuNoyau('deplacer', { ...l.deplacer, libelle: t('ecran.marche.deplacer') }, cat), dessin: 'ressource/mouvement', detail: t('ecran.commerce.deplacer'),
      ...(premier ? { exige: t('valeur.porteur', { nom: premier.nom, libre: premier.libre, capacite: premier.capacite }) } : {}),
      ...(l.deplacer.refus ? {} : { page: entite('deplacer', t('ecran.marche.deplacer'), [formulaireDuNoyau('deplacer', t('ecran.marche.deplacer'), { geste: { verbe: l.deplacer.geste.verbe, args: [l.uid] }, refus: null }, [
        saisieDeValeurs('vers', t('ecran.marche.vers'), l.deplacer.vers.map((v, i) => ({ libelle: t('valeur.porteur', { nom: v.nom, libre: v.libre, capacite: v.capacite }), valeur: v.id, refus: null, presse: i === 0 }))),
        { type: 'saisieNombre', id: 'encombrement', ton: 'neutre', nom: 'encombrement', optionnel: false, libelle: t('ecran.marche.aDeplacer'), valeur: l.deplacer.enc, min: 1, max: l.deplacer.max, pas: 1 },
      ], cat)]) }) }] : []),
  ];
  return { ...avecIcone(entite(`lot/${l.uid}`, l.nom, [puce('quantite', t('ecran.marche.quantite'), enc(l.enc))]), l.icone), page: page(l.nom, t('ecran.commerce.leLot'), t('ecran.commerce.encSur', { enc: l.enc, porteur: p.nom }), [
    puce('base', t('ecran.marche.prix'), base, t('ecran.commerce.encA', { enc: l.enc, prix: formatMoney(l.prixParEnc) })),
    ...pucesDeContrebande(l),
    ...(devis ? [puce('mise', t('ecran.commerce.mise'), formatMoney(devis.estimation))] : []),
    choix('voies', t('ecran.commerce.leLot'), voies),
  ], t(NOTE_DU_LOT[cle])) };
}

/** Qui sait où trouver de la contrebande au marché `m`, et sa recherche ; rien au port. Salzenmund 71 l.43 */
const milieu = (cat: Catalogue, m: MarcheEnVue): Entite[] => (m.milieu ? [avecIcone(entite('milieu', t('ecran.commerce.milieu'), [
  ligne('sous', t('ecran.commerce.sousLeManteau')), ligne('accueil', t('ecran.commerce.accueilDuMilieu')), boutonDuNoyau('chercher', { ...m.milieu, libelle: t('ecran.marche.milieu') }, cat),
]), 'objet/masque')] : []);

/** La scène du négoce : les offres, qui mène à la contrebande, puis chaque porteur du groupe et ses lots, ce que l'achat `compose` y mettrait ; sa page sans achat ni lot. */
function negoce(cat: Catalogue, cle: FenetreDuMarche, m: MarcheEnVue, compose: MarcheEnVue['achat'], reglages: ZonesDeLEcran['fenetre.reglages']): Pick<Entite, 'elements' | 'page'> {
  const charges = new Map(m.cargaison.map((c) => [c.id, c]));
  const porteurs = [...m.porteurs, ...m.cargaison.filter((c) => !m.porteurs.some((p) => p.id === c.id))];
  return {
    elements: [...m.offres.map((o) => offre(cat, cle, m, o, reglages)), ...milieu(cat, m), ...porteurs.map((p) => avecIcone(entite(`porteur/${p.id}`, p.nom, [
      ligne('sous', t(cle === 'port' && m.porteurs.includes(p) ? 'ecran.commerce.navireDuGroupe' : 'ecran.commerce.porteurDuGroupe')),
      charge(p, compose?.porteur === p.id ? compose.enc : 0), ...(charges.get(p.id)?.lots ?? []).map((l) => lot(cat, cle, p, l)),
    ]), p.icone ?? ICONE_DU_PORTEUR))],
    page: page(m.lieu, t('ecran.commerce.chargement'), t('ecran.marche.lieu'), [
      puceDeBourse(m.bourse),
      ...(m.offres.length || m.chanceDeMarchand === null ? [] : [puce('chance', t('ecran.commerce.chance'), `${m.chanceDeMarchand} %`)]),
    ], t(m.offres.length ? 'ecran.commerce.choisir' : 'ecran.marche.vide')),
  };
}

/* ───────── les services du port ───────── */

/** Le navire du groupe et ses `mesures`. */
const navire = (nom: string, mesures: Element[]): Entite => avecIcone(entite('navire', nom, [ligne('sous', t('ecran.commerce.navireDuGroupe')), ...mesures]), 'voyage/navire-a-voile');

/** Le chantier : ce que le constructeur pose, l'état de la coque, le travail choisi et ce que chacun en paie. */
function chantier(etat: Partie, { nom, chantier: c }: Escale, { choisi, voie }: TenueAuCommerce): Pick<Entite, 'elements' | 'page'> {
  const cat = catalogueDu(etat);
  const pose = c.ameliorations.find((a) => `pose/${a.id}` === choisi) ?? c.ameliorations.find((a) => !a.refus) ?? c.ameliorations[0];
  const poser = pose ? { id: 'poser', nom: t('ecran.commerce.poser', { nom: pose.nom }), dessin: 'interface/ajouter', exige: pose.enc ? t('ecran.commerce.amelioration', { enc: enc(pose.enc) }) : t('ecran.commerce.ameliorationSansEnc'), detail: t('ecran.commerce.aidePoser'), prix: pose.prix, verbe: NOM_DE_VERBE.installerLAmelioration, args: [...pose.args], refus: pose.refus } : null;
  const travaux = [
    { id: 'reparer', nom: t('ecran.commerce.reparer'), dessin: 'objet/marteau', exige: t('ecran.commerce.blessures', { n: c.max - c.coque }), detail: t('ecran.commerce.aideReparer'), prix: c.reparation.prix, verbe: NOM_DE_VERBE.reparerLeNavire, args: [], refus: c.reparation.refus },
    { id: 'groupe', nom: t('port.reparationAutonome'), dessin: 'voyage/reparer', exige: t('ecran.commerce.sansOuvrier'), detail: null, prix: null, verbe: NOM_DE_VERBE.reparerParLeGroupe, args: [], refus: c.groupe },
    { id: 'carener', nom: t('ecran.commerce.carener'), dessin: 'navigation/atelier', exige: t('ecran.commerce.caleSeche', { niveau: c.salissures }), detail: t('ecran.commerce.aideCarener'), prix: c.carenage.prix, verbe: NOM_DE_VERBE.carenerLeNavire, args: [], refus: c.carenage.refus },
    ...(poser ? [poser] : []),
  ];
  const pris = travaux.find((x) => x.id === voie) ?? (choisi?.startsWith('pose/') ? poser : null) ?? travaux.find((x) => !x.refus);
  return {
    elements: [
      avecIcone(entite('constructeur', t('ecran.commerce.constructeur'), [ligne('sous', t('ecran.commerce.ameliorations')), ...c.ameliorations.map((a) => entite(`pose/${a.id}`, a.nom, [
        ...(a.enc ? [puce('enc', t('ecran.escale.enc'), enc(a.enc))] : []), ...(a.prix ? [puce('prix', t('ecran.escale.cout'), formatMoney(a.prix))] : []),
        bouton('poser', a.nom, { type: NOM_DE_VERBE.installerLAmelioration, args: [...a.args] }, false, humanizeRefus(a.refus, cat)),
      ]))]), 'objet/marteau'),
      navire(nom, [jauge('coque', t('ecran.escale.coque'), [c.coque, c.max]), puce('salissures', t('ecran.escale.salissures'), t('ecran.commerce.niveau', { niveau: c.salissures }))]),
    ],
    page: page(nom, t('ecran.commerce.leChantier'), t('ecran.commerce.unTravail'), [
      choix('voies', t('ecran.commerce.leTravail'), travaux.map((x): Bouton => ({ ...bouton(x.id, x.nom, { type: x.verbe, args: x.args }, x === pris, humanizeRefus(x.refus, cat)), dessin: x.dessin, exige: x.exige, detail: x.detail, ...(x.prix ? { prix: formatMoney(x.prix) } : {}) }))),
      ...(pris?.prix && !pris.refus ? parts(partsDuGroupe(etat, pris.prix), formatMoney(pris.prix)) : []),
    ], t('ecran.commerce.noteDuChantier')),
  };
}

/** Le recrutement : les rôles du bord, celui que l'on embauche ou débarque, la solde qui en vient. */
function recrutement(etat: Partie, tenue: TenueAuCommerce, bord: Escale): Pick<Entite, 'elements' | 'page'> {
  const cat = catalogueDu(etat);
  const { equipage: e } = bord;
  const role = e.roles.find((r) => `role/${r.id}` === tenue.choisi) ?? e.roles[0];
  const max = role ? Math.max(1, e.places, role.inscrits) : 1, recrues = Math.min(tenue.recrues ?? 1, max);
  const compte = (role && escaleEnVue(etat, { embauche: { role: role.id, recrues } }) || bord).equipage.embauche;
  return {
    elements: [
      avecIcone(entite('marins', t('ecran.commerce.taverne'), [ligne('sous', t('ecran.commerce.recruter'))]), 'nautique/equipage'),
      navire(bord.nom, [puce('places', t('ecran.escale.places'), String(e.places)), puce('sansSurcharge', t('ecran.escale.sansSurcharge'), String(e.sansSurcharge)), puce('solde', t('ecran.escale.solde'), formatMoney(e.solde))]),
    ],
    page: page(t('ecran.commerce.salaries'), t('ecran.commerce.lEquipage'), t('ecran.commerce.soldeABord'), [
      ...(bord.cale.palierId ? [ligne('avis/cale', t('port.overloaded', { pct: bord.cale.ratioPct, label: bord.cale.label, m: bord.cale.mMod, dr: bord.cale.drDeManoeuvre }), 'alerte')] : []),
      ...(e.sansSurcharge ? [] : [ligne('avis/surcharge', t('ecran.escale.surcharge'), 'alerte')]),
      ...e.roles.map((r) => entite(`role/${r.id}`, r.nom, [puce('prix', t('ecran.escale.solde'), formatMoney(r.prix)), puce('nombre', t('ecran.escale.inscrits'), String(r.inscrits))])),
      ...(role ? [
        curseur('recrues', t('ecran.commerce.aEmbaucher', { role: role.nom }), [recrues, 1, max], { type: PREPARER, args: ['recrues'] }),
        puce('ajoutee', t('ecran.commerce.soldeAjoutee'), formatMoney(compte.ajoutee), t('ecran.commerce.nombreA', { n: recrues, prix: formatMoney(role.prix) })),
        puce('total', t('ecran.commerce.soldeDeLEquipage'), formatMoney(compte.total)),
        bouton('embaucher', t('ecran.escale.embaucher'), { type: NOM_DE_VERBE.recruterLEquipage, args: [role.id, recrues] }, false, humanizeRefus(role.embaucher, cat) ?? (recrues > e.places ? t('ecran.commerce.places', { n: e.places }) : null)),
        bouton('renvoyer', t('ecran.escale.renvoi'), { type: NOM_DE_VERBE.renvoyerLEquipage, args: [role.id, recrues] }, false, humanizeRefus(role.debarquer, cat) ?? (recrues > role.inscrits ? t('ecran.commerce.inscrits', { n: role.inscrits }) : null)),
      ] : []),
    ], t('ecran.commerce.noteDeLaSolde')),
  };
}

/** Les rations et les tonneaux qu'un achat embarque au plus, d'un réglage. */
const PROVISIONS_AU_PLUS = 999;

/** L'avitaillement du navire `vessel` : les vivres, l'eau et le carburant que l'on prépare, leur devis, ce que chacun en paie. */
function avitaillement(etat: Partie, tenue: TenueAuCommerce, vessel: NonNullable<Partie['vessel']>, cale: Porteur | undefined): Pick<Entite, 'elements' | 'page'> {
  const cat = catalogueDu(etat);
  const a = avitaillementEnVue(etat, vessel, tenue);
  const { devis } = a, quantites: Readonly<Record<string, number | undefined>> = tenue.vivres ?? {}, pleins: Readonly<Record<string, number | undefined>> = tenue.carburants ?? {};
  const provision = (id: string, nom: string, sous: string | null, prix: string, nombre: number, args: string[], max = PROVISIONS_AU_PLUS) =>
    entite(`vivres/${id}`, nom, [...(sous ? [ligne('sous', sous)] : []), puce('prix', t('ecran.marche.prix'), prix), curseur('nombre', nom, [nombre, 0, max], { type: PREPARER, args })]);
  const nomDe = (id: string) => [...a.vivres, ...a.materiel, ...a.carburants].find((v) => v.id === id)?.nom ?? id;
  const enCale = [a.rations !== null && t('ecran.commerce.rations', { n: a.rations }), a.eau && t('ecran.commerce.litres', { n: a.eau.reserve })].filter(Boolean).join(t('ecran.separateur'));
  const vendu = t(!a.eau && !a.vivres.length && a.carburants.length ? 'ecran.escale.carburant' : 'ecran.commerce.vivresEtEau');
  return {
    elements: [
      avecIcone(entite('avitailleur', t('ecran.commerce.avitailleur'), [ligne('sous', vendu)]), 'objet/tonneau'),
      navire(a.nom, [...(enCale ? [puce('vivres', t('ecran.commerce.vivres'), enCale)] : []), ...a.carburants.map((c) => puce(`carburant/${c.id}`, t('ecran.escale.carburantEnCale', { nom: c.nom }), enc(c.enCale))), ...(cale ? [charge(cale)] : [])]),
    ],
    page: page(vendu, t('ecran.commerce.lAvitaillement'), t('ecran.commerce.enComposition'), [
      ...a.vivres.map((v) => provision(v.id, v.nom, null, formatMoney(v.prix), quantites[v.id] ?? 0, ['vivres', v.id])),
      ...a.materiel.map((m) => provision(m.id, m.nom, null, formatMoney(m.prix), quantites[m.id] ?? 0, ['vivres', m.id], m.max)),
      ...(a.eau ? [provision('eau', t('ecran.commerce.tonneau'), t('ecran.commerce.tonneauDe', { n: a.eau.litres }), formatMoney(a.eau.prix), tenue.tonneaux ?? 0, ['tonneaux'])] : []),
      ...a.carburants.map((c) => provision(c.id, c.nom, null, t('ecran.marche.parEnc', { prix: formatMoney(c.prix) }), pleins[c.id] ?? 0, ['carburants', c.id], c.max)),
      ...devis.lignes.map((l) => puce(l.id, nomDe(l.id), formatMoney(l.montant), t('ecran.commerce.nombreA', { n: l.nombre, prix: formatMoney(l.prix) }))),
      ...(devis.eau ? [puce('eau', t('ecran.commerce.eau'), formatMoney(devis.eau.montant), t('ecran.commerce.nombreA', { n: devis.eau.nombre, prix: formatMoney(devis.eau.prix) }))] : []),
      puce('total', t('ecran.commerce.devis'), formatMoney(devis.total)), ...(devis.refus ? [] : parts(partsDuGroupe(etat, devis.total), formatMoney(devis.total))),
      bouton('avitailler', t('ecran.escale.avitailler'), { type: NOM_DE_VERBE.avitaillerLeNavire, args: [quantites, tenue.tonneaux ?? 0, ...(a.carburants.length ? [pleins] : [])] }, false, humanizeRefus(a.refus ?? devis.refus, cat)),
    ]),
  };
}

/* ───────── l'écran ───────── */

/** Les services du port, leur dessin. */
const SERVICES_DU_PORT = { negoce: 'marchand/ballot', chantier: 'objet/marteau', recrutement: 'nautique/equipage', avitaillement: 'objet/tonneau' } as const;

/** Le commerce de la partie sur `z` : ses zones, la fenêtre du jet qui le tient aux siennes ; `null` hors d'un marché. Un
 *  Marchandage sans marché dessous (l'échoppe, un billet) n'y met que sa fenêtre. */
export function zonesDuCommerce(etat: Partie, p: Projection, fenetre: FenetreADessiner | null, z: ZonesDeLEcran, tenue: TenueAuCommerce = {}): Partial<ZonesDeLEcran> | null {
  if (!fenetre) return null;
  const cleOuverte = fenetreDuJeu(etat)?.cle;
  const cat = catalogueDu(etat);
  const sous = marcheSousLaSequence(etat, cat);
  const cle = cleOuverte === 'port' || cleOuverte === 'marcheDeTerre' ? cleOuverte : sous?.cle;
  const m = p.marche ?? sous?.marche;
  const duJet = etat.pendingCascade ? fenetreDuCombat(etat, p, fenetre, z, tenue.retenue ?? null) : null;
  if (!cle || !m) return duJet && (p.jets[0]?.marchandage || etat.merchant) ? { ...duJet, 'commerce.services': [] } : null;
  // Au jet, seul ce que traite son étape reste en scène.
  const objet = duJet && sous?.objet;
  const auLot = objet ? 'lot' in objet : tenue.choisi?.startsWith('lot/');
  const auMarche = negoce(cat, cle, m, auLot ? null : m.achat, z['fenetre.reglages']);
  const traite = !objet ? auMarche.elements : auMarche.elements.flatMap((e): Element[] => (e.type !== 'entite' ? [] : 'offre' in objet ? (e.id === `offre/${objet.offre}` ? [e] : [])
    : e.elements.some((x) => x.id === `lot/${objet.lot}`) ? [{ ...e, elements: e.elements.filter((x) => x.type !== 'entite' || x.id === `lot/${objet.lot}`) }] : []));
  const ouvert = traite.length ? { ...auMarche, elements: traite } : auMarche;
  const bord = cle === 'port' && !duJet ? escaleEnVue(etat) : null;
  const auQuai = etat.vessel && !duJet && (cle === 'port' || avitaillementEnVue(etat, etat.vessel).carburants.length) ? etat.vessel : null;
  const contenu = { negoce: ouvert, ...(bord ? { chantier: chantier(etat, bord, tenue), recrutement: recrutement(etat, tenue, bord) } : {}),
    ...(auQuai ? { avitaillement: avitaillement(etat, tenue, auQuai, m.porteurs.find((c) => c.id === auQuai.uid)) } : {}) };
  const services = Object.entries(SERVICES_DU_PORT).filter(([id]) => (cle === 'port' && etat.vessel) || id in contenu)
    .map(([id, icone]): Entite => ({ ...entite(id, t(`ecran.commerce.service.${id as keyof typeof SERVICES_DU_PORT}`), []), icone, ...(contenu as Partial<Record<string, Pick<Entite, 'elements' | 'page'>>>)[id] }));
  const rumeurs = [[t('ecran.marche.production'), m.production], [t('ecran.marche.demande'), m.demande]] as const;
  return {
    'exploration.lieu': [avecIcone(entite('lieu', t(cle === 'port' ? 'ecran.commerce.lePort' : 'ecran.commerce.laHalle'), [
      ligne('sous', cle === 'port' ? m.lieu : t('ecran.commerce.marcheDe', { de: deElide(m.lieu) })), ligne('services', t('ecran.commerce.services')), ligne('pied', t('ecran.commerce.aQuai')),
      ...(m.marchandage ? [avecIcone(puce(m.marchandage.heros, t('ecran.commerce.mene'), null), 'interface/balance')] : []),
    ]), cle === 'port' ? 'voyage/ancre' : 'marchand/panier')],
    'commerce.services': services,
    'commerce.rumeur': rumeurs.flatMap(([libelle, biens], k) => (biens.length ? [puce(`rumeur/${k}`, libelle, biens.join(', '))] : [])),
    'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [],
    'fenetre.gestes': z['fenetre.gestes'].map((g) => (g.type === 'bouton' && g.id.startsWith(NOM_DE_VERBE.fenetreFermer) ? { ...g, libelle: t(cle === 'port' ? 'ecran.commerce.quitterLePort' : 'ecran.commerce.quitterLaHalle') } : g)),
    ...duJet,
  };
}
