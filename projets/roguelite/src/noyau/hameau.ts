/**
 * Les actes hors combat, joués par le noyau dans une partie d'exploration : achats aux PX, niveau de carrière, objet
 * équipé ou utilisé, prière et repos.
 */
import {
  arena,
  gestesDExploration,
  gestesDeLObjet,
  gesteDeLaPanoplie,
  gesteDIncantation,
  gesteDuRepos,
  fenetreDuJeu,
  fermeturesDeLaFenetre,
  cleDuGeste,
  marchandEnVue,
  VERBE_DE_CHOIX,
  VERBE_DE_SORTIE,
  type GesteDuJeu,
  type GesteFermable,
  type Jeu,
  type Combatant,
  type FlowDeScene,
  type Main,
  type Prix,
  type QualiteDeRepos,
  type Scene,
  idDeLieuSchema,
  idDEtablissementSchema,
  parserSousCatalogue,
  placeServiceSchema,
  type Catalogue,
  type RefDeLieu,
  type ReposDAuberge,
  type WorldMap,
  type PrixSansTirage, humanizeRefus,
} from '../../../../src/noyau';
import type { PartieAuGroupe } from '../../../../src/hote/partie';
import { entrerEnAuto, lignesDuJournal, piloterLaPartie, type PartieEnAuto, type Resultat } from './partie';
import { ETABLISSEMENTS_DU_HAMEAU, SORTES_DU_HAMEAU, type IdEtablissement } from './livre';

/** Un geste du noyau : l'offre du noyau sur l'état de la partie au moment de la jouer, et son refus ; rien s'il n'y en
 *  a pas. */
export type Geste = (s: Jeu) => GesteFermable | null | undefined;
/** Le geste `quoi` de l'objet `uid` du porteur `porteurId`, lu de la vue du noyau (`gestesDeLObjet`) au moment de le
 *  jouer ; d'un objet à plusieurs préparations, celle par défaut. */
export const gesteDeLObjet = (porteurId: string, uid: string, quoi: 'porter' | 'utiliser'): Geste => (s) => {
  const geste = gestesDeLObjet(s, porteurId, uid)?.[quoi];
  return geste && 'choix' in geste ? { geste: geste.choix[0].geste, refus: geste.refus ?? geste.choix[0].refus ?? null } : geste;
};
/** Le geste qui met l'objet `uid` dans la main `main` du set `setId` du porteur `porteurId`, lu de la vue du noyau
 *  (`gestesDeLObjet`) au moment de le jouer. */
export const gesteDeLaMain = (porteurId: string, setId: string, main: Main, uid: string): Geste => (s) => gestesDeLObjet(s, porteurId, uid, setId)?.mains?.[main];
/** Le geste qui fait prendre au héros `heroId` son set d'armes `loadoutId`, lu du noyau (`gesteDeLaPanoplie`) au
 *  moment de le jouer. */
export const gesteDePrendreLaPanoplie = (heroId: string, loadoutId: string): Geste => (s) => gesteDeLaPanoplie(s, heroId, loadoutId);
/** Le geste qui fait incanter à `lanceurId` le sort `spellId` sur `cibleId`, lu du noyau (`gesteDIncantation`) au
 *  moment de le jouer. */
export const gesteDIncanter = (lanceurId: string, spellId: string, cibleId: string): Geste => (s) => gesteDIncantation(s, lanceurId, spellId, cibleId);
/** Le geste qui fait dormir le groupe une nuit là où il se tient (`gesteDuRepos`). LDB 18 l.294 */
export const gesteDeDormir: Geste = (s) => gesteDuRepos(s);

/** Où le groupe se tient sur la place. */
const DEPART = { x: 2, y: 4 };
/** Le geste d'exploration qu'offre l'entité `entite` : son action `action`, ou la seule qu'elle offre. */
export const gesteSur = (entite: string, action?: string): Geste => (s) => {
  const g = gestesDExploration(s).find((x) => x.gestes.length === 1 && x.gestes[0].args[0] === entite && (action === undefined || x.gestes[0].args[1] === action));
  return g && { geste: g.gestes[0], refus: g.refus ?? null };
};

