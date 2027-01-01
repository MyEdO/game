/**
 * GOUVERNER UNE VILLE EN SCÈNE (MyEdO/game#7769 ; MyEdO/game#7801) : au conseil du lieu où le groupe se tient, ses affaires, ses voix, ses
 * charges et la ville (`DomaineEnScene`). Ce que le joueur regarde avant de le jouer est tenu par sa page (`TenueAuCommerce`) et chiffré
 * par le noyau (`villeEnVue`). Lecteur PUR.
 */
import {
  catalogueDu,
  entreeDe,
  formatEffetSigne,
  formatMoney,
  fromBrass,
  humanizeRefus,
  libelleDuStatut,
  villeEnVue,
  type Catalogue,
  type GesteFermable,
  type Jeu,
} from '../noyau/index';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { dire, pluriel, t } from '../i18n';
import type { TenueAuCommerce } from './commerce';
import { auServiceOuvert, type CompteDuDomaine, type DomaineEnScene, type FigureDuDomaine, type ServiceDuDomaine } from './domaineEnScene';
import { boutonDuNoyau, choix, entite, ligne, puce, type Bouton } from './elements';
import { figurant } from './figurants';
import { chantierDebout, figurantsDe, habitants, sousDuLieu } from './lieuTenu';
import { combattantDeLEcran } from './figurinesEnVue';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Ville = NonNullable<ReturnType<typeof villeEnVue>>;
type Deliberation = NonNullable<Ville['vue']>;
type Issue = Deliberation['issues'][number];
type Voix = NonNullable<Ville['voix']>;
type Souci = Voix['tous'][number]['souci'];
type Geste = (id: string, libelle: string, g: GesteFermable) => Bouton;

/** L'habit d'une voix du conseil, d'après ce dont elle se soucie. */
function habitDe(souci: Souci, cat: Catalogue): string {
  const { parTheme, autre } = garanti(entreeDe('regles', 'peser-sur-un-conseil', cat)?.habitsDesVoix, 'peser-sur-un-conseil', 'habits des voix');
  return ((souci && parTheme[souci]) ?? autre).id;
}
/** Une voix du conseil debout : `heros`, où la partie le tient, sinon un figurant à son habit. */
const enPied = (etat: Partie, id: string, souci: Souci, heros?: string): string => (heros !== undefined && combattantDeLEcran(etat, heros) ? heros : figurant('carriere', habitDe(souci, catalogueDu(etat)), id));

const enSuite = (dits: readonly (string | false | null)[]) => dits.filter(Boolean).join(t('ecran.separateur'));
const voixDites = (n: number) => t('ecran.gouverner.nVoix', { n });
const enJours = (n: number) => (n ? t('ecran.gouverner.jours', { n, s: pluriel(n) }) : t('ecran.gouverner.ceTour'));
const argent = (sous: number) => formatMoney(fromBrass(Math.abs(Math.round(sous))));

/** Ce que l'issue `i` coûte et fait à la ville ; l'impôt qu'elle fixe, son nom le dit. */
function effets({ cout, effets: e, sinon, oppose }: Issue): string {
  const dits = [
    cout ? t('ecran.gouverner.coute', { prix: argent(cout) }) : null,
    e?.humeur ? t('ecran.gouverner.humeur', { jauge: e.humeur.jauge, effet: formatEffetSigne(e.humeur.effet) }) : null,
    e?.impot ? '' : null,
    e?.guet ? t('ecran.gouverner.guet', { n: avecSigne(e.guet) }) : null,
    e?.corvee ? t('ecran.gouverner.corvee') : null,
    e?.portes ? t(e.portes.fouille ? 'ecran.gouverner.fouille' : 'ecran.gouverner.passage') : null,
    e?.rues ? t(`ecran.gouverner.rues.${e.rues}`) : null,
    e?.construit ? t('ecran.gouverner.construit', { nom: e.construit.nom, n: e.construit.jours }) : null,
  ];
  return enSuite([...(dits.some((x) => x !== null) ? dits : [t(sinon ? 'ecran.gouverner.sinon' : 'ecran.gouverner.sansEffet')]), oppose && t('ecran.gouverner.oppose', { nom: oppose })]);
}

/** Les issues `issues`, dont `choisie`, que la page fait choisir ; le geste qui la décide est au pied. */
const aChoisir = (geste: (i: Issue) => Bouton, libelle: string, issues: readonly Issue[], choisie: Issue, prix: (i: Issue) => string) =>
  choix('voies', libelle, issues.map((i): Bouton => ({ ...geste(i), refus: null, page: entite(i.id, i.nom, []), presse: i === choisie, exige: effets(i), prix: prix(i) })));

