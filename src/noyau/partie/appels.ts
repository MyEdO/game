/** LES APPELS D'UNE PARTIE : ce que chacun a émis, programmé et écrit au journal, relevé pendant lui. */
import type { EffectSource } from '../../engine/types';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { catalogueDu } from '../../engine/catalogueDu';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { bus, EVT, type ChargesDuBus, type TestJete } from '../bus';
import { franchirLesEtapesSansSiege } from '../piloteDeCascade';
import { constaterLesMisesHorsDeCombat } from '../combat/finDeCombat';
import { acheverLesEffetsSansEtat } from '../combat/testsSubis';
import { entiteDeLaLigne, type CombatEvent } from '../combatLog';
import { appliquerLInstantane, type InstantaneApplique } from '../coop';
import { libererLesEspritsDesObjetsBrises } from '../espritsDesObjets';
import { relireLesConditionsDEtat } from '../effets/effets';
import type { EtatDeJeu } from '../etat';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import { rattraperLesInstructionsDeDestinee } from '../instructionDeDestinee';
import type { IssueDIntention } from '../intentionsDeSiege';
import { testJeteEnVue, testsJetesMasques } from '../jetsEnVue';
import { sourcesDesSoinsTenus } from '../effets/soins';
import { cleDeLaMarque, marquesDuCombattant, type PerteDuTour } from '../marquesDesEtats';
import { porteurParId } from '../monde/combatants';
import { detientLAutoriteDuJeu } from '../netOwnership';
import type { Jeton } from '../plateforme';
import { ouvrirLeProprietaire, type ProprietaireDuJeu } from '../proprietaireDuJeu';
import { travailEnCours } from '../reprises';
import { jouerLesAppelsEnAttente } from '../summonFlow';
import { quitterLesBateauxPerdus } from '../finDuTrajet';

/** Un nom d'événement du bus (`EVT`), hors la ligne de journal, que l'appel rend dans `journal`. */
type NomDEvenement = Exclude<(typeof EVT)[keyof typeof EVT], typeof EVT.LIGNE_AU_JOURNAL>;

/** Ce qu'un appel de la partie rend : un événement émis sur le bus, un appel différé programmé, que
 *  l'hôte rejoue par `reprendre(jeton)` après le déplacement présenté des porteurs nommés (le cas échéant) et `delai`
 *  millisecondes, une marque durable qu'un combattant porte au sortir de l'appel et ne portait pas avant (#3834, #5876), ou le geste
 *  d'une ligne du journal de combat qui nomme l'entité qui l'a causé (`entiteDeLaLigne`), joué par `de` sur `vers`. */
export type Evenement =
  | { [E in NomDEvenement]: { type: 'emis'; evt: E; payload: ChargesDuBus[E] } }[NomDEvenement]
  | { type: 'programme'; jeton: Jeton; delai: number; apresDeplacement?: readonly string[] }
  | { type: 'marqueGagnee'; porteur: string; marque: EffectSource; perte: PerteDuTour | null }
  | { type: 'geste'; de: string; entite: EffectSource; vers?: string };

/** Le geste de la ligne de combat `e` : son entité, jouée par son acteur, à défaut par la cible de son fait ; aucun
 *  sans entité ni auteur. */
function gesteDeLaLigne(e: CombatEvent): Evenement[] {
  const entite = entiteDeLaLigne(e);
  const de = e.actorId ?? (e.entree.sorte === 'fait' ? e.entree.fait.cible : undefined);
  return entite && de !== undefined ? [{ type: 'geste', de, entite, ...(e.targetId !== undefined && e.targetId !== de ? { vers: e.targetId } : {}) }] : [];
}

/** Les Blessures que la ligne de combat `e` rend à la cible de son fait ou lui prend, telles qu'elles flottent au-dessus d'elle. */
function blessuresDeLaLigne({ entree }: CombatEvent): Evenement[] {
  const fait = entree.sorte === 'fait' && entree.fait.genre === 'blessures' ? entree.fait : null, n = fait?.valeur ?? 0;
  return fait && n ? [{ type: 'emis', evt: EVT.ANIM_FLOAT, payload: { to: fait.cible, ...(n > 0 ? { text: t('fx.soin', { n }), kind: 'soin' } : { text: t('fx.blessures', { n: -n }), kind: 'blessures' }) } }] : [];
}

