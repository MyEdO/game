import type { Jeu } from '../etat';
import type { Get, PatchDeFlux, Set as SetFn } from '../flowTypes';
import { tablesPosees } from '../tablesPosees';
import type { ClotureApplier } from '../tablesPosees';
import type { PendingCascade } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { Cloture, Suite } from '../pendings/cloture';
import { idDeLaDernierePoussee, etapesDeLaFenetre, annoterEtapeDeLaFenetre, confierALaSequenceDeLaFenetre, idDeLEtapeEnValidation } from '../cascade';
import { garanti } from '../../lib/garanti';
import type { SignalDeSuite } from './marche';
import { MAIN_RENDUE } from './marche';

// ---------------------------------------------------------------------------
// CONTINUATION d'un lot/d'une pile dont l'application a rendu la main (#1508, #2689)
// ---------------------------------------------------------------------------

/** Les slots de l'état dont la valeur porte une `suite` confiée (`Suite`) : chacun est un geste hors cascade. */
type PorteSuite<V> = string extends keyof V ? false : 'suite' extends keyof V ? (V extends { suite?: Suite } ? true : false) : false;
type SlotAPorteur = { [K in keyof Jeu]-?: PorteSuite<NonNullable<Jeu[K]>> extends true ? K : never }[keyof Jeu];

/**
 * Les GESTES JOUEUR hors cascade (#2689) : le slot ouvert tient la main, et porte la suite qu'on lui confie
 * jusqu'à sa clôture (sortie du document, choix de la désignation). Registre EXHAUSTIF par le type : tout slot de
 * `Jeu` qui porte une `suite` y figure (`_registreExhaustif`). Un geste tenu par une étape de cascade (Test, Test
 * étendu, porte, choix) n'y figure pas : son étape est marquée `differeLaSuite`.
 */
export const PORTEURS_DE_GESTE = ['document', 'pendingDesignationHeros'] as const satisfies readonly SlotAPorteur[];
const _registreExhaustif: [Exclude<SlotAPorteur, (typeof PORTEURS_DE_GESTE)[number]>] extends [never] ? true : never = true;
void _registreExhaustif;

/** Le geste hors cascade ouvert, s'il y en a un. Deux à la fois n'ont pas d'ordre : ils lèvent. */
export function gesteOuvert(s: Jeu): (typeof PORTEURS_DE_GESTE)[number] | undefined {
  const ouverts = PORTEURS_DE_GESTE.filter((k) => s[k] != null);
  if (ouverts.length > 1) throw new Error(`#2689 — deux gestes ouverts ensemble (${ouverts.join(', ')}) : la suite n'aurait pas de porteur unique.`);
  return ouverts[0];
}

/** Ouvrir un geste hors cascade quand un geste l'est déjà écraserait sa suite, ou la rendrait sans porteur : lève. */
export function refuserUnSecondGeste(s: Jeu, geste: (typeof PORTEURS_DE_GESTE)[number]): void {
  const ouvert = gesteOuvert(s);
  if (ouvert) throw new Error(`#2689 — « ${geste} » s'ouvre alors que « ${ouvert} » tient la main : sa suite serait perdue.`);
}

/** L'étape `p` fait-elle attendre ce qui la suit : elle le déclare (`differeLaSuite`), ou retient un coup (`coupRetenu`), dont
 *  la suite attend l'issue. LDB 40 l.25-31 ; LDB 41 l.76, l.142 ; AA 07 l.117 */
const attend = (p: { meta?: CascadeStepMeta }): boolean => p.meta?.differeLaSuite === true || !!p.meta?.coupRetenu;

/** Le rang de la dernière étape de `c` qui fait attendre sa conséquence, hors l'étape `enValidation` et celles que le
 *  curseur a passées, dont la suite est rendue ; -1 sans elle. */
const derniereQuiAttend = (c: PendingCascade, enValidation: string | null): number =>
  c.participants.map((x, k) => k >= c.cursor && x.id !== enValidation && attend(x)).lastIndexOf(true);

/**
 * NOMBRE de porteurs qui tiennent une suite : les étapes qui font attendre leur conséquence (`attend` : dé à la porte,
 * étape-hôte d'un geste, coup retenu) — dans la séquence au slot, dans les séquences PARQUÉES (une ouverture d'un
 * autre `purpose` parque celle en vol sans la clore) et dans la fenêtre d'insertion —, et le geste hors cascade
 * ouvert. Les walkers s'en servent tous de la MÊME façon : si ce nombre a AUGMENTÉ pendant qu'ils appliquaient,
 * l'application a rendu la main — le reste de leur lot/pile est la suite du porteur, pas la suite immédiate. Lu sur
 * l'ÉTAT, jamais sur une valeur de retour : un geste ouvert en profondeur (effet programmé tiré par l'horloge) se
 * voit comme un dé.
 */