/** Les ops d'un Effet `ops` de scène. */
type OpsDUnEffet = Extract<Extract<FlowDeScene, { kind: 'effet' }>['effet'], { type: 'ops' }>['ops'];

/** Le comptoir qui fait passer `brass` sous de cuivre par les bourses du groupe, ou de la compagnie (op `money` au
 *  groupe) : un gain se répartit par tête, une perte se prend sur ce qu'elles tiennent. Un service payé déclare son
 *  `prix` (`agirAuComptoir`). MyEdO/game#5468 */
export const argentAuGroupe = (brass: number, portee?: 'compagnie'): FlowDeScene =>
  ({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'money', montant: { brass }, groupe: portee ?? true }] } });

/** Le prix en sous de cuivre que les bourses de la compagnie paient au comptoir. MyEdO/game#5468 */
export const prixALaCompagnie = (brass: number): PrixSansTirage => ({ montant: { brass }, payeur: 'compagnie' });

/** Le comptoir qui octroie `px` PX au groupe présent (op `px`). MyEdO/game#5200 */
export const gainDePX = (px: number): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: px }] } });

/** Le comptoir qui pose les `ops` sur chaque héros du groupe présent (Effet `ops` au groupe). MyEdO/game#5200 */
export const opsSurLeGroupe = (ops: OpsDUnEffet, heroId?: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: heroId ? 'heros' : 'groupe', heroId, ops } });

/** Les opérations effectuées pour un membre de la compagnie au même comptoir. */
export const opsSurUnMembre = (heroId: string, ops: OpsDUnEffet): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, portee: 'compagnie', ops } });

/** L'échoppe du lieu, ce qu'elle vend : l'archétype du marchand (`merchants.json`), les seuls objets qu'il vend,
 *  toujours en stock (`rayon`), et la majoration de leur prix (`prixDAchat`). */
export interface Echoppe { archetype: string; rayon: readonly string[]; majoration: number }
/** Le geste de l'échoppe ouverte que `choisi` lit de sa vue (`marchandEnVue`). */
const gesteDeLEchoppe = (choisi: (v: NonNullable<ReturnType<typeof marchandEnVue>>) => GesteFermable | undefined): Geste => (s) => {
  const v = marchandEnVue(s);
  return v ? choisi(v) : null;
};
/** Le geste qui ferme la fenêtre `fenetre` (`VERBE_DE_SORTIE`), et ce qui la tient ouverte (`fermeturesDeLaFenetre`). */
const gesteDeSortie = (fenetre: GesteDuJeu['fenetre']): Geste => (s) => {
  const g = fenetreDuJeu(s as never)?.gestes.find((x) => x.verbe === VERBE_DE_SORTIE && x.fenetre === fenetre);
  const ferme = g && fermeturesDeLaFenetre(s, fenetreDuJeu(s as never)).get(cleDuGeste(g));
  return g && { geste: { verbe: VERBE_DE_SORTIE, args: [fenetre] }, refus: ferme ? { motif: 'jetFerme', fermeture: ferme } : null };
};
/** L'achat de l'objet `id` à l'échoppe `echoppe` posée dans le lieu, sans marchandage ni disponibilité : l'ouvrir
 *  (`commercer`), mettre l'objet au panier, le payer par la cotisation du groupe, puis la quitter, ce qui range l'achat
 *  chez le premier héros du groupe. Valeur d'adaptation, MyEdO/game#5219. */
