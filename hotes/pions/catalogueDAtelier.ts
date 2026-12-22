/** La saisie du profil, les choix du catalogue et les tableaux de l'Atelier. MyEdO/game#5236, #5815, #5816 */
import { avecSigne } from '../../src/lib/avecSigne';
import { esc, plaque } from '../kit/kit';
import { ligneDeListe, mention } from '../kit/listes';
import { champ, listeAChoisir, segments } from '../kit/saisies';
import { glose, rubrique } from '../kit/textes';
import { piece } from './ficheDePnj';
import { choix, coche, COCHE, type ListeDAtelier } from './saisieDAtelier';

const section = (classe: string, titre: string, contenu: string, attrs = '') =>
  `<section class="bloc ${classe}"${attrs}>${rubrique({ texte: esc(titre) })}${contenu}</section>`;
const message = (texte: string) => `<p class="message">${esc(texte)}</p>`;
const barre = (...champs: string[]) => `<div class="barre">${champs.join('')}</div>`;
const retirer = (attrs: string) => plaque('Retirer', attrs, { taille: 'petite' });
const signe = (n: number) => (n ? avecSigne(n) : '');
const nombre = (attrs: string, v: number | undefined) => champ('', attrs, { valeur: v === undefined ? '' : String(v), nature: 'nombre' });

interface Colonne {
  cle: string; libelle: string; abrege: string; deCarriere?: boolean;
  profil?: number; augm?: number; modif?: number; total: number;
  saisie?: 'profil' | 'augm';
}

/** Deux demi-grilles, une colonne par caractéristique, y compris le Mouvement et les Blessures. */
export function grille(colonnes: Colonne[], sources: { source: string; abrege: string; valeur: number }[], calculees?: boolean): string {
  const table = (cols: Colonne[]) => {
    const titres = cols.map((x) => `<th data-bulle="${esc(x.libelle)}${x.deCarriere ? ' (de carrière)' : ''}">${esc(x.abrege)}${x.deCarriere ? '*' : ''}</th>`);
    const ligne = (titre: string, cellule: (x: Colonne) => string) =>
      `<tr><th scope="row">${titre}</th>${cols.map((x) => `<td>${cellule(x)}</td>`).join('')}</tr>`;
    return [
      `<table class="grille-des-caracteristiques"><tr><th></th>${titres.join('')}</tr>`,
      ligne('Profil', (x) => x.saisie === 'profil' ? nombre(`data-a="car" data-k="${esc(x.cle)}"`, x.profil) : String(x.profil ?? '')),
      ligne('Augm.', (x) => x.saisie === 'augm' ? nombre(`data-a="augmCar" data-k="${esc(x.cle)}"`, x.augm) : signe(x.augm ?? 0)),
      ligne('Modif.', (x) => signe(x.modif ?? 0)),
      ligne('Total', (x) => String(x.total)),
      '</table>',
    ].join('');
  };
  const moitie = Math.ceil(colonnes.length / 2);
  const grilles = `<div class="grilles">${table(colonnes.slice(0, moitie))}${table(colonnes.slice(moitie))}</div>`;
  const modif = sources.map((x) => `${x.source} (${x.abrege} ${signe(x.valeur)})`);
  const note = modif.length ? `<p class="sources-des-modif">Modif. : ${esc(modif.join(', '))}</p>` : '';
  const blessures = calculees === undefined ? glose({ texte: 'Blessures calculées par le noyau sur le profil.' }) : coche('Blessures calculées', 'data-a="blessuresCalculees"', calculees);
  return section('grille', 'Caractéristiques', grilles + note + blessures, ' data-rafraichir="grille"');
}

interface Ajout { offerts: ListeDAtelier; attendu?: { id: string; options: ListeDAtelier } }
interface Entree {
  cle: string; libelle: string; deLAuteur: boolean;
  specialisation?: { nom: string; options: ListeDAtelier; valeur: string };
}
type Sorte = 'skills' | 'talents';

function ajout(sorte: Sorte, { offerts, attendu }: Ajout): string {
  const liste = sorte === 'skills'
    ? choix('', 'data-a="ajouterComp" data-codex="skills"', offerts, attendu?.id, 'Ajouter : compétences')
    : choix('', 'data-a="ajouterTalent" data-codex="talents"', offerts, attendu?.id, 'Ajouter : talents');
  return liste + (attendu ? listeAChoisir(attendu.options, '', `data-a="specialiserLAjout" data-sorte="${sorte}"`, { coche: COCHE, attente: 'Spécialisation', libre: true }) : '');
}

