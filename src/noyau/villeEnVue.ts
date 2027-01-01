/**
 * LA VILLE À GOUVERNER, EN VUE (MyEdO/game#7769) : ce que le groupe voit et décide au conseil du lieu où il se tient, ses délibérations,
 * ses voix, ses sièges, ce que la ville a et règle. Les refus et les chances sont ceux des verbes que ses gestes jouent. Lecteur PUR.
 */
import type { Jeu } from './etat';
import { chantierEnVue } from './chantierDuLieu';
import { enceinteDuLieu } from './constructionsDuLieu';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import { SEIGNEUR, type Gouvernement, type ThemesPeses } from '../data/schemas/grammaire/gouvernement';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import { issuePreferee, oppositionA, poidsDuSiege, valeursDuConseil, voixParIssue } from '../engine/gouvernement';
import { etatDeLaJauge, facteurDeLaJauge, jaugeDuCatalogue, jaugesDuPorteur, palierDeLaJauge } from '../engine/jauges';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { integriteDe } from '../engine/persuasion';
import { statutTenu } from '../engine/social';
import { refusDuPrix } from './bourseFlow';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { gagesDeLaVille, humeurNotee } from './affairesDeVille';
import { revenuDesConstructions } from './bourseDuLieu';
import { seatOwns } from './sieges';
import {
  dispenseAuConseil,
  etapeDeLaVoix,
  FACONS_DE_PESER,
  oppositionAuConseil,
  placesLibres,
  prixDeLaVoix,
  refusDeBriguer,
  refusDeParler,
  refusDePeser,
  refusDeProposer,
  refusDeVoter,
} from './siegerEnVille';
import {
  affairesAProposer,
  constructionDeLIssue,
  coutDeLIssue,
  deliberationDe,
  deliberationsOuvertes,
  ECARTER,
  ELIRE,
  cleDElection,
  gouvernementEnPlace,
  gouvernementJoue,
  impotLeve,
  ouvriersDe,
  siegeDuHeros,
  siegesTenus,
  tenueParLaPartie,
  villeDe,
  type Affaire,
  type Deliberation,
  type VilleEnJeu,
} from './villes';
import { placeById, regionDe, type MapPlace } from './worldMap';

/** Ce que le joueur regarde au conseil avant de décider : la délibération, l'issue qu'il défend, la voix, le siège, l'affaire à proposer. */
export interface CompositionAuConseil { deliberation?: string | undefined; issue?: string | undefined; voix?: string | undefined; siege?: string | undefined; affaire?: string | undefined }

const geste = (verbe: GesteDuNoyau['verbe'], args: unknown[], refus: RaisonDuRefus | null): GesteFermable => ({ geste: { verbe, args } as GesteDuNoyau, refus });

/** Ce que l'issue `issue` fait à la ville `place`. */
function effetsDe(s: VilleEnJeu, place: MapPlace, issue: Affaire['issues'][number]) {
  const cat = catalogueDu(s);
  const { effects: effets = {} } = issue;
  const batie = constructionDeLIssue(s, place.id, issue);
  const { impot, guet, corvee, portes, rues } = effets;
  const humeur = humeurNotee(s, place, effets);
  return {
    humeur: humeur ? { jauge: refLabel('jauges', humeur.jauge, undefined, cat), effet: facteurDeLaJauge(jaugeDuCatalogue(humeur.jauge.id, cat), humeur.facteur.id).effet } : null,
    impot: impot ?? null, guet: guet ?? null, corvee: corvee === true, portes: portes ? { fouille: portes.controle !== undefined } : null, rues: rues ?? null, construit: batie ? { nom: batie.label, jours: batie.construction.jours } : null,
  };
}

/** Le conseil de la ville où le groupe se tient, tel que ses lecteurs le partagent : ses héros, ceux du siège local (`miens`), et ceux d'entre
 *  eux qui y votent. */
interface AuConseil { s: VilleEnJeu; place: MapPlace; g: Gouvernement; joue: Gouvernement; siens: readonly Combatant[]; miens: readonly Combatant[]; electeurs: readonly Combatant[] }

const jours = (s: Jeu, echeance: number) => Math.max(0, dayIndex(echeance) - dayIndex(s.gameTime));