export function achatALEchoppe(echoppe: Echoppe, id: string, beneficiaire?: string, ceder: readonly string[] = []): { entites: Scene['entities']; gestes: Geste[] } {
  const marchand = {
    id: `echoppe-${echoppe.archetype}`, kind: 'prop', decor: { id: 'table' }, pos: { x: DEPART.x, y: DEPART.y + 1 },
    merchant: {
      merchantArchetype: { id: echoppe.archetype }, settlement: 'village', rayon: [...echoppe.rayon], buyMarkup: echoppe.majoration,
      marketMode: 'sans-disponibilite', tenirComptes: false, portee: 'compagnie', resaleRate: 0, restockDays: 0,
    },
  } satisfies Scene['entities'][number];
  return {
    entites: [marchand],
    gestes: [
      gesteSur(marchand.id),
      gesteDeLEchoppe((v) => v.etal.flatMap((f) => f.articles).find((a) => a.id === id)?.ajouter),
      gesteDeLEchoppe((v) => v.panier.payer),
      ...(!beneficiaire ? [] : [(s: Jeu): ReturnType<Geste> => {
        const achat = s.merchant?.pendingDistribution?.[0];
        return achat ? { geste: { verbe: VERBE_DE_CHOIX, args: ['marchand', 'repartition', achat.uid, beneficiaire] }, refus: null } : null;
      }]),
      ...ceder.map((uid): Geste => (s) => s.merchant?.pendingDistribution?.length
        ? { geste: { verbe: VERBE_DE_CHOIX, args: ['marchand', 'ajouterALaVente', uid] }, refus: null } : null),
      ...(!ceder.length ? [] : [gesteDeLEchoppe((v) => v.vente.total.gold || v.vente.total.silver || v.vente.total.brass
        || v.vente.heros.some((h) => h.possessions.some((o) => o.auLot)) ? v.vente.vendre : undefined)]),
      gesteDeSortie('marchand'),
    ],
  };
}

/** Le groupe et le journal que rend la place ; `refus` : pourquoi le noyau a refusé le flux du comptoir. */
export interface IssueAuHameau { groupe: Combatant[]; journal: string[]; refus?: string }
/** Où la partie se tient : le nom de la place, et les entités qui s'y tiennent avec le groupe (`Scene.entities`). */
export interface Place { label: string; entites?: Scene['entities'] }
/** Le hameau, la place dégagée. */
export const HAMEAU: Place = { label: 'Grisefosse' };

const SOURCE_DES_COUCHAGES = { book: 'livre-de-base', page: 302 };
export const ID_DE_L_AUBERGE = 'grisefosse-auberge';
export const ID_DE_L_HOSPICE = 'grisefosse-hospice';
/** Le hameau, lieu de la carte de la partie. MyEdO/game#5474 */
const LIEU_DU_HAMEAU = idDeLieuSchema.parse('grisefosse');
/** L'établissement `id` du hameau, dans la carte de la partie. MyEdO/game#5479 */
export const etablissementDuHameau = (id: IdEtablissement): Required<RefDeLieu> => ({ lieu: LIEU_DU_HAMEAU, etablissement: idDEtablissementSchema.parse(id) });
/** Les deux établissements où loge la réserve. MyEdO/game#5474 */
export const LOGEMENT_DU_RELAIS = etablissementDuHameau('relais');
export const LOGEMENT_DE_L_HOSPICE = etablissementDuHameau('hospice');

const couchageGratuit = (id: 'commune' | 'chambre' | 'repas') => ({ id, price: { brass: 0 }, source: SOURCE_DES_COUCHAGES });

/** LDB 66 l.12-16 ; LDB 18 l.294, l.335-341 ; MyEdO/game#5251 */
const reposDeLAuberge = (quality: QualiteDeRepos): ReposDAuberge => ({ qualiteDuRepos: quality, couchages: [couchageGratuit('chambre'), couchageGratuit('repas')] });

/** Ce que chaque établissement du hameau écrit à son niveau 0 en plus de sa sorte (`SORTES_DU_HAMEAU`) : sa scène, son
 *  libellé et son repos ; ses niveaux le développent (`placeServices`). LDB 66 l.12-16 ; MyEdO/game#5474 ; MyEdO/game#5479 */
const AU_NIVEAU_0: Record<IdEtablissement, Omit<PlaceService, 'id' | 'kind'>> = {
  relais: { rest: reposDeLAuberge('pietre'), scene: { id: ID_DE_L_AUBERGE } },
  hospice: { label: 'Hospice', rest: { couchages: [couchageGratuit('commune'), couchageGratuit('repas')] }, scene: { id: ID_DE_L_HOSPICE } },
  salle: {},
  forge: {},
  cartographe: {},
};

/** L'établissement `id` du hameau à son niveau 0, ouvert à tous, sa sorte au livre du roguelite jugée sous le catalogue
 *  `cat` de la partie. */
