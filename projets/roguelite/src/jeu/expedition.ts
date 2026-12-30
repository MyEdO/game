/**
 * L'expédition : départ, salles, soins, prière et provisions en route, retour, repos des absents, victoire.
 */
import { avecSigne } from '../../../../src/lib/avecSigne';
import {
  COND,
  voiesTentables,
  agirAuHameau,
  drapeauDuBoss,
  HAMEAU,
  TROPHEE,
  unitesDuTrapping,
  opsSurLeGroupe,
  type FlowDeScene,
  entrerEnCombat,
  jouerLeCombatDansLaPartie,
  ramassageDesLots,
  jouerLEpreuveDans,
  partiesDuTest,
  isConditionLocked,
  isOutOfAction,
  refusDeDetermination,
  humanizeRefus,
  gesteDeDetermination,
  gesteDeDormir,
  gesteDeLaisserPasserLeTemps,
  gainDePX,
  aubeApresNuits,
  MINUTES_PER_DAY,
  NOM_DE_VERBE,
  gesteDeLObjet,
  gesteDIncanter,
  saitSoigner,
  soignerUnCompagnon,
  verdictDuSoin,
  previsualiserLeTest,
  testSkillLabel,
  type SujetDuJet,
  viseeDuSoin,
  type Resultat,
  type IssueDuCombat,
  type RencontreClose,
  type Visee,
  deElide,
  maladies,
  souillure,
  formatMoney,
  fromBrass,
  toBrass,
  unitesDeLObjet,
  PA_PER_CO,
  type Combatant,
  type Money,
  TAILLE_DU_GROUPE,
  argentAuGroupe,
} from '../noyau';

import {
  BUTIN_DES_SALLES,
  DESTINATIONS,
  EPREUVES,
  type IdActionAJet,
  LIEUX_DE_SEJOUR,
  MUNITIONS,
  PRIERE_DE_SOIN,
  PX_PAR_SALLE,
  SEMAINE_DE_REPOS,
  TROPHEES,
  TypeDeSalle,
  ACTIONS_A_JET,
  CAMP,
  RENCONTRES,
  SOIN_EN_ROUTE,
  type SalleAJet,
  CONSIGNES,
  RANG_DU_ROLE,
  type Rang,
  roleDe,
} from './valeurs';
import { PartieDuRoguelite, Heros, Salle, renouvelerLesCandidats } from './etat';
import { auComptoir, auNoyau, bourseDe, choisir, enCouronnes, heros, jouerDesGestes, mouvoirLaBourse, noter, tirer } from './outils';
import { constater, FAIT, flowDuFait, jouerLeFait } from './quete';
import { installerLesResidents } from './sejours';

export const destinationsOuvertes = (e: PartieDuRoguelite) => DESTINATIONS.filter((d) => d.palier <= e.niveaux.cartographe);
/** Le héros porte-t-il un À Terre verrouillé ? LDB 18 l.15 */
export const aTerre = (h: Heros): boolean => h.c.conditions.some((x) => x.id === COND.aTerre && isConditionLocked(x, h.c));
export const valide = (h: Heros): boolean => !isOutOfAction(h.c) && !aTerre(h);
/** En état de partir : valide, et sans séjour en cours. */
export const disponible = (h: Heros): boolean => valide(h) && !h.sejour;
/** Le séjour en cours du héros, dit : le bâtiment et les jours qui restent ; `null` sans séjour. */
export const sejourDit = (h: Heros): string | null =>
  (h.sejour ? `${LIEUX_DE_SEJOUR[h.sejour.ou].nom} encore ${h.sejour.reste} jour${h.sejour.reste > 1 ? 's' : ''}.` : null);
/** Pourquoi un héros ne peut pas partir, ou `null` s'il le peut. */
export const refusDeDepart = (h: Heros): string | null => sejourDit(h) ?? (!valide(h) ? 'Hors de combat : il doit se remettre au hameau.' : null);

const estUneRencontre = (t: TypeDeSalle): boolean => (RENCONTRES as readonly TypeDeSalle[]).includes(t);
/** Le rang du héros à l'entrée d'une rencontre : celui où le joueur l'a placé, sinon celui du rôle de sa carrière. */
export const rangDe = (e: PartieDuRoguelite, h: Heros): Rang => h.rang ?? RANG_DU_ROLE[roleDe(h.c.career, e.etat.catalogue) ?? 'front'];
/** Place le héros `id` au rang `rang`. */
export function placer(e: PartieDuRoguelite, id: string, rang: Rang): void {
  const h = heros(e, id);
  if (h) e.modifierLeSuivi(id, (suivi) => { suivi.rang = rang; });
}
/** Donne au héros `id` la consigne de combat de doctrine `doctrine` (`CONSIGNES`) ; `null` rend la doctrine au noyau. */
export function consigner(e: PartieDuRoguelite, id: string, doctrine: string | null): void {
  const h = heros(e, id);
  const c = CONSIGNES.find((x) => x.doctrine === doctrine);
  if (!h || !c) return;
  if (c.doctrine) h.c.aiDoctrine = c.doctrine;
  else delete h.c.aiDoctrine;
}
/** La consigne de combat du héros (`CONSIGNES`). */
export const consigneDe = (h: Heros) => CONSIGNES.find((x) => x.doctrine === (h.c.aiDoctrine ?? null))!;

