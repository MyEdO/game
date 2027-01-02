/**
 * LA SEMAINE DE LA BANDE (MyEdO/game#7875) : ce que chacun fera de l'interlude avant qu'il ne s'ouvre. Ses offres se lisent sur une partie
 * dérivée de la sauvegarde, l'interlude ouvert, où chacun compose sa mission, préremplie par celles que le jeu préfère
 * (`PartieDeCampagne.semaine`) ; la vraie partie ne bouge qu'à la validation (`avancer`), qui joue tout d'un trait et ne s'arrête que
 * devant ce qui demande le joueur (`demandeLeJoueur`). LDB 23 ; CRB 048
 */
import {
  nomDuMembre,
  activiteDuChangement,
  activitesDeLaBete,
  autresCarrieres,
  buildAdvancementView,
  catalogueDu,
  changementVers,
  entreeDe,
  expeditionAFinancer,
  fenetreDuJeu,
  flowFromEffects,
  argentEnMots,
  humanizeRefus,
  interludeEnVue,
  joursParSemaine,
  libelleDeLaCible,
  libelleDuDepot,
  lieuDuGroupe,
  objetQuiExpose,
  precisionsDuParticipant,
  propreAUneFaction,
  porteurParId,
  refusDeRecuperation,
  seDonneDOffice,
  snapshotSave,
  stepInteraction,
  suitDOffice,
  toDate,
  ACTIVITE_KIND,
  type FenetreDuJeu,
  type Intention,
  type InterludeEnVue,
  type RaisonDuRefus,
  refusDeLInterlude,
} from '../noyau/index';
import {
  aLieu,
  seNommeSeul,
  t,
  type MsgKey,
  enTete as enTeteDePhrase,
  listeEt,
} from '../i18n';
import { memoParIdentite } from '../lib/memoParIdentite';
import { datesDeLaPeriode } from './citeEnScene';
import { commandesDe, nomDeLaCommande } from './comptoirEnScene';
import { redigerLEntree, seLitAuSiege } from './journal';
import { compositionDeLInterlude, depotDeLInterlude, echeancesDeLInterlude } from './ecran/interlude';
import { chargeDuMembre } from './charge';
import { avecCout, type Element, type Jeu } from './elements';
import { bandeEnScene, bourseDeLaBande, groupeEnScene, pretsDuGroupe, type MembreDeLaBande } from './enScene';
import { jouerLeJeu, jouerLeResultat, lignesSuivantes, type CoupJoue, type PartieDeLHote } from './jouerLeJeu';
import { auNiveau, rouvrirLaSauvegarde } from './partie';
import type { PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, enjeuDuTest } from './rencontre';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;
type Geste = Extract<Jeu, { type: string }>;
type HerosDInterlude = InterludeEnVue['heros'][number];

/** Ce qu'un membre peut faire de sa semaine : son nom, ce qu'il en tire, ce que donne chaque issue de son Test (`issues`), la raison qui la lui ferme et
 *  le geste qui la lui donne. */
export interface MissionEnVue { id: string; nom: string; effet: string | null; issues: IssueDeMission[]; refus: string | null; tenue: boolean; jeu: Geste }
/** Une issue : la réussite, l'échec, ou une règle, et ce qu'elle donne. */
export interface IssueDeMission { nom: string; effet: string }

/** Un membre de la bande et sa semaine : ses PX, la mission qu'il tient, ce qu'il lui manque encore pour partir (`manque`). */
export interface MembreEnSemaine extends MembreDeLaBande { mission: { id: string; nom: string; effet: string | null; manque: string | null } | null }

/** Ceux de la bande `membres` qui se montrent un par un, puis ses hommes de main ; une bande sans rang se montre toute. PUR. */
export const enTeteEtSuite = <M extends Pick<MembreDeLaBande, 'rang'>>(membres: readonly M[]): [M[], M[]] =>
  (membres.some((m) => m.rang) ? [membres.filter((m) => m.rang), membres.filter((m) => !m.rang)] : [[...membres], []]);

/** Ce qui se propose à ceux que le joueur a choisis : leurs missions, celles que le jeu met en avant d'abord, puis par famille ; ce qu'il
 *  reste à préciser de celle qu'ils tiennent ; leur dépôt en banque ; et s'ils suivent leur plan (`null` : nul plan ne se suit). */
export interface ChoixDeLaSemaine {
  /** Ce dont ils souffrent, chacun dit d'un mot, et ce que la semaine y change (`dit`) ; vide : ils vont bien. */
  maux: { nom: string; dit?: string }[];
  missions: MissionEnVue[]; familles: { nom: string; missions: MissionEnVue[] }[]; precisions: Element[]; banque: Element[];
  plan: { suivi: boolean; jeux: Geste[] } | null;
}