/** Le nom d'une entrée et, à sa suite sur la ligne, le choix de sa spécialisation. */
function nomEtSpecialisation(sorte: Sorte, x: Entree): [string, string] {
  const s = x.specialisation;
  return s ? [esc(s.nom), listeAChoisir(s.options, s.valeur, `data-a="specialisation" data-sorte="${sorte}" data-ref="${esc(x.cle)}"`, { coche: COCHE, attente: 'À préciser', libre: true })] : [esc(x.libelle), ''];
}
/** La tête des colonnes que tiennent les bouts des lignes d'une liste. */
const tete = (...colonnes: string[]) => `<div class="tete-de-lignes">${colonnes.map((c) => rubrique({ texte: c })).join('')}</div>`;
const retraitDe = (x: Entree, attrs: string) => (x.deLAuteur ? retirer(attrs) : '<span class="sans-retrait"></span>');

interface Competence extends Entree { deCarriere: boolean; abrege: string; augm: number; valeur: number }
export function competences(liste: Competence[], offre: Ajout): string {
  const lignes = liste.map((x) => {
    const [nom, specialisation] = nomEtSpecialisation('skills', x);
    return ligneDeListe({
      marque: mention({ genre: 'caracteristique', nom: esc(x.abrege) }), nom: `${nom}${x.deCarriere ? '<b data-bulle="De carrière">*</b>' : ''}`,
      fin: `${specialisation}${nombre(`data-a="augmComp" data-k="${esc(x.cle)}" aria-label="Augm. ${esc(x.libelle)}"`, x.augm)}<em class="chiffres total">${x.valeur}</em>${retraitDe(x, `data-a="retirerComp" data-k="${esc(x.cle)}"`)}`,
    });
  }).join('');
  return section('competences-du-pnj', 'Compétences', tete('Augm.', 'Total') + lignes + ajout('skills', offre), ' data-rafraichir="competences"');
}

interface Talent extends Entree { rangEditable: boolean; rang: number; max: number | null }
export function talents(liste: Talent[], offre: Ajout): string {
  const lignes = liste.map((x) => {
    const [nom, specialisation] = nomEtSpecialisation('talents', x);
    return ligneDeListe({
      nom,
      fin: `${specialisation}${x.rangEditable ? nombre(`data-a="rangTalent" data-k="${esc(x.cle)}" aria-label="Rang ${esc(x.libelle)}"`, x.rang) : `<em class="chiffres rang">${x.rang}</em>`
      }<em class="chiffres max${x.max !== null && x.rang > x.max ? ' depasse' : ''}">${x.max === null ? '' : `/ ${x.max}`}</em>${retraitDe(x, `data-a="retirerTalent" data-k="${esc(x.cle)}"`)}`,
    });
  }).join('');
  return section('talents-du-pnj', 'Talents', (lignes || message('Aucun Talent.')) + ajout('talents', offre));
}

const puces = (titre: string, liste: string[]) => (liste.length ? `<div class="niveau-de-carriere"><span class="rubrique">${esc(titre)}</span><div class="puces">${liste.join('')}</div></div>` : '');
interface Trait { rang: number; libelle: string; arg?: string; value?: string }
interface Propositions { facultatifs: { libelle: string }[]; standard: { id: string; label: string }[] }
export function traits(liste: Trait[], offerts: ListeDAtelier, { facultatifs, standard }: Propositions): string {
  const lignes = liste.map((x) => ligneDeListe({
    nom: esc(x.libelle), attrs: `data-rang="${x.rang}"`,
    fin: `${champ('', `data-a="champDuTrait" data-champ="arg" aria-label="Précision ${esc(x.libelle)}"`, { valeur: x.arg ?? '', attente: 'Précision' })}${
      champ('', `data-a="champDuTrait" data-champ="value" aria-label="Indice ${esc(x.libelle)}"`, { valeur: x.value ?? '', attente: 'Indice' })}${retirer('data-a="retirerTrait"')}`,
  })).join('');
  return section('traits-du-pnj', 'Traits ajoutés au profil', [
    lignes, choix('', 'data-a="ajouterTrait" data-codex="traits"', offerts, '', 'Ajouter : traits'),
    puces('Facultatifs', facultatifs.map((x, i) => plaque(esc(`+ ${x.libelle}`), `data-a="traitFacultatif" data-i="${i}"`, { taille: 'petite' }))),
    puces('Standard', standard.map((x) => plaque(esc(`+ ${x.label}`), `data-a="traitStandard" data-k="${esc(x.id)}"`, { taille: 'petite' }))),
  ].join(''));
}