const attitude = (x: Voix['tous'][number]) => t(x.hostile ? 'ecran.gouverner.hostile' : x.lassitude ? 'ecran.gouverner.lasse' : 'ecran.gouverner.neutre');
/** Les voix du conseil debout, celle que la feuille regarde (`vue`), ou aucune qui se choisisse (`null`). */
const leConseil = (etat: Partie, { tous }: Voix, vue: Voix['vue'] | null): FigureDuDomaine[] => {
  const somme = tous.reduce((n, x) => n + (x.poids ?? 0), 0);
  return tous.map((x) => ({
    id: `voix/${x.id}`, nom: x.nom, sous: x.penche ?? t('ecran.gouverner.indecis'), figures: [enPied(etat, x.id, x.souci, x.id)], tenu: vue === null ? null : x === vue,
    mesure: x.poids === null ? null : { nom: t('ecran.gouverner.service.voix'), dit: String(x.poids), jauge: [x.poids, Math.max(1, somme)] },
  }));
};
/** Où en est chaque issue de la délibération `vue` : ses voix sur celles du conseil, puis les voix indécises. */
function lesIssues(v: Ville, vue: Deliberation, { tous }: Voix): CompteDuDomaine[] {
  const somme = tous.reduce((n, x) => n + (x.poids ?? 0), 0), indecis = tous.filter((x) => x.penche === null);
  const faut = v.seigneur && !v.seigneur.absent ? v.seigneur.seuil : Math.floor(somme / 2) + 1;
  return [
    ...[...vue.issues].sort((a, b) => Number(b === vue.choisie) - Number(a === vue.choisie) || b.voix - a.voix).slice(0, 2).map((i): CompteDuDomaine => ({
      id: i.id, nom: i.nom, valeur: voixDites(i.voix),
      mesure: { nom: faut === null ? t('ecran.gouverner.pour') : t('ecran.gouverner.ilEnFaut', { n: faut }), dit: t('ecran.jauge', { courant: i.voix, max: somme }), jauge: [i.voix, Math.max(1, somme)] },
    })),
    ...(indecis.length ? [{ id: 'indecis', nom: t('ecran.gouverner.indecis'), valeur: voixDites(indecis.reduce((n, x) => n + (x.poids ?? 0), 0)), sous: indecis.map((x) => x.nom).join(', ') }] : []),
  ];
}

/** Le conseil au repos : aucune délibération n'y court. */
const rien = (titre: string): ServiceDuDomaine => ({ debout: [], feuille: { titre, sous: '', blocs: [ligne('avis/rien', t('ecran.gouverner.rien'))] } });

/** Qui tranche au conseil, quand ce n'est pas la seule majorité. */
const quiTranche = ({ seigneur, departage }: Ville): string[] => (seigneur && !seigneur.absent
  ? [seigneur.seuil === null ? t(seigneur.duGroupe ? 'ecran.gouverner.vousDecidez' : 'ecran.gouverner.seigneurDecide', { nom: seigneur.nom }) : t('ecran.gouverner.influence', { n: seigneur.seuil, nom: seigneur.nom })]
  : departage ? [t('ecran.gouverner.departage', { nom: departage })] : []);

/** Les délibérations ouvertes, et l'issue que le groupe vote. */
function lesAffaires(etat: Partie, v: Ville, geste: Geste): ServiceDuDomaine {
  const { vue, voix } = v;
  if (!vue || !voix) return rien(t('ecran.gouverner.lesAffaires'));
  return { debout: leConseil(etat, voix, null), comptes: lesIssues(v, vue, voix), feuille: {
    titre: vue.nom, sous: enSuite([enJours(vue.jours), v.deliberations.length > 1 && t('ecran.gouverner.aTrancher', { n: v.deliberations.length })]),
    sujets: v.deliberations.length > 1 ? v.deliberations.map((d) => ({ id: `affaire/${d.id}`, nom: d.nom, tenu: d === vue })) : [],
    blocs: [aChoisir((i) => geste(i.id, i.nom, i.voter), t('ecran.gouverner.laDecision'), vue.issues, vue.choisie, (i) => (i.duSeigneur && !i.voix ? v.seigneur!.nom : voixDites(i.voix)))],
    gestes: [geste('voter', vue.choisie.nom, vue.choisie.voter)],
  } };
}