export interface SemaineEnVue {
  titre: string;
  dates: string;
  vivres: number | null;
  meneurs: MembreEnSemaine[];
  /** Les hommes de main, ensemble quand leur mission est la même. */
  groupes: MembreEnSemaine[][];
  prets: number;
  /** Ce que la bande doit savoir avant de partir, une phrase chacun. */
  alertes: string[];
  /** Les dépôts en banque que la bande peut reprendre. */
  depots: MissionEnVue[];
  choix: ChoixDeLaSemaine;
  /** Ce qui empêche de passer la semaine ; `null` : elle se passe. */
  refus: string | null;
  /** La semaine a déjà commencé : elle ne se quitte plus sans la finir. */
  commencee: boolean;
}

/** Ce que rapportent les Activités que la page met en avant, en mots de joueur ; `argent` : de quoi vivre. ADE II 21 l.218 ; LDB 23 l.17-83, l.108-124, l.176-203 ; CRB 048 l.74-96, l.139-157, l.180-182, l.214-226 ;
 *  Lustria 86 l.38 ; Lustria 88 l.11-87 */
const EFFETS: Readonly<Partial<Record<string, { dit: MsgKey; argent?: true }>>> = {
  convalescence: { dit: 'ecran.semaine.effet.convalescence' }, 'entrainement-au-combat': { dit: 'ecran.semaine.effet.entrainementAuCombatTeste' }, 'entrainement-au-combat-5e': { dit: 'ecran.semaine.effet.entrainementAuCombat' },
  entrainement: { dit: 'ecran.semaine.effet.entrainement' }, 'entrainement-5e': { dit: 'ecran.semaine.effet.entrainement' }, learn: { dit: 'ecran.semaine.effet.apprendre' },
  'learn-5e': { dit: 'ecran.semaine.effet.apprendre' }, 'consulter-un-expert': { dit: 'ecran.semaine.effet.expert' }, 'consulter-un-expert-5e': { dit: 'ecran.semaine.effet.expert' },
  'passer-commande': { dit: 'ecran.semaine.effet.commande' }, 'passer-commande-5e': { dit: 'ecran.semaine.effet.commande' }, 'marche-noir': { dit: 'ecran.semaine.effet.marcheNoir' },
  tripot: { dit: 'ecran.semaine.effet.tripot', argent: true }, extorsion: { dit: 'ecran.semaine.effet.extorsion', argent: true }, cambriolage: { dit: 'ecran.semaine.effet.cambriolage', argent: true },
  'grand-larcin': { dit: 'ecran.semaine.effet.grandLarcin', argent: true }, leitdorf: { dit: 'ecran.semaine.effet.leitdorf' }, punchausen: { dit: 'ecran.semaine.effet.punchausen', argent: true },
  'remaniement-contremaitre': { dit: 'ecran.semaine.effet.remaniement' }, 'dernieres-nouvelles': { dit: 'ecran.semaine.effet.nouvelles' }, 'dernieres-nouvelles-5e': { dit: 'ecran.semaine.effet.nouvelles' },
  revenus: { dit: 'ecran.semaine.effet.revenus', argent: true }, 'revenus-5e': { dit: 'ecran.semaine.effet.revenus', argent: true },
  deforestation: { dit: 'ecran.semaine.effet.deforestation' }, construction: { dit: 'ecran.semaine.effet.construction' }, 'construction-navale': { dit: 'ecran.semaine.effet.constructionNavale' },
  'communion-avec-les-anciens': { dit: 'ecran.semaine.effet.communion' }, 'divertir-les-colons': { dit: 'ecran.semaine.effet.divertir', argent: true },
  'financer-une-expedition': { dit: 'ecran.semaine.effet.expedition', argent: true }, 'patrouille-de-la-frontiere': { dit: 'ecran.semaine.effet.patrouille' },
  rationnement: { dit: 'ecran.semaine.effet.rationnement' }, 'courtiser-un-mecene': { dit: 'ecran.semaine.effet.mecene' },
};

/** L’activité `activite` se pratique-t-elle pour l'argent qu'elle rapporte ? */
const paie = (activite: string): boolean => EFFETS[activite]?.argent === true;

type EtatDuMonde = Parameters<typeof expeditionAFinancer>[0];
/** Ce qu'une Activité rapporte quand le monde `s` y met un nom : la compagnie qui cherche de l'argent. MyEdO/game#7026 */
const EFFETS_DU_MONDE: Readonly<Partial<Record<string, (s: EtatDuMonde) => string | null>>> = {
  'financer-une-expedition': (s) => {
    const vue = expeditionAFinancer(s);
    return vue ? t('ecran.semaine.effet.expeditionSuivie', { compagnie: vue.compagnie.nom, site: vue.site.nom }) : null;
  },
};

const effetDe = (activite: string): string | null => {
  const effet = EFFETS[activite];
  return effet ? t(effet.dit) : null;
};


