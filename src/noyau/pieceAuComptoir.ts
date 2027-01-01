/**
 * LA PIÈCE MAGIQUE AU COMPTOIR (MyEdO/game#7875) : l'ouvrage qu'un membre de la bande commande au marchand dont le service fait
 * l'Activité (`activiteDOuvrage`), ce qui s'y compose, ce qu'il coûte, ses délais, ce que devient le produit fini et à quelles chances,
 * puis la commande passée. ADE II 21 l.79-115 ; CRB 048 l.121-123
 */
import { composantsACommander, creationDArtefact, matchOutcomes, objetDeLOuvrage, porteUnSort, type OutcomeBand } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import type { FavorLevel } from '../engine/favor';
import type { SourceDeDes } from '../engine/dice';
import { walkFlow } from '../engine/flowCore';
import { issueDeTest } from '../engine/issueDeTest';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, type Money } from '../engine/money';
import { saitForger } from '../engine/qualities/craftEconomy';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDe, ECHEC_SANS_JET } from '../engine/tests';
import { jetsDesCentDes } from '../engine/probabilitesDeTest';
import type { Combatant, ItemInstance } from '../engine/types';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { genreDArtefactDe, trappingsEnVente } from '../data/schemas/catalogue/objets';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { essaiDUnMembre, type EssaiDeLArticle } from './comptoirEnVue';
import type { Jeu } from './etat';
import type { Get, Set as Ecrire } from './flowTypes';
import { conclureLaPrise } from './interactionsDExploration';
import { etapesDeLaCommande } from './interlude/ouvrages';
import { contexteDAchat, destinatairesDesAchats, refusDeLaBourseDAchat, refusDuCommanditaire, vendALEtal, type MerchantState } from './etalDuMarchand';
import { payerALEchoppe } from './merchantFlow';
import { semainesDeCreation } from './opsDIntermede';
import { refuserGeste } from './refusVisible';
import { facesMoyennes, sourceAuxFaces } from './rollSeam';
import { acheveSansCapacite, commandeDOuvrage, prixDeLArtefactCommande } from './verdictsDInterlude/objetCompose';
import { activiteDOuvrage } from './verdictsDInterlude/accueil';
import { activitesDeLEntree } from './verdictsDInterlude/offre';
import {
  brouillonDe,
  capacitesDeLOuvrage,
  groupesDeLArtisan,
  ouvrageACommander,
  ouvrageCompose,
  refusDeLArtefact,
  seCommandeEnArtefact,
  type CompositionDActivite,
} from './verdictsDInterlude/composition';
import { flowDeLActivite, opsDuFlow } from './verdictsDInterlude/cibles';

type ActiviteDeLaPiece = ActivityDef & { flow: NonNullable<ActivityDef['flow']> };

/** Ce que devient l'ouvrage au produit fini. ADE II 21 l.106-115 */
export type IssueDeLaPiece = 'reussie' | 'enRetard' | 'etrange' | 'recommencee' | 'perdue';

/** La pièce que compose le joueur : son commanditaire, son prix, ses semaines de travail, les Activités et la Faveur que doit le commanditaire, les chances sur cent
 *  de chaque issue, et ce qui empêche de la commander. */
export interface PieceEnVue {
  composition: CompositionDActivite;
  /** L'objet tel qu'il serait livré ; `null` tant que la composition n'est pas entière. */
  objet: ItemInstance | null;
  essais: EssaiDeLArticle[];
  prix: Money | null;
  semaines: number | null;
  activites: number;
  faveur: FavorLevel | null;
  chances: Readonly<Record<IssueDeLaPiece, number>>;
  refus: RaisonDuRefus | null;
}

/** Celui pour qui la pièce se compose à l'échoppe `m` : le destinataire nommé, sinon le premier qui peut la recevoir. */
const clientDe = (s: Jeu, m: MerchantState, cat: Catalogue): { nomme: Combatant | undefined; client: Combatant | undefined } => {
  const receveurs = destinatairesDesAchats(s, m, cat);
  const nomme = receveurs.find((h) => h.id === m.destinataire);
  return { nomme, client: nomme ?? receveurs[0] };
};

/** L'Activité que l'échoppe `m` fait pour `h` : celle dont le service partage un atelier avec une sorte qui tient un marchand de cet archétype, sous la règle `commande-au-comptoir`, hors de l'interlude ; `undefined` sans. MyEdO/game#7875 */
function activiteALEchoppe(s: Jeu, m: MerchantState, h: Combatant, cat: Catalogue): ActiviteDeLaPiece | undefined {
  if (!regle('commande-au-comptoir', cat) || s.interlude) return undefined;
  const def = activiteDOuvrage(h, cat);
  const ateliers = def && entreeDe('lieuxServices', def.service?.id, cat)?.ateliers;
  return collectionDuCatalogue('lieuxServices', cat).some((x) => x.merchantArchetype?.id === m.archetype && x.ateliers?.some((a) => ateliers?.includes(a))) ? def : undefined;
}