/** Part vers `destinationId` avec le `groupe` : un combat d'abord, des salles tirées, un camp, puis le maître. Valeurs
 *  d'adaptation, #5051. */
export function partir(e: PartieDuRoguelite, destinationId: string, groupe: string[]): string | null {
  const d = DESTINATIONS.find((x) => x.id === destinationId);
  if (!d || d.palier > e.niveaux.cartographe) return 'Destination inconnue.';
  const choisis = Array.from(new Set(groupe), (id) => heros(e, id)).filter((h): h is Heros => !!h && disponible(h));
  if (!choisis.length) return 'Choisissez au moins un héros valide.';
  if (choisis.length > TAILLE_DU_GROUPE) return `${TAILLE_DU_GROUPE} héros au plus.`;
  const rng = tirer(e);
  const salles: Salle[] = [];
  for (let i = 0; i < d.salles - 1; i++) {
    const t = rng.int(1, 100);
    const type: TypeDeSalle = i === 0 ? 'combat' : i === d.salles - 2 ? 'camp' : t <= 50 ? 'combat' : t <= 70 ? 'elite' : t <= 85 ? 'camp'
      : t <= 93 && !salles.some((s) => estUneRencontre(s.type)) ? choisir(rng, RENCONTRES) : 'tresor';
    salles.push({ type, ennemis: type === 'combat' ? choisir(rng, d.meutes) : type === 'elite' ? choisir(rng, d.elites) : [], faite: false });
  }
  salles.push({ type: 'boss', ennemis: d.boss, faite: false });
  composerLeGroupe(e, choisis);
  const engages = e.engages;
  e.modifierContenu((contenu) => { contenu.expedition = {
    destination: d.id, salles, index: 0, bourseAuDepart: bourseDe(engages), tropheesAuDepart: tropheesDuGroupe(e), px: 0, prieres: [],
    munitions: Object.fromEntries(engages.map((h) => [h.c.id, munitionsDe(h)])),
  }; });
  const refusDuFait = constater(e, FAIT.expeditionPartie);
  return installerLesResidents(e) ?? refusDuFait;
}

const TYPES_DE_MUNITION = new Set(Object.values(MUNITIONS));
/** Les munitions que porte un héros, par objet du catalogue. */
function munitionsDe(h: Heros): Record<string, number> {
  const n: Record<string, number> = {};
  for (const i of h.c.items ?? []) if (i.trappingId && TYPES_DE_MUNITION.has(i.trappingId)) n[i.trappingId] = (n[i.trappingId] ?? 0) + unitesDeLObjet(i);
  return n;
}
/** Valeur d'adaptation : au retour, chacun ramasse ses flèches, carreaux et pierres ; il repart avec ce qu'il avait. */
function ramasserLesMunitions(
  e: PartieDuRoguelite, voyageurs: readonly string[], munitions: NonNullable<PartieDuRoguelite['expedition']>['munitions'],
): string | null {
  const remises = Object.fromEntries(voyageurs.flatMap((idDuHeros) => {
    const h = e.heros(idDuHeros);
    if (!h || h.c.dead) return [];
    const avant = munitions?.[idDuHeros] ?? {};
    const maintenant = munitionsDe(h);
    const dotations = Object.entries(avant).flatMap(([id, n]) => {
      const manque = n - (maintenant[id] ?? 0);
      return manque > 0 ? [{ ref: { id }, n: manque }] : [];
    });
    return dotations.length ? [[idDuHeros, dotations] as const] : [];
  }));
  return Object.keys(remises).length ? humanizeRefus(e.remettreLesDotations(remises).refus ?? null, e.etat.catalogue) : null;
}

export const herosDuGroupe = (e: PartieDuRoguelite): Heros[] => e.expedition ? e.engages : [];
const tropheesDuGroupe = (e: PartieDuRoguelite): number => unitesDuTrapping(e.etat.party, TROPHEE);
export const tropheesDeLExpedition = (e: PartieDuRoguelite): number => Math.max(0, tropheesDuGroupe(e) - (e.expedition?.tropheesAuDepart ?? 0));

/** La sélection garde son ordre. Le rang, explicite ou issu du rôle, s'applique aussi entre deux salles. #4990 */
function composerLeGroupe(e: PartieDuRoguelite, groupe: readonly Heros[]): void {
  const avant = e.etat.party.map((h) => h.id);
  const ids = groupe.map((h) => h.c.id);
  if (avant.length !== ids.length || ids.some((id, i) => avant[i] !== id)) {
    for (const id of avant) e.envoyer({ type: NOM_DE_VERBE.mettreEnReserve, args: [id] });
    for (const id of ids) e.envoyer({ type: NOM_DE_VERBE.engagerLeHeros, args: [id] });
  }
  for (const h of groupe) {
    const rang = rangDe(e, h);
    if (!h.c.dead && h.c.rangDeCombat !== rang) e.envoyer({ type: NOM_DE_VERBE.affecterAuRang, args: [h.c.id, rang] });
  }
}

export const destinationCourante = (e: PartieDuRoguelite) => DESTINATIONS.find((d) => d.id === e.expedition?.destination);
/** Le gain de l'expédition : ce que les bourses du groupe portent au-delà de leur somme au départ, rien hors
 *  expédition. */
export const gainDeLExpedition = (e: PartieDuRoguelite): Money =>
  fromBrass(e.expedition ? Math.max(0, toBrass(bourseDe(herosDuGroupe(e))) - toBrass(e.expedition.bourseAuDepart)) : 0);