/** Les issues de l'Activité `activite`, telles que sa donnée les dit. */
const issuesDe = (activite: string, cat: ReturnType<typeof catalogueDu>): IssueDeMission[] => {
  const enjeu = entreeDe('activities', activite, cat)?.stake;
  return !enjeu || typeof enjeu === 'string' ? [] : enjeu.map(({ titre, effet }) => ({ nom: titre, effet }));
};

/** L'Activité `activite` est-elle propre à des factions (`propreAUneFaction`) ? */
const estDeFaction = (activite: string, cat: ReturnType<typeof catalogueDu>): boolean => propreAUneFaction(entreeDe('activities', activite, cat) ?? {});

/** Ce que rapporte l'Activité `activite` dans la partie `s`, d'une phrase sans point final ; celle d'une faction, sa meilleure issue. */
export const effetEnJeu = (s: EtatDuMonde, activite: string): string | null => {
  const dit = EFFETS_DU_MONDE[activite]?.(s) ?? effetDe(activite), cat = catalogueDu(s);
  return dit ?? (estDeFaction(activite, cat) ? issuesDe(activite, cat).slice(0, 1).map((i) => enTeteDePhrase(i.effet).replace(/\.$/, ''))[0] ?? null : null);
};

const cle = (jeu: Jeu): string => JSON.stringify(jeu);
const gesteDe = ({ verbe, args }: { verbe: string; args: readonly unknown[] }): Geste => ({ type: verbe, args: [...args] }) as Geste;
const estDuChoix = (jeu: Geste): boolean => jeu.type === NOM_DE_VERBE.fenetreChoisir && jeu.args[0] === 'interlude';
/** Le geste `jeu` d'un des membres `ids`, au nom du membre `id`. */
const auNomDe = (jeu: Geste, ids: readonly string[], id: string): Geste => ({ ...jeu, args: jeu.args.map((a) => (typeof a === 'string' && ids.includes(a) ? id : a)) }) as Geste;

/** La fenêtre `f` demande-t-elle le joueur : un choix de son chef ou d'un lieutenant, ou un de leurs Tests
 *  où dépenser de la Chance (`enjeuDuTest`) ? PUR. MyEdO/game#7875 */
export function demandeLeJoueur(s: Parameters<typeof fenetreDuJeu>[0], f: FenetreDuJeu): boolean {
  if (f.cle !== 'cascade') return true;
  const mene = (id: string | undefined) => id !== undefined && porteurParId(s, id)?.patron === undefined && !!porteurParId(s, id);
  const { etape } = f;
  if (!etape || ![etape.actorId, ...(etape.participants ?? []).map((p) => p.id)].some(mene)) return false;
  const interaction = stepInteraction(etape);
  return etape.kind === ACTIVITE_KIND || interaction === 'choix' || interaction === 'quantite' || enjeuDuTest(s, etape) === 'aDecider';
}

/** Joue sous le panneau `panneau`, chaque coup remis à `poser`, les fenêtres de `o` qui ne demandent pas le joueur ; `true` : la partie l'attend. */
export function jouerSansLeJoueur(o: PartieDeLHote, panneau: CoupJoue['panneau'], poser: (c: CoupJoue) => void): boolean {
  /** Ce qui attend dans l'état `s` : le joueur, rien, ou un geste que personne ne lui demande (`null`). */
  const attente = (s: Parameters<typeof fenetreDuJeu>[0]): boolean | null => {
    const f = s.battle ? null : fenetreDuJeu(s);
    if (s.battle || (f && f.cle !== 'interlude' && demandeLeJoueur(s, f))) return true;
    return f && f.cle !== 'interlude' ? null : false;
  };
  for (let attend = attente(o.partie.etat()); ; attend = attente(o.partie.etat())) {
    if (attend !== null) return attend;
    const resultats: CoupJoue['resultats'] = [];
    const arret = jouerLesGestesAttendus(o, [], { ecouter: (r) => { resultats.push(r); }, choisir: choisirSansJoueur }, (s) => (attente(s) === null ? null : true));
    poser({ panneau, journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)), resultats });
    if (!('fin' in arret)) return true;
  }
}

/** Les maux de `membres` : ce que la semaine rend aux blessés, ce qui empêche les autres de guérir, et les séquelles d'un membre seul. PUR. LDB 18 l.294 ; CRB 038 l.13 */
function mauxDe(s: Partie, membres: readonly NonNullable<ReturnType<typeof porteurParId>>[], cat: ReturnType<typeof catalogueDu>): ChoixDeLaSemaine['maux'] {
  const blesses = membres.filter((h) => h.wounds.current < h.wounds.max);
  const verdicts = blesses.map((h) => ({ h, cause: refusDeRecuperation(h, cat) }));
  const gueris = verdicts.flatMap((v) => (v.cause ? [] : [v.h])), [seul, autre] = gueris;
  return [
    ...(seul ? [{ nom: t('ecran.semaine.blesse', { n: gueris.length }), dit: autre ? t('ecran.semaine.guerissent', { noms: listeEt(gueris.map((h) => nomDuMembre(s, h))) }) : t('ecran.semaine.guerit', { reste: seul.wounds.current, max: seul.wounds.max }) }] : []),
    ...verdicts.flatMap(({ h, cause }) => (cause ? [{ nom: t('ecran.semaine.neGueritPas'), dit: t('sansObjet.sansRecuperation', { name: nomDuMembre(s, h), raison: t(`rest.refus.${cause}`) }) }] : [])),
    ...(membres.length === 1 ? membres[0].traumas ?? [] : []).flatMap((x) => (x.cosmetic ? [] : [{ nom: x.label }])),
  ];
}

