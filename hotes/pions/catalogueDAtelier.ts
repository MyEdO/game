/** La saisie du profil, les choix du catalogue et les listes à régler de l'Atelier. MyEdO/game#5236, #5815, #5816 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { avecSigne } from '../../src/lib/avecSigne';
import { valeurOuTiret } from '../../src/lib/valeurOuTiret';
import { monnaie } from '../kit/figures';
import { esc, plaque } from '../kit/kit';
import { listeARegler, nombreARegler, type AReglerEnScene } from '../kit/personnageDeScene';
import { champ, listeAChoisir } from '../kit/saisies';
import { etiquette, glose, rubrique } from '../kit/textes';
import { bloc, choix, coche, COCHE, type ListeDAtelier } from './saisieDAtelier';

const section = (classe: string, titre: string, contenu: string, attrs = '') => bloc(titre, [contenu], classe, attrs);
const message = (texte: string) => `<p class="message">${esc(texte)}</p>`;
const barre = (...champs: string[]) => `<div class="barre">${champs.join('')}</div>`;
/** Une chose à ajouter d'un clic, parmi d'autres (`.puces`). */
const proposition = (libelle: string, attrs: string) => etiquette({ texte: esc(`+ ${libelle}`), attrs: `role="button" tabindex="0" ${attrs}` });
const DESSINS = { icone: dessinDeLIcone };

interface Colonne {
  cle: string; libelle: string; deCarriere?: boolean;
  profil?: number; augm?: number; modif?: number; total: number | null;
  saisie?: 'profil' | 'augm';
}
/** Ce qui règle un nombre au bout d'une ligne, et le pas des Augmentations. */
const compteur = (action: string, cle: string, nomme: string, valeur: number | undefined, { pas = 1, min = 0 } = {}) =>
  nombreARegler({ nomme, attrs: `data-a="${action}" data-k="${esc(cle)}"`, valeur, pas, min }, DESSINS);
const PAS_DES_AUGMENTATIONS = 5;
const precisions = (...dites: (string | false | undefined)[]) => dites.filter(Boolean).join(' · ');

/** Chaque caractéristique sur sa ligne, le Mouvement et les Blessures compris : le profil, ou les Augmentations, qui se règlent, et le total. */
export function grille(colonnes: Colonne[], sources: { source: string; abrege: string; valeur: number }[], calculees?: boolean): string {
  const lignes = colonnes.map((x) => {
    const profil = x.saisie === 'profil';
    return {
      nom: x.libelle, attrs: `data-carac="${esc(x.cle)}"${x.deCarriere ? ' data-de-carriere' : ''}`,
      precision: precisions(x.saisie === 'augm' && `au départ ${x.profil}`, x.modif ? `modificateurs ${avecSigne(x.modif)}` : '', x.deCarriere && 'de sa carrière'),
      reglage: profil ? compteur('car', x.cle, x.libelle, x.profil, { pas: x.cle === 'M' || x.cle === 'B' ? 1 : PAS_DES_AUGMENTATIONS })
        : x.saisie ? compteur('augmCar', x.cle, `Augmentations ${x.libelle}`, x.augm, { pas: PAS_DES_AUGMENTATIONS }) : '',
      total: valeurOuTiret(x.total),
    };
  });
  const modif = sources.map((x) => `${x.source} (${x.abrege} ${avecSigne(x.valeur)})`);
  const note = modif.length ? `<div class="sources-des-modif">${glose({ texte: `Modificateurs : ${esc(modif.join(', '))}` })}</div>` : '';
  const blessures = calculees === undefined ? '' : coche('Blessures calculées', 'data-a="blessuresCalculees"', calculees);
  return section('grille', '', listeARegler(lignes, [calculees === undefined ? 'Augmentations' : 'Profil', 'Total']) + note + blessures);
}

interface Ajout { offerts: ListeDAtelier; attendu?: { id: string; options: ListeDAtelier; libre: boolean } }
interface Entree {
  cle: string; libelle: string; deLAuteur: boolean;
  specialisation?: { nom: string; options: ListeDAtelier; valeur: string; libre: boolean };
}
type Sorte = 'skills' | 'talents';

