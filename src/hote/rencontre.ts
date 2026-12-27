/**
 * LA RENCONTRE JOUÉE JUSQU'À SON ISSUE (#4829), pour un hôte qui la laisse au noyau (combat automatique, banc
 * d'équilibrage, simulation) : en cadence `auto`, le noyau pilote chaque combattant, héros compris, par ses jetons
 * programmés ; l'hôte les reprend sur l'horloge virtuelle (`horlogeVirtuelle`) et joue le geste attendu du drive de la
 * fenêtre qui tient alors la main (`fenetreADessiner`), ou, sans geste attendu, le choix que son écoute rend
 * (`EcouteDeLaRencontre`), jusqu'à la sortie de l'écran de fin.
 */
import {
  catalogueDu, cleDuGeste, fenetreDuJeu, fermeturesDeLaFenetre, horlogeVirtuelle, isActionLocked, isOutOfAction, stepInteraction, VERBE_DE_CHOIX, VERBE_DE_REGLAGE, verbeDeJetDe,
  type CatalogueDeLaPartie, type Combatant, type FenetreDuJeu, type GesteDuJeu, type IdDEntiteDeScene, type IdDeHeros, type Intention, type ItemInstance, type IssueDuGroupe, type Jeu, type ResultatDeLAppel,
} from '../noyau/index';
import { appelDuGeste } from './elements';
import { envoyerLIntention } from './geste';
import { fenetreADessiner } from './gestes';
import { NOM_DE_VERBE } from './verbes.generated';
import { jusquAuBout } from '../lib/jusquAuBout';
import { valider, type PartieAuGroupe } from './partie';

/** Le plafond des gestes joués dans une rencontre : au-delà, elle s'arrête en impasse plutôt que de boucler. */
const PLAFOND_DE_GESTES = 1000;

/** Les rounds sans avancée (`temoinDeLEnlisement`) au bout desquels une rencontre s'arrête en impasse. MyEdO/game#6676 */
const ROUNDS_D_ENLISEMENT = 20;

/** Un lot posé au sol pendant la rencontre, que portait un héros du groupe : le décor qui le montre, que
 *  `ramasserLObjet` reprend, et ses objets, l'objet en tête. */
export interface LotAuSol {
  porteur: IdDeHeros;
  decor: IdDEntiteDeScene;
  objets: ItemInstance[];
}

/** L'issue d'une rencontre close : son vainqueur, le groupe qu'elle rend (`Jeu.party`, ce qui ne vit que le temps de la
 *  rencontre levé), les lots que ses héros ont laissés au sol, le Destin que chacun de ses héros engagés (`herosEngages`) a
 *  perdu pendant elle (son `fate` d'avant moins celui d'après), ceux qu'elle a tués, et les héros qu'elle a mis hors
 *  d'elle vivants, par leur raison (`exitReason`, que la levée efface), relevés à sa fin. */
export interface RencontreClose {
  issue: IssueDuGroupe;
  groupe: Combatant[];
  auSol: LotAuSol[];
  destinDepense: Record<IdDeHeros, number>;
  morts: IdDeHeros[];
  sorties: Record<IdDeHeros, NonNullable<Combatant['exitReason']>>;
}

/** Une rencontre arrêtée avant son issue : la fenêtre qui tient la main n'a pas de geste attendu (un choix sans défaut,
 *  le tour d'un héros hors de la cadence `auto`) et l'écoute n'y répond pas, le combat a cessé sans issue, il s'enlise (`temoinDeLEnlisement`), ou le plafond est atteint. `fenetre` :
 *  sa clé, `null` sans fenêtre. */
export interface RencontreEnImpasse {
  issue: 'impasse';
  fenetre: NonNullable<ReturnType<typeof fenetreDuJeu>>['cle'] | null;
}

export type IssueDeRencontre = RencontreClose | RencontreEnImpasse;

/** Les lots de `apres.objetsAuSol` absents de `avant`, dont l'objet de tête était porté par un héros de `groupe`. */
function lotsAuSol(avant: Jeu['objetsAuSol'], apres: Jeu['objetsAuSol'], groupe: readonly Combatant[]): LotAuSol[] {
  return Object.entries(apres).flatMap(([decor, objets]) => {
    if (avant[decor]) return [];
    const porteur = groupe.find((h) => (h.items ?? []).some((i) => i.uid === objets[0].uid));
    return porteur ? [{ porteur: porteur.id, decor, objets: structuredClone(objets) }] : [];
  });
}