/** La délibération `d` de clé `cle`, ce que pèse chacune de ses issues ; `voter` : le héros qui voterait chacune, et son refus. */
function lue({ s, place, joue, miens, electeurs }: AuConseil, cle: string, d: Deliberation, compose: CompositionAuConseil) {
  const voix = voixParIssue(joue, d.issues, d.positions);
  const catalogue = entreeDe('affairesDeVille', cle, catalogueDu(s))?.issues;
  const seigneur = joue.seigneur && !joue.seigneur.absent ? d.duSeigneur ?? issuePreferee(joue.seigneur.penchants, d.issues) : undefined;
  const pese = (id: string) => voix[id] + (seigneur === id && joue.seigneur!.seuil === undefined ? 1 : 0);
  const enTete = [...d.issues].sort((a, b) => pese(b.id) - pese(a.id))[0];
  const issues = d.issues.map((i) => {
    const issue = catalogue?.find((x) => x.id === i.id);
    const position = (h: Combatant) => (tenueParLaPartie(s, place.id, s.compagnieDuGroupe) ? d.duSeigneur : d.positions[h.id]);
    const votant = electeurs.find((h) => position(h) !== i.id && h.id !== d.candidat) ?? electeurs[0] ?? miens[0];
    const refus = !votant ? { motif: 'sansVoixAuConseil' as const } : refusDeVoter(s, s.compagnieDuGroupe, votant.id, cle, i.id) ?? (position(votant) === i.id ? { motif: 'voixAcquise' as const } : null);
    return {
      id: i.id, nom: i.label, voix: voix[i.id], sinon: i.id === d.sinon, duSeigneur: seigneur === i.id, cout: issue ? coutDeLIssue(s, place.id, issue) : 0,
      effets: issue ? effetsDe(s, place, issue) : null, oppose: oppositionA(joue, i, d.dites)?.label ?? null, voter: geste('voterAuConseil', [s.compagnieDuGroupe, votant?.id ?? '', cle, i.id], refus),
    };
  });
  return { id: cle, nom: d.label, jours: jours(s, d.echeance), election: d.candidat !== undefined, issues, choisie: issues.find((i) => i.id === compose.issue) ?? issues.find((i) => i.id === enTete?.id)! };
}

/** Ce dont une voix se soucie d'abord ; `null` : de rien de plus. */
const souciDe = (penchants: ThemesPeses = {}): keyof ThemesPeses | null =>
  (Object.entries(penchants) as [keyof ThemesPeses, number][]).reduce<[keyof ThemesPeses | null, number]>((mieux, x) => (x[1] > mieux[1] ? x : mieux), [null, 0])[0];

/** Les voix du conseil sur la délibération `d`, celles à gagner d'abord, leur souci (`souciDe`), vers quoi elles penchent, et ce que le groupe obtiendrait de celle qu'il regarde. EERC 100 l.63 */
function lesVoix(conseil: AuConseil, cle: string, d: Deliberation, pour: string, compose: CompositionAuConseil) {
  const { s, place, g, joue, miens } = conseil;
  const { tentatives = {}, percees = {} } = villeDe(s, place.id);
  const nomDeLIssue = (id: string | undefined) => d.issues.find((i) => i.id === id)?.label ?? null;
  const aGagner = (x: { siege: boolean; acquise: boolean; hostile: boolean }) => x.siege && !x.acquise && !x.hostile;
  const tous = [
    ...(joue.seigneur && !joue.seigneur.absent && joue.seigneur.seuil === undefined ? [{ id: SEIGNEUR, label: joue.seigneur.label, corps: undefined, souci: souciDe(joue.seigneur.penchants), penche: d.duSeigneur ?? issuePreferee(joue.seigneur.penchants, d.issues), poids: null, veto: false }] : []),
    ...joue.sieges.map((x) => ({ id: x.id, label: x.label, corps: x.corps, souci: souciDe(x.penchants), penche: d.positions[x.id], poids: poidsDuSiege(x), veto: x.veto === true })),
  ].map(({ label, penche, ...x }) => ({
    ...x, nom: label, siege: g.sieges.find((y) => y.id === x.id)?.label !== undefined || x.id === SEIGNEUR, penche: nomDeLIssue(penche), acquise: penche === pour,
    integrite: percees[x.id] ? dataLabel(integriteDe(percees[x.id].integrite, catalogueDu(s)).label) : null, lassitude: tentatives[x.id] ?? 0, hostile: (tentatives[x.id] ?? 0) >= valeursDuConseil(catalogueDu(s)).tentatives,
  })).sort((a, b) => Number(aGagner(b)) - Number(aGagner(a)));
  const vue = tous.find((x) => x.id === compose.voix) ?? tous[0];
  const essai = <P extends Parameters<typeof etapeDeLaVoix>[4]>(p: P, jouer: (heros: string) => GesteFermable) => {
    const [mieux] = miens.map((h) => {
      const contre = oppositionAuConseil(s, place.id, g, h, p), etape = etapeDeLaVoix(s, place.id, g, h, p);
      const du = p.facon === 'subornation' ? prixDeLaVoix(s, { lieu: place.id, g, heros: h, ...p }) : null;
      const bourse = p.facon === 'subornation' ? toBrass(bourseOf(h)) : null;
      const sansTest = du !== null || dispenseAuConseil(s, h, p.facon) !== undefined;
      return { h, etape, contre, prix: du && toBrass(du.montant), sansTest, merite: [sansTest ? Infinity : etape.target! - (contre?.valeur ?? 0), Number(!du || refusDuPrix(s, du) === null), du ? -toBrass(du.montant) : 0, bourse ?? 0] };
    }).sort((a, b) => a.merite.reduce((ecart, n, i) => ecart || (n === b.merite[i] ? 0 : b.merite[i] - n), 0));
    return mieux ? [{
      facon: p.facon, heros: nomDe(mieux.h), chance: mieux.etape.target!, prix: mieux.prix, sansTest: mieux.sansTest, test: mieux.etape.rollLabel ?? '', difficulte: mieux.etape.difficulty!,
      contre: mieux.contre && { valeur: mieux.contre.valeur, test: testSkillLabel(mieux.contre.test, catalogueDu(s)) ?? '' }, ...jouer(mieux.h.id),
    }] : [];
  };
  return {
    tous, vue,
    peser: vue === undefined ? [] : FACONS_DE_PESER.flatMap((facon) => essai({ deliberation: cle, voix: vue.id, issue: pour, facon },
      (id) => geste('peserSurUneVoix', [s.compagnieDuGroupe, id, cle, vue.id, pour, facon], refusDePeser(s, s.compagnieDuGroupe, id, cle, vue.id, pour, facon)))),
    parler: essai({ deliberation: cle, voix: null, issue: pour, facon: 'discours' }, (id) => geste('parlerAuConseil', [s.compagnieDuGroupe, id, cle, pour], refusDeParler(s, s.compagnieDuGroupe, id, cle, pour)))[0] ?? null,
  };
}