function ajout(sorte: Sorte, { offerts, attendu }: Ajout): string {
  const liste = sorte === 'skills'
    ? choix('', 'data-a="ajouterComp" data-codex="skills"', offerts, attendu?.id, 'Ajouter une compétence')
    : choix('', 'data-a="ajouterTalent" data-codex="talents"', offerts, attendu?.id, 'Ajouter un talent');
  return liste + (attendu ? listeAChoisir(attendu.options, '', `data-a="specialiserLAjout" data-sorte="${sorte}"`, { coche: COCHE, attente: 'Spécialisation', libre: attendu.libre }) : '');
}

/** Le nom d'une entrée et, sous lui, le choix de sa spécialisation. */
function nomEtSpecialisation(sorte: Sorte, x: Entree): Pick<AReglerEnScene, 'nom' | 'suite'> {
  const s = x.specialisation;
  return s ? { nom: s.nom, suite: listeAChoisir(s.options, s.valeur, `data-a="specialisation" data-sorte="${sorte}" data-ref="${esc(x.cle)}"`, { coche: COCHE, attente: 'À préciser', libre: s.libre }) } : { nom: x.libelle };
}
const retraitDe = (x: Entree, action: string) => (x.deLAuteur ? { nomme: x.libelle, attrs: `data-a="${action}" data-k="${esc(x.cle)}"` } : undefined);

interface Competence extends Entree { deCarriere: boolean; nomDeLaCaracteristique: string; augm: number; valeur: number }
export function competences(liste: Competence[], offre: Ajout): string {
  const lignes = liste.map((x) => ({
    ...nomEtSpecialisation('skills', x), precision: precisions(x.nomDeLaCaracteristique, x.deCarriere && 'de sa carrière'),
    reglage: compteur('augmComp', x.cle, `Augmentations ${x.libelle}`, x.augm, { pas: PAS_DES_AUGMENTATIONS }), total: String(x.valeur), retrait: retraitDe(x, 'retirerComp'),
  }));
  return section('competences-du-pnj', 'Compétences', (lignes.length ? listeARegler(lignes, ['Augmentations', 'Total']) : message('Aucune Compétence.')) + ajout('skills', offre));
}

interface Talent extends Entree { rangEditable: boolean; rang: number; max: number | null }
export function talents(liste: Talent[], offre: Ajout): string {
  const lignes = liste.map((x) => {
    const unSeul = x.max === 1 && x.rang === 1;
    return {
      ...nomEtSpecialisation('talents', x), precision: unSeul ? '' : `Pris ${x.rang} fois${x.max === null ? '' : `, ${x.max} au plus`}`,
      reglage: x.rangEditable && !unSeul ? compteur('rangTalent', x.cle, `Rang ${x.libelle}`, x.rang) : '', retrait: retraitDe(x, 'retirerTalent'),
    };
  });
  return section('talents-du-pnj', '', (lignes.length ? listeARegler(lignes) : message('Aucun Talent.')) + ajout('talents', offre));
}

const puces = (titre: string, liste: string[]) => (liste.length ? `<div class="niveau-de-carriere">${rubrique({ texte: esc(titre) })}<div class="puces">${liste.join('')}</div></div>` : '');
/** Un Trait de l'auteur ; `precisions`, celles que son registre connaît ; `aIndice`, il prend un Indice. */
interface Trait { rang: number; libelle: string; arg?: string; value?: string; aIndice: boolean; precisions?: { options: ListeDAtelier; libre: boolean } }
interface Propositions { aPreciser: { id: string; label: string }[]; facultatifs: { libelle: string }[] }
export function traits(liste: Trait[], offerts: ListeDAtelier, { aPreciser, facultatifs }: Propositions): string {
  const lignes = liste.length ? listeARegler(liste.map((x) => ({
    nom: x.libelle, attrs: `data-rang="${x.rang}"`, retrait: { nomme: x.libelle, attrs: 'data-a="retirerTrait"' },
    reglage: `<div class="gs-precisions">${x.precisions ? listeAChoisir(x.precisions.options, x.arg ?? '', 'data-a="champDuTrait" data-champ="arg"', { coche: COCHE, attente: 'Précision', libre: x.precisions.libre })
      : champ('', `data-a="champDuTrait" data-champ="arg" aria-label="Précision ${esc(x.libelle)}"`, { valeur: x.arg ?? '', attente: 'Précision' })}${
      x.aIndice ? champ('', `data-a="champDuTrait" data-champ="value" aria-label="Indice ${esc(x.libelle)}"`, { valeur: x.value ?? '', attente: 'Indice' }) : ''}</div>`,
  }))) : '';
  return section('traits-du-pnj', 'Traits', [
    lignes, choix('', 'data-a="ajouterTrait" data-codex="traits"', offerts, '', 'Ajouter un trait'),
    puces('À préciser', aPreciser.map((x) => proposition(x.label, `data-a="traitAPreciser" data-k="${esc(x.id)}"`))),
    puces('Facultatifs', facultatifs.map((x, i) => proposition(x.libelle, `data-a="traitFacultatif" data-i="${i}"`))),
  ].join(''));
}

