/**
 * LE LIEU À TENIR EN SCÈNE (MyEdO/game#7672 ; MyEdO/game#7801) : les hommes, les travaux de défense, les constructions, les chefs et les
 * habitants du lieu où se tient le groupe (`DomaineEnScene`). Ce que le joueur y prépare est tenu par sa page (`TenueAuCommerce`) et jugé par le noyau
 * (`lieuTenuEnVue`). Lecteur PUR.
 */
import {
  catalogueDu,
  collectionDuCatalogue,
  entreeDe,
  formatDice,
  formatEffetSigne,
  formatMoney,
  fromBrass,
  humanizeRefus,
  lieuTenuEnVue,
  type Catalogue,
  type Jeu,
  libelleDeDifficulte,
  testSkillLabel,
  testValue,
  coeurDeLaPartie,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { dire, enTete, listeEt, pluriel, t } from '../i18n';
import { curseur, PREPARER, type TenueAuCommerce } from './commerce';
import {
  auServiceOuvert,
  voiesDuNoyau,
  type CompteDuDomaine,
  type DomaineEnScene,
  type FigureDuDomaine,
  type ServiceDuDomaine,
  type Voie,
} from './domaineEnScene';
import { boutonDuNoyau, choix, entite, ligne, puce, type Bouton, type Ligne } from './elements';
import { domainesDeLaPartie, lignesDesMenaces, type ColonieEnVue, type DomaineEnVue, type EtablissementEnVue } from './domaines';
import { figurant, foule } from './figurants';
import { combattantDeLEcran } from './figurinesEnVue';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Lieu = NonNullable<ReturnType<typeof lieuTenuEnVue>>;
type Poste = Lieu['postes'][number];
type Troupe = Lieu['auLieu'][number];
type Fermable = Lieu['indemniser'];

const nombre = (n: number) => n.toLocaleString('fr');
const compte = (cle: 'hommes' | 'jours' | 'aFaire' | 'nBaties', n: number) => t(`ecran.lieuTenu.${cle}`, { n: nombre(n), s: pluriel(n) });
/** Le nom d'une faction en tête d'une fiche, sans son article. */
export const sansArticle = (nom: string) => enTete(nom.replace(/^(?:L['’]|Les? |La )/u, ''));
const suite = (...dits: (string | null | undefined | false)[]) => dits.filter(Boolean).join(t('ecran.separateur'));

/** Le genre du lieu, clos ou ouvert, et sa région. */
export const sousDuLieu = ({ clos, taille, region }: Pick<Lieu, 'clos' | 'taille' | 'region'>): string => suite(
  clos ? t(taille === null ? 'ecran.lieuTenu.clos' : `ecran.lieuTenu.clos.${taille as 1 | 2 | 3 | 4}`) : taille === null ? null : t(`ecran.lieuTenu.taille.${taille as 1 | 2 | 3 | 4}`), region,
);

export function tenirEnScene(etat: Partie, tenue: TenueAuCommerce): DomaineEnScene | null {
  const { choisi, voie, hommes: combien } = tenue;
  const lieu = lieuTenuEnVue(etat, { troupe: choisi, hommes: combien, travail: voie, chef: choisi?.startsWith('chef/') ? choisi.slice('chef/'.length) : undefined });
  if (!lieu) return null;
  const cat = catalogueDu(etat);
  /** Le geste `g` en bouton, ce qui le ferme dit au nom du groupe. */
  const geste: Geste = (id, libelle, g, refus) =>
    ({ ...boutonDuNoyau(id, { ...g, libelle }, cat), refus: g.refus && (g.refus.motif === 'lieuNonCommande' ? t('ecran.lieuTenu.nonCommande') : refus ?? humanizeRefus(g.refus, cat)) });
  const { travaux, constructions, commandement, commandes } = lieu;
  const ici = domainesDeLaPartie(etat).find((d) => d.ici);
  const { colonie } = ici ?? {};
  return auServiceOuvert({ titre: dire('ecran.lieuTenu.titre', { lieu: lieu.nom }), faits: [
    sousDuLieu(lieu), commandes.length ? t('ecran.lieuTenu.commande', { postes: listeEt(commandes.map((p) => t(`tour.poste.${p}`))) })
      : lieu.enPropre ? t('ecran.lieuTenu.tient')
        : lieu.tenant ? t('ecran.lieuTenu.tenant', { tenant: lieu.tenant }) : t('ecran.lieuTenu.sansTenant'),
  ] }, [
    ...(ici && colonie ? [{ id: 'colonie', nom: t('ecran.lieuTenu.service.colonie'), contenu: () => laColonie(ici, colonie) }] : []),
    ...(lieu.postes.length || lieu.enRang.length ? [{ id: 'hommes', nom: t('ecran.lieuTenu.service.hommes'), contenu: () => lesHommes(lieu, geste) }] : []),
    ...(travaux ? [{ id: 'travaux', nom: t('ecran.lieuTenu.service.travaux'), contenu: () => lesTravaux(lieu, travaux, geste) }] : []),
    ...(constructions ? [{ id: 'constructions', nom: t('ecran.lieuTenu.service.constructions'), contenu: () => lesConstructions(lieu, constructions, tenue, geste, cat) }] : []),
    ...(commandement ? [{ id: 'chefs', nom: t('ecran.lieuTenu.service.chefs'), contenu: () => lesChefs(etat, commandement, geste, cat) }] : []),
    { id: 'habitants', nom: t('ecran.lieuTenu.service.habitants'), contenu: () => lesHabitants(lieu, geste, cat) },
  ], tenue.service);
}

/** La colonie : ce qu'elle a en stock, ce que demande sa croissance, ses structures, et ce qui la menace. Lustria 86 l.30-40, l.64 */
const laColonie = ({ faits, etablissements }: DomaineEnVue, { ravitaillement, stocks, paliers, menaces }: ColonieEnVue): ServiceDuDomaine => {
  const comptes: CompteDuDomaine[] = [
    ...stocks.map((s): CompteDuDomaine => ({ id: `stock/${s.libelle}`, nom: s.libelle, valeur: s.valeur })),
    { id: 'ravitaillement', nom: t('ecran.lieuTenu.ravitaillement'), valeur: nombre(ravitaillement) },
    ...paliers.flatMap(({ libelle, mesure }): CompteDuDomaine[] => (mesure
      ? [{ id: `palier/${libelle}`, nom: libelle, mesure: { nom: t('ecran.lieuTenu.structures'), dit: t('ecran.jauge', { courant: mesure[0], max: mesure[1] }), jauge: mesure } }] : [])),
  ];
  const pareils = (e: EtablissementEnVue) => etablissements.filter((x) => x.nom === e.nom && !x.vacant === !e.vacant);
  return {
    debout: [], comptes,
    feuille: {
      titre: t('ecran.lieuTenu.service.colonie'), sous: compte('nBaties', etablissements.length),
      blocs: [
        ...lignesDesMenaces({ menaces }),
        ...etablissements.filter((e) => pareils(e)[0] === e).map((e) => puce(`etablissement/${e.id}`, pareils(e).length > 1 ? t('ecran.arrivee.plusieurs', { nom: e.nom, n: pareils(e).length }) : e.nom, e.vacant ? t('ecran.lieuTenu.vacante') : t('ecran.lieuTenu.enFonction'))),
        ...faits.filter((f) => !comptes.some((c) => c.nom === f.libelle)).map((f, i) => puce(`fait/${i}`, f.libelle, f.valeur)),
      ],
    },
  };
};

type Geste = (id: string, libelle: string, g: Pick<Fermable, 'geste' | 'refus'>, refus?: string) => Bouton;

const complet = ({ hommes, complet: au }: Poste): FigureDuDomaine['mesure'] => (au === null ? null : { nom: t('ecran.lieuTenu.auComplet'), dit: t('ecran.jauge', { courant: hommes, max: au }), jauge: [hommes, au] });
const posteDe = (lieu: Lieu, { homme }: Troupe): Poste => lieu.postes.find((p) => p.poste === homme.poste)!;
/** Le nom de la troupe `x` parmi `toutes` : son poste, et son profil quand il en compte plusieurs. */
const nomDeTroupe = (x: Troupe, toutes: readonly Troupe[]): string => (toutes.filter((y) => y.homme.poste === x.homme.poste).length > 1
  ? t('ecran.lieuTenu.troupe', { poste: t(`ecran.lieuTenu.lePoste.${x.homme.poste}`), profil: x.profil }) : t(`ecran.lieuTenu.lePoste.${x.homme.poste}`));
const chefDit = ({ poste, chef }: Poste) => (poste === 'milice' ? t('ecran.lieuTenu.miliceAuLieu') : chef ? chef.nom ?? t('ecran.lieuTenu.sansChef') : t(`ecran.lieuTenu.metier.${poste}`));
/** Ce que ses défenses vaudront au lieu assiégé. */
const auSiege = ({ travaux }: Lieu): CompteDuDomaine[] => (travaux && travaux.puissance !== null ? [{ id: 'siege', nom: t('ecran.lieuTenu.puissance'), valeur: avecSigne(travaux.puissance), sous: t('ecran.lieuTenu.auSiege') }] : []);

/** Ce que la garnison du lieu ne touche pas de sa solde. ADE II 27 l.42 */
const soldeDue = ({ solde }: Lieu): Ligne[] => (solde === null ? []
  : [ligne('avis/solde', solde === 'demie' ? t('ecran.lieuTenu.soldeDemie') : t('ecran.lieuTenu.soldeImpayee', { n: nombre(solde.impayee), s: pluriel(solde.impayee) }), 'alerte')]);

/** Les troupes du lieu et celles des rangs, ce qu'on en mobilise ou qu'on y laisse, et ce que la solde y gagne. */
function lesHommes(lieu: Lieu, geste: Geste): ServiceDuDomaine {
  const { postes, auLieu, enRang, mouvement: m } = lieu;
  const choisie = m?.troupe;
  const nomDeRang = (x: Troupe) => (enRang.length > 1 ? t('ecran.lieuTenu.rangsDuPoste', { poste: t(`tour.poste.${x.homme.poste}`) }) : t('ecran.lieuTenu.vosRangs'));
  const nomDe = (x: Troupe) => (x.enRang ? nomDeRang(x) : nomDeTroupe(x, auLieu));
  const debout = [...auLieu, ...(lieu.commande ? enRang : [])].map((x): FigureDuDomaine => ({
    id: x.id, nom: nomDe(x), sous: suite(nombre(x.nombre), x.enRang ? t('ecran.lieuTenu.avecVous') : chefDit(posteDe(lieu, x))), figures: foule(x.homme.id, x.nombre), tenu: x === choisie,
    mesure: x.enRang ? null : complet(posteDe(lieu, x)),
  }));
  const poste = choisie && !choisie.enRang ? posteDe(lieu, choisie) : null;
  const deLHomme = (cle: 'mobiliser' | 'laisser', pour: boolean) => (pour ? t(`ecran.lieuTenu.${cle}.${m!.hommes > 1 ? 'plusieurs' : 'un'}`, { n: nombre(m!.hommes) }) : t(`ecran.lieuTenu.${cle}`));
  const mobiliser = m && geste('mobiliser', deLHomme('mobiliser', lieu.commande && !m.troupe.enRang), m.mobiliser);
  const laisser = m && lieu.commande ? geste('rejoindre', deLHomme('laisser', m.troupe.enRang), m.laisser, m.sansRang ? t('ecran.lieuTenu.rangsVides') : undefined) : null;
  const gestes = [mobiliser, laisser].filter((b) => b !== null);
  return {
    debout,
    comptes: [
      ...(lieu.commande ? [{ id: 'rangs', nom: t('ecran.lieuTenu.vosRangs'), valeur: nombre(enRang.reduce((n, x) => n + x.nombre, 0)), sous: t('ecran.lieuTenu.avecVous') }] : []),
      { id: 'hommes', nom: t('ecran.lieuTenu.lesHommes'), valeur: nombre(postes.reduce((n, p) => n + p.hommes, 0)), sous: listeEt(postes.map((p) => t(`tour.poste.${p.poste}`))) },
      ...auSiege(lieu),
    ],
    feuille: {
      titre: choisie ? nomDe(choisie) : t('ecran.lieuTenu.lesHommes'), sous: poste ? t(`ecran.lieuTenu.metier.${poste.poste}`) : choisie ? t('ecran.lieuTenu.avecVous') : '',
      scores: poste ? [{ nom: t('ecran.lieuTenu.auPoste'), valeur: nombre(poste.hommes) }, { nom: t('ecran.lieuTenu.auxTravaux'), valeur: nombre(poste.auTravail) }, { nom: t('ecran.lieuTenu.aRemplacer'), valeur: nombre(poste.morts) }] : [],
      blocs: [...soldeDue(lieu), ...(m && lieu.commande ? [
        curseur('hommes', t(m.troupe.enRang ? 'ecran.lieuTenu.aLaisser' : 'ecran.lieuTenu.aMobiliser'), [m.hommes, 1, m.max], { type: PREPARER, args: ['hommes'] }),
        ...(m.troupe.enRang ? [] : [puce('reste', t(`ecran.lieuTenu.restent.${m.troupe.homme.poste}`), nombre(m.restent))]),
        ...(m.solde ? [puce('solde', t('ecran.lieuTenu.solde'), formatMoney(m.solde.total), t('ecran.lieuTenu.soldeDe', { n: nombre(m.hommes), prix: formatMoney(m.solde.parHomme) }))] : []),
      ] : [])],
      gestes: choisie?.enRang ? gestes.reverse() : gestes, note: lieu.commande ? t('ecran.lieuTenu.noteDesHommes') : undefined,
    },
  };
}

type Ouvrage = NonNullable<Lieu['travaux']>['ouvrages'][number];
/** Ce que vaut au lieu l'ouvrage `o` : la Puissance d'une défense, le fret ou le ravitaillement d'une récolte. */
const gainDe = ({ puissance, recolte }: Ouvrage): string => avecSigne(recolte === null ? puissance! : recolte.sorte === 'fret' ? recolte.enc : recolte.n);
/** Ce que l'ouvrage `o` rapporte, dit en une phrase. */
function effetDe({ puissance, mecontente, recolte, journees }: Ouvrage): string {
  if (recolte?.sorte === 'fret') return t('ecran.lieuTenu.effetFret', { n: nombre(journees), enc: nombre(recolte.enc), fret: recolte.nom });
  if (recolte) return t('ecran.lieuTenu.effetRavitaillement', { n: nombre(recolte.bras), ravitaillement: nombre(recolte.n) });
  return mecontente ? t('ecran.lieuTenu.effetMecontente', { puissance: String(puissance), de: formatDice(mecontente.effet.dice), jauge: mecontente.jauge }) : t('ecran.lieuTenu.effet', { puissance: String(puissance) });
}
/** Ce que demande l'ouvrage `o` : les journées qui lui restent, ou les bras d'une équipe. */
const demandeDe = ({ recolte, reste, parJour, mecontente }: Ouvrage) => (recolte?.sorte === 'ravitaillement'
  ? suite(t('ecran.lieuTenu.ravitaillement'), t('ecran.lieuTenu.parEquipe', { n: nombre(recolte.bras) }))
  : suite(recolte && recolte.nom, compte('aFaire', reste), parJour !== null && t('ecran.lieuTenu.parJour', { n: nombre(parJour) }), mecontente && t('ecran.lieuTenu.mecontente')));

/** Les travaux du lieu : ce qu'ils lui valent, celui où l'on met des hommes, quand il finit ou ce que rend l'équipe. EERC 103 l.11-41 ; Lustria 88 l.19 */
function lesTravaux(lieu: Lieu, x: NonNullable<Lieu['travaux']>, geste: Geste): ServiceDuDomaine {
  const poste = posteDe(lieu, x.troupe), auTravail = poste.auTravail + x.ecart;
  const choisi = x.ouvrages.find((o) => o.choisi)?.recolte ?? null;
  const voie = (o: Ouvrage): Bouton => ({
    ...geste(o.id, o.nom, o.affecter, o.choisi && x.ecart === 0 ? t('ecran.lieuTenu.equipeEnPlace') : undefined), presse: o.choisi, prix: gainDe(o),
    exige: o.reste <= 0 ? t('ecran.lieuTenu.fini', { n: nombre(o.journees) }) : demandeDe(o),
    detail: o.reste <= 0 ? null : effetDe(o),
  });
  const troupes = lieu.aSesOrdres.length ? lieu.aSesOrdres : [x.troupe];
  /** Les hommes de `y` restés à leur poste. */
  const restes = (y: Troupe) => (y === x.troupe ? Math.max(0, y.nombre - auTravail) : y.nombre);
  return {
    debout: [
      { id: 'chantier', nom: t('ecran.lieuTenu.auxTravaux'), sous: compte('hommes', auTravail), figures: foule(x.troupe.homme.id, auTravail), tenu: null },
      ...troupes.map((y): FigureDuDomaine => ({ id: y.id, nom: nomDeTroupe(y, troupes), sous: suite(nombre(restes(y)), t('ecran.lieuTenu.auPoste')), figures: foule(y.homme.id, y.nombre).slice(-Math.max(1, foule(y.homme.id, restes(y)).length)), tenu: troupes.length > 1 ? y.id === x.troupe.id : null })),
    ],
    comptes: [
      ...x.ouvrages.filter((o) => o.faites > 0).slice(0, 2).map((o): CompteDuDomaine => ({ id: o.id, nom: o.ouvrage, valeur: gainDe(o), mesure: { nom: t('ecran.lieuTenu.fait'), dit: t('ecran.jauge', { courant: o.faites, max: o.journees }), jauge: [o.faites, o.journees] } })),
      ...auSiege(lieu),
    ],
    feuille: {
      titre: t(x.ouvrages.some((o) => o.recolte) ? 'ecran.lieuTenu.service.travaux' : 'ecran.lieuTenu.travauxDeDefense'), sous: t('ecran.lieuTenu.uneJournee'), note: t('ecran.lieuTenu.noteDesTravaux'),
      blocs: [
        choix('voies', t('ecran.lieuTenu.leTravail'), x.ouvrages.map(voie)),
        ...(x.max > 0 ? [curseur('hommes', t(x.troupe.homme.poste === 'milice' ? 'ecran.lieuTenu.habitantsAuTravail' : 'ecran.lieuTenu.auTravail'), [x.hommes, 0, x.max], { type: PREPARER, args: ['hommes'] })] : []),
        ...(x.jours === null ? [] : [puce('fin', choisi?.sorte === 'fret' ? t('ecran.lieuTenu.fretDans', { enc: nombre(choisi.enc), fret: choisi.nom }) : t('ecran.lieuTenu.finiDans'), compte('jours', x.jours), compte('hommes', x.equipe))]),
        ...(choisi?.sorte === 'ravitaillement' ? [puce('ravitaillement', t('ecran.lieuTenu.ravitaillement'), avecSigne(Math.floor(x.equipe / choisi.bras) * choisi.n), compte('hommes', x.equipe))] : []),
      ],
    },
  };
}

type Constructions = NonNullable<Lieu['constructions']>;
type Construction = Constructions['debout'][number];
const argent = (sous: number) => formatMoney(fromBrass(Math.abs(sous)));

/** Ce que la construction `c` fait au lieu. */
const faitAuLieu = (c: Construction): string => suite(
  c.clos && t('ecran.lieuTenu.ferme'), c.puissance > 0 && t('ecran.lieuTenu.renforce', { puissance: avecSigne(c.puissance) }),
  c.hommes && t('ecran.lieuTenu.enrole', { n: nombre(c.hommes.count), poste: t(`ecran.lieuTenu.poste.${c.hommes.poste}`) }),
  c.revenu !== 0 && t(c.revenu > 0 ? 'ecran.lieuTenu.rapporte' : 'ecran.lieuTenu.coute', { prix: argent(c.revenu) }),
  c.humeur && t('ecran.lieuTenu.plait', { jauge: c.humeur.jauge, effet: formatEffetSigne(c.humeur.effet) }),
  c.vivres > 0 && t('ecran.lieuTenu.stocke', { n: nombre(c.vivres) }), c.produit && t('ecran.lieuTenu.produit', { nom: c.produit }),
);

/** Les carrières de ceux qu'une page montre à l'œuvre pour ce que règle une affaire de ville, `touche`. */
export const figurantsDe = (touche: 'guet' | 'rues' | 'construit', cat: Catalogue): readonly string[] =>
  collectionDuCatalogue('affairesDeVille', cat).find((a) => a.figurants && a.issues.some((i) => i.effects?.[touche] !== undefined))?.figurants ?? [];

/** Le chantier `c` d'un lieu, à ce qu'il en reste. */
export const chantierDebout = (c: { nom: string; faits: number; jours: number } | null, cat: Catalogue): FigureDuDomaine => ({
  id: 'chantier', nom: t('ecran.lieuTenu.leChantier'), sous: c?.nom ?? t('ecran.lieuTenu.sansChantier'), figures: c ? figurantsDe('construit', cat).map((x, k) => figurant('carriere', x, k)) : [], tenu: null,
  mesure: c && { nom: t('ecran.lieuTenu.finiDans'), dit: compte('jours', c.jours - c.faits), jauge: [c.faits, c.jours] },
});

/** Ce que l'on bâtit, par ce qu'il sert. */
const FAMILLES = ['bourse', 'defense', 'habitants'] as const;
/** Le chantier du lieu et ce qu'on y a bâti ; à qui le tient, ce qu'il peut y bâtir, par ce qu'il y sert. MyEdO/game#6075 */
function lesConstructions(lieu: Lieu, { chantier, debout, offres }: Constructions, { choisi, voie }: TenueAuCommerce, geste: Geste, cat: Catalogue): ServiceDuDomaine {
  const somme = (cle: 'revenu' | 'vivres' | 'puissance') => debout.reduce((n, c) => n + c[cle], 0);
  const [revenu, vivres, puissance] = [somme('revenu'), somme('vivres'), somme('puissance')];
  const familles = FAMILLES.map((sert) => ({ sert, siennes: (offres ?? []).filter((o) => o.sert === sert) })).filter((f) => f.siennes.length > 0);
  const vue = familles.find((f) => choisi === `sert/${f.sert}`) ?? familles[0];
  const prise = vue?.siennes.find((o) => o.id === voie && o.refus === null) ?? vue?.siennes.find((o) => o.refus === null);
  return {
    debout: [chantierDebout(chantier, cat), ...lieu.humeurs.slice(0, 1).map((h) => habitants(h, cat))],
    comptes: [
      { id: 'debout', nom: t('ecran.lieuTenu.debout'), valeur: nombre(debout.length), sous: debout.map((c) => c.nom).join(', ') },
      ...(revenu ? [{ id: 'revenu', nom: t('ecran.lieuTenu.revenuDesConstructions'), valeur: avecSigne(revenu, argent) }] : []),
      ...(vivres ? [{ id: 'vivres', nom: t('ecran.lieuTenu.vivresAuSiege'), valeur: compte('jours', vivres) }] : []),
      ...(puissance ? [{ id: 'puissance', nom: t('ecran.lieuTenu.puissance'), valeur: avecSigne(puissance), sous: t('ecran.lieuTenu.auSiege') }] : []),
    ],
    feuille: {
      titre: t('ecran.lieuTenu.service.constructions'), sous: offres ? t('ecran.lieuTenu.unChantier') : compte('nBaties', debout.length),
      sujets: familles.map(({ sert }) => ({ id: `sert/${sert}`, nom: t(`ecran.lieuTenu.sert.${sert}`), tenu: sert === vue!.sert })),
      blocs: vue ? [choix('voies', t('ecran.lieuTenu.aBatir'), vue.siennes.map((o): Bouton => {
        const effets = suite(compte('jours', o.jours), faitAuLieu(o));
        return { ...geste(o.id, o.nom, o), page: entite(o.id, o.nom, []), presse: o === prise, exige: effets, prix: argent(o.prix) };
      }))] : debout.map((c) => ligne(`bati/${c.id}`, suite(c.nom, faitAuLieu(c)))),
      gestes: prise ? [geste('batir', t('ecran.lieuTenu.batir', { nom: prise.nom }), prise)] : [], note: offres ? t('ecran.lieuTenu.noteDesConstructions') : undefined,
    },
  };
}

type Commandement = NonNullable<Lieu['commandement']>;
type Chef = Commandement['vu'];
type Vie = NonNullable<Chef['vie']>;
const COMMANDER = { skill: { id: 'commandement' } } as const;

/** Ce que commande le chef `c` : son poste, ou sa compagnie. */
const commandementDe = ({ poste, compagnie }: Chef): string => (poste ? t(`ecran.lieuTenu.poste.${poste}`) : compagnie!);
/** Ce que le groupe fait du chef de vie `v`. */
function gestesEnvers({ caractere, parler, present, appel, debaucher, promouvoir, relever }: Vie, cat: Catalogue): Voie[] {
  const partiront = relever?.partiraient ?? 0;
  return [
    {
      id: 'parler', nom: t('ecran.lieuTenu.parler'), geste: parler, prix: parler.chance === null ? '' : t('ecran.lieuTenu.chance', { n: parler.chance }),
      exige: parler.test === null || parler.difficulte === null ? '' : t('ecran.lieuTenu.parlerExige', { test: parler.test, difficulte: libelleDeDifficulte(parler.difficulte, coeurDeLaPartie(cat)) }), aide: t('ecran.lieuTenu.parlerAide'),
    },
    { id: 'present', nom: t('ecran.lieuTenu.present'), geste: present, exige: t(caractere === 'interet' ? 'ecran.lieuTenu.presentDouble' : 'ecran.lieuTenu.presentExige'), prix: formatMoney(present.prix), aide: t('ecran.lieuTenu.presentAide') },
    ...(appel ? [{
      id: 'appel', nom: t('ecran.lieuTenu.appel'), geste: appel, aide: t('ecran.lieuTenu.appelAide'), prix: appel.refus ? '' : compte('hommes', appel.hommes),
    }] : []),
    ...(debaucher ? [{ id: 'debaucher', nom: t('ecran.lieuTenu.debaucher'), geste: debaucher, prix: formatMoney(debaucher.prix), aide: t('ecran.lieuTenu.debaucherAide') }] : []),
    ...(promouvoir ? [{
      id: 'promouvoir', nom: t('ecran.lieuTenu.promouvoir'), geste: promouvoir, aide: t('ecran.lieuTenu.promouvoirAide'),
      prix: promouvoir.vers ? t(`ecran.lieuTenu.poste.${promouvoir.vers}`) : '',
    }] : []),
    ...(relever ? [{
      id: 'relever', nom: t('ecran.lieuTenu.relever'), geste: relever, grave: true as const, exige: t(partiront ? 'ecran.lieuTenu.releverAffront' : 'ecran.lieuTenu.releverAuRang'),
      prix: partiront ? t(partiront > 1 ? 'ecran.lieuTenu.partiraient' : 'ecran.lieuTenu.partirait', { n: nombre(partiront) }) : '', aide: t('ecran.lieuTenu.releverAide'),
    }] : []),
  ];
}

/** Celui que l'on montre du chef `chef` : lui-même où la partie le tient, sinon un figurant de sa créature ; personne à un poste vacant. */
const enPied = (etat: Partie, { chef: { heros, profil, nom }, id }: Chef): string[] => (nom === null ? []
  : heros !== undefined && combattantDeLEcran(etat, heros) ? [heros] : profil === undefined ? [] : [figurant('creature', profil, id)]);

/** Les héros qui peuvent prendre le poste vacant, à leur Commandement : `candidats`, le meilleur d'abord. */
const quiPrend = (etat: Partie, candidats: Commandement['prendre'], cat: Catalogue): Voie[] => candidats.map((p) => {
  const heros = combattantDeLEcran(etat, p.id);
  return { id: `prendre/${p.id}`, nom: t('ecran.lieuTenu.prendre', { nom: p.nom }), geste: p, exige: testSkillLabel(COMMANDER), prix: heros ? String(testValue(heros, COMMANDER, undefined, cat)) : '' };
});

/** Les chefs du lieu : celui que l'on regarde et ce que le groupe en fait, ou le poste vacant ou tenu par un des siens, qui se prend et se quitte. */
function lesChefs(etat: Partie, { chefs, vu, prendre, quitter }: Commandement, geste: Geste, cat: Catalogue): ServiceDuDomaine {
  const nom = ({ nom: n, mort, jours }: Chef['chef']) => n ?? t(`ecran.lieuTenu.${mort ? 'mort' : 'parti'}${jours ? '' : '.0'}`, { n: jours, s: pluriel(jours) });
  const { vie, poste } = vu;
  const note = !vie ? 'noteDesChefs' : vie.debaucher?.refus === null ? 'noteDebaucher' : vie.appel?.refus === null ? 'noteAppel' : 'noteLoyaute';
  return {
    debout: chefs.map((c): FigureDuDomaine => ({
      id: `chef/${c.id}`, nom: nom(c.chef), sous: suite(commandementDe(c), c.chef.nom === null && t('ecran.lieuTenu.vacant')), figures: enPied(etat, c), tenu: c === vu,
      mesure: c.vie ? { nom: t('ecran.lieuTenu.loyaute'), dit: c.vie.loyaute.palier.label, jauge: [c.vie.loyaute.score, 100] } : null,
    })),
    feuille: {
      titre: nom(vu.chef), sous: suite(commandementDe(vu), vie?.caractere && t(`ecran.lieuTenu.sert.${vie.caractere}`)), note: t(`ecran.lieuTenu.${note}`),
      scores: [...(poste ? [{ nom: t('ecran.lieuTenu.service.hommes'), valeur: nombre(vu.hommes) }] : []), ...(vie ? [{ nom: t('ecran.lieuTenu.loyaute'), valeur: String(vie.loyaute.score) }, { nom: t('ecran.lieuTenu.estime'), valeur: String(vie.estime.score) }] : [])],
      blocs: vie ? [
        ...(vie.souvenirs.length ? [entite('memoire', t('ecran.lieuTenu.dernieresSemaines'), vie.souvenirs.map((x, i) => puce(`souvenir/${i}`, x.nom, avecSigne(x.effet))))] : []),
        voiesDuNoyau(t('ecran.lieuTenu.ceChef'), gestesEnvers(vie, cat), cat),
      ] : prendre.length ? [voiesDuNoyau(t('ecran.lieuTenu.quiPrend'), quiPrend(etat, prendre, cat), cat)] : [],
      aCote: vie || !quitter ? [] : [geste('quitter', t('ecran.lieuTenu.quitterUnPoste'), quitter)],
    },
  };
}

/** Les habitants d'un lieu, debout, à leur humeur `h`. */
export const habitants = (h: { id: string; nom: string; score: number; max: number; palier: string | null }, cat: Catalogue): FigureDuDomaine => ({
  id: `humeur/${h.id}`, nom: t('ecran.lieuTenu.service.habitants'), sous: h.palier ?? '', figures: (entreeDe('jauges', h.id, cat)?.figurants ?? []).map((c) => figurant('carriere', c)), tenu: null,
  mesure: { nom: h.nom, dit: t('ecran.jauge', { courant: h.score, max: h.max }), jauge: [h.score, h.max] },
});

/** L'humeur des habitants, ce que la semaine lui fait, qui refusera de servir, et l'indemnité. EERC 108 l.5-39 */
function lesHabitants(lieu: Lieu, geste: Geste, cat: Catalogue): ServiceDuDomaine {
  const dit = ({ seuil, postes, atteint }: Lieu['humeurs'][number]['seuils'][number]) => {
    const noms = listeEt(postes.map((p) => t(`tour.poste.${p}`))), cle = postes.length > 1 ? 'efusent' : 'efuse';
    return ligne(`avis/${postes.join('-')}`, atteint ? t(`ecran.lieuTenu.r${cle}`, { postes: enTete(noms) }) : t(`ecran.lieuTenu.sousR${cle}`, { seuil, postes: noms }), 'alerte');
  };
  const seuils = lieu.humeurs.flatMap((h) => { const prochain = h.seuils.find((x) => !x.atteint); return [...h.seuils.filter((x) => x.atteint), ...(prochain ? [prochain] : [])]; });
  const [premiere] = lieu.humeurs;
  return {
    debout: [...lieu.humeurs.map((h) => habitants(h, cat)), ...lieu.auLieu.filter((x) => x.homme.poste === 'guet').map((x): FigureDuDomaine => ({
      id: x.id, nom: nomDeTroupe(x, lieu.auLieu), sous: suite(nombre(x.nombre), chefDit(posteDe(lieu, x))), figures: foule(x.homme.id, x.nombre), tenu: null, mesure: complet(posteDe(lieu, x)),
    }))],
    feuille: {
      titre: premiere?.nom ?? t('ecran.lieuTenu.service.habitants'), sous: t('ecran.lieuTenu.cetteSemaine'),
      blocs: [
        ...lieu.humeurs.flatMap((h) => [...h.facteurs.map((f) => puce(f.id, f.nom, formatEffetSigne(f.effet))), ...(h.indemnite ? [puce(h.indemnite.id, t('ecran.lieuTenu.siIndemnises'), formatEffetSigne(h.indemnite.effet))] : [])]),
        ...seuils.map(dit),
      ],
      gestes: [geste('indemniser', t('ecran.lieuTenu.indemniser', { prix: formatMoney(lieu.indemniser.prix) }), lieu.indemniser)],
    },
  };
}