function etablissementAuNiveau0(id: IdEtablissement, cat: Catalogue): PlaceService {
  const lu = parserSousCatalogue(placeServiceSchema, { id, kind: { id: SORTES_DU_HAMEAU[id].id }, ...AU_NIVEAU_0[id] }, cat);
  if (!lu.success) throw new Error(`L'établissement ${id} du hameau est refusé : ${lu.error.message}`);
  const { when: _when, refus: _refus, ...ouvert } = lu.data;
  return ouvert;
}

/** Un établissement de la carte de la partie. */
type PlaceService = NonNullable<WorldMap['places'][number]['services']>[number];

/** La carte de la partie sous son catalogue `cat` : le hameau et ses établissements, chacun de sa sorte au livre du
 *  roguelite, à son niveau 0. MyEdO/game#5474 ; MyEdO/game#5479 */
export const carteDuHameau = (cat: Catalogue): WorldMap => ({
  id: 'grisefosse', label: HAMEAU.label, routes: [],
  places: [{
    id: LIEU_DU_HAMEAU, label: HAMEAU.label, pos: { x: 50, y: 50 }, scene: { id: ID_DE_L_AUBERGE },
    services: ETABLISSEMENTS_DU_HAMEAU.map((id) => etablissementAuNiveau0(id, cat)),
  }],
});

export const sceneDeLAuberge = (): Scene => sceneDeLaPlace(ID_DE_L_AUBERGE, { label: 'Auberge' });

export const ID_DE_LA_SOEUR = 'soeur-de-shallya';
export const ID_DU_CHIRURGIEN = 'chirurgien-de-l-hospice';
type ActionDUnPnj = NonNullable<NonNullable<Scene['entities'][number]['usable']>['actions']>[number];
type FicheDeSoigneur = { intelligence: number; sociabilite: number; guerison: number };

/** Le soigneur `id` de l'hospice, entité à fiche au contact de la place (`colonne` à droite du départ), qui joue les
 *  `actions` que l'hospice vend. */
function soigneurDeLHospice(
  id: string, label: string, colonne: number, fiche: FicheDeSoigneur, extra: { skills: { id: string; value: number }[]; talents: { id: string }[] },
  actions: readonly ActionDUnPnj[],
): Scene['entities'][number] {
  return {
    kind: 'personnage', id, pos: { x: DEPART.x + colonne, y: DEPART.y + 1 },
    statblock: {
      type: 'statblock', label, char: { intelligence: fiche.intelligence, sociabilite: fiche.sociabilite },
      skills: [{ id: 'guerison', value: fiche.guerison }, ...extra.skills], talents: extra.talents,
    },
    ...(actions.length ? { usable: { actions: [...actions] } } : {}),
  };
}

/** La sœur de Shallya de l'hospice (`fiche` : Intelligence, Sociabilité, Guérison et Prière ; Talents Chirurgie et
 *  Invocation) : elle veille les malades qui y séjournent. LDB 09 l.265 ; LDB 75 ; MyEdO/game#5121 ; MyEdO/game#5122 */
export const soeurDeShallya = (fiche: FicheDeSoigneur & { priere: number }, actions: readonly ActionDUnPnj[] = []): Scene['entities'][number] => ({
  ...soigneurDeLHospice(ID_DE_LA_SOEUR, 'Sœur de Shallya', 0, fiche, { skills: [{ id: 'priere', value: fiche.priere }], talents: [{ id: 'chirurgie' }, { id: 'invocation' }] }, actions),
  veilleLesMalades: true,
});

/** Le chirurgien de l'hospice (`fiche` : Intelligence, Sociabilité, Guérison ; Talent Chirurgie). LDB 10 l.182 ;
 *  MyEdO/game#5485 */
export const chirurgienDeLHospice = (fiche: FicheDeSoigneur, actions: readonly ActionDUnPnj[]): Scene['entities'][number] =>
  soigneurDeLHospice(ID_DU_CHIRURGIEN, 'Chirurgien', 1, fiche, { skills: [], talents: [{ id: 'chirurgie' }] }, actions);

/** L'hospice où séjournent les malades, que la sœur `soeur` veille. */
export const sceneDeLHospice = (soeur: Scene['entities'][number]): Scene => sceneDeLaPlace(ID_DE_L_HOSPICE, { label: 'Hospice', entites: [soeur] });