interface Niveau { carriere: string; titre: string; talents: { cle: string; libelle: string }[] }
export function talentsDeCarriere(niveaux: Niveau[]): string {
  const lignes = niveaux.map((n) => puces(n.titre, n.talents.map((x) =>
    proposition(x.libelle, `data-a="talentDeCarriere" data-carriere="${esc(n.carriere)}" data-k="${esc(x.cle)}"`)))).join('');
  return lignes ? section('talents-de-carriere', 'Sa carrière propose aussi', lignes) : '';
}

export const peuple = (offerts: ListeDAtelier, valeur?: string) => choix('Peuple', 'data-a="peuple" data-codex="especes"', offerts, valeur);

export function aides(offertes: ListeDAtelier, cle: string, niveau?: { choix: ListeDAtelier; valeur: number }): string {
  return section('aides', 'Aides de création', barre(
    choix('', 'data-a="aide"', offertes, cle),
    niveau ? choix('Niveau', 'data-a="niveauDAide"', niveau.choix, String(niveau.valeur)) : '',
    plaque('Appliquer', 'data-a="appliquerAide"', { taille: 'petite' }),
  ));
}

interface Gabarit { rang: number; libelle: string; choix: { cle: string; libelle: string; valeurs: ListeDAtelier; valeur: string | undefined }[] }
export function gabarits(liste: Gabarit[], offerts: ListeDAtelier): string {
  const lignes = liste.map((g) => `<div class="gabarit" data-rang="${g.rang}">${rubrique({ texte: esc(g.libelle) })}${
    g.choix.map((c) => choix(c.libelle, `data-a="choixDuGabarit" data-cle="${esc(c.cle)}"`, c.valeurs, c.valeur)).join('')}${
    plaque('Retirer', 'data-a="retirerGabarit"', { taille: 'petite' })}</div>`).join('');
  return section('gabarits', 'Gabarits de créature', lignes + choix('', 'data-a="ajouterGabarit"', offerts, undefined, 'Appliquer un gabarit'));
}

interface Ligne { cle: string; libelle: string; faits: string; retirable: boolean; nombre?: number }
interface Rayon { titre: string; lignes: Ligne[] }
/** Les choses tenues d'un même rayon, sous son titre : un objet se compte, à zéro il s'en va ; un sort se retire. */
const rayon = (sorte: 'possession' | 'sort', { titre, lignes }: Rayon): string => (lignes.length ? `<div class="rayon" data-categorie="${esc(titre)}">${rubrique({ texte: esc(titre) })}${
  listeARegler(lignes.map((x) => ({
    nom: x.libelle, precision: x.faits, attrs: `data-${sorte}="${esc(x.cle)}"`,
    ...(sorte === 'possession' ? { reglage: compteur('qte', x.cle, `Combien de ${x.libelle}`, x.nombre, { min: x.retirable ? 0 : 1 }) }
      : x.retirable ? { retrait: { nomme: x.libelle, attrs: `data-a="retirerSort" data-k="${esc(x.cle)}"` } } : {}),
  })))}</div>` : '');