interface Niveau { carriere: string; titre: string; talents: { cle: string; libelle: string; max: number | null }[] }
export function talentsDeCarriere(niveaux: Niveau[]): string {
  const lignes = niveaux.map((n) => puces(n.titre, n.talents.map((x) =>
    plaque(esc(`+ ${x.libelle}${x.max === null ? '' : ` · max ${x.max}`}`), `data-a="talentDeCarriere" data-carriere="${esc(n.carriere)}" data-k="${esc(x.cle)}"`, { taille: 'petite' })))).join('');
  return lignes ? section('talents-de-carriere', 'Talents de carrière non pris', lignes) : '';
}

export function recapitulatif(fiches: string[]): string {
  return fiches.length ? `<details class="bloc recapitulatif"><summary>${rubrique({ texte: 'Récapitulatif' })}</summary>${fiches.join('')}</details>` : '';
}

export const peuple = (offerts: ListeDAtelier, valeur?: string) => choix('Peuple', 'data-a="peuple" data-codex="especes"', offerts, valeur);

interface Palier { nom: string; palier: number; fermee: boolean }
export function competencesDEspece(liste: Palier[], compte: string, reste: string | null): string {
  const boutons = liste.map((x, i) => plaque(esc(`${x.nom}${x.palier ? ` +${x.palier}` : ''}`), `data-a="palierDEspece" data-i="${i}"`, { taille: 'petite', fermee: x.fermee })).join('');
  return section('competences-d-espece', `Compétences d’espèce · ${compte}`, `<div class="puces">${boutons}</div>` + (reste ? message(`${reste} La fiche suit la répartition une fois soldée.`) : ''));
}

interface ChoixDeTalent { options: { nom: string; choisie: boolean }[] }
export function talentsDEspece(auChoix: ChoixDeTalent[], tires: { nom: string; relancer: boolean }[]): string {
  if (!auChoix.length && !tires.length) return '';
  return section('talents-d-espece', 'Talents d’espèce', [
    ...auChoix.map((c, i) => `<div class="au-choix">${segments(c.options.map((o, k) => [String(k), esc(o.nom)] as const), String(c.options.findIndex((o) => o.choisie)), `data-a="talentDEspece" data-i="${i}"`)}</div>`),
    ...tires.map((x, i) => `<div class="tire"><span>${esc(x.nom)}</span>${x.relancer ? plaque('Relancer le doublon', `data-a="doublonDEspece" data-i="${i}"`, { taille: 'petite' }) : ''}</div>`),
    tires.length ? plaque('Relancer', 'data-a="relancerLesTalentsDEspece"', { taille: 'petite' }) : '',
  ].join(''));
}

export function aides(offertes: ListeDAtelier, cle: string, niveau?: { choix: ListeDAtelier; valeur: number }): string {
  return section('aides', 'Aides de création', barre(
    choix('', 'data-a="aide"', offertes, cle),
    niveau ? choix('Niveau', 'data-a="niveauDAide"', niveau.choix, String(niveau.valeur)) : '',
    plaque('Appliquer', 'data-a="appliquerAide"', { taille: 'petite' }),
  ));
}

interface Gabarit { rang: number; libelle: string; choix: { cle: string; libelle: string; valeurs: ListeDAtelier; valeur: string | undefined }[] }
export function gabarits(liste: Gabarit[], offerts: ListeDAtelier): string {
  const lignes = liste.map((g) => `<div class="gabarit" data-rang="${g.rang}"><span class="rubrique">${esc(g.libelle)}</span>${
    g.choix.map((c) => choix(c.libelle, `data-a="choixDuGabarit" data-cle="${esc(c.cle)}"`, c.valeurs, c.valeur)).join('')}${
    retirer('data-a="retirerGabarit"')}</div>`).join('');
  return section('gabarits', 'Gabarits de créature', lignes + choix('', 'data-a="ajouterGabarit"', offerts, undefined, 'Appliquer un gabarit'));
}

interface Ligne { cle: string; libelle: string; cellules: string[]; retirable: boolean; nombre?: number }
interface Tableau { titre: string; colonnes: readonly string[]; lignes: Ligne[] }

/** Les colonnes de la fiche du catalogue suivies de la quantité des objets et du retrait. */
function tableau(sorte: 'possession' | 'sort', { titre, colonnes, lignes }: Tableau): string {
  if (!lignes.length) return '';
  const objet = sorte === 'possession';
  const entete = colonnes.map((c) => `<th>${esc(c)}</th>`).join('');
  const corps = lignes.map((x) => {
    const cle = esc(x.cle);
    const nom = esc(x.libelle);
    const cellules = x.cellules.map((v) => `<td>${esc(v)}</td>`).join('');
    const quantite = objet ? `<td>${nombre(`data-a="qte" data-k="${cle}" min="1" aria-label="Qté ${nom}"`, x.nombre)}</td>` : '';
    const action = objet ? 'retirerPossession' : 'retirerSort';
    const suppression = x.retirable ? plaque('×', `data-a="${action}" data-k="${cle}" aria-label="Retirer ${nom}"`, { taille: 'petite' }) : '';
    return `<tr class="${sorte}" data-k="${cle}"><td>${nom}</td>${cellules}${quantite}<td>${suppression}</td></tr>`;
  }).join('');
  return `<table class="${sorte}s"${objet ? ` data-categorie="${esc(titre)}"` : ''}><tr><th>${esc(titre)}</th>${entete}${objet ? '<th>Qté</th>' : ''}<th></th></tr>${corps}</table>`;
}

