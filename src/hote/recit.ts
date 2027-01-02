/**
 * LES ZONES DU RÉCIT (#5742) : la fin d'un combat en éléments (`elements.ts`), une seule projection pour la fenêtre de
 * fin que le noyau ouvre (`recitDeLaFenetre`) et, par son titre (`titre`), pour l'issue figée d'un combat joué sans
 * elle (`recitDeLIssue`, `combat.ts`).
 * Les gestes du récit sont ceux que la fenêtre offre (`fenetreADessiner`, `elementsDesGestes`), jamais une liste à part.
 */
import { texteDeLObjectif } from './chapitre';
import {
  catalogueDu, cleDuGeste, findCritEntrySuffered, fenetreDuJeu, formatMoney, herosPlaces, iconeDeLObjet, itemsEncumbrance, libelleDeSequelle, lignesPareilles,
  issueEnVue, maxEncumbrance, nomEnVue, objetsDeLaLigne, pertesEnVue, refusDeLuiDestinerLeButin, refusDePrendreLaSuite, termeDUneBande, totalEncumbrance, traumaFicheById, VERBE_DE_CHOIX, VERBE_DE_SORTIE, VERBE_DE_VALIDATION, type Catalogue, type GesteDuJeu, type Jeu, type PertesDuMembre,
} from '../noyau/index';
import { garanti } from '../lib/garanti';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { listeEt, t } from '../i18n';
import { bilanDeLIssue, objetsEmportes, raisonDeLIssue } from './objectif';
import { bouton, elementsDesGestes, ligne, type Appel, type Bouton, type Element, type Entite, type Ligne } from './elements';
import { auCoursDuMarche, gainDArgent, gainsDObjets, type GainEnScene } from './gainsEnScene';
import { fenetreADessiner, renduDe, type GesteDeLaFenetre } from './gestes';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

