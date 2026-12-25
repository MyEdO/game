/**
 * LE LIEU À TENIR EN ZONES (MyEdO/game#7672) : les hommes, les travaux de défense, les chefs et les habitants du lieu où se tient le
 * groupe, aux zones que le gabarit `commerce` du kit dessine, à la page de leurs services. Ce que le joueur y prépare est tenu par
 * sa page (`TenueAuCommerce`) et jugé par le noyau (`lieuTenuEnVue`). Lecteur PUR.
 */
import {
  catalogueDu,
  formatDice,
  formatMoney,
  humanizeRefus,
  libelleDeDifficulte,
  coeurDeLaPartie,
  lieuTenuEnVue,
  type Catalogue,
  type IconId,
  type Jeu,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { enTete, listeEt, pluriel, t } from '../i18n';
import { avecIcone, curseur, page, PREPARER, voiesDuNoyau, type TenueAuCommerce, type Voie } from './commerce';
import type { ZonesDeLEcran } from './ecran';
import { bouton, boutonDuNoyau, choix, entite, jauge, ligne, puce, type Bouton, type Element, type Entite } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Lieu = NonNullable<ReturnType<typeof lieuTenuEnVue>>;
type Poste = Lieu['postes'][number];
type Fermable = Lieu['indemniser'];
type Effet = Lieu['humeurs'][number]['facteurs'][number]['effet'];
type Service = Pick<Entite, 'elements' | 'page'>;

/** Les services du lieu à tenir, leur dessin. */
const SERVICES = { hommes: 'objet/bouclier', travaux: 'objet/marteau', chefs: 'objet/couronne', habitants: 'scenario/village' } as const satisfies Record<string, IconId>;
const DESSINS_DES_POSTES: Record<Poste['poste'], IconId> = { garnison: 'objet/bouclier', guet: 'interface/oeil', milice: 'scenario/village' };
const DESSINS_DES_TRAVAUX: Partial<Record<string, IconId>> = { 'condamner-les-portes': 'interface/verrou', 'raser-les-faubourgs': 'objet/marteau', 'remplir-les-douves': 'meteo/pluie' };

/** Le verbe qui referme le lieu tenu et rend l'écran du lieu, que la page joue elle-même. */
const QUITTER = 'quitterLeLieuTenu';
/** `jeu` referme-t-il le lieu tenu. */
export const quitteLeLieuTenu = (jeu: object): boolean => 'type' in jeu && jeu.type === QUITTER;

const nombre = (n: number) => n.toLocaleString('fr');
const compte = (cle: 'hommes' | 'jours' | 'compte' | 'aFaire', n: number) => t(`ecran.lieuTenu.${cle}`, { n: nombre(n), s: pluriel(n) });
const effet = ({ sign, dice }: Effet) => `${sign < 0 ? '−' : '+'}${formatDice(dice)}`;
/** Le nom d'une faction en tête d'une fiche, sans son article. */
export const sansArticle = (nom: string) => enTete(nom.replace(/^(?:L['’]|Les? |La )/u, ''));

/** Les hommes du poste `p` dans la scène ; `ecart` : ceux qui iraient aux travaux. */
function postee(p: Poste, ecart = 0): Entite {
  const mesures = p.complet === null
    ? [puce('poste', t('ecran.lieuTenu.auPoste'), nombre(p.hommes - ecart)), puce('travaux', t('ecran.lieuTenu.auxTravaux'), nombre(p.auTravail + ecart)), puce('manquants', t('ecran.lieuTenu.aRemplacer'), nombre(p.morts))]
    : [jauge('presence', t('ecran.lieuTenu.auComplet'), [p.hommes - ecart, p.complet])];
  return avecIcone(entite(p.poste, t(`ecran.lieuTenu.lePoste.${p.poste}`), [ligne('sous', t(`ecran.lieuTenu.metier.${p.poste}`)), ...mesures]), DESSINS_DES_POSTES[p.poste]);
}
/** Les hommes du lieu à la scène : ses soldats et son Guet, sa milice sans eux. */
const enScene = ({ postes }: Lieu): Entite[] => {
  const veillent = postes.filter((p) => p.poste !== 'milice');
  return (veillent.length ? veillent : postes).map((p) => postee(p));
};

const chefDit = ({ poste, chef }: Poste) => (poste === 'milice' ? t('ecran.lieuTenu.miliceAuLieu') : chef ? chef.nom ?? t('ecran.lieuTenu.sansChef') : t(`ecran.lieuTenu.metier.${poste}`));

/** Le genre du lieu, clos ou ouvert, et sa région. */
export const sousDuLieu = ({ clos, taille, region }: Pick<Lieu, 'clos' | 'taille' | 'region'>): string => [
  clos ? t(taille === null ? 'ecran.lieuTenu.clos' : `ecran.lieuTenu.clos.${taille as 1 | 2 | 3 | 4}`) : taille === null ? null : t(`ecran.lieuTenu.taille.${taille as 1 | 2 | 3 | 4}`), region,
].filter((x) => x !== null).join(t('ecran.separateur'));
/** Le retour d'une page du lieu à son écran, que la page joue elle-même. */
export const quitterLeLieu = (libelle: string): Bouton => bouton(NOM_DE_VERBE.fenetreFermer, libelle, { type: QUITTER, args: [] });

export function zonesDuLieuTenu(etat: Partie, tenue: TenueAuCommerce): Partial<ZonesDeLEcran> | null {
  const { choisi, voie, hommes: combien } = tenue;
  const lieu = lieuTenuEnVue(etat, { troupe: choisi, hommes: combien, travail: voie, chef: choisi?.startsWith('chef/') ? choisi.slice('chef/'.length) : undefined });
  if (!lieu) return null;
  const cat = catalogueDu(etat);
  /** Le geste `g` en bouton, ce qui le ferme dit au nom du groupe. */
  const geste = (id: string, libelle: string, g: Fermable | { geste: Fermable['geste']; refus: Fermable['refus'] }, refus?: string): Bouton =>
    ({ ...boutonDuNoyau(id, { ...g, libelle }, cat), refus: g.refus && (g.refus.motif === 'lieuNonCommande' ? t('ecran.lieuTenu.nonCommande') : refus ?? humanizeRefus(g.refus, cat)) });
  const contenu: Partial<Record<keyof typeof SERVICES, Service>> = {
    hommes: lesHommes(lieu, geste), ...(lieu.travaux ? { travaux: lesTravaux(lieu, lieu.travaux, geste) } : {}),
    ...(lieu.commandement ? { chefs: lesChefs(lieu, lieu.commandement, geste, cat) } : {}), habitants: lesHabitants(lieu, geste),
  };
  const { commandes } = lieu;
  const pied = commandes.length ? t('ecran.lieuTenu.commande', { postes: listeEt(commandes.map((p) => t(`tour.poste.${p}`))), lieu: lieu.nom })
    : lieu.enPropre ? t('ecran.lieuTenu.tient', { lieu: lieu.nom })
      : lieu.tenant ? t(/^Les /.test(lieu.tenant) ? 'ecran.lieuTenu.tenus' : 'ecran.lieuTenu.tenu', { tenant: lieu.tenant }) : t('ecran.lieuTenu.sansTenant');
  const siens = lieu.postes.flatMap(({ poste, chef }) => (chef?.heros !== undefined && commandes.includes(poste) ? [avecIcone(puce(chef.heros, t('ecran.lieuTenu.chef', { poste: t(`tour.poste.${poste}`) }), null), 'objet/couronne')] : []));
  return {
    'exploration.lieu': [avecIcone(entite('lieu', lieu.nom, [
      ligne('sous', sousDuLieu(lieu)), ligne('services', t('ecran.lieuTenu.tenir')), ligne('pied', pied), ...siens,
    ]), 'scenario/siege')],
    'commerce.services': (Object.keys(SERVICES) as (keyof typeof SERVICES)[]).flatMap((id) => (contenu[id] ? [avecIcone({ ...entite(id, t(`ecran.lieuTenu.service.${id}`), []), ...contenu[id] }, SERVICES[id])] : [])),
    'commerce.rumeur': [], 'commerce.main': [], 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [],
    'fenetre.gestes': [quitterLeLieu(t('ecran.lieuTenu.quitter'))],
  };
}

type Geste = (id: string, libelle: string, g: Pick<Fermable, 'geste' | 'refus'>, refus?: string) => Bouton;

/** Les troupes du lieu et celles des rangs, ce qu'on en mobilise ou qu'on y laisse, et ce que la solde y gagne. */
function lesHommes(lieu: Lieu, geste: Geste): Service {
  const { postes, auLieu, enRang, mouvement: m } = lieu;
  const somme = (cle: 'hommes' | 'auTravail') => postes.reduce((n, p) => n + p[cle], 0);
  const nomDe = ({ homme: { poste }, profil }: Lieu['auLieu'][number]) => (auLieu.filter((x) => x.homme.poste === poste).length > 1 ? t('ecran.lieuTenu.troupe', { poste: t(`ecran.lieuTenu.poste.${poste}`), profil }) : t(`ecran.lieuTenu.poste.${poste}`));
  const rang = (id: string, nom: string, sous: string, n: number) => entite(id, nom, [ligne('sous', sous), puce('nombre', t('ecran.lieuTenu.auPoste'), nombre(n))]);
  const auPoste = auLieu.map((x) => rang(x.id, nomDe(x), chefDit(postes.find((p) => p.poste === x.homme.poste)!), x.nombre));
  if (!lieu.commande) {
    return { elements: enScene(lieu), page: page(lieu.nom, t('ecran.lieuTenu.lesHommes'), lieu.tenant ? sansArticle(lieu.tenant) : t('ecran.lieuTenu.sansTenant'), [
      ...auPoste, ...(m ? [geste('mobiliser', t('ecran.lieuTenu.mobiliser'), m.mobiliser)] : []),
    ]) };
  }
  const rangs = enRang.length ? enRang.map((x) => rang(x.id, enRang.length > 1 ? t('ecran.lieuTenu.rangsDuPoste', { poste: t(`tour.poste.${x.homme.poste}`) }) : t('ecran.lieuTenu.vosRangs'), t('ecran.lieuTenu.avecVous'), x.nombre))
    : [rang('rangs', t('ecran.lieuTenu.vosRangs'), t('ecran.lieuTenu.avecVous'), 0)];
  const auTravail = somme('auTravail');
  const sous = [compte('compte', somme('hommes')), ...(auTravail ? [t('ecran.lieuTenu.compteAuxTravaux', { n: nombre(auTravail) })] : [])].join(t('ecran.separateur'));
  const gestes = m ? [geste('mobiliser', t('ecran.lieuTenu.mobiliser'), m.mobiliser), geste('rejoindre', t('ecran.lieuTenu.laisser'), m.laisser, m.sansRang ? t('ecran.lieuTenu.rangsVides') : undefined)] : [];
  return { elements: enScene(lieu), page: page(lieu.nom, t('ecran.lieuTenu.lesHommes'), sous, [
    ...auPoste, ...rangs,
    ...(m ? [
      curseur('hommes', t(m.troupe.enRang ? 'ecran.lieuTenu.aLaisser' : 'ecran.lieuTenu.aMobiliser'), [m.hommes, 1, m.max], { type: PREPARER, args: ['hommes'] }),
      ...(m.troupe.enRang ? [] : [puce('reste', t(`ecran.lieuTenu.restent.${m.troupe.homme.poste}`), nombre(m.restent))]),
      ...(m.solde ? [puce('solde', t('ecran.lieuTenu.solde'), formatMoney(m.solde.total), t('ecran.lieuTenu.soldeDe', { n: nombre(m.hommes), prix: formatMoney(m.solde.parHomme) }))] : []),
    ] : []),
    ...(m?.troupe.enRang ? gestes.reverse() : gestes),
  ], t('ecran.lieuTenu.noteDesHommes')) };
}

/** Les travaux de défense d'un lieu clos : ce qu'ils lui valent, celui où l'on met des hommes, quand il finit. EERC 103 l.11-41 */
function lesTravaux(lieu: Lieu, x: NonNullable<Lieu['travaux']>, geste: Geste): Service {
  const poste = lieu.postes.find((p) => p.poste === x.troupe.homme.poste)!;
  const entames = x.ouvrages.filter((o) => o.faites > 0 && o.reste > 0);
  const voie = (o: typeof x.ouvrages[number]): Bouton => {
    const puissance = avecSigne(o.puissance);
    return {
      ...geste(o.id, o.nom, o.affecter, o.choisi && x.ecart === 0 ? t('ecran.lieuTenu.equipeEnPlace') : undefined), presse: o.choisi, dessin: DESSINS_DES_TRAVAUX[o.id] ?? SERVICES.travaux, prix: puissance,
      exige: o.reste <= 0 ? t('ecran.lieuTenu.fini', { n: nombre(o.journees) })
        : [compte('aFaire', o.reste), ...(o.parJour === null ? [] : [t('ecran.lieuTenu.parJour', { n: nombre(o.parJour) })]), ...(o.mecontente ? [t('ecran.lieuTenu.mecontente')] : [])].join(t('ecran.separateur')),
      detail: o.reste <= 0 ? null : o.mecontente ? t('ecran.lieuTenu.effetMecontente', { puissance: String(o.puissance), de: formatDice(o.mecontente.effet.dice), jauge: o.mecontente.jauge }) : t('ecran.lieuTenu.effet', { puissance: String(o.puissance) }),
    };
  };
  const troupes = lieu.aSesOrdres.length > 1 ? lieu.aSesOrdres : [];
  return {
    elements: [
      avecIcone(entite('chantiers', t('ecran.lieuTenu.lesDefenses'), [ligne('sous', t('ecran.lieuTenu.auSiege')), puce('puissance', t('ecran.lieuTenu.puissance'), avecSigne(x.puissance)), ...entames.map((o) => jauge(o.id, o.ouvrage, [o.faites, o.journees]))]), 'scenario/siege'),
      postee(poste, x.ecart),
    ],
    page: page(lieu.nom, t('ecran.lieuTenu.service.travaux'), t('ecran.lieuTenu.uneJournee'), [
      ...troupes.map((y) => entite(y.id, t('ecran.lieuTenu.troupe', { poste: t(`ecran.lieuTenu.poste.${y.homme.poste}`), profil: y.profil }), [puce('nombre', t('ecran.lieuTenu.auPoste'), nombre(y.nombre))])),
      choix('voies', t('ecran.lieuTenu.leTravail'), x.ouvrages.map(voie)),
      ...(x.max > 0 ? [curseur('hommes', t('ecran.lieuTenu.auTravail'), [x.hommes, 0, x.max], { type: PREPARER, args: ['hommes'] })] : []),
      ...(x.jours === null ? [] : [puce('fin', t('ecran.lieuTenu.finiDans'), compte('jours', x.jours), compte('hommes', x.equipe))]),
    ], t('ecran.lieuTenu.noteDesTravaux')),
  };
}

type Commandement = NonNullable<Lieu['commandement']>;
type Chef = Commandement['vu'];
type Vie = NonNullable<Chef['vie']>;

/** Ce que commande le chef `c` : son poste, ou sa compagnie. */
const commandementDe = ({ poste, compagnie }: Chef): string => (poste ? t(`ecran.lieuTenu.poste.${poste}`) : compagnie!);
/** Le chef `c` dans la scène : pourquoi il sert, sa loyauté, son estime du groupe, et ce que ses dernières semaines lui ont fait. */
const portrait = (c: Chef, { caractere, loyaute, estime, souvenirs }: Vie): Entite[] => [
  avecIcone(entite('chef', c.chef.nom!, [
    ligne('sous', [commandementDe(c), ...(caractere ? [t(`ecran.lieuTenu.sert.${caractere}`)] : [])].join(t('ecran.separateur'))),
    jauge('loyaute', t('ecran.lieuTenu.loyaute', { palier: loyaute.palier.label.toLocaleLowerCase('fr') }), [loyaute.score, 100]), jauge('estime', t('ecran.lieuTenu.estime'), [estime.score, 100]),
  ]), SERVICES.chefs),
  ...(souvenirs.length ? [avecIcone(entite('memoire', t('ecran.lieuTenu.dernieresSemaines'), souvenirs.map((x, i) => puce(`souvenir/${i}`, x.nom, avecSigne(x.effet)))), 'journal/dialogue')] : []),
];

/** Ce que le groupe fait du chef de vie `v`. */
function gestesEnvers({ caractere, parler, present, appel, debaucher, promouvoir, relever }: Vie, cat: Catalogue): Voie[] {
  const partiront = relever?.partiraient ?? 0;
  return [
    {
      id: 'parler', nom: t('ecran.lieuTenu.parler'), dessin: 'journal/dialogue', geste: parler, prix: parler.chance === null ? '' : t('ecran.lieuTenu.chance', { n: parler.chance }),
      exige: parler.test === null || parler.difficulte === null ? '' : t('ecran.lieuTenu.parlerExige', { test: parler.test, difficulte: libelleDeDifficulte(parler.difficulte, coeurDeLaPartie(cat)) }), aide: t('ecran.lieuTenu.parlerAide'),
    },
    { id: 'present', nom: t('ecran.lieuTenu.present'), dessin: 'ressource/bourse', geste: present, exige: t(caractere === 'interet' ? 'ecran.lieuTenu.presentDouble' : 'ecran.lieuTenu.presentExige'), prix: formatMoney(present.prix), aide: t('ecran.lieuTenu.presentAide') },
    ...(appel ? [{
      id: 'appel', nom: t('ecran.lieuTenu.appel'), dessin: 'action/commander' as const, geste: appel, condition: t(appel.refus ? 'ecran.lieuTenu.appelExige' : 'ecran.lieuTenu.appelRejoint'),
      exige: t('ecran.lieuTenu.appelAide'), prix: appel.refus ? '' : compte('hommes', appel.hommes),
    }] : []),
    ...(debaucher ? [{ id: 'debaucher', nom: t('ecran.lieuTenu.debaucher'), dessin: 'journal/reddition' as const, geste: debaucher, exige: t('ecran.lieuTenu.debaucherExige'), prix: formatMoney(debaucher.prix), aide: t('ecran.lieuTenu.debaucherAide') }] : []),
    ...(promouvoir ? [{
      id: 'promouvoir', nom: t('ecran.lieuTenu.promouvoir'), dessin: 'objet/couronne' as const, geste: promouvoir, condition: t('ecran.lieuTenu.promouvoirExige'), exige: t('ecran.lieuTenu.promouvoirAide'),
      prix: promouvoir.vers ? t(`ecran.lieuTenu.poste.${promouvoir.vers}`) : '',
    }] : []),
    ...(relever ? [{
      id: 'relever', nom: t('ecran.lieuTenu.relever'), dessin: 'interface/verrou' as const, geste: relever, grave: true as const, exige: t(partiront ? 'ecran.lieuTenu.releverAffront' : 'ecran.lieuTenu.releverAuRang'),
      prix: partiront ? t(partiront > 1 ? 'ecran.lieuTenu.partiraient' : 'ecran.lieuTenu.partirait', { n: nombre(partiront) }) : '', aide: t('ecran.lieuTenu.releverAide'),
    }] : []),
  ];
}

/** Les chefs du lieu : celui que l'on regarde et ce que le groupe en fait, ou le poste vacant ou tenu par un des siens, qui se prend et se quitte. */
function lesChefs(lieu: Lieu, { chefs, vu, prendre, quitter }: Commandement, geste: Geste, cat: Catalogue): Service {
  const nom = ({ nom: n, mort, jours }: Chef['chef']) => n ?? t(`ecran.lieuTenu.${mort ? 'mort' : 'parti'}${jours ? '' : '.0'}`, { n: jours, s: pluriel(jours) });
  const { vie, poste } = vu;
  const note = !vie ? 'noteDesChefs' : vie.debaucher?.refus === null ? 'noteDebaucher' : vie.appel?.refus === null ? 'noteAppel' : 'noteLoyaute';
  return { elements: vie ? portrait(vu, vie) : enScene(lieu), page: page(lieu.nom, t('ecran.lieuTenu.leCommandement'), t(chefs.some((c) => c.compagnie) ? 'ecran.lieuTenu.chefsPresents' : 'ecran.lieuTenu.unChef'), [
    ...chefs.map((c) => entite(`chef/${c.id}`, commandementDe(c), [ligne('sous', nom(c.chef)), puce('prix', '', c.vie ? c.vie.loyaute.palier.label : t(c.chef.nom === null ? 'ecran.lieuTenu.vacant' : 'ecran.lieuTenu.enPoste'))])),
    ...(vie ? [voiesDuNoyau(t('ecran.lieuTenu.ceChef'), gestesEnvers(vie, cat), cat)] : [
      ...(poste ? [puce('effet', t('ecran.lieuTenu.chefCommande', { duPoste: t(`ecran.lieuTenu.duPoste.${poste}`) }), compte('hommes', vu.hommes))] : []),
      ...(prendre ? [geste('prendre', t('ecran.lieuTenu.prendre', { nom: prendre.nom }), prendre)] : []),
      ...(quitter ? [geste('quitter', t('ecran.lieuTenu.quitterUnPoste'), quitter)] : []),
    ]),
  ], t(`ecran.lieuTenu.${note}`)) };
}

/** L'humeur des habitants, ce que la semaine lui fait, qui refusera de servir, et l'indemnité. EERC 108 l.5-39 */
function lesHabitants(lieu: Lieu, geste: Geste): Service {
  const guet = lieu.postes.filter((p) => p.poste === 'guet').map((p) => postee(p));
  const dire = ({ seuil, postes, atteint }: Lieu['humeurs'][number]['seuils'][number]) => {
    const noms = listeEt(postes.map((p) => t(`tour.poste.${p}`))), cle = postes.length > 1 ? 'efusent' : 'efuse';
    return ligne(`avis/${postes.join('-')}`, atteint ? t(`ecran.lieuTenu.r${cle}`, { postes: enTete(noms) }) : t(`ecran.lieuTenu.sousR${cle}`, { seuil, postes: noms }), 'alerte');
  };
  const seuils = lieu.humeurs.flatMap((h) => { const prochain = h.seuils.find((x) => !x.atteint); return [...h.seuils.filter((x) => x.atteint), ...(prochain ? [prochain] : [])]; });
  const [premiere] = lieu.humeurs;
  return {
    elements: [
      ...lieu.humeurs.map((h) => avecIcone(entite(`humeur/${h.id}`, t('ecran.lieuTenu.humeur'), [ligne('sous', h.palier ?? ''), jauge(h.id, h.nom, [h.score, h.max])]), SERVICES.habitants)), ...guet,
    ],
    page: page(lieu.nom, t('ecran.lieuTenu.service.habitants'), t('ecran.lieuTenu.cetteSemaine'), [
      ...lieu.humeurs.flatMap((h): Element[] => [...h.facteurs.map((f) => puce(f.id, f.nom, effet(f.effet))), ...(h.indemnite ? [puce(h.indemnite.id, t('ecran.lieuTenu.siIndemnises'), effet(h.indemnite.effet))] : [])]),
      ...seuils.map(dire),
      geste('indemniser', t('ecran.lieuTenu.indemniser', { prix: formatMoney(lieu.indemniser.prix) }), lieu.indemniser),
    ], premiere && t('ecran.lieuTenu.noteDesHabitants', { jauge: premiere.nom })),
  };
}