/** Fait passer `somme` par la bourse du groupe de l'expédition, là où il se tient (`mouvoirLaBourse`). */
const mouvoirLaBourseDuGroupe = (e: PartieDuRoguelite, somme: Money, signe: 1 | -1): void => mouvoirLaBourse(e, herosDuGroupe(e), somme, signe, destinationCourante(e)!.nom);

/** Utilise, entre deux salles, la provision `uid` du héros `id` : le noyau applique l'objet ou dit pourquoi il le garde. */
export function utiliserUneProvision(e: PartieDuRoguelite, id: string, uid: string): string {
  const h = herosDuGroupe(e).find((x) => x.c.id === id);
  return h ? auNoyau(e, h, [gesteDeLObjet(h.c.id, uid, 'utiliser')]) : 'Héros introuvable.';
}

/** Pourquoi le héros `h` ne peut pas se relever, ou `null` s'il le peut (`refusDeDetermination`). LDB 17 l.61 */
export const refusDeSeRelever = (h: Heros): string | null => humanizeRefus(refusDeDetermination(h.c, COND.aTerre) ?? null);

/** Entre deux salles, le héros `id` dépense un point de Détermination pour retirer son À Terre
 *  (`depenserLaDetermination`), ou dit pourquoi il ne le peut pas (`refusDeSeRelever`). LDB 17 l.61 */
export function seRelever(e: PartieDuRoguelite, id: string): string {
  const h = herosDuGroupe(e).find((x) => x.c.id === id);
  if (!h) return 'Héros introuvable.';
  return refusDeSeRelever(h) ?? auNoyau(e, h, [(s) => gesteDeDetermination(s, id, 'retirerUnEtat', COND.aTerre)]);
}

/** Le Béni `id` peut-il encore prier pour soigner pendant cette expédition ? */
export const peutPrier = (e: PartieDuRoguelite, h: Heros): boolean =>
  !!e.expedition && !e.expedition.prieres.includes(h.c.id) && valide(h) && (h.c.spells ?? []).includes(PRIERE_DE_SOIN);

/** La prière de soin du Béni `id` sur le compagnon `cibleId`, une fois par expédition : le noyau lance la Bénédiction. */
export function prier(e: PartieDuRoguelite, id: string, cibleId: string): string {
  const groupe = herosDuGroupe(e);
  const pretre = groupe.find((h) => h.c.id === id);
  if (!pretre || !peutPrier(e, pretre)) return 'Pas de prière possible.';
  e.modifierContenu((c) => { c.expedition!.prieres.push(id); });
  return jouerDesGestes(e, [gesteDIncanter(id, PRIERE_DE_SOIN, cibleId)]).journal.slice(-2).join(' ');
}

/** Ce qu'une épreuve laisse sur un héros : ses Blessures avant et après s'il en a perdu, sa Corruption avant et après
 *  face à son seuil si elle a changé (`souillure`), les maladies qu'il a contractées (`maladies`) et les mutations qui
 *  l'ont gagné. */
export interface Victime {
  id: string; nom: string; blessures?: { avant: number; apres: number; max: number };
  corruption?: { avant: number; apres: number; seuil: number }; maladies: string[]; mutations: string[];
}
/** Une épreuve jouée (`jouerLEpreuve`) : qui a jeté (id et nom), le Test, son issue et ses DR, chaque héros qu'elle
 *  marque (`Victime`), les CO prises (perdues, si elles sont négatives) et le nom de la bourse, et ce que dit l'issue. */
export interface EpreuveDuRecit {
  testeur: string; nom: string; competence: string; difficulte: string; reussite: boolean; dr: number;
  victimes: Victime[]; or: number; bourse: string; dit: string;
}

/** Ce que l'épreuve a laissé sur le héros, de `avant` à `apres`, s'il en garde une marque (`Victime`). */
function marques(avant: Combatant, apres: Combatant): Victime | undefined {
  const [s0, s1] = [souillure(avant), souillure(apres)];
  const portees = new Set(maladies(avant).map((m) => m.label));
  const manque = (c: Combatant) => c.wounds.max - c.wounds.current;
  const v: Victime = {
    id: apres.id, nom: apres.label,
    ...(manque(apres) > manque(avant) ? { blessures: { avant: avant.wounds.current, apres: apres.wounds.current, max: apres.wounds.max } } : {}),
    ...(s1.points !== s0.points ? { corruption: { avant: s0.points, apres: s1.points, seuil: s1.seuil } } : {}),
    maladies: maladies(apres).map((m) => m.label).filter((l) => !portees.has(l)), mutations: s1.mutations.slice(s0.mutations.length),
  };
  return v.blessures || v.corruption || v.maladies.length || v.mutations.length ? v : undefined;
}
/** Les lignes du récit d'une `Victime`. */
const lignesDeVictime = ({ nom, blessures: b, corruption: c, ...v }: Victime): string[] => [
  ...(b ? [`${nom} est touché·e : ${b.apres}/${b.max} Blessures.`] : []),
  ...(c ? [`${nom} : Corruption de ${c.avant} à ${c.apres} / ${c.seuil}.`] : []),
  ...v.maladies.map((m) => `${nom} contracte : ${m}.`),
  ...v.mutations.map((m) => `${nom} mute : ${m}.`),
];
/** Le récit d'une salle ; `combat` : le combat que la salle a livré, qu'on revoit ; `combatAVenir` : l'épreuve ratée
 *  tourne au combat, que la salle livre au prochain `avancer` ; `franchie` : la salle est franchie (`franchir`). */