/** Ce que l'hôte apporte à une rencontre jouée jusqu'à son issue. `ecouter` reçoit chaque résultat que la couture
 *  reçoit (les résultats reçus repris, chaque reprise de l'horloge, chaque geste joué), avant d'en reprendre les jetons.
 *  `choisir` répond à la fenêtre qui tient la main sans geste attendu (un choix sans défaut, « Je te renie ! ») : son
 *  intention se joue ; `null` arrête la rencontre en impasse sur cette fenêtre. `surVidage` reçoit le nombre de reprises
 *  de chaque vidage de l'horloge. */
export interface EcouteDeLaRencontre {
  ecouter?: (r: ResultatDeLAppel) => void;
  choisir?: (fenetre: FenetreDuJeu, etat: Jeu) => Intention | null;
  surVidage?: (reprises: number) => void;
  /** Le siège au nom duquel chaque geste se joue ; absent, celui de l'hôte. MyEdO/game#5325 */
  siege?: number;
}

/** L'intention qui joue le geste `g` d'une fenêtre : son verbe, sur le flux ou la fenêtre qu'il vise. */
export const intentionDuGeste = (g: GesteDuJeu): Intention => ({ type: g.verbe, args: g.flux ? [g.flux] : g.fenetre ? [g.fenetre] : [] }) as unknown as Intention;

/** Le choix qu'une étape sans défaut reçoit quand personne ne pilote, par son genre : l'infraction renoncée (LDB 40 l.25-31),
 *  la mort écartée de la prédiction (LDB 10 l.315). */
const CHOIX_SANS_JOUEUR: Partial<Record<string, string>> = { infraction: 'renoncer', choixDeDestinee: 'ecartee' };

/** Ce que l'étape `etape` d'un Test laisse à décider : un point de Chance à dépenser, avant le dé pour l'Avantage ou après un échec pour le
 *  reprendre (`aDecider`), le dé tombé à lire, ou rien (`null`), le dé restant à jeter. PUR. LDB 17 l.23-24 ; CRB 025 l.9-10 ;
 *  MyEdO/game#7827 ; MyEdO/game#7875 */
export function enjeuDuTest(s: Jeu, etape: Parameters<typeof stepInteraction>[0]): 'aDecider' | 'aLire' | null {
  const verdicts = etape.jet !== 'test' ? (etape.participants ?? [etape]).flatMap((x) => (x.result ? [x.result.success] : []))
    : s.pendingTest && s.pendingTest.roll !== null ? [s.pendingTest.success] : [];
  const offre = (...verbes: string[]) => fenetreADessiner(s)!.gestes.some((g) => verbes.includes(g.verbe) && g.ouvert && !g.raison);
  if (offre(NOM_DE_VERBE.jetGagnerUnAvantage)) return 'aDecider';
  if (!verdicts.length) return null;
  return verdicts.some((v) => !v) && offre(NOM_DE_VERBE.jetRelancer, NOM_DE_VERBE.jetAjouterUnDR) ? 'aDecider' : 'aLire';
}

/** La réponse aux choix sans défaut d'un combat que personne ne pilote (`EcouteDeLaRencontre.choisir`) : « Je te
 *  renie ! » refusé, la validation de la cascade que rien ne ferme, à défaut le choix par défaut de son étape ou celui de son
 *  genre (`CHOIX_SANS_JOUEUR`), à son bilan la sortie ; à une bataille de masse, le Round suivant, sinon le Test spectaculaire du Round, sinon
 *  la sortie. ADE II 08 l.120-124 */
export function choisirSansJoueur(f: FenetreDuJeu, s: Jeu): Intention | null {
  // LDB 17 l.67
  if (f.cle === 'renier') return { type: VERBE_DE_CHOIX, args: ['renier', 'renier', false] } as unknown as Intention;
  if (f.cle !== 'cascade' && f.cle !== 'batailleDeMasse') return null;
  const fermetures = fermeturesDeLaFenetre(s, f);
  const issue = f.gestes.find((g) => !g.flux && !g.axe && g.fenetre === f.cle && !fermetures.get(cleDuGeste(g)));
  if (f.cle === 'batailleDeMasse') return issue ? intentionDuGeste(issue) : { type: VERBE_DE_CHOIX, args: [f.cle, 'engager', true] } as unknown as Intention;
  const validation = f.gestes.find((g) =>
    g.flux === 'cascade' && verbeDeJetDe(g.verbe) === 'valider' && !fermetures.get(cleDuGeste(g)),
  );
  if (validation) return intentionDuGeste(validation);
  if (issue) return intentionDuGeste(issue);

  const etape = f.etape;
  if (!etape || stepInteraction(etape) !== 'choix' || etape.chosen != null) return null;
  const choix = etape.defaultChoice ?? CHOIX_SANS_JOUEUR[etape.kind];
  if (choix == null) return null;
  const reglage = f.gestes.find((g) =>
    g.verbe === VERBE_DE_REGLAGE && g.flux === 'cascade' && g.reglage === 'choix' && !fermetures.get(cleDuGeste(g)),
  );
  return reglage ? { type: VERBE_DE_REGLAGE, args: ['cascade', 'choix', choix, etape.id] } : null;
}