export function comptePorteursDeSuite(s: Jeu): number {
  // La séquence en cours de validation n'est pas toujours dans le slot : un dé ouvert PENDANT une
  // application est COLLECTÉ par la fenêtre d'insertion (`cascade`) et n'entrera dans le tableau qu'au
  // commit. Ne compter que le store ferait croire à l'appelant que rien n'attend, et sa suite passerait
  // devant le dé — exactement le défaut que ce compte existe pour empêcher.
  const sequences = [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades];
  return sequences.flatMap((c) => c.participants).filter(attend).length + etapesDeLaFenetre().filter(attend).length
    + (gesteOuvert(s) ? 1 : 0);
}

/** La séquence ouverte et pendante de `s` : au slot, ou parquée. */
export const sequenceEnAttente = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): boolean => !!s.pendingCascade || s.suspendedCascades.length > 0;

/**
 * CONFIE la suite de l'appelant au porteur qui tient la main (#2689, #5904), dans l'ordre des FAITS : l'étape que
 * l'application en cours vient de pousser, sinon le geste hors cascade ouvert, sinon la DERNIÈRE étape qui attend au
 * slot, sinon la séquence du slot elle-même (`PendingCascade.apresSequence`, jouée à sa clôture), aux bornes de la
 * fenêtre d'insertion quand c'est elle que l'application en cours valide (`cascade.confierALaSequenceDeLaFenetre`) ;
 * slot libre, la séquence parquée la plus récente, à la DERNIÈRE de ses étapes qui attend, sinon à elle-même. Jamais
 * l'étape en cours de validation : elle rend sa suite à son commit. Un lot d'Effets ou une pile de Flow qui
 * poursuivrait par-dessus appliquerait ses conséquences AVANT celle qui attend : l'ordre AUTHORÉ s'inverse.
 *
 * Toujours en APPEND : deux confidences sur le même porteur sont deux maillons de la même suite, rejoués
 * dans l'ordre où ils ont été confiés (`jouerLesClotures`).
 *
 * La DERNIÈRE étape, parce qu'une feuille peut en ouvrir plusieurs (une par cible d'un Effet de groupe) :
 * la suite reprend quand le dernier dé du lot est tombé. Aucun porteur ni séquence : la suite serait perdue, elle lève.
 */
export function confierLaSuite(set: SetFn, suite: Suite): void {
  if (!suite.length) return;
  const ajoute = (actuel: CascadeStepMeta | undefined): CascadeStepMeta => ({ ...actuel, apresSuite: [...(actuel?.apresSuite ?? []), ...suite] });
  const annote = (c: PendingCascade, i: number): PendingCascade => ({ ...c, participants: c.participants.map((x, k) => (k === i ? { ...x, meta: ajoute(x.meta) } : x)) });
  const aLaSequence = (c: PendingCascade): PendingCascade => ({ ...c, apresSequence: [...(c.apresSequence ?? []), ...suite] });
  // Un dé ouvert PENDANT une application attend dans la fenêtre d'insertion, hors du store : c'est LÀ
  // qu'on lui confie la suite. La chercher dans le slot la donnerait à une autre étape, ou à personne.
  const pousse = idDeLaDernierePoussee();
  const enFenetre = pousse ? etapesDeLaFenetre().find((x) => x.id === pousse) : undefined;
  if (enFenetre && annoterEtapeDeLaFenetre(enFenetre.id, ajoute(enFenetre.meta))) return;
  set((s: Jeu) => {
    if (gesteOuvert(s)) return suiteDuGeste(s, suite);
    const p = s.pendingCascade;
    const i = p ? indexDeLEtapeQuiAttend(p) : -1;
    if (p && i >= 0) return { pendingCascade: annote(p, i) };
    if (confierALaSequenceDeLaFenetre(s, suite)) return {};
    if (p) return { pendingCascade: aLaSequence(p) };
    const pile = s.suspendedCascades;
    if (pile.length) {
      const derniere = pile[pile.length - 1];
      const k = derniereQuiAttend(derniere, null);
      return { suspendedCascades: [...pile.slice(0, -1), k >= 0 ? annote(derniere, k) : aLaSequence(derniere)] };
    }
    throw new Error(`#2689 — aucun porteur ne tient la main : la suite (${suite.map((c) => c.verbe).join(', ')}) serait perdue.`);
  });
}

/** La suite confiée au geste hors cascade ouvert, rejouée à sa fermeture. */
function suiteDuGeste(s: Jeu, suite: Suite): PatchDeFlux {
  const geste = garanti(gesteOuvert(s), 'geste', 'geste ouvert');
  const ouvert = garanti(s[geste], geste, 'geste ouvert');
  return { [geste]: { ...ouvert, suite: [...(ouvert.suite ?? []), ...suite] } } as PatchDeFlux;
}