export interface RecitDeSalle { titre: string; lignes: string[]; combat?: IssueDuCombat; fin?: 'defaite' | 'succes'; epreuve?: EpreuveDuRecit; combatAVenir?: true; franchie?: true }

/** Le combat d'une salle, entré dans la partie de la compagnie (`entrerEnCombat`) : le résultat de son entrée, que
 *  l'écran du combat ne reprend pas, et sa solde, qui rend le récit de la salle depuis l'issue du combat, sa rencontre
 *  close (`soldeDuCombat`). Repris d'une partie rechargée, sa bataille ouverte, il n'a que sa solde (`combatRepris`). */
export interface CombatDeSalle { entree: Resultat; solder: (combat: IssueDuCombat & RencontreClose) => RecitDeSalle }

/** Une action d'une salle à choix : une action à jet, passer son chemin, ou au camp se reposer. */
export type ActionDeSalle = IdActionAJet | 'passer' | 'reposer';
/** La salle courante attend-elle le choix d'une action ? */
export const salleAChoisir = (e: PartieDuRoguelite): boolean => !!e.expedition?.salles[e.expedition.index]?.ouverte;

/** Pourquoi le héros `h` ne peut pas tenter l'`action`, ou `null` s'il le peut. LDB 09 l.30 */
export function refusDAction(e: PartieDuRoguelite, h: Heros, action: IdActionAJet): string | null {
  if (!valide(h)) return 'Hors de combat.';
  const { flux } = ACTIONS_A_JET[action].epreuve;
  return voiesTentables(h.c, flux).length ? null : `Ne sait tenter ni ${partiesDuTest(flux, e.etat.catalogue).voies.join(' ni ')}.`;
}

/** Visée du Test de l'action pour ce héros : sur la `voie` choisie parmi celles qu'il peut tenter (`voiesTentables`),
 *  sinon sur la meilleure ; la Compétence est celle de la voie visée (`teste`). LDB 12 l.195 */
export function viseeDAction(e: PartieDuRoguelite, h: Heros, action: IdActionAJet, voie?: SujetDuJet): Visee | undefined {
  if (!valide(h)) return undefined;
  const { flux } = ACTIONS_A_JET[action].epreuve;
  if (!voiesTentables(h.c, flux).length) return undefined;
  const test = voie ? { ...flux.test, ...voie, ou: undefined } : flux.test;
  const apercu = previsualiserLeTest(e.etat, [h.c.id], { test: { ...test, testeur: h.c.id, noSupport: true } });
  if (!apercu?.teste) return undefined;
  return {
    competence: testSkillLabel(apercu.teste),
    cible: apercu.seuil,
    chances: Math.round(100 * apercu.chances),
  };
}

/** Ce que le `soigneur` viserait au soin du héros `h` (`viseeDuSoin`), ou `undefined` sur un refus (`refusDuPatient`). */
const viseeDuSoinDe = (e: PartieDuRoguelite, soigneur: Heros, h: Heros): Visee | undefined => {
  if (refusDuPatient(soigneur, h, e)) return undefined;
  const v = viseeDuSoin(soigneur.c, h.c, e.etat);
  return 'refus' in v ? undefined : v;
};

/** Ce que le héros `h` viserait au mieux en soignant : sa meilleure visée parmi les blessés du groupe qu'il peut soigner
 *  (`viseeDuSoinDe`), ou `undefined`. */
export const viseeDuSoigneur = (e: PartieDuRoguelite, h: Heros): Visee | undefined =>
  herosDuGroupe(e).map((p) => viseeDuSoinDe(e, h, p)).reduce<Visee | undefined>((m, v) => (v && (!m || v.chances > m.chances) ? v : m), undefined);

/** Pourquoi le héros `h` ne sait pas soigner, ou `null` s'il le sait. LDB 09 l.30 */
const refusDeLaGuerison = (h: Heros): string | null =>
  !valide(h) ? 'Hors de combat.' : saitSoigner(h.c) ? null : 'Ne sait pas tenter la Guérison.';

/** Pourquoi le héros `h` ne peut pas soigner entre deux salles, ou `null` s'il le peut : il sait soigner, et un autre
 *  héros du groupe peut recevoir son soin (`refusDuPatient`). LDB 09 l.30 */
export const refusDuSoigneur = (e: PartieDuRoguelite, h: Heros): string | null =>
  refusDeLaGuerison(h) ?? (herosDuGroupe(e).some((p) => !refusDuPatient(h, p, e)) ? null : 'Personne à soigner.');

/** Pourquoi le `soigneur` ne peut pas soigner le héros `h`, ou `null` s'il le peut : le soigneur, un autre héros que
 *  lui, puis le verdict de l'infirmerie du noyau (`verdictDuSoin`), un jet de Guérison par patient et par rencontre
 *  compris. LDB 09 l.260 */
export function refusDuPatient(soigneur: Heros, h: Heros, e: PartieDuRoguelite): string | null {
  const refus = refusDeLaGuerison(soigneur) ?? (h.c.id === soigneur.c.id ? 'Le soigneur soigne un autre héros.' : null);
  if (refus) return refus;
  const verdict = verdictDuSoin(soigneur.c, h.c, e.etat);
  return 'refus' in verdict ? verdict.refus : null;
}