/** Ce qui est survenu depuis que l'interlude de `s` s'est ouvert, et qui peut fermer une mission déjà choisie : les Événements tirés, les
 *  structures détruites. MyEdO/game#7026 */
function survenuDe(s: Partie): string[] {
  if (!s.interlude) return [];
  const ouverture = s.journal.map((e) => e.sorte === 'jalon' && e.jalon.flux === 'interlude' && e.jalon.moment === 'ouverture').lastIndexOf(true);
  return [...new Set(s.journal.slice(ouverture + 1).flatMap((e) => (e.sorte !== 'donnee' || !seLitAuSiege(e, s) ? []
    : e.detail?.nature === 'evenementDuHeros' ? [t('ecran.bilan.evenement', { nom: libelleDeLaCible(e.cible) })]
      : e.detail?.nature === 'etablissementDetruit' ? [redigerLEntree(e) ?? []].flat() : [])))];
}

/** Les alertes de la semaine : la bourse qui ne paie pas la semaine, ceux qui la quittent, qui garde un objet qui corrompt. */
function alertesDe(s: Partie, membres: readonly MembreDeLaBande[], partants: readonly string[]): string[] {
  const manque = bourseDeLaBande(s).fin?.manque;
  const exposes = new Map<string, string[]>();
  for (const { id, nom } of membres) {
    const objet = objetQuiExpose(s, porteurParId(s, id)!);
    if (objet) exposes.set(objet, [...exposes.get(objet) ?? [], nom]);
  }
  return [
    ...(manque ? [t('ecran.semaine.impayable', { manque: argentEnMots(manque) })] : []),
    ...(partants.length ? [t('ecran.semaine.partants', { noms: listeEt(partants), nb: partants.length })] : []),
    ...[...exposes].map(([objet, noms]) => t('ecran.semaine.corrompt', { noms: listeEt(noms), nb: noms.length, objet })),
  ];
}

/** Le refus `r` d'une mission, au panneau de qui la prendrait, qui dit déjà son nom. */
const refusDeMission = (r: RaisonDuRefus | null, cat: ReturnType<typeof catalogueDu>): string | null => (r?.motif === 'pxInsuffisantsDuHeros' ? t('ecran.semaine.pxManquent', { cout: r.cout }) : humanizeRefus(r, cat));

/** Le jour de l'instant `minute`, sans son année. */
export function jourDit(minute: number): string {
  const d = toDate(minute);
  return d.intercalaire ? d.intercalaire.nom : `${d.jour} ${d.mois.nom}`;
}

/** Le lieu de la semaine et ses dates : un nom que rien ne précède (« Essen », « Le Roc de Sigmar ») entre au titre, un autre en tête des dates. */
function enTete(s: Partie, jours: number): Pick<SemaineEnVue, 'titre' | 'dates'> {
  const lieu = lieuDuGroupe(s)?.label, dates = datesDeLaPeriode(s.gameTime, jours, catalogueDu(s));
  return lieu && seNommeSeul(lieu) ? { titre: t('ecran.semaine.titre', { ou: aLieu(lieu) }), dates }
    : { titre: t('ecran.semaine.titre', { ou: t('ecran.semaine.surPlace') }), dates: [lieu, dates].filter(Boolean).join(' · ') };
}

/** Ouvre une semaine d'interlude dans la partie `o`. LDB 23 l.5 */
const ouvrirLInterlude = (o: PartieDeLHote, panneau: CoupJoue['panneau']): CoupJoue =>
  jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) }), panneau);

/** Passe la semaine de la partie `o`, l'écran du lieu fermé : nul n'y a de mission, et ses fenêtres se jouent sans joueur (`choisirSansJoueur`). MyEdO/game#8184 */
export function passerLaSemaine(o: PartieDeLHote): void {
  if (o.partie.etat().lieuOuvert) jouerLeJeu(o, { type: NOM_DE_VERBE.fenetreFermer, args: ['ecranDuLieu'] } as Geste, null);
  ouvrirLInterlude(o, null);
  jouerLesGestesAttendus(o, [], { choisir: (f, s) => (f.cle === 'interlude' ? VALIDER : choisirSansJoueur(f, s)) }, () => null);
}