export function possessions(tables: Tableau[], offerts: ListeDAtelier): string {
  const corps = tables.map((t) => tableau('possession', t)).join('') || message('Aucune possession.');
  const ajouter = listeAChoisir(offerts, '', 'data-a="ajouterPossession" data-codex="trappings"', { coche: COCHE, attente: 'Ajouter un objet, de la liste ou libre', libre: true });
  return section('possessions-du-pnj', 'Possessions', corps + ajouter);
}

interface Monnaie { cle: string; sorte: Parameters<typeof piece>[0]; abr: string; nom: string; valeur: string; attente: string }
export function bourse(pieces: Monnaie[], refus: string | undefined, dansLEncadre: boolean): string {
  const champs = pieces.map((p) => `<span class="champ-de-piece">${champ('', `data-a="bourse" data-k="${esc(p.cle)}" min="0" aria-label="${esc(p.nom)}"`, { valeur: p.valeur, attente: p.attente, nature: 'nombre' })}${piece(p.sorte, esc(p.abr))}</span>`);
  return section('bourse-du-pnj', 'Bourse', barre(
    ...champs,
    // EDO 11 l.44
    plaque('Tirer', 'data-a="tirerBourse"', { taille: 'petite', fermee: !!refus, titre: esc(refus ?? 'La somme que le noyau tire selon le Statut du Niveau de carrière.') }),
    coche('Dans l’encadré', 'data-a="bourseDansLEncadre"', dansLEncadre),
  ));
}

interface Reserve { cle: string; libelle: string; quota?: number; ouverte: boolean; sorts: { id: string; libelle: string }[] }
function reserve(l: Reserve): string {
  const ajout = (s: Reserve['sorts'][number]) => plaque(esc(`+ ${s.libelle}`), `data-a="ajouterSort" data-k="${esc(s.id)}"`, { taille: 'petite' });
  return `<details class="reserve" data-liste="${esc(l.cle)}"${l.ouverte ? ' open' : ''}><summary>${esc(l.libelle)} <small>${l.sorts.length} à ajouter${l.quota === undefined ? '' : ` · ${l.quota} d’office`}</small></summary><div class="puces">${
    l.sorts.map(ajout).join('')}${plaque('Tout ajouter', `data-a="toutAjouter" data-k="${esc(l.cle)}"`, { taille: 'petite' })}</div></details>`;
}

interface Magie {
  domaines: ListeDAtelier; domaine: string; champDuDieu: string; aFaire: string[];
  tenus: Tableau[]; reserves: Reserve[]; offerts: ListeDAtelier | undefined;
}
export function magie(m: Magie): string {
  return section('magie-du-pnj', 'Magie et foi', [
    barre(choix('Domaine des Arcanes', 'data-a="domaine"', m.domaines, m.domaine), m.champDuDieu),
    m.aFaire.length ? `<p class="message a-faire">${esc(`À faire : ${m.aFaire.join(' ; ')}.`)}</p>` : '',
    m.tenus.map((t) => tableau('sort', t)).join('') || message('Aucun sort connu.'),
    ...m.reserves.map(reserve),
    m.offerts ? choix('', 'data-a="ajouterSort" data-codex="spells"', m.offerts, '', 'Ajouter un sort ou une prière')
      : glose({ texte: 'Ce profil du bestiaire imprime ses sorts : passez-le en Statbloc pour les changer.' }),
  ].join(''));
}

export function liste(titre: string, sorte: string, codex: string, tenus: { id: string; libelle: string }[], offerts: ListeDAtelier): string {
  const lignes = tenus.map((x) => `<div class="tenu" data-id="${esc(x.id)}"><span>${esc(x.libelle)}</span>${retirer(`data-a="retirerTenu" data-sorte="${esc(sorte)}" data-id="${esc(x.id)}"`)}</div>`).join('');
  const ajouter = choix('', `data-a="ajouterTenu" data-sorte="${esc(sorte)}" data-codex="${esc(codex)}"`, offerts, '', `Ajouter : ${titre.toLowerCase()}`);
  return section('tenus', titre, lignes + ajouter, ` data-sorte="${esc(sorte)}"`);
}