/** Une ligne écrite pendant un appel : au journal de la partie (`journal`), ou au journal du combat
 *  (`battle.log`) ; `heure` : le temps de jeu (`gameTime`) où elle s'écrit. */
export type LigneDuJournal =
  | { de: 'journal'; entree: EntreeDuJournal; heure: number }
  | { de: 'combat'; evenement: CombatEvent; heure: number };

/** L'issue d'un appel : celle d'une intention de siège (`appliquerLIntentionDUnSiege`), `'appliquee'`
 *  sinon ; `'jeton-inconnu'` pour un `reprendre` dont le jeton n'est pas en attente. */
export type IssueDeLAppel = IssueDIntention | 'jeton-inconnu';

export interface ResultatDeLAppel {
  issue: IssueDeLAppel;
  evenements: Evenement[];
  journal: LigneDuJournal[];
  /** Motif d'un refus adressé à l'appelant. */
  refus?: RaisonDuRefus;
}

type MarquesParPorteur = ReadonlyMap<string, ReadonlyMap<string, Extract<Evenement, { type: 'marqueGagnee' }>>>;

export interface AppelsDeLaPartie {
  readonly proprietaire: ProprietaireDuJeu;
  readonly tampon: Evenement[];
  readonly lignes: LigneDuJournal[];
  ouverte: boolean;
  /** Le journal du combat à la dernière capture (`capter`). */
  vuAuCombat: readonly CombatEvent[];
  /** Les comptes du dernier instantané reçu (`poserLInstantane`). */
  dernierRecu: { lignesAuJournal: number; combatsOuverts: number; longueurDuCombat: number } | null;
  /** Les marques portées à l'entrée de l'appel en cours, ou à la référence qu'un premier instantané reçu pose. */
  avant: MarquesParPorteur;
  /** Les Tests jetés que le groupe ne voit pas, dans l'ordre des jets : à l'ouverture, ceux que l'état initial masque. */
  retenus: TestJete[];
  /** Les jetons que le dernier appel a rendus (`laisserLesJetons`). */
  rendus: Evenement[];
}

/** Les entrées de `courant` ajoutées depuis `vu` : le plus long suffixe de `vu` qui ouvre `courant`, comparé
 *  par identité d'objet (un journal tronqué par sa tête s'aligne encore). */
function ajoutees<T>(vu: readonly T[], courant: readonly T[]): T[] {
  for (let k = 0; k <= vu.length; k++) {
    const garde = vu.length - k;
    if (garde > courant.length) continue;
    let aligne = true;
    for (let i = 0; i < garde && aligne; i++) aligne = courant[i] === vu[k + i];
    if (aligne) return courant.slice(garde);
  }
  return [...courant];
}

/** Le propriétaire de la partie dont un appel est en cours : aucune autre partie ne se branche pendant lui (#4862). */
let enAppel: ProprietaireDuJeu | null = null;

/** Le journal de la partie se capte à ses écrivains (`EVT.LIGNE_AU_JOURNAL`) ; celui du combat, dont chaque
 *  entrée est un objet neuf et qu'un flux prolonge aussi sur la bataille qu'il publie plus tard (`battle.log =
 *  prolonger(…)`), par comparaison à une copie, après chaque écriture, avant chaque événement émis et après chaque
 *  appel : une ligne versée avant un événement le précède. Chaque ligne qui nomme son entité y pousse son geste, et ce qu'elle rend ou prend de Blessures, à son rang parmi les événements émis. */
function capter(a: AppelsDeLaPartie): void {
  const { battle, gameTime } = a.proprietaire.get();
  const combat = battle?.log ?? [];
  verserAuCombat(a, ajoutees(a.vuAuCombat, combat), gameTime);
  a.vuAuCombat = [...combat];
}

function verserAuCombat({ lignes, tampon }: AppelsDeLaPartie, evenements: readonly CombatEvent[], heure: number): void {
  for (const evenement of evenements) {
    lignes.push({ de: 'combat', evenement, heure });
    tampon.push(...gesteDeLaLigne(evenement), ...blessuresDeLaLigne(evenement));
  }
}