/** Ce que l'échoppe `m` fait et pour qui, et la composition en cours ; `null` : elle ne fait pas de pièce magique. */
export function pieceEnCours(s: Jeu, m: MerchantState, cat: Catalogue): { def: ActiviteDeLaPiece; client: Combatant; nomme: Combatant | undefined; composition: CompositionDActivite } | null {
  const { client, nomme } = clientDe(s, m, cat);
  const def = client && activiteALEchoppe(s, m, client, cat);
  return def ? { def, client, nomme, composition: brouillonDe(m.piece, def.id) } : null;
}

/** Un ouvrage que l'échoppe fait magique, son genre d'artefact et son prix le plus bas ; `prix` `undefined` : il dépend du Sort. */
export interface OuvrageALEchoppe { trapping: EntreeDuDataset<'trappings'>; genre: EntreeDuDataset<'artefacts'>; prix: number | undefined }

/** Les ouvrages que l'échoppe `m` fait magiques : ce qu'elle vend d'armes, d'armures et de munitions, et les artefacts entiers, hors de ce dont le client fournit la matière
 *  (`composantsACommander`) et de ce que l'artisan ne sait pas forger (`saitForger`). ADE II 21 l.25-36, l.79, l.341-345 */
export function ouvragesALEchoppe(s: Jeu, m: MerchantState, cat: Catalogue): OuvrageALEchoppe[] {
  const lu = pieceEnCours(s, m, cat);
  if (!lu) return [];
  const vend = vendALEtal(m, contexteDAchat(s, m, cat), cat), siens = groupesDeLArtisan(lu.def, cat);
  return trappingsEnVente(cat).flatMap((t) => entreeDe('trappings', t.id, cat) ?? []).flatMap((trapping) => {
    if (!seCommandeEnArtefact(trapping, cat) || composantsACommander(trapping).length || (!trapping.artefact && !vend(trapping)) || !saitForger(siens, trapping.qualities, cat)) return [];
    const auMoins = { atouts: acheveSansCapacite(trapping) ? [] : capacitesDeLOuvrage(trapping.id, cat).slice(0, 1), cibles: {} };
    const prix = prixDeLArtefactCommande(lu.client, lu.def, ouvrageCompose(trapping, auMoins, cat), cat);
    return !prix && !porteUnSort(trapping) ? [] : [{ trapping, genre: garanti(genreDArtefactDe(trapping, cat), trapping.id, 'genre d’artefact'), prix }];
  });
}

/** Ce que la conséquence `flow` d'une bande du produit fini fait de l'ouvrage. */
function issueDe(flow: OutcomeBand['consequence']): IssueDeLaPiece {
  const ops: GameOp[] = [];
  if (flow) walkFlow(flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops); });
  const refaire = ops.find((o) => o.op === 'recommencerLOuvrage');
  if (refaire) return refaire.auxFraisDeLArtisan ? 'recommencee' : 'perdue';
  return ops.some((o) => o.op === 'rollTable') ? 'etrange' : ops.some((o) => o.op === 'retarderLOuvrage') ? 'enRetard' : 'reussie';
}

/** Les chances sur cent de chaque issue du produit fini que jettent les artisans de `def`, à leurs fiches moyennes (`facesMoyennes`). ADE II 21 l.102-115 */
const chancesDe = memoParIdentite((cat: Catalogue) => {
  const produitFini = garanti(entreeDe('activities', creationDArtefact(cat).produitFini.id, cat), 'produit-fini', 'Activité du produit fini');
  return memoParIdentite((def: ActiviteDeLaPiece): Record<IssueDeLaPiece, number> => {
    const { artisans } = garanti(commandeDOuvrage(def), def.id, 'commande de l’ouvrage');
    const etapes = (des: SourceDeDes) => etapesDeLaCommande('', { uid: 'apercu' }, artisans, des, cat);
    const [savant, artisan] = etapes(sourceAuxFaces(new Map(Object.entries(facesMoyennes(etapes)))).des)
      .map((e) => jetsDesCentDes(cibleDe({ ...e, target: garanti(e.target, e.id, 'cible du produit fini') }), cat));
    const chances: Record<IssueDeLaPiece, number> = { reussie: 0, enRetard: 0, etrange: 0, recommencee: 0, perdue: 0 };
    for (const a of savant) for (const b of artisan) {
      const [bande] = matchOutcomes(produitFini, { issue: issueDeTest(ECHEC_SANS_JET, { gagne: a.success && b.success, net: a.sl + b.sl }, cat), roll: null }, cat);
      chances[issueDe(bande?.consequence)] += 1 / 100;
    }
    return chances;
  });
});