/** Les voix du conseil sur l'affaire regardée, et comment peser sur l'une d'elles. EERC 100 l.63 */
function lesVoix(etat: Partie, v: Ville, geste: Geste): ServiceDuDomaine {
  const { vue, voix } = v;
  if (!vue || !voix) return rien(t('ecran.gouverner.service.voix'));
  const { vue: x } = voix;
  return { debout: leConseil(etat, voix, x), comptes: lesIssues(v, vue, voix), feuille: {
    titre: x?.nom ?? t('ecran.gouverner.service.voix'), sous: enSuite([x?.corps ?? null, vue.nom, enJours(vue.jours)]),
    scores: x ? [...(x.poids === null ? [] : [{ nom: t('ecran.gouverner.service.voix'), valeur: String(x.poids) }]), { nom: t('ecran.gouverner.enversVous'), valeur: attitude(x) }] : [],
    blocs: [
      ...(x ? [puce('penche', t('ecran.gouverner.penche'), x.penche ?? t('ecran.gouverner.indecis')), ...(x.integrite ? [puce('integrite', t('ecran.gouverner.enversLArgent'), x.integrite)] : [])] : []),
      choix('voies', t('ecran.gouverner.peser'), [...voix.peser, ...(voix.parler ? [voix.parler] : [])].map((p, k): Bouton => ({
        ...geste(p.facon, t(`ecran.gouverner.facon.${p.facon}`), p), presse: k === 0, exige: enSuite([p.heros, !p.sansTest && p.test]),
        prix: p.prix !== null ? argent(p.prix) : p.sansTest ? t('ecran.gouverner.sansTest') : p.contre ? t('ecran.gouverner.contre', { n: p.chance, m: p.contre.valeur }) : t('ecran.gouverner.chance', { n: p.chance }),
        detail: t(`ecran.gouverner.aide.${p.facon}`),
      }))),
    ],
  } };
}

/** Les sièges du conseil, et le héros qui se présente à l'un d'eux. MSR 22 l.21 */
function lesCharges(etat: Partie, c: NonNullable<Ville['charges']>, geste: Geste): ServiceDuDomaine {
  const { vu, briguer, statutExige } = c;
  const pourvu = (x: typeof vu) => t(`ecran.gouverner.pourvu.${x.pourvu ?? 'fonction'}`);
  const place = (x: typeof vu) => (x.election ? t('ecran.gouverner.electionDans', { jours: enJours(x.election.jours) }) : x.tenus.length ? x.tenus.join(', ') : t(x.libre ? 'ecran.gouverner.aPrendre' : 'ecran.gouverner.pris'));
  const e = vu.election, contre = (nom: string, id: string, voix: number): CompteDuDomaine => ({ id, nom, valeur: voixDites(voix), mesure: { nom: t('ecran.gouverner.ilEnFaut', { n: Math.floor(e!.total / 2) + 1 }), dit: t('ecran.jauge', { courant: voix, max: e!.total }), jauge: [voix, Math.max(1, e!.total)] } });
  return {
    debout: c.sieges.map((x): FigureDuDomaine => ({ id: `siege/${x.id}`, nom: x.nom, sous: place(x), figures: [enPied(etat, x.id, x.souci, x.assis[0])], tenu: x === vu })),
    comptes: e ? [contre(e.candidat, 'soutiens', e.pour), contre(t('ecran.gouverner.autreCandidat'), 'rival', e.contre)] : [],
    feuille: {
      titre: vu.nom, sous: enSuite([vu.corps, pourvu(vu)]), scores: [{ nom: t('ecran.gouverner.saVoix'), valeur: voixDites(vu.voix) }, { nom: t('ecran.gouverner.statutExige'), valeur: libelleDuStatut(statutExige) }],
      blocs: [
        puce('ouvert', t('ecran.gouverner.ouvertA'), vu.ouvertA?.join(', ') ?? t('ecran.gouverner.toutes')), puce('pouvoir', t('ecran.gouverner.ceQueDonne'), t('ecran.gouverner.uneAffaireParMois')),
        ...(briguer ? [puce('statut', briguer.nom, libelleDuStatut(briguer.statut))] : []),
      ],
      gestes: briguer ? [geste('briguer', t('ecran.gouverner.sePresente', { nom: briguer.nom }), briguer)] : [], note: t('ecran.gouverner.noteDesCharges'),
    },
  };
}