/** Ouvre le propriétaire de la partie sur `etatInitial`, ses événements et ses lignes relevés. */
export function ouvrirLesAppels(etatInitial: EtatDeJeu, entrees: Parameters<typeof ouvrirLeProprietaire>[1]): AppelsDeLaPartie {
  const tampon: Evenement[] = [];
  const lignes: LigneDuJournal[] = [];
  const proprietaire = ouvrirLeProprietaire(etatInitial, entrees, (jeton, delai, apresDeplacement) => {
    tampon.push({ type: 'programme', jeton, delai, ...(apresDeplacement ? { apresDeplacement } : {}) });
  });
  const { get } = proprietaire;
  const a: AppelsDeLaPartie = {
    proprietaire, tampon, lignes, ouverte: true, vuAuCombat: [...(etatInitial.battle?.log ?? [])], dernierRecu: null, avant: new Map(),
    retenus: testsJetesMasques(get()), rendus: [],
  };
  proprietaire.abonner(() => capter(a));
  proprietaire.ecouterBranche(() => {
    const desabonnements = [
      bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }: { entree: EntreeDuJournal }) => lignes.push({ de: 'journal', entree, heure: get().gameTime })),
      ...Object.values(EVT).flatMap((evt) => (evt === EVT.LIGNE_AU_JOURNAL ? [] : [bus.on(evt, (payload) => {
        capter(a);
        tampon.push({ type: 'emis', evt, payload } as Evenement);
      })])),
    ];
    return () => { for (const desabonner of desabonnements) desabonner(); };
  });
  return a;
}

/** Branche la partie, ce qui lève pendant l'appel d'une autre partie. */
export function brancher({ proprietaire }: AppelsDeLaPartie): void {
  if (enAppel && enAppel !== proprietaire) throw new Error('[noyau] une partie ne se branche pas pendant l’appel d’une autre');
  proprietaire.brancher();
}

function ouvertePour({ ouverte }: AppelsDeLaPartie, geste: string): void {
  if (!ouverte) throw new Error(`[noyau] partie fermée : \`${geste}\` après \`fermer\``);
}

/** Branche la partie ouverte avant le geste `geste`. */
export function brancheePour(a: AppelsDeLaPartie, geste: string): void {
  ouvertePour(a, geste);
  brancher(a);
}

/** Suspend la partie entre deux appels (`ProprietaireDuJeu.suspendre`). MyEdO/game#7945 */
export function suspendre(a: AppelsDeLaPartie): void {
  ouvertePour(a, 'suspendre');
  a.proprietaire.suspendre();
}

export function fermer(a: AppelsDeLaPartie): void {
  ouvertePour(a, 'fermer');
  a.ouverte = false;
  a.proprietaire.fermer();
  a.tampon.length = 0;
  a.retenus = a.rendus = [];
  a.lignes.length = 0;
}

/** Les marques durables que porte chaque combattant du combat et du groupe (`marquesDuCombattant`), lu par son id
 *  (`porteurParId`), chacune par sa clé (`cleDeLaMarque`). */
function marquesPortees(etat: JeuDuNoyau): MarquesParPorteur {
  const cat = catalogueDu(etat);
  const ids = new Set([...(etat.battle?.combatants ?? []), ...etat.party].map((c) => c.id));
  return new Map([...ids].map((id) => [id, new Map(marquesDuCombattant(garanti(porteurParId(etat, id), id, 'porteur des marques'), etat.battle, (autre) => porteurParId(etat, autre), cat, sourcesDesSoinsTenus(etat, id)).map((m) => [
    cleDeLaMarque(m),
    { type: 'marqueGagnee' as const, porteur: id, marque: m.id, perte: m.perte },
  ]))]));
}

/** Chaque marque qu'un combattant porte et ne portait pas `avant`. */
const marquesGagnees = ({ proprietaire, avant }: AppelsDeLaPartie): Evenement[] =>
  [...marquesPortees(proprietaire.get())].flatMap(([porteur, marques]) => [...marques].filter(([cle]) => !avant.get(porteur)?.has(cle)).map(([, gain]) => gain));

/** Les événements de l'appel, chaque Test jeté tel que le groupe le voit à sa fin (`testJeteEnVue`) : les retenus
 *  qu'il révèle d'abord, puis ceux de l'appel ; un jet masqué reste retenu. */
function vusParLeGroupe(a: AppelsDeLaPartie, evenements: Evenement[]): Evenement[] {
  const etat = a.proprietaire.get();
  const encore: TestJete[] = [];
  const montrer = (jet: TestJete): Evenement[] => {
    const vu = testJeteEnVue(etat, jet);
    if (vu) return [{ type: 'emis', evt: EVT.TEST_JETE, payload: vu }];
    encore.push(jet);
    return [];
  };
  const vus = [...a.retenus.flatMap(montrer), ...evenements.flatMap((e) => (e.type === 'emis' && e.evt === EVT.TEST_JETE ? montrer(e.payload) : [e]))];
  a.retenus = encore;
  return vus;
}