/** Entre deux salles, le héros `soigneurId` soigne le héros `patientId` par l'infirmerie du noyau
 *  (`soignerUnCompagnon`) : rend le récit du soin, ou pourquoi il est refusé (`refusDuPatient`). */
export function soignerEnRoute(e: PartieDuRoguelite, soigneurId: string, patientId: string): RecitDeSalle | string {
  const groupe = herosDuGroupe(e);
  const soigneur = groupe.find((g) => g.c.id === soigneurId);
  const patient = groupe.find((g) => g.c.id === patientId);
  if (!soigneur || !patient) return 'Choisissez le soigneur et le blessé.';
  const refus = refusDuPatient(soigneur, patient, e);
  if (refus) return refus;
  const r = soignerUnCompagnon(e.session, soigneur.c, patient.c);
  if ('refus' in r) return r.refus;
  return { titre: SOIN_EN_ROUTE.titre, lignes: r.journal.length ? r.journal : [`${patient.c.label} : le soin n’apporte rien.`] };
}

/** Joue l'`action` choisie dans la salle ouverte. Une action à jet se joue sur le seul héros `herosId`, testeur et
 *  cible de l'échec, sur la `voie` choisie parmi celles qu'il peut tenter (`voiesTentables`), sinon sur la meilleure ; « passer » et « se reposer » ne jouent aucun Test. Rend le récit, ou pourquoi l'action est refusée. Un Test
 *  que le noyau ne joue pas (`IssueDEpreuve`, `refus`) laisse la salle ouverte : le héros revient tel que le noyau le
 *  laisse, et le choix reste au joueur. */
export function agirDansLaSalle(e: PartieDuRoguelite, action: ActionDeSalle, herosId?: string, voie?: SujetDuJet): RecitDeSalle | string {
  const x = e.expedition;
  const salle = x?.salles[x.index];
  if (!x || !salle?.ouverte) return 'Aucune action en attente.';
  const groupe = herosDuGroupe(e);
  if (salle.type === 'camp') {
    if (action === 'reposer') {
      const avant = e.etat.gameTime;
      const r = jouerDesGestes(e, [gesteDeDormir], { label: CAMP.titre });
      if (e.etat.gameTime <= avant) return r.journal[r.journal.length - 1] ?? 'Le groupe n’a pas pu se reposer.';
      const refus = installerLesResidents(e);
      return franchir(e, { titre: CAMP.titre, lignes: [CAMP.reposer.recit, ...r.journal, ...(refus ? [refus] : []), ...releverLesMorts(e)] }, 'nuit');
    }
    return 'Action inconnue ici.';
  }
  const s = EPREUVES[salle.type as SalleAJet];
  if (action === 'passer') return franchir(e, { titre: s.titre, lignes: [s.passer.recit] });
  if (!(action in s.actions)) return 'Action inconnue ici.';
  const h = groupe.find((g) => g.c.id === herosId);
  if (!h) return 'Choisissez un héros du groupe.';
  const id = action as IdActionAJet;
  const refus = refusDAction(e, h, id);
  if (refus) return refus;
  const a = ACTIONS_A_JET[id];
  const avant = structuredClone(h.c);
  const r = jouerLEpreuveDans(e.session, h.c.id, a.epreuve, voie);
  const refusDeSejour = installerLesResidents(e);
  const apres = e.heros(h.c.id)?.c ?? avant;
  if (refusDeSejour) noter(e, refusDeSejour);
  if ('refus' in r) return { titre: s.titre, lignes: r.journal.includes(r.refus) ? r.journal : [...r.journal, r.refus] };
  const { competence } = r;
  const { difficulte } = partiesDuTest(a.epreuve.flux, e.etat.catalogue);
  const nom = h.c.label;
  const victimes = [marques(avant, apres)].filter((v): v is Victime => !!v);
  const d = destinationCourante(e)!;
  const perte = !r.reussite && a.consequence?.type === 'bourse' ? Math.min(Math.floor(toBrass(gainDeLExpedition(e)) / PA_PER_CO), Math.round(a.consequence.part * d.or)) : 0;
  const or = r.reussite ? Math.round(s.gain.part * (d.or + tirer(e).int(0, d.or))) : perte ? -perte : 0;
  if (or) mouvoirLaBourseDuGroupe(e, enCouronnes(Math.abs(or)), or > 0 ? 1 : -1);
  const ligneDuTest = `${nom} — Test ${deElide([competence, difficulte].filter(Boolean).join(' '))} : ${r.reussite ? 'réussi' : 'raté'}, DR ${avecSigne(r.dr)}.`;
  const dit = r.reussite ? a.reussite : a.echec;
  const lignes = [ligneDuTest, dit, ...victimes.flatMap(lignesDeVictime),
    ...(or > 0 ? [`${s.gain.libelle} : ${or} CO.`] : or < 0 ? [`Perdu : ${-or} CO.`] : [])];
  const epreuve: EpreuveDuRecit = { testeur: r.testeur, nom, competence, difficulte, reussite: r.reussite, dr: r.dr, victimes, or, bourse: s.gain.libelle, dit };
  if (r.reussite || a.consequence?.type !== 'combat') return franchir(e, { titre: s.titre, lignes, epreuve });
  const adversaires = a.consequence.adversaires;
  e.modifierContenu((c) => {
    const courante = c.expedition!.salles[c.expedition!.index];
    courante.ennemis = [...adversaires];
    delete courante.ouverte;
  });
  return { titre: s.titre, lignes, epreuve, combatAVenir: true };
}