/** Les sièges du conseil, ceux en élection puis ceux à prendre d'abord, qui les tient, l'élection qui y court, et le héros qui se présenterait à celui que l'on regarde. MSR 22 l.21 */
function lesCharges({ s, place, g, joue, siens, miens }: AuConseil, compose: CompositionAuConseil) {
  const { scrutins = {} } = villeDe(s, place.id);
  const nom = (id: string) => siens.find((h) => h.id === id);
  const sieges = g.sieges.map((x) => {
    const d = scrutins[x.id] && deliberationDe(s, place.id, g, cleDElection(x.id));
    const voix = d && voixParIssue(joue, d.issues, d.positions);
    return {
      id: x.id, nom: x.label, corps: x.corps ?? null, souci: souciDe(x.penchants), assis: siegesTenus(s, place.id, x.id).map((h) => h.id), voix: poidsDuSiege(x), pourvu: x.pourvu ?? null, ouvertA: x.ouvertA?.map((c) => refLabel('classes', c, undefined, catalogueDu(s))) ?? null, libre: placesLibres(s, place.id, x) > 0,
      tenus: siegesTenus(s, place.id, x.id).flatMap(({ id }) => { const h = nom(id); return h ? [nomDe(h)] : []; }),
      election: d && voix ? { jours: jours(s, d.echeance), candidat: d.issues.find((i) => i.id === ELIRE)!.label, pour: voix[ELIRE], contre: voix[ECARTER], total: joue.sieges.reduce((n, y) => n + (y.id === d.candidat ? 0 : poidsDuSiege(y)), 0) } : null,
    };
  }).sort((a, b) => Number(!!b.election) - Number(!!a.election) || Number(b.libre) - Number(a.libre));
  const vu = sieges.find((x) => x.id === compose.siege) ?? sieges[0];
  const essais = miens.map((h) => ({ h, refus: refusDeBriguer(s, s.compagnieDuGroupe, h.id, vu.id) }));
  const candidat = essais.find((x) => x.refus === null) ?? essais[0];
  return {
    sieges, vu, statutExige: valeursDuConseil(catalogueDu(s)).statutDuConseiller,
    briguer: candidat ? { nom: nomDe(candidat.h), statut: statutTenu(candidat.h, catalogueDu(s)), ...geste('briguerUnSiege', [s.compagnieDuGroupe, candidat.h.id, vu.id], candidat.refus) } : null,
  };
}