/** Les héros qu'engage une rencontre de `s` : le groupe, puis les membres des compagnies (`Compagnie.reserve`), ceux
 *  d'une rencontre de compagnies jouée dans sa partie dérivée. MyEdO/game#5959 */
const herosEngages = (s: Jeu): Combatant[] => [...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))];

/** Le Destin que chacun des héros engagés `avant` a perdu (son `fate` d'avant moins celui d'`apres`), et ceux, vivants
 *  avant, qui sont morts `apres`. */
function bilanDesEngages(avant: readonly Combatant[], apres: readonly Combatant[]): Pick<RencontreClose, 'destinDepense' | 'morts'> {
  const paires = avant.flatMap((h) => {
    const a = apres.find((x) => x.id === h.id);
    return a ? [[h, a] as const] : [];
  });
  return {
    destinDepense: Object.fromEntries(paires.map(([h, a]) => [h.id, (h.fate ?? 0) - (a.fate ?? 0)])),
    morts: paires.flatMap(([h, a]) => (!h.dead && a.dead ? [h.id] : [])),
  };
}

/** Le témoin de la rencontre ouverte dans `avant` : nourri de chaque état qu'elle traverse, il retient son issue et les
 *  héros qu'elle a mis hors d'elle dès que le combat est fini (`battle.over`), et rend la rencontre close
 *  (`RencontreClose`) à la sortie de l'écran de fin, `null` avant. */
export function temoinDeLaRencontre(avant: Jeu): (e: Jeu) => RencontreClose | null {
  const groupe = structuredClone(avant.party);
  const engages = structuredClone(herosEngages(avant));
  const solAvant = { ...avant.objetsAuSol };
  let issue: RencontreClose['issue'] | null = null;
  let sorties: RencontreClose['sorties'] = {};
  return (e) => {
    if (issue && !e.battle?.over) {
      return {
        issue,
        groupe: structuredClone(e.party),
        auSol: lotsAuSol(solAvant, e.objetsAuSol, groupe),
        ...bilanDesEngages(engages, herosEngages(e)),
        sorties,
      };
    }
    if (!e.battle?.over) return null;
    issue = e.battle.over;
    sorties = Object.fromEntries(e.battle.combatants.flatMap((c) => (c.exitReason && engages.some((h) => h.id === c.id) ? [[c.id, c.exitReason]] : [])));
    return null;
  };
}

/** Le témoin de l'enlisement d'une rencontre : nourri de chaque état qu'elle traverse, il dit si elle s'est jouée
 *  `ROUNDS_D_ENLISEMENT` rounds sans avancée. Une avancée est un combattant à un nouveau plus bas de Blessures ou de
 *  Destin, à un nouveau plus haut de Blessures Critiques, mort ou sorti de la rencontre : aucune ne se défait, donc une rencontre qui
 *  se soigne ou se déplace à chaque round s'arrête aussi. Un round où un combattant en jeu est tenu par un État qui
 *  verrouille son Action (`isActionLocked`) ne compte pas : il s'en remet par ses Tests. LDB 16 l.52 ; MyEdO/game#6676 */
function temoinDeLEnlisement(): (e: Jeu & Partial<CatalogueDeLaPartie>) => boolean {
  const bornes = new Map<string, { blessures: number; critiques: number; destin: number; hors: boolean }>();
  let depuis = 0;
  return (e) => {
    const b = e.battle;
    if (!b || b.over) return false;
    const cat = catalogueDu(e);
    for (const c of b.combatants) {
      if (!isOutOfAction(c, cat) && !c.outOfRencontre && isActionLocked(c, cat)) depuis = b.round;
      const lu = { blessures: c.wounds.current, critiques: c.criticalWounds ?? 0, destin: c.fate ?? 0, hors: !!c.dead || !!c.outOfRencontre };
      const borne = bornes.get(c.id);
      if (borne && lu.blessures >= borne.blessures && lu.critiques <= borne.critiques && lu.destin >= borne.destin && (borne.hors || !lu.hors)) continue;
      depuis = b.round;
      bornes.set(c.id, borne ? { blessures: Math.min(borne.blessures, lu.blessures), critiques: Math.max(borne.critiques, lu.critiques), destin: Math.min(borne.destin, lu.destin), hors: borne.hors || lu.hors } : lu);
    }
    return b.round - depuis >= ROUNDS_D_ENLISEMENT;
  };
}

/** Où s'arrête la boucle des gestes (`jouerLesGestesAttendus`) : sur ce que son juge rend (`fin`), ou au repos, la
 *  fenêtre qui tient la main sans geste attendu ni choix de l'écoute, ou le plafond atteint (`fenetre` : sa clé, `null`
 *  sans fenêtre). */
