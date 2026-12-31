/** Le départ que le groupe prépare (`depart` de `src/hote/ecran/`) sur la carte de son lieu, à la maquette validée
 *  `preparer-le-depart` : ce que la route demande à gauche, chaque chose son compte et son achat, ou qui s'offre
 *  à tenir un poste et l'affiche qui en cherche ; à droite qui y fait
 *  quoi, l'argent gardé, l'achat du tout et le départ. MyEdO/game#5602 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import type { Gabarit } from './gabarits';
import { CADRES, cadreA, ecran, place, PLACES_SUR_LA_SURFACE } from './ecran';
import { bouton, designe, elementDe, gesteDuBouton, type DessinsDeLHote } from './elements';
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
const MOTS = { necessaire: 'Nécessaire', utile: 'Utile', postes: 'Qui fait quoi', roles: 'Choisir le rôle de chacun', auLieu: 'Au lieu, prêts à partir', affiche: 'Une affiche, à l’auberge et au tableau d’annonces' };

/** Un préparatif : son dessin, son nom et son usage, son compte, puis son achat, ou ce qui en tient lieu. */
function preparatif(e: Entite, d: DessinsDeLHote): string {
  const achat = elementDe(e.elements, 'bouton', 'acheter');
  const etat = elementDe(e.elements, 'ligne', 'etat');
  const fin = achat ? bouton(achat, d, 'petite') : e.ton === 'reussite' ? sousTitre({ texte: esc(etat?.texte ?? '') }) : plaque(esc(etat?.texte ?? ''), 'disabled', { fermee: true, taille: 'petite', aLaLigne: true });
  return `<div class="preparatif" ${designe('entite', e.id, e.ton)}>${medaillon(d.icone(e.icone ?? ''), { taille: 'petit', inerte: true })}<div class="qui">${
    nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: esc(elementDe(e.elements, 'ligne', 'usage')?.texte ?? '') })}</div><b class="compte">${esc(elementDe(e.elements, 'puce', 'compte')?.valeur ?? '')}</b><div class="achat">${fin}</div></div>`;
}

/** Les puces de `e`, sauf `sauf`, une ligne chacune. */
const chiffres = (e: Entite, sauf?: Element): string[] =>
  e.elements.flatMap((x) => (x.type === 'puce' && x !== sauf ? [ligne({ libelle: esc(x.libelle), valeur: esc(x.valeur ?? ''), format: 'nombre' })] : []));

/** La cargaison du convoi : où elle va, ce qu'elle pèse et ce qu'elle vaut. MyEdO/game#7625 */
const cargaison = (e: Entite): string => `<div class="cargaison" ${designe('entite', e.id, e.ton)}>${rubrique({ texte: esc(e.nom) })}${sousTitre({ texte: esc(elementDe(e.elements, 'ligne', 'usage')?.texte ?? '') })}${chiffres(e).join('')}</div>`;

/** L'argent de la route : ce qu'elle coûte, puis la réserve que − et + règlent. */
function argent(e: Entite, d: DessinsDeLHote): string {
  const [moins, plus, epargne] = [elementDe(e.elements, 'bouton', 'moins'), elementDe(e.elements, 'bouton', 'plus'), elementDe(e.elements, 'puce', 'epargne')];
  const attrs = (b: Bouton | undefined) => (b ? gesteDuBouton(b) : 'disabled');
  return `<div class="argent" ${designe('entite', e.id, e.ton)}>${rubrique({ texte: esc(e.nom) })}${chiffres(e, epargne).join('')}${
    epargne ? `<div class="epargne">${sousTitre({ texte: esc(epargne.libelle) })}${moinsPlus(`<b>${esc(epargne.valeur ?? '')}</b>`, {
      dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, attrsMoins: attrs(moins), attrsPlus: attrs(plus), moins: !!moins, plus: !!plus,
    })}</div>` : ''}</div>`;
}

/** Celui qui s'offre au lieu : son nom, son métier, ses gages, puis son engagement. */
function candidat(e: Entite, d: DessinsDeLHote): string {
  const engager = elementDe(e.elements, 'bouton', 'engager');
  return `<div class="candidat" ${designe('entite', e.id, e.ton)}><div class="qui">${nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: esc(elementDe(e.elements, 'ligne', 'metier')?.texte ?? '') })}</div><b class="compte">${
    esc(elementDe(e.elements, 'puce', 'gages')?.valeur ?? '')}</b><div class="achat">${engager ? bouton(engager, d, 'petite') : ''}</div></div>`;
}

/** L'affiche de recrutement : ce qu'on y lit, puis ses gestes. */
const affiche = (e: Entite, d: DessinsDeLHote): string => `<div class="affiche-du-depart" ${designe('entite', e.id, e.ton)}><div class="parchemin"><div class="titre">${nom({ texte: esc(e.nom), taille: 'petit' })}</div><p>${
  esc(elementDe(e.elements, 'ligne', 'annonce')?.texte ?? '')}</p></div><div class="achat">${e.elements.flatMap((x) => (x.type === 'bouton' ? [bouton(x, d, 'petite')] : [])).join('')}</div></div>`;

