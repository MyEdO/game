/**
 * LES ZONES DU RÉCIT (#5742) : la fin d'un combat en éléments (`elements.ts`), une seule projection pour la fenêtre de
 * fin que le noyau ouvre (`recitDeLaFenetre`) et pour l'issue figée d'un combat joué sans elle (`recitDeLIssue`).
 * Les gestes du récit sont ceux que la fenêtre offre (`fenetreADessiner`, `elementsDesGestes`), jamais une liste à part.
 */
import {
  cleDuGeste, findCritEntrySuffered, fenetreDuJeu, formatMoney, herosPlaces, libelleDeSequelle, maxEncumbrance, nomEnVue, totalEncumbrance,
  traumaFicheById, VERBE_DE_CHOIX, VERBE_DE_SORTIE, type GesteDuJeu, type Jeu, type Trauma,
} from '../noyau/index';
import { garanti } from '../lib/garanti';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { pluriel, t } from '../i18n';
import type { IssueDuCombat } from './combat';
import { elementsDesGestes, ligne, type Bouton, type Element, type Entite } from './elements';
import { fenetreADessiner, renduDe, type GesteDeLaFenetre } from './gestes';

export interface ZonesDuRecit {
  /** l'issue : son nom (la bannière), au plus une ligne, sa suite */
  'recit.titre': Entite[];
  /** une entité par membre touché, une ligne par perte */
  'recit.pertes': Element[];
  /** une ligne par vaincu, suivie du geste qui le dépèce quand il est offert */
  'recit.vaincus': Element[];
  /** un choix par objet du butin, une valeur par membre qui peut le prendre */
  'recit.butin': Element[];
  /** le geste qui ferme le récit */
  'recit.geste': Bouton[];
}

/** Les fenêtres de fin de combat que le récit projette. */
const FENETRES_DE_FIN = ['victoire', 'defaite', 'repli', 'aneantissement'] as const;
type FenetreDeFin = (typeof FENETRES_DE_FIN)[number];
const estUneFin = (cle: string | undefined): cle is FenetreDeFin => FENETRES_DE_FIN.some((f) => f === cle);

type Victoire = NonNullable<Jeu['pendingVictory']>;
type Perte = Victoire['pertes'][number]['pertes'][number];

/** La suite d'une fin autre que la victoire, sous sa bannière. */
const SUITES = { defaite: 'fenetre.defaite.suite', repli: 'fenetre.repli.suite', aneantissement: 'fenetre.aneantissement.suite' } as const;

/** Le titre du récit : l'issue `nom` au ton `ton`, sa `suite` en ligne quand elle en a une. */
const titre = (nom: string, ton: Entite['ton'], suite: string | null): Entite[] => [{ type: 'entite', id: 'issue', ton, nom, elements: suite ? [ligne('suite', suite)] : [] }];

/** Ce que rapporte la victoire `v` sur `etat` : les PX par montant, du plus fort au plus faible, « pour chaque membre »
 *  quand un seul montant touche tout l'effectif (`herosPlaces`), puis l'argent réparti s'il n'est pas nul ; `null` :
 *  rien. */
function gainsDeLaVictoire(etat: Jeu, v: Victoire): string | null {
  const parMontant = new Map<number, number>();
  for (const px of Object.values(v.xp)) parMontant.set(px, (parMontant.get(px) ?? 0) + 1);
  const montants = [...parMontant].sort(([a], [b]) => b - a);
  const effectif = herosPlaces(etat).length;
  const px = montants.length === 1 && montants[0][1] === effectif
    ? [t('ecran.victoire.px.chacun', { px: montants[0][0] })]
    : montants.map(([montant, n]) => t('ecran.victoire.px', { px: montant, n, s: pluriel(n) }));
  const argent = v.gold.gold || v.gold.silver || v.gold.brass ? [t('ecran.victoire.bourses', { argent: formatMoney(v.gold) })] : [];
  const morceaux = [...px, ...argent];
  return morceaux.length ? morceaux.join(t('ecran.separateur')) : null;
}

/** Le nom d'une séquelle portée : celui de sa fiche (`traumas.json`) par son id stable, sinon son libellé (séquelle
 *  synthétique sans fiche). */
const nomDeSequelle = (s: Trauma): string => (s.traumaId ? libelleDeSequelle(traumaFicheById(s.traumaId)) : s.label);

/** La ligne de la perte `p` du héros `heroId`, au rang `i`. */
function ligneDeLaPerte(etat: Jeu, heroId: string, p: Perte, i: number): Element {
  switch (p.genre) {
    case 'mort': return ligne(`mort/${i}`, t('ecran.issue.mort'), 'echec');
    case 'sortie': return ligne(`sortie/${i}`, t(`ecran.issue.sortie.${p.raison}`), 'echec');
    case 'horsDeCombat': return ligne(`horsDeCombat/${i}`, t('ecran.issue.horsDeCombat'), 'echec');
    case 'critique': return ligne(`critique/${i}`, garanti(findCritEntrySuffered(p.critId), p.critId, 'Blessure critique subie').entry.label, 'echec');
    case 'sequelle': {
      const heros = garanti(herosPlaces(etat).find((h) => h.id === heroId), heroId, 'membre de la perte');
      return ligne(`sequelle/${p.traumaUid}`, nomDeSequelle(garanti(heros.traumas?.find((s) => s.uid === p.traumaUid), p.traumaUid, 'séquelle de la perte')), 'echec');
    }
  }
}