/** Le prix, en sous de cuivre, de la pièce `c` faite pour `h` ; `undefined` tant qu'elle n'est pas entière. */
const prixDeLaPiece = (h: Combatant, def: ActiviteDeLaPiece, c: CompositionDActivite, cat: Catalogue): number | undefined => {
  const ouvrage = ouvrageACommander(def, c, cat);
  return ouvrage && prixDeLArtefactCommande(h, def, ouvrage, cat);
};

/** Ce qui empêche de commander la pièce en cours à l'échoppe `m` : la pièce elle-même, son commanditaire, puis la bourse ; `undefined` : l'échoppe n'en fait pas. ADE II 21 l.71, l.79-85 */
export function refusDeLaPiece(s: Jeu, m: MerchantState, cat: Catalogue): RaisonDuRefus | null | undefined {
  const lu = pieceEnCours(s, m, cat);
  return lu ? refusDeLArtefact(lu.client, lu.def, lu.composition, true, cat) ?? refusDuCommanditaire(s, m, lu.nomme)
    ?? refusDeLaBourseDAchat(contexteDAchat(s, m, cat), fromBrass(prixDeLaPiece(lu.client, lu.def, lu.composition, cat) ?? 0)) : undefined;
}

/** La pièce en cours à l'échoppe `m`, telle que le joueur la compose ; `null` : l'échoppe n'en fait pas. PUR. */
export function pieceEnVue(s: Jeu, m: MerchantState, cat: Catalogue): PieceEnVue | null {
  const lu = pieceEnCours(s, m, cat);
  if (!lu) return null;
  const { def, client, composition } = lu;
  const ouvrage = ouvrageACommander(def, composition, cat);
  const objet = ouvrage ? objetDeLOuvrage({ id: ouvrage.id, ...(ouvrage.spec === undefined ? {} : { spec: ouvrage.spec }), qualities: ouvrage.capacites.map((id) => ({ id })) }, client, () => `piece/${ouvrage.id}`, cat) : null;
  const faveur = opsDuFlow(def).find((o) => o.op === 'faveurAcquise');
  const prixPour = (h: Combatant) => { const brass = prixDeLaPiece(h, def, composition, cat); return brass === undefined ? null : fromBrass(brass); };
  return {
    composition, objet, prix: prixPour(client),
    essais: objet ? destinatairesDesAchats(s, m, cat).map((h) => ({ ...essaiDUnMembre(s, h, objet, [], cat), prix: prixPour(h), refus: refusDuCommanditaire(s, m, h), auPanier: 0 })) : [],
    semaines: composition.ouvrage === undefined ? null : semainesDeCreation(composition.ouvrage, cat) * garanti(commandeDOuvrage(def), def.id, 'commande de l’ouvrage').facteurDeDelai,
    activites: activitesDeLEntree(def, client, cat), faveur: faveur?.niveau ?? null, chances: chancesDe(cat)(def), refus: refusDeLaPiece(s, m, cat) ?? null,
  };
}

/** Commande la pièce en cours à l'échoppe ouverte : payée (`payerALEchoppe`), mise au travail par le Flow de son Activité, dont son commanditaire doit les Activités à ses
 *  prochains interludes (`pendingOrders`). ADE II 21 l.79-83 ; CRB 048 l.121-123 ; MyEdO/game#7875 */
export function commanderLaPiece(get: Get, set: Ecrire): void {
  const s = get(), cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const { def, client, composition } = garanti(pieceEnCours(s, m, cat), m.entityId, 'pièce en cours');
  const ouvrage = garanti(ouvrageACommander(def, composition, cat), m.entityId, 'pièce entière');
  const prix = fromBrass(garanti(prixDeLArtefactCommande(client, def, ouvrage, cat), ouvrage.id, 'prix de la pièce'));
  if (!payerALEchoppe(get, set, m, contexteDAchat(s, m, cat), prix, { entite: { kind: 'activite', id: def.id } })) return void refuserGeste(get, set, garanti(refusDeLaPiece(s, m, cat), m.entityId, 'refus de la pièce impayée'));
  conclureLaPrise(get, set, {
    offre: { ...def, price: undefined }, flow: flowDeLActivite(def, undefined, undefined, { ouvrage }), nom: undefined, libelle: dataLabel(def.label), clotures: [], preneur: { heroId: client.id, activite: def.id },
  }, 0);
  set((x) => ({ merchant: x.merchant && { ...x.merchant, piece: undefined } }));
}