/** Ce que la ville a, ce qu'elle règle, et ce que le groupe peut proposer d'y changer. EDOC 027 l.5-7 ; EDO 74 l.9 */
function laVille(conseil: AuConseil, compose: CompositionAuConseil) {
  const { s, place, g, miens, electeurs } = conseil;
  const cat = catalogueDu(s);
  const { caisse, impot = 'ordinaire', rues = 'tenues', corvee, affaires } = villeDe(s, place.id);
  const regles = affairesAProposer(s).map((a) => ({ id: a.id, nom: a.label, touche: a.issues.flatMap((i) => Object.keys(i.effects ?? {}))[0] ?? null, ouverte: affaires?.[a.id] !== undefined }));
  const vue = regles.find((r) => r.id === compose.affaire) ?? regles[0];
  const deliberation = vue && deliberationDe(s, place.id, g, vue.id, { echeance: s.gameTime });
  const qui = electeurs.find((h) => refusDeProposer(s, s.compagnieDuGroupe, h.id, vue?.id ?? '', vue ? deliberation!.sinon : '') === null) ?? electeurs[0] ?? miens[0];
  return {
    caisse, impot, corvee: corvee === true, fouille: place.controle !== undefined, recettes: impotLeve(s, place.id, impot), gages: gagesDeLaVille(s, place) * joursParSemaine(cat), constructions: revenuDesConstructions(s, place) * joursParSemaine(cat), rues: { soin: rues, ouvriers: ouvriersDe(s, place.id, rues) },
    chantier: chantierEnVue(s, place.id), guet: { hommes: nombreDHommes(place.effectif, 'guet'), complet: place.guet?.complet ?? null },
    humeurs: jaugesDuPorteur('lieu', cat).map((j) => {
      const { score } = etatDeLaJauge(s.postesDesLieux[place.id]?.jauges, j);
      return { id: j.id, nom: j.label, score, max: Math.max(j.base, ...(j.paliers ?? []).map((p) => p.max ?? 0)), palier: palierDeLaJauge(j, score)?.label ?? null };
    }),
    regles, vue: vue && deliberation ? { ...lue(conseil, vue.id, deliberation, compose), regle: vue } : null,
    proposer: (issue: string) => geste('proposerUneAffaire', [s.compagnieDuGroupe, qui?.id ?? '', vue?.id ?? '', issue], qui && vue ? refusDeProposer(s, s.compagnieDuGroupe, qui.id, vue.id, issue) : { motif: 'sansVoixAuConseil' }),
  };
}

/** Le conseil de la ville où se tient le groupe, ce que `compose` y regarde compris ; `null` : en route, ou un lieu que nul conseil ne gouverne. */
export function villeEnVue(partie: Jeu & Partial<CatalogueDeLaPartie>, compose: CompositionAuConseil = {}) {
  const s: VilleEnJeu = { ...partie, catalogue: catalogueDu(partie) };
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  const place = groupe?.position && s.worldMap ? placeById(s.worldMap, groupe.position.lieu) : undefined;
  const g = place && gouvernementEnPlace(s, place);
  if (!groupe || !place || !g) return null;
  const siens = effectifDeLaCompagnie(s, groupe.id).filter((h) => !h.dead);
  const seigneur = tenueParLaPartie(s, place.id, groupe.id);
  const joue = gouvernementJoue(s, place.id, g);
  const assis = siens.flatMap((h) => { const siege = siegeDuHeros(s, place.id, h.id); return siege === undefined ? [] : [{ h, siege: g.sieges.find((x) => x.id === siege)!.label }]; });
  const miens = siens.filter((h) => seatOwns(s, s.net.mySeat, h.id));
  const conseil: AuConseil = { s, place, g, joue, siens, miens, electeurs: seigneur ? miens : assis.map((x) => x.h).filter((h) => miens.includes(h)) };
  const cles = deliberationsOuvertes(villeDe(s, place.id));
  const regardee = cles.find((cle) => cle === compose.deliberation) ?? cles[0];
  const deliberations = cles.map((cle) => lue(conseil, cle, deliberationDe(s, place.id, g, cle)!, cle === regardee ? compose : {}));
  const vue = deliberations.find((d) => d.id === regardee) ?? null;
  return {
    nom: place.label, taille: place.taille ?? null, clos: enceinteDuLieu(s, place) !== undefined, region: regionDe(s.worldMap, { lieu: place.id })?.label ?? null, conseil: g.label,
    seigneur: g.seigneur ? { nom: g.seigneur.label, absent: g.seigneur.absent === true, seuil: g.seigneur.seuil ?? null, duGroupe: seigneur } : null,
    departage: g.sieges.find((x) => x.id === g.departage?.id)?.label ?? null,
    assis: assis.map(({ h, siege }) => ({ id: h.id, nom: nomDe(h), siege })),
    deliberations, vue, voix: vue ? lesVoix(conseil, vue.id, deliberationDe(s, place.id, g, vue.id)!, vue.choisie.id, compose) : null,
    charges: g.sieges.length ? lesCharges(conseil, compose) : null, ville: laVille(conseil, compose),
  };
}