/** Ce que la page pose à l'écran du départ : la carte sous lui, le lieu que le groupe quitte, ce qu'un geste a refusé,
 *  le geste qui ouvre les rôles de chacun. */
export interface PagesDuDepart { surface?: string; nom?: string; avis?: string; roles?: string }

/** L'écran du départ sur ses zones `z` ; vide sans départ en préparation. */
export function preparatifs(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: PagesDuDepart = {}): string {
  const corps = z['fenetre.corps'] ?? [];
  const vers = elementDe(corps, 'ligne', 'depart/vers');
  if (!vers) return '';
  const famille = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const section = (titre: string, es: readonly Entite[]) => (es.length ? rubrique({ texte: titre }) + es.map((e) => preparatif(e, d)).join('') : '');
  const [vivres, tout, garde, charge] = [elementDe(corps, 'ligne', 'depart/vivres'), elementDe(corps, 'bouton', 'tout'), elementDe(corps, 'entite', 'argent'), elementDe(corps, 'entite', 'cargaison')];
  const gestes = (z['fenetre.gestes'] ?? []).filter((g): g is Bouton => g.type === 'bouton');
  const partir = gestes.find((g) => g.focus) ?? gestes[0];
  const postes = famille('poste/').map((e) => {
    const [qui, compte, recruter] = [elementDe(e.elements, 'ligne', 'qui'), elementDe(e.elements, 'puce', 'compte'), elementDe(e.elements, 'bouton', 'recruter')];
    return `<div class="poste-de-la-route" ${designe('entite', e.id, e.ton)}>${rang({ portrait: '', nom: esc(e.nom), gothique: 'petit', sous: esc(qui?.texte ?? ''), fin: compte ? `<b class="compte">${esc(compte.valeur ?? '')}</b>` : '' })}${recruter ? bouton(recruter, d, 'petite') : ''}</div>`;
  }).join('');
  const [cherche, personne, annonce, revenir] = [elementDe(corps, 'ligne', 'recrutement/poste'), elementDe(corps, 'ligne', 'recrutement/personne'), elementDe(corps, 'entite', 'affiche'), elementDe(corps, 'bouton', 'retour')];
  const demandes = cherche
    ? `${rubrique({ texte: esc(cherche.texte) })}${rubrique({ texte: MOTS.auLieu })}${famille('candidat/').map((e) => candidat(e, d)).join('')}${personne ? glose({ texte: esc(personne.texte) }) : ''}${
      annonce ? rubrique({ texte: MOTS.affiche }) + affiche(annonce, d) : ''}${revenir ? `<div class="retour-au-materiel">${bouton(revenir, d, 'petite')}</div>` : ''}`
    : (charge ? cargaison(charge) : '') + section(MOTS.necessaire, famille('necessaire/')) + section(MOTS.utile, famille('utile/'));
  const contenu = `<div class="demandes"><div class="vers">${nom({ texte: esc(vers.texte), taille: 'grand' })}${sousTitre({ texte: esc(elementDe(corps, 'ligne', 'depart/sous')?.texte ?? '') })}</div>${demandes}</div><div class="route"><div class="postes">${rubrique({ texte: MOTS.postes })}${
    vivres ? glose({ texte: esc(vivres.texte), variante: 'avertissement' }) : ''}${postes}${o.roles ? plaque(MOTS.roles, o.roles, { taille: 'petite' }) : ''}</div>${garde ? argent(garde, d) : ''}${o.avis ?? ''}<div class="partir">${tout ? bouton(tout, d) : ''}${
    partir ? plaque(esc(partir.libelle), gesteDuBouton(partir) + (partir.refus ? ` disabled data-bulle="${esc(partir.refus)}"` : ''), { icone: d.icone('voyage/a-pied'), armee: partir.refus === null, fermee: partir.refus !== null, taille: 'appel' }) : ''}</div></div>`;
  const cadres = [
    o.nom ? `<div class="place-cadre" ${place(PLACES_SUR_LA_SURFACE.titre)}>${cartouche({ icone: d.icone('scenario/ville'), nom: esc(o.nom), sous: esc(elementDe(corps, 'ligne', 'depart/date')?.texte ?? ''), taille: 'titre' })}</div>` : '',
    cadreA(PLACES_SUR_LA_SURFACE.preparatifs, contenu, { fond: 'bois', ruban: esc(z['fenetre.titre']?.[0]?.texte ?? ''), classe: 'preparer-le-depart' }),
    ...gestes.filter((g) => g !== partir).map((g) => retour(esc(g.libelle), d.icone('interface/revenir'), `${place(CADRES.retour)} ${gesteDuBouton(g)}`)),
  ].join('');
  return `<div class="ecran-a-surface lieu-ouvert"><div class="surface-de-l-ecran">${o.surface ?? ''}</div>${ecran({ nom: vers.texte, classe: PREPARATIFS.classe, cadres, socle: { cartes: cartesDesHeros(z['groupe.heros'] ?? [], d) } })}</div>`;
}