export type ArretDesGestes<R> = { fin: R } | { fenetre: RencontreEnImpasse['fenetre'] };

/**
 * Joue sur `o` les gestes attendus jusqu'au repos : reprend les jetons de `recus`, les résultats reçus dont les jetons ne
 * sont pas repris, dans l'ordre de leur réception, puis, tant que `juger` ne rend rien (`null`), ceux de chaque reprise de
 * l'horloge virtuelle et de chaque geste joué, chaque résultat passé d'abord à l'écoute de l'hôte
 * (`EcouteDeLaRencontre`) ; chaque tour joue le geste attendu du drive de la fenêtre qui tient la main
 * (`fenetreADessiner`), ou, sans geste attendu, le choix que l'écoute rend. Une reprise après laquelle `cesser` est vrai
 * abandonne les jetons armés et rend la main au juge. La boucle commune d'une rencontre
 * (`jouerLaRencontre`) et des fenêtres du monde (`hote/tour.ts`).
 */
export function jouerLesGestesAttendus<R>(...args: Parameters<typeof gestesAttendus<R>>): ArretDesGestes<R> {
  return jusquAuBout(gestesAttendus(...args));
}

/** `jouerLesGestesAttendus`, qui cède après chaque reprise de l'horloge virtuelle. MyEdO/game#7689 */
function* gestesAttendus<R>(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], ecoute: EcouteDeLaRencontre, juger: (e: Jeu) => R | null, cesser: (e: Jeu) => boolean = () => false): Generator<void, ArretDesGestes<R>> {
  const { partie, jetons } = o;
  const { ecouter, choisir, surVidage, siege } = ecoute;
  const recevoir = (r: ResultatDeLAppel) => {
    ecouter?.(r);
    return jetons.programmes(r);
  };
  const horloge = horlogeVirtuelle((id) => {
    const programmes = recevoir(jetons.reprendre(id));
    if (!cesser(partie.etat())) return programmes;
    horloge.abandonner();
    return [];
  }, recus.flatMap(recevoir));
  for (let n = 0; ; n++) {
    const reprises = yield* horloge.viderParReprise();
    surVidage?.(reprises);
    const e = partie.etat();
    const fin = juger(e);
    if (fin !== null) return { fin };
    const fenetre = fenetreADessiner(e);
    const attendu = fenetre?.gestes.find((g) => g.attendu);
    const tenue = fenetreDuJeu(e);
    const choix = !attendu && tenue && choisir ? choisir(tenue, e) : null;
    if (!(attendu || choix) || n === PLAFOND_DE_GESTES) return { fenetre: tenue?.cle ?? null };
    horloge.armer(recevoir(envoyerLIntention(partie, { ...(choix ?? (appelDuGeste(attendu!) as Intention)), ...(siege === undefined ? {} : { siege }) })));
  }
}

/**
 * Joue la rencontre ouverte de `o` jusqu'à son issue, par la boucle des gestes attendus (`jouerLesGestesAttendus`) : les
 * résultats reçus `recus` (le lancement, puis l'entrée en scène qui ouvre le combat ; aucun à la reprise d'une rencontre
 * qui en suit une autre), puis chaque reprise et chaque geste joué tant que la rencontre dure. La rencontre est close
 * quand l'écran de fin est sorti : le combat levé, ou celui d'une rencontre qui la suit (`onVictory`), qu'un nouvel
 * appel joue. Enlisée (`temoinDeLEnlisement`), elle s'arrête en impasse.
 * Lève une erreur de validation sans rencontre ouverte.
 */
export function jouerLaRencontre(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[] = [], ecoute: EcouteDeLaRencontre = {}): IssueDeRencontre {
  return jusquAuBout(rencontreParReprise(o, recus, ecoute));
}

/** `jouerLaRencontre`, qui cède après chaque reprise de l'horloge virtuelle : la page d'un hôte reste vivante pendant une
 *  longue rencontre que personne ne joue. MyEdO/game#7689 */
export function* rencontreParReprise(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], ecoute: EcouteDeLaRencontre): Generator<void, IssueDeRencontre> {
  const avant = o.partie.etat();
  valider(avant.battle, 'aucune rencontre ouverte');
  const clore = temoinDeLaRencontre(avant);
  const enlisee = temoinDeLEnlisement();
  const juger = (e: Jeu): IssueDeRencontre | null => clore(e) ?? (e.battle && !enlisee(e) ? null : { issue: 'impasse', fenetre: null });
  const arret = yield* gestesAttendus(o, recus, ecoute, juger, enlisee);
  return 'fin' in arret ? arret.fin : { issue: 'impasse', fenetre: arret.fenetre };
}