/** Confie `suite` au geste hors cascade ouvert, même pendant l'application d'une étape qui en a poussé une autre :
 *  c'est ce geste qui tient la main. #6173 */
export function confierAuGeste(set: SetFn, suite: Suite): void {
  set((s: Jeu) => suiteDuGeste(s, suite));
}

/**
 * L'ÉTAPE à qui confier une suite (#1508) : celle que l'application EN COURS vient de pousser
 * (`cascade.idDeLaDernierePoussee`), sinon la dernière du tableau qui fait attendre sa conséquence.
 *
 * Les deux divergent depuis que les étapes s'INSÈRENT derrière l'étape courante : le tableau peut se
 * terminer par le dé d'un AUTRE porteur, poussé avant. La poussée est le fait juste ; la position n'est
 * qu'un repli, pour les sites qui ouvrent hors de toute application (un walker de scène).
 */
function indexDeLEtapeQuiAttend(p: PendingCascade): number {
  const pousse = idDeLaDernierePoussee();
  if (pousse) {
    const porteurs = p.participants.map((x, k) => (x.id === pousse ? k : -1)).filter((k) => k >= 0);
    // Un id porté par PLUSIEURS étapes ne désigne personne : prendre le premier accrocherait la suite à
    // un porteur au hasard — souvent l'étape DÉJÀ validée, qui ne la rejouera jamais. C'est le symptôme
    // d'une identité non monotone (`PendingCascade.seq`) : il se dit, il ne se contourne pas.
    if (porteurs.length > 1) {
      throw new Error(`#1508 — identité d'étape AMBIGUË : ${porteurs.length} étapes portent l'id « ${pousse} » `
        + '(indices ' + porteurs.join(', ') + '). Le compteur `PendingCascade.seq` doit donner un id NEUF à chaque poussée.');
    }
    if (porteurs.length === 1 && attend(p.participants[porteurs[0]])) return porteurs[0];
  }
  return derniereQuiAttend(p, idDeLEtapeEnValidation());
}

/**
 * LES CLÔTURES (#1508) — chaque verbe de l'union `Cloture` est résolu par UNE fonction, déclarée par le
 * module qui la POSSÈDE (`TablesDuJeu.clotures`, totale au type : un verbe sans applier ne compile pas).
 * La donnée voyage (sauvegarde, réseau), le code reste ici.
 *
 * JOUE une suite, dans l'ordre de la confidence — et si l'UN de ses maillons ouvre un dé, une fenêtre d'attaque ou de défense à son tour
 * (l'horloge d'une fouille peut tirer un effet programmé qui fait tomber), ceux qui RESTENT partent
 * avec ce dé. Rien ne double-passe : l'étape SOURCE rend sa suite en se validant (`cascade.commitStep`,
 * au même endroit que son mémo de pli), et seuls les maillons NON ENCORE joués sont reportés.
 *
 * Jouée par le GOULOT de validation (`cascade.commitStep`) pour la suite d'une étape : elle vaut pour
 * TOUTE étape qui en porte une, sans qu'aucun applier ait à y penser.
 */
export function jouerLesClotures(get: Get, set: SetFn, suite: Suite): void {
  for (let i = 0; i < suite.length; i++) {
    const c = suite[i];
    const avant = comptePorteursDeSuite(get());
    const { pendingDefense: defense, pendingAttack: attaque } = get();
    const applier = tablesPosees().clotures[c.verbe] as ClotureApplier<Cloture['verbe']> | undefined;
    if (!applier) throw new Error(`#1508 — clôture « ${c.verbe} » sans applier (table \`clotures\`) : la suite du verbe serait perdue.`);
    applier(get, set, c);
    if ((comptePorteursDeSuite(get()) > avant || (!defense && get().pendingDefense) || (!attaque && get().pendingAttack)) && i + 1 < suite.length) {
      confierLaSuite(set, suite.slice(i + 1));
      return;
    }
  }
}
/**
 * CLÔT un verbe (#1508) — LE geste des sites dont quelque chose SUIT le Flow : il consomme le signal
 * d'application et place ses clôtures du bon côté du dé. Déféré ⇒ elles sont confiées au porteur (elles
 * se joueront après la conséquence) ; sinon ⇒ elles se jouent MAINTENANT, dans l'ordre du site.
 *
 * Le site n'a donc aucune question à se poser (« y a-t-il un dé en vol ? ») : il DIT ce qu'il allait
 * faire ensuite, et la porte décide quand.
 */
export function cloturer(get: Get, set: SetFn, applique: SignalDeSuite, suite: Suite): void {
  if (applique === MAIN_RENDUE) { confierLaSuite(set, suite); return; }
  jouerLesClotures(get, set, suite);
}