/** Ce que le jeu achève de lui-même à la fin d'un appel. */
function acheverLAppel({ proprietaire: { get, set } }: AppelsDeLaPartie): void {
  const autorite = detientLAutoriteDuJeu(get());
  if (!travailEnCours(get)) {
    if (autorite) franchirLesEtapesSansSiege(get, set);
    acheverLesEffetsSansEtat(get, set);
    libererLesEspritsDesObjetsBrises(get, set);
    constaterLesMisesHorsDeCombat(get, set);
    jouerLesAppelsEnAttente(get, set);
    relireLesConditionsDEtat(get, set);
    rattraperLesInstructionsDeDestinee(get(), set);
  }
  if (autorite) quitterLesBateauxPerdus(get, set);
}

const jetonsDe = (evenements: readonly Evenement[]): Evenement[] => evenements.filter((e) => e.type === 'programme');

/** Remet au prochain appel les jetons que le dernier a rendus, et que son appelant ne joue pas : un jeton que nul ne reprend
 *  tient l'automate arrêté (`planifierLeTickAuto`). */
export function laisserLesJetons(a: AppelsDeLaPartie): void {
  ouvertePour(a, 'laisserLesJetons');
  a.tampon.unshift(...a.rendus.splice(0));
}

/** Un appel qui lève ne retire que les événements et les lignes venus après son entrée, sauf ses jetons, que rend le suivant. */
export function appeler(a: AppelsDeLaPartie, geste: string, jouer: () => IssueDeLAppel): ResultatDeLAppel {
  const { proprietaire, tampon, lignes } = a;
  brancheePour(a, geste);
  a.avant = marquesPortees(proprietaire.get());
  const [emisAvant, ecritesAvant] = [tampon.length, lignes.length];
  const englobant = enAppel;
  enAppel = proprietaire;
  try {
    const issue = jouer();
    if (!englobant) acheverLAppel(a);
    capter(a);
    a.rendus = jetonsDe(tampon);
    return { issue, evenements: [...vusParLeGroupe(a, tampon.splice(0)), ...marquesGagnees(a)], journal: lignes.splice(0) };
  } catch (erreur) {
    capter(a);
    tampon.push(...jetonsDe(tampon.splice(emisAvant)));
    lignes.splice(ecritesAvant);
    throw erreur;
  } finally {
    enAppel = englobant;
  }
}

/** Joue l'appel `agir`, ou rend son refus. */
export function demander(a: AppelsDeLaPartie, geste: string, agir: () => RaisonDuRefus | null): ResultatDeLAppel {
  let refus: RaisonDuRefus | null = null;
  const resultat = appeler(a, geste, () => {
    refus = agir();
    return refus ? 'refusee' : 'appliquee';
  });
  return refus === null ? resultat : { ...resultat, refus };
}

/** Pose l'instantané `instantane`, puis écrit aux lignes de l'appel ce qu'il apporte depuis `dernierRecu`. */
export function poserLInstantane(a: AppelsDeLaPartie, instantane: Record<string, unknown>): Omit<InstantaneApplique, 'etat'> {
  const { get, set } = a.proprietaire;
  const { etat, neuve, autreScene } = appliquerLInstantane(instantane, get());
  const combat = etat.battle?.log ?? [];
  const precedent = a.dernierRecu;
  a.vuAuCombat = [...combat];
  set(etat);
  a.dernierRecu = { lignesAuJournal: etat.lignesAuJournal, combatsOuverts: etat.combatsOuverts, longueurDuCombat: combat.length };
  if (!precedent || etat.lignesAuJournal < precedent.lignesAuJournal) {
    a.avant = marquesPortees(get());
    return { neuve, autreScene };
  }
  etat.journal.forEach((entree, i) => {
    const { rang, heure } = etat.reperesDuJournal[i];
    if (rang >= precedent.lignesAuJournal) a.lignes.push({ de: 'journal', entree, heure });
  });
  verserAuCombat(a, combat.slice(etat.combatsOuverts === precedent.combatsOuverts ? precedent.longueurDuCombat : 0), etat.gameTime);
  return { neuve, autreScene };
}