export function possessions(rayons: Rayon[], offerts: ListeDAtelier): string {
  const corps = rayons.map((r) => rayon('possession', r)).join('') || message('Aucune possession.');
  const ajouter = listeAChoisir(offerts, '', 'data-a="ajouterPossession" data-codex="trappings"', { coche: COCHE, attente: 'Ajouter un objet, de la liste ou libre', libre: true });
  return section('possessions-du-pnj', '', corps + ajouter);
}

interface Monnaie { cle: string; sorte: Parameters<typeof monnaie>[0]; abr: string; nom: string; valeur: string; attente: string }
export function bourse(pieces: Monnaie[], refus: string | undefined): string {
  const champs = pieces.map((p) => `<span class="champ-de-piece">${champ('', `data-a="bourse" data-k="${esc(p.cle)}" min="0" aria-label="${esc(p.nom)}"`, { valeur: p.valeur, attente: p.attente, nature: 'nombre' })}${monnaie(p.sorte, esc(p.abr))}</span>`);
  return section('bourse-du-pnj', 'Bourse', barre(
    ...champs,
    // EDO 11 l.44
    plaque('Tirer', 'data-a="tirerBourse"', { taille: 'petite', fermee: !!refus, titre: esc(refus ?? 'Une somme selon son Statut') }),
  ));
}

interface Reserve { cle: string; libelle: string; quota?: number; ouverte: boolean; sorts: { id: string; libelle: string }[] }
function reserve(l: Reserve): string {
  const ajout = (s: Reserve['sorts'][number]) => proposition(s.libelle, `data-a="ajouterSort" data-k="${esc(s.id)}"`);
  return `<details class="reserve" data-liste="${esc(l.cle)}"${l.ouverte ? ' open' : ''}><summary>${esc(l.libelle)} <small>${l.sorts.length} à ajouter${l.quota === undefined ? '' : ` · ${l.quota} d’office`}</small></summary>${
    l.quota ? glose({ texte: `Les sorts d’office sont tirés au hasard. Chaque sort que vous ajoutez en remplace un.` }) : ''}<div class="puces">${
    l.sorts.map(ajout).join('')}${plaque('Tout ajouter', `data-a="toutAjouter" data-k="${esc(l.cle)}"`, { taille: 'petite' })}</div></details>`;
}

interface Magie {
  domaines: ListeDAtelier; domaine: string; champDuDieu: string; aFaire: string[];
  tenus: Rayon[]; reserves: Reserve[]; offerts: ListeDAtelier | undefined;
}
export function magie(m: Magie): string {
  return section('magie-du-pnj', '', [
    barre(choix('Domaine des Arcanes', 'data-a="domaine"', m.domaines, m.domaine), m.champDuDieu),
    m.aFaire.length ? `<p class="message a-faire">${esc(`À faire : ${m.aFaire.join(' ; ')}.`)}</p>` : '',
    m.tenus.map((r) => rayon('sort', r)).join('') || message('Aucun sort connu.'),
    ...m.reserves.map(reserve),
    m.offerts ? choix('', 'data-a="ajouterSort" data-codex="spells"', m.offerts, '', 'Ajouter un sort ou une prière')
      : glose({ texte: 'Ce profil du bestiaire imprime ses sorts : passez-le en « Saisi à la main » (onglet Origine) pour les changer.' }),
  ].join(''));
}

export function liste(titre: string, attente: string, sorte: string, codex: string, tenus: { id: string; libelle: string }[], offerts: ListeDAtelier): string {
  const lignes = tenus.length ? listeARegler(tenus.map((x) => ({ nom: x.libelle, retrait: { nomme: x.libelle, attrs: `data-a="retirerTenu" data-sorte="${esc(sorte)}" data-id="${esc(x.id)}"` }, attrs: `data-id="${esc(x.id)}"` }))) : '';
  const ajouter = choix('', `data-a="ajouterTenu" data-sorte="${esc(sorte)}" data-codex="${esc(codex)}"`, offerts, '', attente);
  return section('tenus', titre, lignes + ajouter, ` data-sorte="${esc(sorte)}"`);
}