/** La scène que le lieu du hameau met au registre. */
export function sceneDeLaPlace(id: string, place: Place): Scene {
  const scene = arena({ id, label: place.label, w: 8, h: 8, heroStart: DEPART });
  return { ...scene, ...(place.entites ? { entities: [...scene.entities, ...structuredClone(place.entites)] } : {}) };
}

/** Joue les gestes de la place dans la partie que le roguelite garde. */
export function agirAuHameau(o: PartieAuGroupe, gestes: readonly Geste[], place?: Place): IssueAuHameau {
  const journal: string[] = [];
  const ecouter = releverLeHameau(journal);
  const pilote = place
    ? entrerEnAuto(o, { scene: sceneDeLaPlace(o.partie.etat().forgerUnId('scene'), place) }, ecouter)
    : piloterLaPartie(o, ecouter);
  return jouerAuHameau(pilote, gestes, journal);
}

/** Joue un flux du comptoir dans la scène d'exploration où le groupe se tient ; son `prix`, payé avant lui, le refuse
 *  si les bourses ne le couvrent pas. */
export function agirAuComptoir(o: PartieAuGroupe, flow: FlowDeScene, label?: string, prix?: Prix): IssueAuHameau {
  const journal: string[] = [];
  const { partie, recevoir, pomper, jouerDansLaFenetre } = piloterLaPartie(o, releverLeHameau(journal));
  pomper();
  const resultat = partie.jouerLeFlowDeScene({ flow, label, prix });
  recevoir(resultat);
  const refus = humanizeRefus(resultat.refus ?? null, partie.etat().catalogue);
  if (refus) journal.push(refus);
  else {
    pomper();
    fermerLesFenetresCachees(partie.etat, jouerDansLaFenetre, pomper);
  }
  return { groupe: partie.etat().party.map((c) => structuredClone(c)), journal, ...(refus ? { refus } : {}) };
}

export const releverLeHameau = (journal: string[]) => (r: Resultat): void => { journal.push(...lignesDuJournal(r)); };

export function jouerAuHameau({ partie, envoyer, pomper, jouerDansLaFenetre }: PartieEnAuto, gestes: readonly Geste[], journal: string[]): IssueAuHameau {
  pomper();
  for (const g of gestes) {
    const offre = g(partie.etat());
    if (offre?.refus) journal.push(humanizeRefus(offre.refus, partie.etat().catalogue));
    else if (offre) envoyer(offre.geste.verbe, offre.geste.args);
    pomper();
    fermerLesFenetresCachees(partie.etat, jouerDansLaFenetre, pomper);
  }
  return { groupe: partie.etat().party.map((c) => structuredClone(c)), journal };
}

/** Plafond des fenêtres que `fermerLesFenetresCachees` ferme à la suite. */
const PLAFOND_DE_FENETRES = 10;

/** Les fenêtres que le roguelite ne montre pas, et le geste qui ferme chacune : le bilan de la cascade, ses étapes
 *  résolues par la pompe (`combatAuto.ts`), dont la sortie dénoue la suite (la nuit, le réveil) ; le butin, dont l'or
 *  est déjà dans les bourses. MyEdO/game#5223 */
const FENETRES_CACHEES: Readonly<Record<string, (g: GesteDuJeu) => boolean>> = {
  cascade: (g) => g.fenetre === 'cascade',
  butin: (g) => g.verbe === VERBE_DE_SORTIE && g.fenetre === 'butin',
};

/** Ferme, l'une après l'autre, les fenêtres cachées (`FENETRES_CACHEES`) que le geste laisse au joueur. */
function fermerLesFenetresCachees(etat: () => Jeu, jouerDansLaFenetre: (choisi: (g: GesteDuJeu) => boolean) => void, pomper: () => void): void {
  for (let n = 0; n < PLAFOND_DE_FENETRES; n++) {
    const cle = fenetreDuJeu(etat() as never)?.cle;
    if (cle === undefined || !Object.prototype.hasOwnProperty.call(FENETRES_CACHEES, cle)) return;
    jouerDansLaFenetre(FENETRES_CACHEES[cle]);
    pomper();
  }
}