export interface ZonesDuRecit {
  /** l'issue : son nom (la bannière), ce qui a fini une bataille à but au sol, une ligne par morceau de sa suite */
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
const FENETRES_DE_FIN = ['victoire', 'defaite', 'fuite', 'repli', 'aneantissement'] as const;
type FenetreDeFin = (typeof FENETRES_DE_FIN)[number];
const estUneFin = (cle: string | undefined): cle is FenetreDeFin => FENETRES_DE_FIN.some((f) => f === cle);

type Victoire = NonNullable<Jeu['pendingVictory']>;
type Perte = PertesDuMembre['pertes'][number];

/** La suite d'une fin autre que la victoire, sous sa bannière. */
const SUITES = { defaite: 'fenetre.defaite.suite', fuite: 'fenetre.fuite.suite', repli: 'fenetre.repli.suite', aneantissement: 'fenetre.aneantissement.suite' } as const;

/** Le titre du récit : l'issue `nom` au ton `ton`, une ligne par morceau de sa `suite`. */
export const titre = (nom: string, ton: Entite['ton'], suite: readonly string[]): Entite[] => [{ type: 'entite', id: 'issue', ton, nom, elements: suite.map((s, i) => ligne(`suite/${i}`, s)) }];

/** Qui a versé le premier sang, et clôt ainsi le duel de `etat` ; aucun hors d'un duel. NADJ 21 l.125-127 */
const premierSang = (etat: Jeu): string[] =>
  (etat.battle?.combatants ?? []).filter((c) => c.exitReason === 'firstBlood').map((c) => t('ecran.issue.premierSang', { nom: garanti(nomEnVue(etat, c.id), c.id, 'combattant du duel') }));

/** Les PX de la victoire `v`, du plus fort montant au plus faible, et combien de membres `n` les gagnent, `null` quand un seul montant
 *  touche tout l'effectif (`herosPlaces`). */
function pxParMontant(etat: Jeu, v: Victoire): { px: number; n: number | null }[] {
  const parMontant = new Map<number, number>();
  for (const px of Object.values(v.xp)) parMontant.set(px, (parMontant.get(px) ?? 0) + 1);
  const montants = [...parMontant].sort(([a], [b]) => b - a);
  return montants.map(([px, n]) => ({ px, n: montants.length === 1 && n === herosPlaces(etat).length ? null : n }));
}

/** Ce que rapporte la victoire `v` sur `etat`, un morceau par gain : les PX par montant, du plus fort au plus faible,
 *  « pour chaque membre » quand un seul montant touche tout l'effectif (`herosPlaces`), puis l'argent réparti s'il
 *  n'est pas nul. */
function gainsDeLaVictoire(etat: Jeu, v: Victoire): string[] {
  const px = pxParMontant(etat, v).map(({ px: montant, n }) => (n === null ? t('ecran.victoire.px.chacun', { px: montant }) : t('ecran.victoire.px', { px: montant, n })));
  const argent = v.gold.gold || v.gold.silver || v.gold.brass ? [t('ecran.victoire.bourses', { argent: formatMoney(v.gold) })] : [];
  return [...px, ...argent];
}

/** La ligne de la perte `p`, au rang `i`. */
function ligneDeLaPerte(p: Perte, i: number, cat: Catalogue = catalogueDuProcessus()): Ligne {
  switch (p.genre) {
    case 'mort': return ligne(`mort/${i}`, t('ecran.issue.mort'), 'echec');
    case 'sortie': return ligne(`sortie/${i}`, t(`ecran.issue.sortie.${p.raison}`), 'echec');
    case 'horsDeCombat': return ligne(`horsDeCombat/${i}`, t('ecran.issue.horsDeCombat'), 'echec');
    case 'critique': return ligne(`critique/${i}`, garanti(findCritEntrySuffered(p.critId, cat), p.critId, 'Blessure critique subie').entry.label, 'echec');
    case 'sequelle': return ligne(`sequelle/${i}`, libelleDeSequelle(traumaFicheById(p.traumaId, cat)), 'echec');
  }
}

/** Le geste `g` dont l'argument `nom` est posé à la valeur `valeur`, sous la clé `cle` : son rendu redit (`renduDe`). */
function gesteAvec(g: GesteDeLaFenetre, nom: string, valeur: unknown, cle: string, libelle: string): GesteDeLaFenetre {
  const args = g.arguments.map((a) => (a.nom === nom ? { ...a, saisie: 'fixe' as const, valeur, valeurs: null } : a));
  return { ...g, cle, libelle, arguments: args, ...renduDe(args) };
}

/** La charge du membre `id` : « Enc porté / max ». */
function chargeDuMembre(etat: Jeu, id: unknown, cat: Catalogue = catalogueDuProcessus()): string | null {
  const h = herosPlaces(etat).find((x) => x.id === id);
  return h ? t('ecran.victoire.charge', { porte: totalEncumbrance(h, cat), max: maxEncumbrance(h, cat) }) : null;
}

/** Le butin de la victoire `v` : par objet que le geste `ligneDuButin` offre, le choix de son destinataire (le geste,
 *  son objet posé : `gesteAvec`), chaque membre au détail de sa charge (`chargeDuMembre`), pressé s'il est le
 *  destinataire de l'objet (`destinataires`). */
function butin(etat: Jeu, v: Victoire, ligneDuButin: GesteDeLaFenetre | undefined, cat: Catalogue = catalogueDuProcessus()): Element[] {
  if (!ligneDuButin) return [];
  const objets = ligneDuButin.arguments.find((a) => a.nom === 'valeur')?.valeurs ?? [];
  const membres = ligneDuButin.arguments.find((a) => a.nom === 'pid')?.valeurs ?? [];
  return objets.flatMap((o) => elementsDesGestes([gesteAvec(ligneDuButin, 'valeur', o.valeur, `${ligneDuButin.cle}/${jsonCanonique(o.valeur)}`, o.libelle)])
    .map((e) => (e.type === 'choix' || e.type === 'liste'
      ? { ...e, valeurs: e.valeurs.map((b, i) => ({ ...b, detail: chargeDuMembre(etat, membres[i].valeur, cat), presse: v.destinataires[String(o.valeur)] === membres[i].valeur })) }
      : e)));
}

/** Les vaincus de la victoire `v`, chacun à son nom, « ×nombre » au-delà d'un, suivi de la valeur du dépeçage (`depecer`, l'élément du
 *  geste) qui le désigne quand il l'offre, au libellé du geste. */
function vaincus(v: Victoire, depecer: Element | undefined): Element[] {
  const valeurs = depecer?.type === 'choix' || depecer?.type === 'liste' ? depecer.valeurs.map((b) => ({ ...b, libelle: depecer.libelle })) : [];
  return v.defeated.flatMap((d, i): Element[] => [
    ligne(`vaincu/${i}`, d.count > 1 ? t('ecran.victoire.vaincus', { nom: d.nom, nombre: d.count }) : d.nom),
    ...valeurs.filter((b) => d.creatureId !== undefined && b.id === `${depecer!.id}/${jsonCanonique(d.creatureId)}`),
  ]);
}

/** Le sort de la compagnie après la fin `cle`, autre que la victoire : qui a saigné, au duel, sinon ce qu'elle devient. */
function sortDeLaCompagnie(etat: Jeu, cle: keyof typeof SUITES): string {
  const sang = premierSang(etat);
  if (sang.length) return sang.join(' ');
  if (cle === 'repli' && issueEnVue(etat) === 'fuite') return t('fenetre.repli.fuite.suite');
  return t(cle === 'defaite' && etat.party.every((h) => h.dead) ? 'fenetre.defaite.sansSurvivant' : SUITES[cle]);
}

/** La suite de la défaite ou de la fuite `cle` : le sort de la compagnie, puis ce qu'elle y a perdu (`battle.pertes`), les
 *  tués, les hors de combat, et les critiques et séquelles des survivants. MyEdO/game#6891 */
function suiteDeLaPerte(etat: Jeu, cle: 'defaite' | 'fuite', cat: Catalogue = catalogueDuProcessus()): string {
  const pertes = pertesEnVue(etat);
  const nom = (m: PertesDuMembre) => garanti(nomEnVue(etat, m.heroId), m.heroId, 'membre de la perte');
  const touches = (genre: Perte['genre']) => pertes.filter((m) => m.pertes.some((p) => p.genre === genre));
  const tues = touches('mort'), horsDeCombat = touches('horsDeCombat');
  const atteintes = pertes.filter((m) => !tues.includes(m)).flatMap((m) => {
    const maux = m.pertes.flatMap((p, i) => (p.genre === 'critique' || p.genre === 'sequelle' ? [ligneDeLaPerte(p, i, cat).texte] : []));
    return maux.length ? [`${nom(m)} (${listeEt(maux)})`] : [];
  });
  return [
    sortDeLaCompagnie(etat, cle),
    ...(tues.length ? [t('journal.jalon.combat.bilan.morts', { noms: listeEt(tues.map(nom)) })] : []),
    ...(horsDeCombat.length ? [t('journal.jalon.combat.bilan.horsDeCombat', { noms: listeEt(horsDeCombat.map(nom)) })] : []),
    ...(atteintes.length ? [t('ecran.issue.atteintes', { noms: listeEt(atteintes) })] : []),
  ].join(' ');
}

/** Le récit de la fenêtre de fin de combat qui tient la main sur `etat` (`FENETRES_DE_FIN`) ; `null` hors d'elle. PUR. */
export function recitDeLaFenetre(etat: Jeu, cat: Catalogue = catalogueDuProcessus()): ZonesDuRecit | null {
  const cle = fenetreDuJeu(etat)?.cle;
  if (!estUneFin(cle)) return null;
  const gestes = fenetreADessiner(etat)?.gestes ?? [];
  const ouvert = (g: GesteDuJeu) => gestes.find((x) => x.cle === cleDuGeste(g) && x.ouvert);
  const fermer = ouvert({ verbe: VERBE_DE_SORTIE, fenetre: cle });
  const geste = fermer ? elementsDesGestes([fermer]).filter((e): e is Bouton => e.type === 'bouton') : [];
  const pertes = (pertesEnVue(etat)).map((m): Entite => ({
    type: 'entite', id: `perte/${m.heroId}`, ton: 'echec', nom: garanti(nomEnVue(etat, m.heroId), m.heroId, 'membre de la perte'),
    elements: m.pertes.map((p, i) => ligneDeLaPerte(p, i, cat)),
  }));
  const bilan = bilanDeLIssue(etat);
  if (cle !== 'victoire') return { 'recit.titre': titre(t(`fenetre.${cle}`), 'echec', [...bilan, cle === 'defaite' || cle === 'fuite' ? suiteDeLaPerte(etat, cle, cat) : sortDeLaCompagnie(etat, cle)]), 'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [], 'recit.geste': geste };
  const v = garanti(etat.pendingVictory, cle, 'victoire de la fenêtre');
  const depecer = ouvert({ verbe: VERBE_DE_CHOIX, fenetre: cle, axe: 'depecer' });
  return {
    'recit.titre': titre(t('fenetre.victoire'), 'reussite', [...bilan, ...premierSang(etat), ...gainsDeLaVictoire(etat, v)]),
    'recit.pertes': pertes,
    'recit.vaincus': vaincus(v, depecer && elementsDesGestes([depecer])[0]),
    'recit.butin': butin(etat, v, ouvert({ verbe: VERBE_DE_CHOIX, fenetre: cle, axe: 'ligne' }), cat),
    'recit.geste': geste,
  };
}

/** Un membre à qui un lot peut aller : combien il en a, sa charge avant et après tout ce qu'on lui destine, sur son maximum, et le geste
 *  qui lui donne le lot entier ; `null` quand ce siège ne le lui donne pas. */
export interface PreneurEnScene { id: string; nom: string; nombre: number; charge: { avant: number; apres: number; max: number }; jeu: { suite: Appel[] } | null }
/** Un lot du butin : ses objets pareils, son image, ceux que personne ne peut porter (`laisses`), qui peut le prendre, le geste qui
 *  le partage entre eux. */
export interface LotEnScene { id: string; nom: string; nombre: number; icone: string; precieux: boolean; laisses: number; preneurs: PreneurEnScene[]; partager: { suite: Appel[] } | null }

/** LE RÉCIT EN SCÈNE (MyEdO/game#7875) : la fin d'un combat pour un écran, ses gains et son butin en images, ses pertes à leur visage. */
export interface RecitEnScene {
  victoire: boolean;
  titre: string;
  suite: string[];
  gains: GainEnScene[];
  /** Ses membres atteints ; de qui est `mort`, le `maux` ne dit que sa mort. */
  pertes: { id: string; nom: string; mort: boolean; maux: string[] }[];
  /** `recoltes` : ce que les sacs gardent de chaque créature déjà dépecée. */
  vaincus: { texte: string; depecer: Bouton[]; recoltes: string[] } | null;
  butin: LotEnScene[];
  /** Les vaincus n'ont rien laissé, quand le vainqueur les dépouille. */
  sansButin: boolean;
  geste: Bouton[];
}

/** Au-delà, les vaincus se comptent. */
const VAINCUS_NOMMES = 4;

/** Le butin de la victoire `v`, un lot par objets pareils (`lignesPareilles`) ; `offre`, le geste qui en change le destinataire. */
function lotsDuButin(etat: Jeu & { catalogue?: Catalogue }, v: Victoire, offre: GesteDeLaFenetre | undefined): LotEnScene[] {
  const lignes = v.gear ?? [], cat = catalogueDu(etat), etatEnJeu = { ...etat, catalogue: cat };
  const siens = herosPlaces(etat), fermes = new Set(siens.filter((h) => refusDeLuiDestinerLeButin(etat, h)).map((h) => h.id));
  const offerts = new Set((offre?.arguments.find((a) => a.nom === 'pid')?.valeurs ?? []).filter((p) => p.refus === null && !fermes.has(String(p.valeur))).map((p) => p.valeur));
  const places = siens.filter((h) => offerts.has(h.id) || lignes.some((g) => v.destinataires[g.uid] === h.id));
  const membres = places.map((h) => {
    const avant = totalEncumbrance(h, cat);
    const recus = lignes.filter((g) => v.destinataires[g.uid] === h.id).reduce((n, g) => n + itemsEncumbrance(objetsDeLaLigne(etatEnJeu, g), cat, h), 0);
    return { h, nom: garanti(nomEnVue(etat, h.id), h.id, 'membre du butin'), charge: { avant, apres: avant + recus, max: maxEncumbrance(h, cat) } };
  });
  const donner = (uid: string, vers: string): Appel => ({ type: VERBE_DE_CHOIX, args: ['victoire', 'ligne', uid, vers] });
  return lignesPareilles(lignes).map((lot) => {
    const [tete] = objetsDeLaLigne(etatEnJeu, lot[0]);
    const libres = membres.filter(({ h }) => offerts.has(h.id));
    return {
      id: lot[0].uid, nom: lot[0].label, nombre: lot.length * (tete.qty ?? 1), icone: iconeDeLObjet(tete, cat), precieux: auCoursDuMarche(tete.trappingId, cat),
      laisses: lot.filter((g) => v.destinataires[g.uid] === undefined).length,
      preneurs: membres.map(({ h, nom, charge }) => ({
        id: h.id, nom, charge, nombre: lot.filter((g) => v.destinataires[g.uid] === h.id).length,
        jeu: offerts.has(h.id) ? { suite: lot.map((g) => donner(g.uid, h.id)) } : null,
      })),
      partager: lot.length > 1 && libres.length > 1 ? { suite: lot.map((g, i) => donner(g.uid, libres[i % libres.length].h.id)) } : null,
    };
  });
}

/** Ce que les sacs du groupe gardent des créatures dépecées à la victoire `v`. */
const recoltesDuGroupe = (etat: Jeu, v: Victoire, cat: Catalogue): string[] => (v.harvested ?? []).map((id) => {
  const n = etat.party.flatMap((h) => h.items ?? []).filter((o) => o.trappingId === cat['recolte.json'].piece.id && o.spec === id).reduce((k, o) => k + (o.qty ?? 1), 0);
  return t(n ? 'ecran.recit.recolte' : 'ecran.recit.recolte.vide', { nom: garanti(v.defeated.find((d) => d.creatureId === id), id, 'créature dépecée').nom, n });
});

/** Les vaincus de la victoire `v` en une ligne, les premiers nommés, le geste qui dépèce chacune qui reste à dépecer, et les `recoltes` des autres. */
function vaincusEnScene(v: Victoire, depecer: Element | undefined, recoltes: string[]): RecitEnScene['vaincus'] {
  const total = v.defeated.reduce((n, d) => n + d.count, 0);
  if (!total) return null;
  const nommes = v.defeated.slice(0, v.defeated.length > VAINCUS_NOMMES + 1 ? VAINCUS_NOMMES : undefined);
  const autres = total - nommes.reduce((n, d) => n + d.count, 0);
  const noms = nommes.map((d) => (d.count > 1 ? t('ecran.victoire.vaincus', { nom: d.nom, nombre: d.count }) : d.nom));
  return {
    texte: listeEt([...noms, ...(autres ? [t('ecran.recit.autres', { n: autres })] : [])]),
    depecer: depecer?.type === 'choix' || depecer?.type === 'liste' ? depecer.valeurs.filter((b) => b.refus === null).map((b) => ({ ...b, libelle: t('ecran.recit.depecer', { nom: b.libelle }) })) : [],
    recoltes,
  };
}

/** Le récit en scène de la fenêtre de fin de combat qui tient la main sur `etat` ; `null` hors d'elle. PUR. */
export function recitEnScene(etat: Jeu & { catalogue?: Catalogue }): RecitEnScene | null {
  const cle = fenetreDuJeu(etat)?.cle;
  const dit = recitDeLaFenetre(etat, catalogueDu(etat));
  if (!dit || !estUneFin(cle)) return null;
  const pertes = (pertesEnVue(etat)).map((m) => {
    const mort = m.pertes.filter((p) => p.genre === 'mort');
    return { id: m.heroId, nom: garanti(nomEnVue(etat, m.heroId), m.heroId, 'membre de la perte'), mort: mort.length > 0, maux: (mort.length ? mort : m.pertes).map((p, i) => ligneDeLaPerte(p, i, catalogueDu(etat)).texte) };
  });
  const [{ nom }] = dit['recit.titre'];
  const raison = raisonDeLIssue(etat);
  const commun = { titre: nom, pertes, geste: dit['recit.geste'] };
  if (cle !== 'victoire') {
    return { ...commun, victoire: false, suite: [...(raison ? [raison] : []), sortDeLaCompagnie(etat, cle)], gains: [], vaincus: null, butin: [], sansButin: false };
  }
  const v = garanti(etat.pendingVictory, cle, 'victoire de la fenêtre');
  const ouverts = (fenetreADessiner(etat)?.gestes ?? []).filter((g) => g.ouvert);
  const choix = (axe: string) => ouverts.find((g) => g.cle === cleDuGeste({ verbe: VERBE_DE_CHOIX, fenetre: cle, axe } as GesteDuJeu));
  const depecer = choix('depecer');
  const emportes = gainsDObjets(objetsEmportes(etat), catalogueDu(etat));
  const px = pxParMontant(etat, v).map(({ px: nombre, n }): GainEnScene => ({ id: `px/${nombre}`, nom: n === null ? t('ecran.gain.px.chacun') : t('ecran.gain.px', { n }), icone: 'ressource/experience', precieux: false, nombre }));
  return {
    ...commun, victoire: true, suite: [...(raison ? [raison] : []), ...premierSang(etat)], gains: [...emportes, ...gainDArgent(v.gold), ...px],
    vaincus: vaincusEnScene(v, depecer && elementsDesGestes([depecer])[0], recoltesDuGroupe(etat, v, catalogueDu(etat))), butin: lotsDuButin(etat, v, choix('ligne')), sansButin: !v.gear?.length && !emportes.length && !!etat.battle?.butinDesVaincus,
  };
}

/** Le groupe anéanti en scène, et qui peut en prendre la suite (`refusDePrendreLaSuite`), sous ce qu'il y perd. PUR. MyEdO/game#7026 */
function aneantiEnScene(etat: Jeu, recit: RecitEnScene): RecitEnScene {
  const suites = ([[true, 'ecran.suite.reprendre'], [false, 'ecran.suite.deRien']] as const)
    .flatMap(([reprendre, nom]) => (refusDePrendreLaSuite(etat, reprendre) ? [] : [bouton(`suite/${reprendre}`, t(nom), { heritier: reprendre })]));
  if (!suites.length) return recit;
  const [mort, ...autres] = etat.party;
  const page = autres.length ? recit : { ...recit, titre: t('ecran.suite.mort', { nom: garanti(nomEnVue(etat, mort.id), mort.id, 'héros mort') }), suite: [] };
  return { ...page, suite: [...page.suite, t('ecran.suite.perte')], geste: [...recit.geste, ...suites] };
}

/** La fin de la campagne en scène : ce que sa fenêtre en dit, ses morts au visage ; puis, close, la page qui rend le menu ; `null` hors
 *  d'elle. PUR. MyEdO/game#5325 ; MyEdO/game#7875 */
export function finDeCampagneEnScene(etat: Jeu): RecitEnScene | null {
  if (fenetreDuJeu(etat)?.cle === 'aneantissement') return aneantiEnScene(etat, recitEnScene(etat)!);
  const fin = termeDUneBande(etat)?.fin;
  const page = { victoire: !!fin && !fin.perdue, gains: [], pertes: [], vaincus: null, butin: [], sansButin: false };
  const r = fenetreDuJeu(etat)?.cle === 'finDeChapitre' ? etat.pendingChapterRecap : null;
  if (r) {
    const clore = (fenetreADessiner(etat)?.gestes ?? []).filter((g) => g.ouvert && g.cle === cleDuGeste({ verbe: VERBE_DE_VALIDATION, fenetre: 'finDeChapitre' }));
    return {
      ...page, titre: r.titre, suite: [...(r.sousTitre ? [r.sousTitre] : []), ...(page.victoire ? r.objectifs.map(texteDeLObjectif) : [])],
      pertes: r.tombes.map((h) => ({ id: h.id, nom: h.label, mort: true, maux: [t('ecran.recit.tombe')] })),
      geste: elementsDesGestes(clore).filter((e): e is Bouton => e.type === 'bouton'),
    };
  }
  if (!etat.clotureConsommee || !etat.tourDeCampagne || fenetreDuJeu(etat)) return null;
  return { ...page, titre: t('ecran.table.campagneFinie'), suite: fin ? [fin.titre, ...(fin.sousTitre ? [fin.sousTitre.texte] : [])] : [], geste: [bouton('quitter', t('verbe.aneantissement.fermer'), { quitter: true })] };
}
