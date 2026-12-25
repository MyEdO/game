/** Le départ que le groupe prépare (`depart` de `src/hote/ecran.ts`) sur la carte de son lieu, à la maquette validée
 *  `preparer-le-depart` : ce que la route demande à gauche, chaque chose son compte et son achat, ou qui s'offre
 *  à tenir un poste et l'affiche qui en cherche ; à droite qui y fait
 *  quoi, l'argent gardé, l'achat du tout et le départ. MyEdO/game#5602 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import type { Gabarit } from './gabarits';
import { CADRES, cadreA, ecran, place, PLACES_SUR_LA_SURFACE } from './ecran';
import { bouton, designe, gesteDuBouton, type DessinsDeLHote } from './elements';
import { cartouche, rang } from './figures';
import { esc, medaillon, moinsPlus, plaque, retour } from './kit';
import { cartesDesHeros } from './lieuOuvert';
import { glose, ligne, nom, rubrique, sousTitre } from './textes';

/** L'écran du départ en table, aux places d'un écran à surface. */
export const PREPARATIFS = {
  cadres: [
    { role: 'titre', ruban: '', zones: [] },
    { role: 'preparatifs', ruban: '', zones: ['fenetre.titre', 'fenetre.corps', 'fenetre.gestes'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au départ. */
const MOTS = { necessaire: 'Nécessaire', utile: 'Utile', postes: 'Qui fait quoi', auLieu: 'Au lieu, prêts à partir', affiche: 'Une affiche, à l’auberge et au tableau d’annonces' };

const partie = <T extends Element['type']>(e: Entite | undefined, type: T, id: string) => e?.elements.find((x): x is Extract<Element, { type: T }> => x.type === type && x.id === id);

/** Un préparatif : son dessin, son nom et son usage, son compte, puis son achat, ou ce qui en tient lieu. */
function preparatif(e: Entite, d: DessinsDeLHote): string {
  const achat = partie(e, 'bouton', 'acheter');
  const etat = partie(e, 'ligne', 'etat');
  const fin = achat ? bouton(achat, d, 'petite') : e.ton === 'reussite' ? sousTitre({ texte: esc(etat?.texte ?? '') }) : plaque(esc(etat?.texte ?? ''), 'disabled', { fermee: true, taille: 'petite' });
  return `<div class="preparatif" ${designe('entite', e.id, e.ton)}>${medaillon(d.icone(e.icone ?? ''), { taille: 'petit', inerte: true })}<div class="qui">${
    nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: esc(partie(e, 'ligne', 'usage')?.texte ?? '') })}</div><b class="compte">${esc(partie(e, 'puce', 'compte')?.valeur ?? '')}</b><div class="achat">${fin}</div></div>`;
}

/** Les puces de `e`, sauf `sauf`, une ligne chacune. */
const chiffres = (e: Entite, sauf?: Element): string[] =>
  e.elements.flatMap((x) => (x.type === 'puce' && x !== sauf ? [ligne({ libelle: esc(x.libelle), valeur: esc(x.valeur ?? ''), format: 'nombre' })] : []));

/** La cargaison du convoi : où elle va, ce qu'elle pèse et ce qu'elle vaut. MyEdO/game#7625 */
const cargaison = (e: Entite): string => `<div class="cargaison" ${designe('entite', e.id, e.ton)}>${rubrique({ texte: esc(e.nom) })}${sousTitre({ texte: esc(partie(e, 'ligne', 'usage')?.texte ?? '') })}${chiffres(e).join('')}</div>`;

/** L'argent de la route : ce qu'elle coûte, puis la réserve que − et + règlent. */
function argent(e: Entite, d: DessinsDeLHote): string {
  const [moins, plus, epargne] = [partie(e, 'bouton', 'moins'), partie(e, 'bouton', 'plus'), partie(e, 'puce', 'epargne')];
  const attrs = (b: Bouton | undefined) => (b ? gesteDuBouton(b) : 'disabled');
  return `<div class="argent" ${designe('entite', e.id, e.ton)}>${rubrique({ texte: esc(e.nom) })}${chiffres(e, epargne).join('')}${
    epargne ? `<div class="epargne">${sousTitre({ texte: esc(epargne.libelle) })}${moinsPlus(`<b>${esc(epargne.valeur ?? '')}</b>`, {
      dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, attrsMoins: attrs(moins), attrsPlus: attrs(plus), moins: !!moins, plus: !!plus,
    })}</div>` : ''}</div>`;
}

/** Celui qui s'offre au lieu : son nom, son métier, ses gages, puis son engagement. */
function candidat(e: Entite, d: DessinsDeLHote): string {
  const engager = partie(e, 'bouton', 'engager');
  return `<div class="candidat" ${designe('entite', e.id, e.ton)}><div class="qui">${nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: esc(partie(e, 'ligne', 'metier')?.texte ?? '') })}</div><b class="compte">${
    esc(partie(e, 'puce', 'gages')?.valeur ?? '')}</b><div class="achat">${engager ? bouton(engager, d, 'petite') : ''}</div></div>`;
}

/** L'affiche de recrutement : ce qu'on y lit, puis ses gestes. */
const affiche = (e: Entite, d: DessinsDeLHote): string => `<div class="affiche-du-depart" ${designe('entite', e.id, e.ton)}><div class="parchemin"><div class="titre">${nom({ texte: esc(e.nom), taille: 'petit' })}</div><p>${
  esc(partie(e, 'ligne', 'annonce')?.texte ?? '')}</p></div><div class="achat">${e.elements.flatMap((x) => (x.type === 'bouton' ? [bouton(x, d, 'petite')] : [])).join('')}</div></div>`;

/** Ce que la page pose à l'écran du départ : la carte sous lui, le lieu que le groupe quitte, ce qu'un geste a refusé. */
export interface PagesDuDepart { surface?: string; nom?: string; avis?: string }

/** L'écran du départ sur ses zones `z` ; vide sans départ en préparation. */
export function preparatifs(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: PagesDuDepart = {}): string {
  const corps = z['fenetre.corps'] ?? [];
  const seul = <T extends Element['type']>(type: T, id: string) => corps.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);
  const vers = seul('ligne', 'depart/vers');
  if (!vers) return '';
  const famille = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const section = (titre: string, es: readonly Entite[]) => (es.length ? rubrique({ texte: titre }) + es.map((e) => preparatif(e, d)).join('') : '');
  const [vivres, tout, garde, charge] = [seul('ligne', 'depart/vivres'), seul('bouton', 'tout'), seul('entite', 'argent'), seul('entite', 'cargaison')];
  const gestes = (z['fenetre.gestes'] ?? []).filter((g): g is Bouton => g.type === 'bouton');
  const partir = gestes.find((g) => g.focus) ?? gestes[0];
  const postes = famille('poste/').map((e) => {
    const [qui, compte, recruter] = [partie(e, 'ligne', 'qui'), partie(e, 'puce', 'compte'), partie(e, 'bouton', 'recruter')];
    return `<div class="poste-de-la-route" ${designe('entite', e.id, e.ton)}>${rang({ portrait: '', nom: esc(e.nom), gothique: 'petit', sous: esc(qui?.texte ?? ''), fin: compte ? `<b class="compte">${esc(compte.valeur ?? '')}</b>` : '' })}${recruter ? bouton(recruter, d, 'petite') : ''}</div>`;
  }).join('');
  const [cherche, personne, annonce, revenir] = [seul('ligne', 'recrutement/poste'), seul('ligne', 'recrutement/personne'), seul('entite', 'affiche'), seul('bouton', 'retour')];
  const demandes = cherche
    ? `${rubrique({ texte: esc(cherche.texte) })}${rubrique({ texte: MOTS.auLieu })}${famille('candidat/').map((e) => candidat(e, d)).join('')}${personne ? glose({ texte: esc(personne.texte) }) : ''}${
      annonce ? rubrique({ texte: MOTS.affiche }) + affiche(annonce, d) : ''}${revenir ? `<div class="retour-au-materiel">${bouton(revenir, d, 'petite')}</div>` : ''}`
    : (charge ? cargaison(charge) : '') + section(MOTS.necessaire, famille('necessaire/')) + section(MOTS.utile, famille('utile/'));
  const contenu = `<div class="demandes"><div class="vers">${nom({ texte: esc(vers.texte), taille: 'grand' })}${sousTitre({ texte: esc(seul('ligne', 'depart/sous')?.texte ?? '') })}</div>${demandes}</div><div class="route"><div class="postes">${rubrique({ texte: MOTS.postes })}${
    vivres ? glose({ texte: esc(vivres.texte), variante: 'avertissement' }) : ''}${postes}</div>${garde ? argent(garde, d) : ''}${o.avis ?? ''}<div class="partir">${tout ? bouton(tout, d) : ''}${
    partir ? plaque(esc(partir.libelle), gesteDuBouton(partir) + (partir.refus ? ` disabled data-bulle="${esc(partir.refus)}"` : ''), { icone: d.icone('voyage/a-pied'), armee: partir.refus === null, fermee: partir.refus !== null, taille: 'appel' }) : ''}</div></div>`;
  const cadres = [
    o.nom ? `<div class="place-cadre" ${place(PLACES_SUR_LA_SURFACE.titre)}>${cartouche({ icone: d.icone('scenario/ville'), nom: esc(o.nom), sous: esc(seul('ligne', 'depart/date')?.texte ?? ''), taille: 'titre' })}</div>` : '',
    cadreA(PLACES_SUR_LA_SURFACE.preparatifs, contenu, { fond: 'bois', ruban: esc(z['fenetre.titre']?.[0]?.texte ?? ''), classe: 'preparer-le-depart' }),
    ...gestes.filter((g) => g !== partir).map((g) => retour(esc(g.libelle), d.icone('interface/revenir'), `${place(CADRES.retour)} ${gesteDuBouton(g)}`)),
  ].join('');
  return `<div class="ecran-a-surface lieu-ouvert"><div class="surface-de-l-ecran">${o.surface ?? ''}</div>${ecran({ nom: vers.texte, classe: PREPARATIFS.classe, cadres, socle: { cartes: cartesDesHeros(z['groupe.heros'] ?? [], d) } })}</div>`;
}