/** Le titre du récit d'une salle de combat, selon son type. */
const titreDuCombat = (type: TypeDeSalle): string => (type === 'boss' ? 'Le cœur du mal' : type === 'elite' ? 'Un adversaire redoutable' : 'Embuscade');

/** La solde du combat de la salle courante, depuis l'issue du combat : le groupe vainqueur reprend ce qu'il a laissé au
 *  sol (`ramassageDesLots`), chacun revient tel que le noyau le laisse, les morts sont enterrés et la salle est franchie,
 *  son récit fait de ce qu'ils laissent, sous le titre de son épreuve pour une salle à choix, sinon sous celui de son
 *  combat avec son butin ; une défaite ou une fuite ramène le groupe au hameau en déroute ; le récit porte le combat. */
function soldeDuCombat(e: PartieDuRoguelite): CombatDeSalle['solder'] {
  const ramasser = ramassageDesLots(e.session);
  const x = e.expedition!;
  const { type, butin } = x.salles[x.index];
  const apres = (lignes: string[]): RecitDeSalle => (SALLES_A_CHOIX.has(type)
    ? franchir(e, { titre: EPREUVES[type as SalleAJet].titre, lignes })
    : franchir(e, { titre: titreDuCombat(type), lignes: [`Butin : ${butin} CO · ${PX_PAR_SALLE[type]} PX chacun.`, ...lignes] }));
  return (combat) => {
    ramasser(combat);
    const refusDeSejour = installerLesResidents(e);
    if (refusDeSejour) noter(e, refusDeSejour);
    if (combat.issue === 'defaite' || combat.issue === 'fuite') return { titre: 'Déroute', fin: 'defaite', lignes: terminerEnDeroute(e, combat), combat };
    return { ...apres(releverLesMorts(e)), combat };
  };
}

/** Le groupe valide entre en combat contre les `ennemis` de la salle courante, la victoire lui octroyant son butin
 *  (`victoire`), et sa solde (`soldeDuCombat`). */
function combattre(e: PartieDuRoguelite, ennemis: string[], victoire?: FlowDeScene): CombatDeSalle {
  composerLeGroupe(e, herosDuGroupe(e));
  const solder = soldeDuCombat(e);
  return { entree: entrerEnCombat(e.session, ennemis, destinationCourante(e)!, victoire), solder };
}

/** Le combat de la salle courante d'une partie rechargée dont la bataille est ouverte : sa solde (`soldeDuCombat`) ;
 *  `null` sans bataille ouverte en expédition. */
export const combatRepris = (e: PartieDuRoguelite): Pick<CombatDeSalle, 'solder'> | null =>
  (e.expedition && e.etat.battle ? { solder: soldeDuCombat(e) } : null);

/** Les salles à choix : le camp (`CAMP`) et celles de `EPREUVES`. */
const SALLES_A_CHOIX: ReadonlySet<TypeDeSalle> = new Set<TypeDeSalle>(['camp', ...(Object.keys(EPREUVES) as SalleAJet[])]);

/** Entre dans la salle courante et la franchit, la journée de la précédente passée (`passerLaJournee`) ; une salle à
 *  choix s'ouvre et attend son action (`agirDansLaSalle`) : rend alors `null` ; une salle de combat, et celle dont
 *  l'épreuve a tourné au combat, sans butin, rendent leur combat entré (`CombatDeSalle`), que sa solde franchit.
 *  Chaque salle prend une journée. */
export function avancer(e: PartieDuRoguelite): RecitDeSalle | CombatDeSalle | null {
  const refus = passerLaJournee(e);
  if (refus) return { titre: 'Halte', lignes: [refus] };
  if (!herosDuGroupe(e).length) return { titre: destinationCourante(e)!.nom, lignes: rentrer(e, false), fin: 'defaite' };
  const x = e.expedition!;
  const d = destinationCourante(e)!;
  const salle = x.salles[x.index];
  if (SALLES_A_CHOIX.has(salle.type)) {
    if (!salle.ennemis.length) {
      e.modifierContenu((c) => { c.expedition!.salles[x.index].ouverte = true; });
      return null;
    }
    return combattre(e, salle.ennemis);
  }
  const rng = tirer(e);
  const { facteur, ecart } = BUTIN_DES_SALLES;
  const or = Math.round((d.or * facteur[salle.type as keyof typeof facteur] * rng.int(ecart.min, ecart.max)) / 100);
  const etapes: FlowDeScene[] = or ? [argentAuGroupe(toBrass(enCouronnes(or)))] : [];
  const victoireDuBoss = salle.type === 'boss';
  const trophees = victoireDuBoss ? TROPHEES.boss + (e.bossVaincus.includes(d.id) ? 0 : TROPHEES.premiereVictoire)
    : salle.type === 'elite' && rng.int(1, 100) <= TROPHEES.elite ? 1 : 0;
  if (trophees) etapes.push({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'giveTrapping', objet: { id: TROPHEE }, count: trophees }] } });
  if (victoireDuBoss) etapes.push({ kind: 'effet', effet: { type: 'setFlag', flag: drapeauDuBoss(d.id) } });
  e.modifierContenu((c) => { c.expedition!.salles[x.index].butin = or; });
  return combattre(e, salle.ennemis, { kind: 'sequence', etapes });
}