/** Le geste `g` dont l'argument `nom` est posé à la valeur `valeur`, sous la clé `cle` : son rendu redit (`renduDe`). */
function gesteAvec(g: GesteDeLaFenetre, nom: string, valeur: unknown, cle: string, libelle: string): GesteDeLaFenetre {
  const args = g.arguments.map((a) => (a.nom === nom ? { ...a, saisie: 'fixe' as const, valeur, valeurs: null } : a));
  return { ...g, cle, libelle, arguments: args, ...renduDe(args) };
}

/** La charge du membre `id` : « Enc porté / max ». */
function chargeDuMembre(etat: Jeu, id: unknown): string | null {
  const h = herosPlaces(etat).find((x) => x.id === id);
  return h ? t('ecran.victoire.charge', { porte: totalEncumbrance(h), max: maxEncumbrance(h) }) : null;
}

/** Le butin de la victoire `v` : par objet que le geste `ligneDuButin` offre, le choix de son destinataire (le geste,
 *  son objet posé : `gesteAvec`), chaque membre au détail de sa charge (`chargeDuMembre`), pressé s'il est le
 *  destinataire de l'objet (`destinataires`). */
function butin(etat: Jeu, v: Victoire, ligneDuButin: GesteDeLaFenetre | undefined): Element[] {
  if (!ligneDuButin) return [];
  const objets = ligneDuButin.arguments.find((a) => a.nom === 'valeur')?.valeurs ?? [];
  const membres = ligneDuButin.arguments.find((a) => a.nom === 'pid')?.valeurs ?? [];
  return objets.flatMap((o) => elementsDesGestes([gesteAvec(ligneDuButin, 'valeur', o.valeur, `${ligneDuButin.cle}/${jsonCanonique(o.valeur)}`, o.libelle)])
    .map((e) => (e.type === 'choix' || e.type === 'liste'
      ? { ...e, valeurs: e.valeurs.map((b, i) => ({ ...b, detail: chargeDuMembre(etat, membres[i].valeur), presse: v.destinataires[String(o.valeur)] === membres[i].valeur })) }
      : e)));
}

/** Les vaincus de la victoire `v`, chacun « nom ×nombre », suivi de la valeur du dépeçage (`depecer`, l'élément du
 *  geste) qui le désigne quand il l'offre, au libellé du geste. */
function vaincus(v: Victoire, depecer: Element | undefined): Element[] {
  const valeurs = depecer?.type === 'choix' || depecer?.type === 'liste' ? depecer.valeurs.map((b) => ({ ...b, libelle: depecer.libelle })) : [];
  return v.defeated.flatMap((d, i): Element[] => [
    ligne(`vaincu/${i}`, t('ecran.victoire.vaincus', { nom: d.nom, nombre: d.count })),
    ...valeurs.filter((b) => d.creatureId !== undefined && b.id === `${depecer!.id}/${jsonCanonique(d.creatureId)}`),
  ]);
}

/** Le récit de la fenêtre de fin de combat qui tient la main sur `etat` (`FENETRES_DE_FIN`) ; `null` hors d'elle. PUR. */
export function recitDeLaFenetre(etat: Jeu): ZonesDuRecit | null {
  const cle = fenetreDuJeu(etat)?.cle;
  if (!estUneFin(cle)) return null;
  const gestes = fenetreADessiner(etat)?.gestes ?? [];
  const ouvert = (g: GesteDuJeu) => gestes.find((x) => x.cle === cleDuGeste(g) && x.ouvert);
  const fermer = ouvert({ verbe: VERBE_DE_SORTIE, fenetre: cle });
  const geste = fermer ? elementsDesGestes([fermer]).filter((e): e is Bouton => e.type === 'bouton') : [];
  if (cle !== 'victoire') return { 'recit.titre': titre(t(`fenetre.${cle}`), 'echec', t(SUITES[cle])), 'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [], 'recit.geste': geste };
  const v = garanti(etat.pendingVictory, cle, 'victoire de la fenêtre');
  const depecer = ouvert({ verbe: VERBE_DE_CHOIX, fenetre: cle, axe: 'depecer' });
  return {
    'recit.titre': titre(t('fenetre.victoire'), 'reussite', gainsDeLaVictoire(etat, v)),
    'recit.pertes': v.pertes.map((m): Entite => ({
      type: 'entite', id: `perte/${m.heroId}`, ton: 'echec', nom: garanti(nomEnVue(etat, m.heroId), m.heroId, 'membre de la perte'),
      elements: m.pertes.map((p, i) => ligneDeLaPerte(etat, m.heroId, p, i)),
    })),
    'recit.vaincus': vaincus(v, depecer && elementsDesGestes([depecer])[0]),
    'recit.butin': butin(etat, v, ouvert({ verbe: VERBE_DE_CHOIX, fenetre: cle, axe: 'ligne' })),
    'recit.geste': geste,
  };
}

/** Le récit de l'issue figée `issue` d'un combat joué sans fenêtre du noyau, sa `suite` sous la bannière : le titre
 *  seul, et le geste qui le ferme. PUR. */
export function recitDeLIssue(issue: IssueDuCombat, suite: string | null): ZonesDuRecit {
  const [nom, ton] = issue.issue === 'victoire' ? [t('fenetre.victoire'), 'reussite' as const] : issue.issue === 'defaite' ? [t('fenetre.defaite'), 'echec' as const] : [t('ecran.issue.impasse'), 'neutre' as const];
  return {
    'recit.titre': titre(nom, ton, suite),
    'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [],
    'recit.geste': [{ type: 'bouton', id: 'fermer', libelle: t('ecran.issue.reprendre'), jeu: { finDuCombat: true }, presse: false, focus: true, detail: null, touche: null, refus: null }],
  };
}