/** Ce que la ville a, ses règles, et ce que le groupe propose d'y changer. EDOC 027 l.5-7 */
function laVille({ ville: x }: Ville, geste: Geste, cat: Catalogue): ServiceDuDomaine {
  const regle = x.vue?.regle;
  const changements = x.vue?.issues.filter((i) => !i.sinon) ?? [], proposee = changements.find((i) => i === x.vue?.choisie) ?? changements[0];
  const ouvriers = t('ecran.gouverner.ouvriers', { n: x.rues.ouvriers, s: pluriel(x.rues.ouvriers) }), hommes = x.guet.complet === null ? String(x.guet.hommes) : t('ecran.gouverner.sur', { n: x.guet.hommes, complet: x.guet.complet });
  const etat: Record<string, [string, string]> = {
    impot: [t('ecran.gouverner.parSemaine', { prix: argent(x.recettes) }), t(`ecran.gouverner.niveau.${x.impot}`)],
    guet: [x.corvee ? t('ecran.gouverner.miliceAuTravail') : t('ecran.gouverner.auPoste'), hommes],
    portes: [t('ecran.gouverner.marchandises'), t(x.fouille ? 'ecran.gouverner.fouillees' : 'ecran.gouverner.libres')],
    rues: [ouvriers, t(`ecran.gouverner.soin.${x.rues.soin}`)],
    construit: x.chantier ? [x.chantier.nom, enJours(x.chantier.jours - x.chantier.faits)] : ['', t('ecran.gouverner.sansChantier')],
  };
  const [detail, valeur] = etat[regle?.touche ?? 'impot'];
  return {
    debout: [
      ...x.humeurs.slice(0, 1).map((h) => habitants(h, cat)),
      { id: 'guet', nom: t('ecran.lieuTenu.lePoste.guet'), sous: hommes, figures: figurantsDe('guet', cat).map((c, k) => figurant('carriere', c, k)), tenu: null, mesure: x.guet.complet === null ? null : { nom: t('ecran.gouverner.auPoste'), dit: hommes, jauge: [x.guet.hommes, x.guet.complet] } },
      { id: 'rues', nom: t('ecran.gouverner.lesRues'), sous: enSuite([t(`ecran.gouverner.soin.${x.rues.soin}`), ouvriers]), figures: figurantsDe('rues', cat).map((c) => figurant('carriere', c, 'rues')), tenu: null },
      ...(x.chantier ? [chantierDebout(x.chantier, cat)] : []),
    ],
    comptes: [
      { id: 'caisse', nom: t('ecran.gouverner.laCaisse'), valeur: argent(x.caisse) }, { id: 'entrees', nom: t('ecran.gouverner.impots'), valeur: `+${argent(x.recettes + Math.max(0, x.constructions))}`, sous: t('ecran.lieuTenu.cetteSemaine') },
      { id: 'sorties', nom: t('ecran.gouverner.gages'), valeur: `−${argent(x.gages + Math.max(0, -x.constructions))}`, sous: t('ecran.lieuTenu.cetteSemaine') },
    ],
    feuille: {
      titre: regle?.nom ?? t('ecran.gouverner.service.ville'), sous: regle?.ouverte ? t('ecran.gouverner.auConseil') : enSuite([valeur, detail]),
      sujets: x.regles.map((r) => ({ id: `regle/${r.id}`, nom: r.nom, tenu: r === regle })),
      blocs: regle && proposee ? [aChoisir((i) => geste(i.id, i.nom, x.proposer(i.id)), t('ecran.gouverner.proposer'), changements, proposee, (i) => voixDites(i.voix))] : [],
      gestes: regle && proposee ? [geste('proposer', proposee.nom, x.proposer(proposee.id))] : [], note: t('ecran.gouverner.noteDeLaVille'),
    },
  };
}

/** Le conseil où se tient le groupe, ce que la page y tient (`tenue`) compris ; `null` : en route, ou un lieu que nul conseil ne gouverne. */
export function gouvernerEnScene(etat: Partie, tenue: TenueAuCommerce): DomaineEnScene | null {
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
  const { charges } = v;
  return auServiceOuvert({ titre: dire('ecran.gouverner.titre', { lieu: v.nom }), faits: [
    enSuite([sousDuLieu(v), v.conseil]), ...quiTranche(v),
    v.seigneur?.duGroupe ? t('ecran.lieuTenu.tient') : v.assis.length === 1 ? t('ecran.gouverner.siege', { nom: v.assis[0].nom }) : v.assis.length ? t('ecran.gouverner.siegent', { n: v.assis.length }) : t('ecran.gouverner.sansCharge'),
  ] }, [
    { id: 'affaires', nom: t('ecran.gouverner.service.affaires'), contenu: () => lesAffaires(etat, v, geste) },
    { id: 'voix', nom: t('ecran.gouverner.service.voix'), contenu: () => lesVoix(etat, v, geste) },
    ...(charges ? [{ id: 'charges', nom: t('ecran.gouverner.service.charges'), contenu: () => lesCharges(etat, charges, geste) }] : []),
    { id: 'ville', nom: t('ecran.gouverner.service.ville'), contenu: () => laVille(v, geste, cat) },
  ], service);
}