/** `avancer`, le combat de la salle joué sans écran jusqu'à son issue (`jouerLeCombatDansLaPartie`) puis soldé : le
 *  récit de la salle, avec ce combat. Une rencontre en impasse lève. */
export function avancerEnAuto(e: PartieDuRoguelite): RecitDeSalle | null {
  const r = avancer(e);
  if (!r || !('solder' in r)) return r;
  const combat = jouerLeCombatDansLaPartie(e.session, r.entree);
  const { issue, issues } = combat;
  if (issue === 'impasse' || !issues) throw new Error('Le combat de la salle s’arrête en impasse.');
  return r.solder({ ...combat, issue, issues });
}

/** La salle courante est franchie : ses PX, la suivante ; le maître vaincu ramène le groupe au hameau. Sa journée passe
 *  quand le groupe repart (`passerLaJournee`), sauf celle que le camp a passée à dormir (`nuit`). */
function franchir(e: PartieDuRoguelite, recit: RecitDeSalle, journee: 'a-passer' | 'nuit' = 'a-passer'): RecitDeSalle {
  const x = e.expedition!;
  const d = destinationCourante(e)!;
  const salle = x.salles[x.index];
  const px = PX_PAR_SALLE[salle.type];
  const gain = px && herosDuGroupe(e).length ? [gainDePX(px)] : [];
  const refusDeLaSalle = jouerLeFait(e, { kind: 'sequence', etapes: [...gain, flowDuFait(FAIT.salleFranchie)] }, d.nom);
  if (refusDeLaSalle) recit.lignes.push(refusDeLaSalle);
  recit.franchie = true;
  e.modifierContenu((c) => {
    const exp = c.expedition!;
    exp.px += px;
    exp.salles[exp.index].faite = true;
    delete exp.salles[exp.index].ouverte;
    exp.index++;
    if (journee === 'a-passer') exp.jourAPasser = MINUTES_PER_DAY;
  });
  if (!herosDuGroupe(e).length) {
    recit.lignes.push(...rentrer(e, false));
    recit.fin = 'defaite';
    return recit;
  }
  if (salle.type === 'boss') {
    recit.lignes.push(...rentrer(e, true));
    recit.fin = 'succes';
  }
  return recit;
}

/** La journée de la dernière salle franchie passe quand le groupe repart ou rentre. MyEdO/game#5121 */
function passerLaJournee(e: PartieDuRoguelite): string | null {
  const duree = e.expedition?.jourAPasser;
  if (duree === undefined || !herosDuGroupe(e).length) return null;
  const avant = e.etat.gameTime;
  const { journal, refus } = passerLeTemps(e, duree);
  const reste = Math.max(0, duree - (e.etat.gameTime - avant));
  const lignes = [...journal, ...releverLesMorts(e)];
  if (lignes.length) noter(e, lignes.join(' '));
  e.modifierContenu((c) => {
    if (reste > 0 || refus) c.expedition!.jourAPasser = reste;
    else delete c.expedition!.jourAPasser;
  });
  return refus;
}

/** Sort les morts de la compagnie par le noyau et sa succession, et rend le refus qu'il y oppose ; la mort elle-même est au journal du noyau. */
function releverLesMorts(e: PartieDuRoguelite): string[] {
  const morts = e.roster.filter((h) => h.c.dead);
  if (!morts.length) return [];
  const ids = morts.map((h) => h.c.id);
  const resultat = e.renvoyerLesHeros(ids, e.expedition ? 'groupe' : 'compagnie');
  if (resultat.refus) return [humanizeRefus(resultat.refus, e.etat.catalogue)];
  e.modifierContenu((c) => { for (const id of ids) delete c.heros[id]; });
  return [];
}

/** Déroute : le butin est perdu. Chaque héros encore en vie fait face à la mort (op `kill`), sauf celui que le Destin a
 *  déjà mis hors de la rencontre (sortie `destin`) et celui qui a fui (sortie `fuite`) ; les perdus enterrés (`enterrer`), le groupe rend le gain de
 *  l'expédition (`gainDeLExpedition`). LDB 17 l.31-33 */
function terminerEnDeroute(e: PartieDuRoguelite, issue: Pick<IssueDuCombat, 'issue' | 'destinDepense' | 'sorties'>): string[] {
  const lignes = [issue.issue === 'fuite' ? 'Le groupe a fui. Le butin de l’expédition est perdu.' : 'Le groupe est submergé. Le butin de l’expédition est perdu.'];
  const groupe = herosDuGroupe(e);
  const tombes = groupe.filter((h) => h.c.dead);
  const sauves = groupe.filter((h) => !h.c.dead && issue.sorties[h.c.id] === 'destin');
  const enfuis = groupe.filter((h) => !h.c.dead && issue.sorties[h.c.id] === 'fuite');
  const laisses = groupe.filter((h) => !tombes.includes(h) && !sauves.includes(h) && !enfuis.includes(h));
  const label = destinationCourante(e)!.nom;
  for (const h of laisses) auComptoir(e, opsSurLeGroupe([{ op: 'kill' }], h.c.id), label);
  for (const h of groupe) {
    const brule = (issue.destinDepense[h.c.id] ?? 0) + (laisses.includes(h) ? 1 : 0);
    if (tombes.includes(h)) lignes.push(`${h.c.label} ne revient pas.`);
    else if (enfuis.includes(h)) lignes.push(`${h.c.label} a fui le combat.`);
    else if (sauves.includes(h)) lignes.push(`${h.c.label} a échappé à la mort pendant le combat (Destin −${brule}, reste ${h.c.fate}).`);
    else if (e.heros(h.c.id)?.c.dead) lignes.push(`${h.c.label}, sans plus de Destin, ne revient pas.`);
    else lignes.push(`${h.c.label} échappe de peu à la mort et rampe jusqu’au hameau (Destin −${brule}, reste ${h.c.fate}).`);
  }
  if (tropheesDeLExpedition(e)) auComptoir(e, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'payerEnObjets', objet: { id: TROPHEE }, count: tropheesDeLExpedition(e) }] } }, label);
  mouvoirLaBourseDuGroupe(e, gainDeLExpedition(e), -1);
  lignes.push(...releverLesMorts(e));
  lignes.push(...rentrer(e, false));
  return lignes;
}

