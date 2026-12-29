/**
 * GOUVERNER UNE VILLE EN ZONES (MyEdO/game#7769) : au conseil du lieu où le groupe se tient, ses affaires, ses voix, ses charges et la
 * ville, aux zones que le gabarit `commerce` du kit dessine. Ce que le joueur regarde avant de le jouer est tenu par sa page
 * (`TenueAuCommerce`) et chiffré par le noyau (`villeEnVue`). Lecteur PUR.
 */
import {
  catalogueDu,
  formatEffetSigne,
  formatMoney,
  fromBrass,
  humanizeRefus,
  libelleDuStatut,
  villeEnVue,
  type Catalogue,
  type GesteFermable,
  type IconId,
  type Jeu,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { dire, pluriel, t } from '../i18n';
import { avecIcone, page, type TenueAuCommerce } from './commerce';
import type { ZonesDeLEcran } from './ecran/zones';
import { boutonDuNoyau, choix, entite, jauge, ligne, puce, type Bouton, type Entite } from './elements';
import { quitterLeLieu, sousDuLieu } from './lieuTenu';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Ville = NonNullable<ReturnType<typeof villeEnVue>>;
type Deliberation = NonNullable<Ville['vue']>;
type Issue = Deliberation['issues'][number];
type Voix = NonNullable<Ville['voix']>;
type Service = Pick<Entite, 'elements' | 'page'>;
type Geste = (id: string, libelle: string, g: GesteFermable) => Bouton;

/** Les services du conseil, leur dessin. */
const SERVICES = { affaires: 'fichier/document', voix: 'journal/dialogue', charges: 'objet/couronne', ville: 'scenario/village' } as const satisfies Record<string, IconId>;
/** Le dessin d'une règle de la ville, par ce qu'elle touche. */
const DESSINS_DES_REGLES = { impot: 'ressource/bourse', guet: 'interface/oeil', portes: 'interface/verrou', rues: 'objet/marteau', construit: 'scenario/siege' } as const satisfies Record<string, IconId>;
const DESSINS_DES_FACONS = { charme: 'journal/dialogue', intimidation: 'melee/poing', subornation: 'scenario/tresor', mensonge: 'objet/masque', discours: 'action/commander' } as const satisfies Record<Voix['peser'][number]['facon'] | 'discours', IconId>;

const enSuite = (dits: readonly (string | false | null)[]) => dits.filter(Boolean).join(t('ecran.separateur'));
const voixDites = (n: number) => t('ecran.gouverner.nVoix', { n });
const enJours = (n: number) => (n ? t('ecran.gouverner.jours', { n, s: pluriel(n) }) : t('ecran.gouverner.ceTour'));
const argent = (sous: number) => formatMoney(fromBrass(Math.abs(Math.round(sous))));

/** Ce que l'issue `i` coûte et fait à la ville. */
function effets({ cout, effets: e, sinon, oppose }: Issue): string {
  const dits = [
    cout ? t('ecran.gouverner.coute', { prix: argent(cout) }) : null,
    e?.humeur ? t('ecran.gouverner.humeur', { jauge: e.humeur.jauge, effet: formatEffetSigne(e.humeur.effet) }) : null,
    e?.impot ? t(`ecran.gouverner.impot.${e.impot}`) : null,
    e?.guet ? t('ecran.gouverner.guet', { n: avecSigne(e.guet) }) : null,
    e?.corvee ? t('ecran.gouverner.corvee') : null,
    e?.portes ? t(e.portes.fouille ? 'ecran.gouverner.fouille' : 'ecran.gouverner.passage') : null,
    e?.rues ? t(`ecran.gouverner.rues.${e.rues}`) : null,
    e?.construit ? t('ecran.gouverner.construit', { nom: e.construit.nom, n: e.construit.jours }) : null,
  ];
  return enSuite([...(dits.some((x) => x !== null) ? dits : [t(sinon ? 'ecran.gouverner.sinon' : 'ecran.gouverner.sansEffet')]), oppose && t('ecran.gouverner.oppose', { nom: oppose })]);
}

/** Les issues `issues`, dont `choisie`, que la page fait choisir ; le geste qui la décide est au pied. */
const aChoisir = (geste: (i: Issue) => Bouton, libelle: string, issues: readonly Issue[], choisie: Issue, dessin: (i: Issue) => NonNullable<Bouton['dessin']>, prix: (i: Issue) => string) =>
  choix('voies', libelle, issues.map((i): Bouton => ({
    ...geste(i), refus: null, page: entite(i.id, i.nom, []), presse: i === choisie, dessin: dessin(i), exige: effets(i), detail: effets(i), prix: prix(i),
  })));

/** Une voix du conseil dans la salle : ce qu'elle est, vers quoi elle penche. */
const conseiller = (x: Voix['tous'][number]): Entite => avecIcone(entite(x.id, x.nom, [
  ligne('sous', x.corps ?? ''), puce('penche', t('ecran.gouverner.penche'), x.penche ?? t('ecran.gouverner.indecis')),
  puce('attitude', t('ecran.gouverner.enversVous'), t(x.hostile ? 'ecran.gouverner.hostile' : x.lassitude ? 'ecran.gouverner.lasse' : 'ecran.gouverner.neutre')),
  ...(x.integrite ? [puce('integrite', t('ecran.gouverner.enversLArgent'), x.integrite)] : []),
]), 'journal/dialogue');
/** Les deux voix qu'il reste à gagner à l'issue regardée, des plus lourdes aux plus légères. */
const aGagner = ({ tous }: Voix): Entite[] => {
  const restent = [...tous].filter((x) => x.siege).sort((a, b) => Number(a.acquise) - Number(b.acquise) || (b.poids ?? Infinity) - (a.poids ?? Infinity));
  return restent.slice(0, 2).map(conseiller);
};

/** Le conseil au repos : aucune délibération n'y court. */
const rien = (v: Ville, titre: string): Service => ({ elements: [], page: page(v.nom, titre, '', [ligne('avis/rien', t('ecran.gouverner.rien'))]) });

const commentTranche = ({ seigneur, departage }: Ville): string => (seigneur && !seigneur.absent
  ? seigneur.seuil === null ? t(seigneur.duGroupe ? 'ecran.gouverner.vousDecidez' : 'ecran.gouverner.seigneurDecide', { nom: seigneur.nom }) : t('ecran.gouverner.influence', { n: seigneur.seuil, nom: seigneur.nom })
  : enSuite([t('ecran.gouverner.majorite'), departage && t('ecran.gouverner.departage', { nom: departage })]));

/** Les délibérations ouvertes, et l'issue que le groupe vote. */
function lesAffaires(v: Ville, geste: Geste): Service {
  const { vue, voix } = v;
  if (!vue || !voix) return rien(v, t('ecran.gouverner.lesAffaires'));
  return { elements: aGagner(voix), page: page(v.nom, t('ecran.gouverner.lesAffaires'), t('ecran.gouverner.aTrancher', { n: v.deliberations.length }), [
    ...v.deliberations.map((d) => entite(`affaire/${d.id}`, d.nom, [ligne('sous', d.issues.find((i) => i.sinon !== d.election)!.nom), puce('prix', '', enJours(d.jours))])),
    aChoisir((i) => geste(i.id, i.nom, i.voter), t('ecran.gouverner.laDecision'), vue.issues, vue.choisie, (i) => (i.sinon ? 'interface/fermer' : SERVICES.affaires), (i) => (i.duSeigneur && !i.voix ? v.seigneur!.nom : voixDites(i.voix))),
    geste('voter', vue.choisie.nom, vue.choisie.voter),
  ], commentTranche(v)) };
}

/** Les voix du conseil sur l'affaire regardée, et comment peser sur l'une d'elles. EERC 100 l.63 */
function lesVoix(v: Ville, geste: Geste): Service {
  const { vue, voix } = v;
  if (!vue || !voix) return rien(v, t('ecran.gouverner.service.voix'));
  const pour = vue.choisie, total = v.seigneur?.seuil ?? null, somme = voix.tous.reduce((n, x) => n + (x.poids ?? 0), 0);
  const tete = avecIcone(entite('issue', pour.nom, [
    ligne('sous', vue.nom), jauge('pour', t('ecran.gouverner.pour'), [pour.voix, Math.max(1, somme)]), v.seigneur && !v.seigneur.absent && total === null
      ? puce('decide', t('ecran.gouverner.quiDecide'), v.seigneur.nom) : puce('faut', t('ecran.gouverner.ilEnFaut'), String(total ?? Math.floor(somme / 2) + 1)),
  ]), SERVICES.charges);
  return { elements: [tete, ...(voix.vue ? [conseiller(voix.vue)] : [])], page: page(v.nom, t('ecran.gouverner.service.voix'), vue.nom, [
    ...voix.tous.map((x) => entite(`voix/${x.id}`, x.nom, [ligne('sous', x.penche ?? t('ecran.gouverner.indecis')), puce('prix', '', x.poids === null ? '' : String(x.poids))])),
    choix('voies', t('ecran.gouverner.peser'), [...voix.peser, ...(voix.parler ? [voix.parler] : [])].map((p, k): Bouton => ({
      ...geste(p.facon, t(`ecran.gouverner.facon.${p.facon}`), p), presse: k === 0, dessin: DESSINS_DES_FACONS[p.facon], exige: enSuite([p.heros, !p.sansTest && p.test]),
      prix: p.prix !== null ? argent(p.prix) : p.sansTest ? t('ecran.gouverner.sansTest') : p.contre ? t('ecran.gouverner.contre', { n: p.chance, m: p.contre.valeur }) : t('ecran.gouverner.chance', { n: p.chance }),
      detail: t(`ecran.gouverner.aide.${p.facon}`),
    }))),
  ], commentTranche(v)) };
}

/** Les sièges du conseil, et le héros qui se présente à l'un d'eux. MSR 04 l.327 */
function lesCharges(v: Ville, c: NonNullable<Ville['charges']>, geste: Geste): Service {
  const { vu, briguer, statutExige } = c;
  const pourvu = (x: typeof vu) => t(`ecran.gouverner.pourvu.${x.pourvu ?? 'fonction'}`);
  const etat = (x: typeof vu) => (x.election ? enJours(x.election.jours) : x.tenus.length ? x.tenus.join(', ') : t(x.libre ? 'ecran.gouverner.aPrendre' : 'ecran.gouverner.pris'));
  const e = vu.election;
  const scene = [
    avecIcone(entite('siege', vu.nom, [ligne('sous', vu.corps ?? pourvu(vu)), ...(e
      ? [jauge('soutiens', e.candidat, [e.pour, Math.max(1, e.total)]), puce('faut', t('ecran.gouverner.ilEnFaut'), String(Math.floor(e.total / 2) + 1))]
      : [puce('voix', t('ecran.gouverner.saVoix'), voixDites(vu.voix)), puce('pourvu', t('ecran.gouverner.sePourvoit'), pourvu(vu))])]), SERVICES.charges),
    ...(e ? [avecIcone(entite('rival', t('ecran.gouverner.autreCandidat'), [ligne('sous', t('ecran.gouverner.duConseil')), jauge('contre', t('ecran.gouverner.sesAppuis'), [e.contre, Math.max(1, e.total)])]), 'journal/dialogue' as const)] : []),
  ];
  return { elements: scene, page: page(v.nom, t('ecran.gouverner.lesCharges'), e ? t('ecran.gouverner.electionDans', { jours: enJours(e.jours) }) : v.conseil, [
    ...c.sieges.map((x) => entite(`siege/${x.id}`, x.nom, [ligne('sous', pourvu(x)), puce('prix', '', etat(x))])),
    puce('ouvert', t('ecran.gouverner.ouvertA'), vu.ouvertA?.join(', ') ?? t('ecran.gouverner.toutes')),
    puce('statut', t('ecran.gouverner.statutExige'), libelleDuStatut(statutExige), briguer ? t('ecran.gouverner.statutDe', { nom: briguer.nom, statut: libelleDuStatut(briguer.statut) }) : undefined),
    puce('pouvoir', t('ecran.gouverner.ceQueDonne'), t('ecran.gouverner.uneAffaireParMois')),
    ...(briguer ? [geste('briguer', t('ecran.gouverner.sePresente', { nom: briguer.nom }), briguer)] : []),
  ], t('ecran.gouverner.noteDesCharges')) };
}

/** Ce que la ville a, ses règles, et ce que le groupe propose d'y changer. EDOC 05 l.238-240 */
function laVille(v: Ville, geste: Geste): Service {
  const { ville: x } = v, regle = x.vue?.regle;
  const changements = x.vue?.issues.filter((i) => !i.sinon) ?? [], proposee = changements.find((i) => i === x.vue?.choisie) ?? changements[0];
  const etat: Record<keyof typeof DESSINS_DES_REGLES, [string, string]> = {
    impot: [t('ecran.gouverner.parSemaine', { prix: argent(x.recettes) }), t(`ecran.gouverner.niveau.${x.impot}`)],
    guet: [x.corvee ? t('ecran.gouverner.miliceAuTravail') : t('ecran.gouverner.auPoste'), x.guet.complet === null ? String(x.guet.hommes) : t('ecran.gouverner.sur', { n: x.guet.hommes, complet: x.guet.complet })],
    portes: [t('ecran.gouverner.marchandises'), t(x.fouille ? 'ecran.gouverner.fouillees' : 'ecran.gouverner.libres')],
    rues: [t('ecran.gouverner.ouvriers', { n: x.rues.ouvriers, s: pluriel(x.rues.ouvriers) }), t(`ecran.gouverner.soin.${x.rues.soin}`)],
    construit: x.chantier ? [x.chantier.nom, enJours(x.chantier.jours - x.chantier.faits)] : [t('ecran.gouverner.sansChantier'), ''],
  };
  const dit = (touche: string | null) => etat[(touche ?? 'impot') as keyof typeof etat];
  return { elements: [
    ...x.humeurs.slice(0, 1).map((h) => avecIcone(entite(`humeur/${h.id}`, t('ecran.lieuTenu.humeur'), [ligne('sous', h.palier ?? ''), jauge(h.id, h.nom, [h.score, h.max])]), SERVICES.ville)),
    avecIcone(entite('caisse', t('ecran.gouverner.laCaisse'), [ligne('sous', t('ecran.lieuTenu.cetteSemaine')), puce('entrees', t('ecran.gouverner.impots'), `+${argent(x.recettes + Math.max(0, x.constructions))}`), puce('sorties', t('ecran.gouverner.gages'), `−${argent(x.gages + Math.max(0, -x.constructions))}`)]), 'ressource/bourse'),
  ], page: page(v.nom, t('ecran.gouverner.service.ville'), t('ecran.gouverner.enCaisse', { prix: argent(x.caisse) }), [
    ...x.regles.map((r) => entite(`regle/${r.id}`, r.nom, [ligne('sous', r.ouverte ? t('ecran.gouverner.auConseil') : dit(r.touche)[0]), puce('prix', '', dit(r.touche)[1])])),
    ...(regle && proposee ? [
      aChoisir((i) => geste(i.id, i.nom, x.proposer(i.id)), t('ecran.gouverner.proposer'), changements, proposee, () => DESSINS_DES_REGLES[(regle.touche ?? 'impot') as keyof typeof DESSINS_DES_REGLES] ?? SERVICES.ville, (i) => voixDites(i.voix)),
      geste('proposer', proposee.nom, x.proposer(proposee.id)),
    ] : []),
  ], t('ecran.gouverner.noteDeLaVille')) };
}

/** Le conseil où se tient le groupe, ce que la page y tient (`tenue`) compris ; `null` : en route, ou un lieu que nul conseil ne gouverne. */
export function zonesDeLaVille(etat: Partie, tenue: TenueAuCommerce): Partial<ZonesDeLEcran> | null {
  const { service, choisi, voie, sujet } = tenue;
  /** Ce que la page montre du genre `genre` : son choix, à son service. */
  const vu = (genre: string) => (choisi?.startsWith(`${genre}/`) ? choisi.slice(genre.length + 1) : undefined);
  const affaire = vu('affaire') ?? sujet?.choisi?.replace(/^affaire\//u, '');
  const v = villeEnVue(etat, {
    deliberation: affaire, issue: service === undefined || service === 'affaires' || service === 'ville' ? voie : sujet?.voie, voix: vu('voix'), siege: vu('siege'), affaire: vu('regle'),
  });
  if (!v) return null;
  const cat = catalogueDu(etat);
  const geste: Geste = (id, libelle, g) => ({ ...boutonDuNoyau(id, { ...g, libelle }, cat), refus: g.refus && humanizeRefus(g.refus, cat) });
  const contenu: Partial<Record<keyof typeof SERVICES, Service>> = {
    affaires: lesAffaires(v, geste), voix: lesVoix(v, geste), ...(v.charges ? { charges: lesCharges(v, v.charges, geste) } : {}), ville: laVille(v, geste),
  };
  const pied = v.seigneur?.duGroupe ? dire('ecran.lieuTenu.tient', { lieu: v.nom }) : v.assis.length === 1 ? t('ecran.gouverner.siege', { nom: v.assis[0].nom }) : v.assis.length ? t('ecran.gouverner.siegent', { n: v.assis.length }) : t('ecran.gouverner.sansCharge');
  return {
    'exploration.lieu': [avecIcone(entite('lieu', v.nom, [
      ligne('sous', enSuite([sousDuLieu(v), v.conseil])), ligne('services', t('ecran.gouverner.gouverner')), ligne('pied', pied),
      ...v.assis.map((h) => avecIcone(puce(h.id, h.siege, null), SERVICES.charges)),
    ]), SERVICES.ville)],
    'commerce.services': (Object.entries(SERVICES) as [keyof typeof SERVICES, IconId][]).flatMap(([id, icone]) => (contenu[id] ? [avecIcone({ ...entite(id, t(`ecran.gouverner.service.${id}`), []), ...contenu[id] }, icone)] : [])),
    'commerce.rumeur': [], 'commerce.main': [], 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [],
    'fenetre.gestes': [quitterLeLieu(t('ecran.gouverner.quitter'))],
  };
}