/** Prépare la semaine de la partie `o` de la campagne `campagne`. */
export function preparerLaSemaine(o: PartieDeLHote, campagne: Pick<PartieDeCampagne, 'contenu' | 'semaine'>) {
  const etat = () => o.partie.etat();
  const defauts = campagne.semaine;
  /** Les gestes qui composent la mission de chacun, et le geste qui la joue quand elle n'est pas de l'interlude. */
  const ordres = new Map<string, { compose: Geste[]; direct?: { mission: string; jeu: Geste } }>();
  const retraits = new Map<string, Geste>();
  /** Les missions de chaque membre que nul choix ouvert ne complète, et ce qui y manque (`eprouver`). */
  const impossibles = new Map<string, ReadonlyMap<string, string>>();
  let base: Partie | null = null;
  let apercu: PartieDeLHote | null = null;
  /** Nul de la bande n'a l'usage de l'interlude : sa semaine passe sans rien y préparer. */
  const sansInterlude = () => !etat().interlude && refusDeLInterlude(etat()) !== null;
  let lancee = sansInterlude();
  /** L'interlude de la semaine s'est ouvert : la fenêtre que sa clôture laisse n'en rouvre pas un autre. */
  let ouverte = etat().interlude !== null;
  const fermer = () => {
    apercu?.partie.fermer();
    apercu = base = null;
  };
  const vueDe = memoParIdentite((s: Partie) => interludeEnVue(s)!);
  const vue = () => vueDe(apercu!.partie.etat());

  /** Les missions qu'un geste joue sans composer : une commande, une faveur, une bataille à préparer, un niveau ou un métier à prendre. */
  function directes(h: HerosDInterlude): { nom: string | null; missions: Omit<MissionEnVue, 'tenue'>[] }[] {
    const s = apercu!.partie.etat(), cat = catalogueDu(s);
    const mission = (id: string, nom: string, effet: string | null, g: { geste: Parameters<typeof gesteDe>[0]; refus: RaisonDuRefus | null }) => ({ id, nom, effet: effet ?? effetEnJeu(s, id), issues: issuesDe(id, cat), refus: refusDeMission(g.refus, cat), jeu: gesteDe(g.geste) });
    const heros = porteurParId(s, h.id)!;
    const parVerbe = h.activites.map((a) => ({
      nom: a.cible ? a.libelle : null, missions: a.gestes.filter((g) => g.geste.verbe !== NOM_DE_VERBE.changerDeCarriere).map((g) => mission(a.activite ?? a.id, a.cible ? avecCout(g.libelle, g.cout) : g.libelle, null, { ...g, refus: a.refus ?? g.refus })),
    }));
    const progression = heros.career ? buildAdvancementView(s, heros) : null;
    if (!progression) return parVerbe;
    const niveaux = progression.targets.flatMap((x) => {
      const activite = activiteDuChangement(heros, x.career, x.niveau, cat);
      return activite ? [mission(activite.id, x.label, t('ecran.semaine.prixEnPx', { px: x.cost }), x)] : [];
    });
    const metiers = autresCarrieres(s, heros, progression).flatMap((c) => c.offres.flatMap((offre) => {
      const activite = activiteDuChangement(heros, offre.id, offre.niveau, cat);
      const passage = changementVers(s, heros, progression, offre.id, offre.niveau);
      return activite ? [mission(activite.id, offre.label, t('ecran.semaine.prixEnPx', { px: passage.cout }), passage)] : [];
    }));
    return [{ nom: null, missions: niveaux }, ...parVerbe, { nom: t('ecran.semaine.metiers'), missions: metiers }];
  }

  const composees = (h: HerosDInterlude): Omit<MissionEnVue, 'tenue'>[] => {
    const s = apercu!.partie.etat(), cat = catalogueDu(s);
    return (h.composition.find((c) => c.axe === 'activite')?.valeurs ?? []).map((v) => {
      const id = String(v.geste.args[2]);
      const impossible = impossibles.get(h.id)?.get(id);
      return { id, nom: avecCout(v.libelle, v.cout), effet: effetEnJeu(s, id), issues: issuesDe(id, cat), refus: refusDeMission(v.refus, cat) ?? impossible ?? null, jeu: gesteDe(v.geste), ...(impossible || v.refus?.motif === 'bourseInsuffisante' || (v.refus?.motif === 'accesReserve' && estDeFaction(id, cat)) ? { manque: true } : {}) };
    });
  };
  /** Une mission fermée ne se montre que si elle dit ce qui manque au joueur : l'argent, de quoi la compléter, ou ce qu'attend celle de sa faction. */
  const seMontre = (m: Pick<MissionEnVue, 'refus'> & { manque?: boolean }): boolean => m.refus === null || !!m.manque;

  const jouerEnApercu = (jeu: Geste): string | null => refusDeMission(jouerLeJeu(apercu!, jeu, null).resultats.find((r) => r.refus)?.refus ?? null, catalogueDu(etat()));
  /** Compose la mission du membre `id` par le geste `jeu`, qui recommence quand il en change. */
  function composer(id: string, jeu: Geste): void {
    if (jouerEnApercu(jeu) !== null) return;
    const avant = jeu.args[1] === 'activite' ? [] : ordres.get(id)?.compose ?? [];
    ordres.set(id, { compose: [...avant, jeu] });
  }
  /** Celui des choix `choix` d'un membre qui l'attend et s'ouvre à lui. */
  const choixLibre = (choix: HerosDInterlude['composition']) => choix.find((c) => !c.valeurs.some((v) => v.choisie) && c.valeurs.some((v) => !v.refus));
  /** Essaie une fois chaque mission ouverte au membre `id` : ce que nul choix ouvert ne complète se ferme avant qu'il ne la choisisse, et la sienne lui reste. */
  function eprouver(id: string): void {
    if (impossibles.has(id)) return;
    const h = vue().heros.find((x) => x.id === id);
    if (!h || h.restantes <= 0) return;
    const avant = ordres.get(id), fermees = new Map<string, string>();
    const cat = catalogueDu(etat());
    for (const m of composees(h)) {
      if (m.refus !== null || avant?.compose[0]?.args[2] === m.id || jouerEnApercu(m.jeu) !== null) continue;
      const { pratiquer, choix } = precisionsDuParticipant(apercu!.partie.etat(), id);
      if (!pratiquer?.refus || choixLibre(choix) || choix.some((c) => c.quantite)) continue;
      const ferme = choix.find((c) => !c.valeurs.some((v) => v.choisie))?.valeurs.find((v) => v.refus)?.refus;
      fermees.set(m.id, refusDeMission(ferme ?? pratiquer.refus, cat)!);
    }
    impossibles.set(id, fermees);
    for (const x of avant?.compose ?? []) jouerEnApercu(x);
  }
  /** Précise la mission du membre `id` par la première valeur ouverte de chaque choix qui l'attend ; `false` : elle ne se complète pas ainsi. */
  function completer(id: string): boolean {
    for (let n = 0; n < 8; n++) {
      const { pratiquer, choix } = precisionsDuParticipant(apercu!.partie.etat(), id);
      if (pratiquer?.refus === null) return true;
      const libre = choixLibre(choix);
      if (!libre) return false;
      composer(id, gesteDe(libre.valeurs.find((v) => !v.refus)!.geste));
    }
    return false;
  }
  function preremplir(h: HerosDInterlude): void {
    const s = apercu!.partie.etat(), cat = catalogueDu(s), heros = porteurParId(s, h.id)!;
    for (const id of defauts) {
      const def = entreeDe('activities', id, cat);
      if (def && !seDonneDOffice(heros, def, cat)) continue;
      const composee = composees(h).find((m) => m.id === id && m.refus === null);
      if (composee) {
        composer(h.id, composee.jeu);
        if (completer(h.id)) return;
        ordres.delete(h.id);
      }
      const directe = directes(h).flatMap((f) => f.missions).find((m) => m.id === id && m.refus === null);
      if (directe) return void ordres.set(h.id, { compose: [], direct: { mission: directe.id, jeu: directe.jeu } });
    }
  }
  /** Ouvre l'interlude sur une partie dérivée de l'état présent, y rejoue les missions données, et préremplit les autres. */
  function relire(): void {
    if (base === etat()) return;
    fermer();
    impossibles.clear();
    base = etat();
    const jeu = auNiveau(campagne.contenu, base.niveau), { reglageDuTour } = jeu;
    apercu = {
      ...rouvrirLaSauvegarde(snapshotSave(base, ''), { ...jeu, ...(reglageDuTour ? { reglageDuTour: { ...reglageDuTour, sansEvenements: true } } : {}) }, () => {}, o.jetons.suivant(), { cadence: 'auto', desFixes: false }),
      lignes: 0, jour: null,
    };
    if (!apercu.partie.etat().interlude) ouvrirLInterlude(apercu, null);
    jouerLesGestesAttendus(apercu, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s)?.cle === 'interlude' ? true : null));
    if (apercu.partie.etat().interlude?.phase === 'achats') jouerEnApercu(VALIDER);
    for (const h of vue().heros) {
      const donnes = ordres.get(h.id);
      ordres.delete(h.id);
      if (donnes?.direct) ordres.set(h.id, donnes);
      else for (const jeu of donnes?.compose ?? []) composer(h.id, jeu);
      if (!ordres.has(h.id) && h.restantes > 0) preremplir(h);
    }
  }

  const missionDe = (h: HerosDInterlude): MembreEnSemaine['mission'] => {
    const direct = ordres.get(h.id)?.direct;
    if (direct) {
      const m = directes(h).flatMap((f) => f.missions).find((x) => cle(x.jeu) === cle(direct.jeu));
      return m ? { id: cle(auNomDe(m.jeu, [h.id], '')), nom: m.nom, effet: m.effet, manque: null } : null;
    }
    const due = h.restantes === 0 && commandesDe(etat()).find((o) => o.heroId === h.id && o.aSolder);
    if (due) return { id: 'commande', nom: t('ecran.semaine.commande'), effet: nomDeLaCommande(due, catalogueDu(etat())), manque: null };
    const tenue = h.composee && composees(h).find((m) => m.id === h.composee!.id);
    return tenue && ordres.has(h.id) ? { id: tenue.id, nom: h.composee!.libelle, effet: tenue.effet ?? h.composee!.enjeu, manque: humanizeRefus(h.pratiquer?.refus ?? null, catalogueDu(etat())) } : null;
  };

  return {
    fermer,
    /** La semaine telle qu'elle se présente, et ce qui s'offre aux membres `ids`. */
    enVue(ids: readonly string[]): SemaineEnVue {
      relire();
      for (const id of ids) eprouver(id);
      const s = etat(), cat = catalogueDu(s), v = vue();
      const bande = new Map(bandeEnScene(s).map((m) => [m.id, m]));
      const membres = v.heros.map((h): MembreEnSemaine => {
        const porteur = porteurParId(s, h.id) ?? porteurParId(apercu!.partie.etat(), h.id)!;
        const membre = bande.get(h.id) ?? { rang: undefined, nommable: false, id: h.id, nom: h.nom, vie: [porteur.wounds.current, porteur.wounds.max] as [number, number], etats: [], bete: activitesDeLaBete(porteur, cat) !== undefined, troupe: null, charge: chargeDuMembre(porteur, cat), px: porteur.xp ?? 0 };
        return { ...membre, mission: missionDe(h) };
      }).sort((a, b) => [...bande.keys()].indexOf(a.id) - [...bande.keys()].indexOf(b.id));
      const [meneurs, hommes] = enTeteEtSuite(membres);
      const choisis = v.heros.filter((h) => ids.includes(h.id));
      const [premier] = choisis;
      const tenues = new Set(membres.filter((m) => ids.includes(m.id)).map((m) => m.mission?.id));
      const tenir = (m: Omit<MissionEnVue, 'tenue'>): MissionEnVue => ({ id: m.id, nom: m.nom, effet: m.effet, issues: m.issues, refus: m.refus, jeu: m.jeu, tenue: tenues.size === 1 && (tenues.has(m.id) || tenues.has(cle(auNomDe(m.jeu, ids, '')))) });
      const communes = (liste: (h: HerosDInterlude) => Omit<MissionEnVue, 'tenue'>[]): MissionEnVue[] => (premier && premier.restantes > 0 ? liste(premier).filter(seMontre).map(tenir) : []);
      /** L'ordre des missions : celles de sa faction, celles qui ne s'offrent pas partout ni à tous, puis les autres. */
      const rangDe = ({ id }: Pick<MissionEnVue, 'id'>): number => (estDeFaction(id, cat) ? 0 : entreeDe('activities', id, cat)?.when !== undefined ? 1 : 2);
      const toutes = communes(composees), autres = premier ? directes(premier) : [];
      const enAvant = [...communes(() => autres.filter((f) => f.nom === null).flatMap((f) => f.missions)), ...toutes.filter((m) => m.effet !== null && !paie(m.id)).sort((a, b) => rangDe(a) - rangDe(b))];
      const restent = apercu!.partie.etat(), restants = new Set(bandeEnScene(restent).map((m) => m.id));
      const groupe = groupeEnScene(s);
      const manque = membres.find((m) => m.mission?.manque);
      const planifie = s.reglageDuTour?.planDOffice && choisis.some((h) => porteurParId(s, h.id)?.career);
      const suivi = choisis.every((h) => suitDOffice(porteurParId(s, h.id)!));
      return {
        ...enTete(s, v.semaines * joursParSemaine(cat)),
        vivres: groupe.vivres, 
        meneurs, groupes: [...new Set(hommes.map((m) => m.mission?.id))].map((id) => hommes.filter((m) => m.mission?.id === id)), prets: pretsDuGroupe(s).filter((h) => membres.some((m) => m.id === h.id)).length, alertes: [...survenuDe(s), ...alertesDe(s, membres, [...bande.values()].filter((m) => !restants.has(m.id)).map((m) => m.nom)), ...(v.gaspille ? [t('ecran.semaine.gaspille', { montant: argentEnMots(v.gaspille) })] : []), ...echeancesDeLInterlude(v).map((e) => e.texte)], commencee: !!s.interlude,
        depots: v.depots.map((d) => ({ id: d.uid, nom: libelleDuDepot(d), effet: t('ecran.semaine.retirer'), issues: [], refus: humanizeRefus(d.refus, cat), jeu: gesteDe(d.geste), tenue: retraits.has(cle(gesteDe(d.geste))) })),
        choix: {
          maux: mauxDe(s, choisis.map((h) => porteurParId(s, h.id)!), cat),
          missions: enAvant,
          familles: [{ nom: t('ecran.semaine.argent'), missions: toutes.filter((m) => paie(m.id)) }, { nom: t('ecran.semaine.autres'), missions: toutes.filter((m) => m.effet === null) }, ...autres.flatMap((f) => (f.nom === null ? [] : [{ nom: f.nom, missions: communes(() => f.missions) }]))].filter((f) => f.missions.length),
          precisions: premier && !ordres.get(premier.id)?.direct && tenues.size === 1 && membres.some((m) => m.id === premier.id && m.mission) ? compositionDeLInterlude(apercu!.partie.etat(), { ...premier, composition: premier.composition.filter((c) => c.axe !== 'activite') }) : [],
          banque: ids.length === 1 && premier ? depotDeLInterlude(apercu!.partie.etat(), premier) : [],
          plan: planifie ? { suivi, jeux: choisis.map((h) => gesteDe({ verbe: NOM_DE_VERBE.fixerLaProgression, args: [h.id, !suivi] })) } : null,
        },
        refus: manque ? t('ecran.semaine.manque', { nom: manque.nom, raison: manque.mission!.manque! }) : null,
      };
    },
    /** Prend le geste `jeu` pour les membres `ids` s'il est de la semaine : leur mission, ce qui la précise, ou un dépôt à reprendre. */
    prendre(jeu: Jeu, ids: readonly string[]): boolean {
      if (!('type' in jeu)) return false;
      relire();
      const v = vue(), geste = jeu as Geste;
      if (v.depots.some((d) => cle(gesteDe(d.geste)) === cle(jeu))) {
        if (!retraits.delete(cle(jeu))) retraits.set(cle(jeu), geste);
        return true;
      }
      for (const id of ids) {
        const h = v.heros.find((x) => x.id === id), sien = auNomDe(geste, ids, id);
        if (!h) continue;
        if (estDuChoix(geste)) {
          composer(id, sien);
          continue;
        }
        const directe = directes(h).flatMap((f) => f.missions).find((m) => cle(m.jeu) === cle(sien));
        if (!directe && geste.type !== NOM_DE_VERBE.deposerALaBanque) return false;
        if (directe?.refus === null || !directe) ordres.set(id, { compose: [], direct: { mission: directe?.id ?? geste.type, jeu: sien } });
      }
      return true;
    },
    /** La semaine se joue : les missions partent à leur tour (`avancer`). */
    lancer(): void { lancee = true; },
    lancee: () => lancee,
    /** Joue la semaine sous le panneau `panneau`, chaque coup remis à `poser`, jusqu'à ce qui demande le joueur (`false`) ou jusqu'à sa fin (`true`) ; qui a joué sa
     *  mission et garde une Activité la reçoit à nouveau de la page, celui à qui un Événement l'a ôtée n'en joue aucune ; une mission
     *  qu'un Événement a fermée se refuse, et la page la redemande. LDB 22 l.5 ; LDB 23 l.5 */
    avancer(poser: (c: CoupJoue) => void, panneau: CoupJoue['panneau']): boolean {
      if (!ouverte && sansInterlude()) return true;
      const jouer = (jeu: Jeu) => poser(jouerLeJeu(o, jeu, panneau));
      if (!ouverte) {
        fermer();
        poser(ouvrirLInterlude(o, panneau));
        ouverte = true;
      }
      const partis = new Set<string>();
      for (;;) {
        if (jouerSansLeJoueur(o, panneau, poser)) return false;
        const s = etat();
        if (!s.interlude) {
          fermer();
          return true;
        }
        const [retrait] = s.interlude.phase === 'achats' ? [] : retraits;
        if (retrait) {
          retraits.delete(retrait[0]);
          jouer(retrait[1]);
          continue;
        }
        const [suivant] = s.interlude.phase === 'achats' ? [] : ordres;
        if (suivant) {
          const [id, { compose, direct }] = suivant;
          ordres.delete(id);
          if (!s.interlude.perHero[id]?.left) continue;
          partis.add(id);
          try {
            for (const jeu of direct ? [direct.jeu] : [...compose, gesteDe({ verbe: NOM_DE_VERBE.fenetreChoisir, args: ['interlude', 'pratiquer', true, id] })]) jouer(jeu);
          } catch (refus) {
            lancee = false;
            throw refus;
          }
          continue;
        }
        if (s.interlude.phase !== 'achats' && [...partis].some((id) => (s.interlude!.perHero[id]?.left ?? 0) > 0)) {
          lancee = false;
          return false;
        }
        jouer(VALIDER);
      }
    },
  };
}

const VALIDER: Intention = { type: NOM_DE_VERBE.fenetreValider, args: ['interlude'] };
export type SemaineAPreparer = ReturnType<typeof preparerLaSemaine>;