/** Retour au hameau, le butin en poche. Chaque salle franchie a pris un jour, que les héros en séjour ont passé à se
 *  reposer ; ceux qui rentrent portent leurs blessures. Rentrer sans avoir franchi une salle ne fait passer aucun
 *  jour. */
export function rentrer(e: PartieDuRoguelite, reussie: boolean): string[] {
  const refus = passerLaJournee(e);
  if (refus) return [refus];
  const x = e.expedition!;
  const d = destinationCourante(e)!;
  const gain = gainDeLExpedition(e);
  const trophees = tropheesDeLExpedition(e);
  const groupe = herosDuGroupe(e);
  for (const h of groupe) e.modifierLeSuivi(h.c.id, (suivi) => { suivi.expeditions++; if (reussie) suivi.victoires++; });
  const jours = x.index;
  const lignes = [`Retour à Grisefosse${jours ? ` après ${jours} jour${jours > 1 ? 's' : ''}` : ', sans avoir franchi une salle'} : ${formatMoney(gain)}${trophees ? `, ${trophees} trophée${trophees > 1 ? 's' : ''}` : ''}${x.px ? ` ; ${x.px} PX chacun` : ''}.`];
  noter(e, `${d.nom} : ${reussie ? 'expédition réussie' : toBrass(gain) ? 'retour prudent' : 'déroute'}. ${lignes[0]}`);
  e.modifierContenu((c) => { c.expedition = null; });
  agirAuHameau(e.session, [], HAMEAU);
  const refusDesMunitions = ramasserLesMunitions(e, groupe.map((h) => h.c.id), x.munitions);
  if (refusDesMunitions) lignes.push(refusDesMunitions);
  const refusDuRetour = installerLesResidents(e);
  if (refusDuRetour) lignes.push(refusDuRetour);
  if (jours) renouvelerLesCandidats(e);
  const refusDuFait = constater(e, FAIT.expeditionRentree);
  if (refusDuFait) lignes.push(refusDuFait);
  return lignes;
}

/** Quand personne n'est plus en état de partir (hors de combat, ou sous la moitié de ses Blessures), la compagnie
 *  attend une semaine : ceux en séjour s'y reposent. */
export const compagnieEpuisee = (e: PartieDuRoguelite): boolean => e.roster.length > 0 && !e.roster.some((h) => disponible(h) && h.c.wounds.current * 2 >= h.c.wounds.max);
export function attendreUneSemaine(e: PartieDuRoguelite): string | null {
  if (e.expedition) return 'La compagnie est en expédition.';
  if (!compagnieEpuisee(e)) return 'Il reste des héros en état de partir.';
  const refusDInstallation = installerLesResidents(e);
  if (refusDInstallation) return refusDInstallation;
  noter(e, 'Personne n’est en état de partir : la compagnie attend une semaine.');
  const { journal, refus } = passerLeTemps(e, SEMAINE_DE_REPOS * MINUTES_PER_DAY);
  const lignes = [...journal, ...releverLesMorts(e)];
  if (lignes.length) noter(e, lignes.join(' '));
  if (refus) return refus;
  renouvelerLesCandidats(e);
  return null;
}

/** Joue les journées par l'horloge du noyau, avec une halte à l'aube tant qu'un membre séjourne. MyEdO/game#5121 */
function passerLeTemps(e: PartieDuRoguelite, minutes: number): { journal: string[]; refus: string | null } {
  const journal: string[] = [];
  const debut = e.etat.gameTime;
  const fin = debut + minutes;
  let refus = installerLesResidents(e);
  for (let avant = debut; !refus && avant < fin; avant = e.etat.gameTime) {
    const sejourEnCours = e.roster.some((h) => h.sejour);
    const borne = Math.min(fin, avant + MINUTES_PER_DAY, sejourEnCours ? aubeApresNuits(avant, 1) : fin);
    const r = jouerDesGestes(e, [(s) => gesteDeLaisserPasserLeTemps(s, borne - avant)]);
    journal.push(...r.journal);
    const apres = e.etat.gameTime;
    if (apres <= avant) return { journal, refus: r.journal[r.journal.length - 1] ?? 'Le temps n’a pas avancé.' };
    refus = installerLesResidents(e);
  }
  return { journal, refus };
}

export const victoireFinale = (e: PartieDuRoguelite): boolean => e.bossVaincus.includes('autel');
