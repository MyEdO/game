/** Les blocs de saisie d'un personnage, communs aux modes de création. MyEdO/game#5236, #5815 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { cadre, esc, plaque } from '../kit/kit';
import { filet } from '../kit/listes';
import { cadenas, caseACocher, champ, listeAChoisir, segments, type Branche } from '../kit/saisies';
import { glose, rubrique } from '../kit/textes';

/** Le projet décrit des entrées, sans les attributs de présentation du kit. */
export interface ListeDAtelier {
  groupes?: (ListeDAtelier & { nom: string })[];
  entrees?: { cle: string; nom: string; precision?: string }[];
}
export const COCHE = dessinDeLIcone('interface/fait');
const VERROU = dessinDeLIcone('interface/verrou');
export const choix = (libelle: string, attrs: string, branche: Branche, la: string | undefined, attente?: string): string =>
  listeAChoisir(branche, la ?? '', attrs, { libelle, coche: COCHE, ...(attente ? { attente } : {}) });
export const coche = (libelle: string, attrs: string, oui: boolean): string => caseACocher(esc(libelle), attrs, { cochee: oui, coche: COCHE });
/** Un bloc de la saisie sous sa rubrique, un filet entre deux blocs. */
export const bloc = (titre: string, corps: readonly string[], classe = '', attrs = ''): string =>
  `<section class="bloc${classe ? ` ${classe}` : ''}"${attrs}>${filet()}${rubrique({ texte: esc(titre) })}${corps.join('')}</section>`;
export const fautesDeSaisie = (messages: readonly string[]) => `<ul class="fautes">${messages.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

interface Verrou { cle: string; titre: string; fige: boolean }
const cadenasDe = (verrou?: Verrou): string => verrou ? cadenas({
  dessin: VERROU, nom: verrou.titre, fige: verrou.fige, attrs: `data-a="cadenas" data-k="${esc(verrou.cle)}"`,
  bulle: `${verrou.fige ? 'Figé : « Un autre » garde' : 'Libre : « Un autre » change'} ${verrou.titre}`,
}) : '';
const avecCadenas = (contenu: string, verrou?: Verrou) => verrou ? `<div class="avec-cadenas">${contenu}${cadenasDe(verrou)}</div>` : contenu;
interface Selection { liste: ListeDAtelier; valeur?: string; verrou?: Verrou }
export const choixDuDieu = (d: Selection) => avecCadenas(choix('Dieu (Béni, Invocation)', 'data-a="dieu"', d.liste, d.valeur), d.verrou);

export function baseDeCreation(modes: [string, string, string][], mode: string, contenu: string): string {
  const precision = modes.find(([k]) => k === mode)![2];
  return `<div class="base-du-pnj">${segments(modes.map(([k, n]) => [k, esc(n)] as const), mode, 'data-a="mode"')}${glose({ texte: esc(precision) })}</div>${contenu}`;
}

export interface BaseDuPersonnage {
  titre: string;
  profil?: Selection & { accroche?: string };
  espece?: Selection | string;
  parcours?: {
    ignorer: boolean;
    ajout: boolean;
    etapes: { id: string; niveau: number; carrieres: ListeDAtelier; niveaux: ListeDAtelier }[];
    verrous: Verrou[];
    talents?: string;
    tirage: boolean;
  };
}

export function profilDeCreation({ titre, profil, espece, parcours }: BaseDuPersonnage): string {
  const corps: string[] = [];
  if (profil) {
    corps.push(avecCadenas(choix('Profil du bestiaire', 'data-a="profil" data-codex="creatures"', profil.liste, profil.valeur), profil.verrou));
    if (profil.accroche) corps.push(`<div class="accroche" title="${esc(profil.accroche)}">${glose({ texte: esc(coupeAuMot(profil.accroche, 160)) })}</div>`);
  }
  if (espece) corps.push(typeof espece === 'string' ? `<p class="message">${esc(espece)}</p>`
    : avecCadenas(choix('Espèce', 'data-a="espece" data-codex="especes"', espece.liste, espece.valeur), espece.verrou));
  if (parcours) {
    const { etapes, verrous, ignorer, ajout, talents, tirage } = parcours;
    corps.push(coche('Ignorer les restrictions de race', 'data-a="ignorer"', ignorer));
    for (const [rang, etape] of etapes.entries()) {
      corps.push(`<div class="carriere" data-rang="${rang}">${
        choix(rang ? 'Carrière suivante' : 'Carrière', 'data-a="carriere" data-codex="careers"', etape.carrieres, etape.id)
      }${choix('Niveau', `data-a="niveau" data-carriere-du-niveau="${esc(etape.id)}"`, etape.niveaux, String(etape.niveau))}${
        verrous.length && rang === etapes.length - 1 ? `<span class="cadenas-de-carriere">${verrous.map(cadenasDe).join('')}</span>` : ''}${rang ? plaque('Retirer', 'data-a="retirerCarriere"', { taille: 'petite' }) : ''}</div>`);
    }
    corps.push(`<div class="barre">${plaque('Ajouter une carrière suivante', 'data-a="ajouterCarriere"', { taille: 'petite', fermee: !ajout })}${
      tirage ? plaque('Tirer une autre fiche', 'data-a="retirer"', { taille: 'petite' }) : ''}</div>`);
    if (talents) corps.push(`<div class="talents-de-carriere">${rubrique({ texte: 'Talents de carrière' })}${segments([['un', '1 par niveau'], ['tous', 'Tous']], talents, 'data-a="talentsDeCarriere"')}</div>`);
  }
  return bloc(titre, corps);
}

interface IdentiteDeCreation {
  nom: string; nomParDefaut: string; genre: string; peuple: string;
  nomFige?: Verrou; genreFige?: Verrou;
  sousTitre: string; sousTitreParDefaut: string; apparence: string;
  description: string; notes: string; rencontre: string; attente: string;
}
export function identiteDeCreation(i: IdentiteDeCreation): string {
  return bloc('Identité', [
    `<div class="nom-et-tirage">${champ('Nom', 'data-a="nom"', { valeur: i.nom, attente: i.nomParDefaut })}${plaque('Tirer', 'data-a="tirerNom"', { taille: 'petite' })}${cadenasDe(i.nomFige)}</div>`,
    `<div class="genre">${rubrique({ texte: 'Genre' })}${segments([['M', 'Homme'], ['F', 'Femme']], i.genre, 'data-a="sexe"')}${cadenasDe(i.genreFige)}</div>`,
    i.peuple,
    champ('Sous-titre', 'data-a="sousTitre"', { valeur: i.sousTitre, attente: i.sousTitreParDefaut }),
    `<div class="nom-et-tirage">${champ('Apparence', 'data-a="apparence"', { valeur: i.apparence, attente: 'Âge, taille, yeux, cheveux' })}${plaque('Tirer', 'data-a="tirerApparence"', { taille: 'petite' })}</div>`,
    champ('Description d’accroche', 'data-a="description"', { valeur: i.description, nature: 'lignes' }),
    champ('Notes du MJ', 'data-a="notes"', { valeur: i.notes, nature: 'lignes' }),
    champ('Rencontre', 'data-a="rencontre"', { valeur: i.rencontre, attente: i.attente }),
  ]);
}

export const variation = (refus: string | undefined, retour: boolean) => bloc('Variation', [
  `<div class="barre">${plaque('Varier au hasard', 'data-a="varier"', { taille: 'petite', fermee: !!refus, titre: esc(refus ?? '') })}${plaque('Revenir au profil du livre', 'data-a="revenir"', { taille: 'petite', fermee: !retour })}</div>`,
]);

export function entreesDuStatbloc({ sorte, titre, entrees, offerts }: {
  sorte: string; titre: string; offerts: ListeDAtelier;
  entrees: { nom: string; champs: { cle: string; libelle: string; nature: 'nombre' | 'texte'; valeur: unknown }[] }[];
}): string {
  const lignes = entrees.map((x, rang) => `<div class="entree-du-statbloc" data-sorte="${esc(sorte)}" data-rang="${rang}"><span>${esc(x.nom)}</span>${x.champs.map(({ cle, libelle, nature, valeur }) =>
    champ(esc(libelle), `data-a="champDuStatbloc" data-champ="${esc(cle)}"${nature === 'nombre' && valeur !== undefined && typeof valeur !== 'number' ? ' disabled' : ''}`,
      { valeur: typeof valeur === 'number' || typeof valeur === 'string' ? String(valeur) : '', nature })).join('')}${plaque('Retirer', 'data-a="retirerDuStatbloc"', { taille: 'petite' })}</div>`).join('');
  return bloc(titre, [lignes, choix('', `data-a="ajouterAuStatbloc" data-sorte="${esc(sorte)}" data-codex="${esc(sorte)}"`, offerts, '', `Ajouter : ${titre.toLowerCase()}`)],
    'statbloc', ` data-sorte="${esc(sorte)}"`);
}

/** Ce que la fiche imprime, replié sous elle : l'apparence, les notes, la bourse, les descriptions et leur longueur. */
export function optionsDeLaFiche(o: {
  ouvertes: boolean; apparence: boolean; notes: boolean; bourse: boolean;
  sortes: (readonly [string, string, boolean])[]; longueurs: readonly (readonly [string, string])[]; longueur: string;
}): string {
  return cadre(`<details class="options-de-la-fiche"${o.ouvertes ? ' open' : ''}><summary>${rubrique({ texte: 'Ce que la fiche imprime' })}</summary><div class="barre">${
    coche('Apparence', 'data-a="apparenceDansLEncadre"', o.apparence)}${coche('Notes du MJ', 'data-a="notesDansLEncadre"', o.notes)}${coche('Bourse', 'data-a="bourseDansLEncadre"', o.bourse)
    }</div>${rubrique({ texte: 'Descriptions' })}<div class="barre">${
    o.sortes.map(([k, n, oui]) => coche(n, `data-a="descriptionDe" data-k="${esc(k)}"`, oui)).join('')}${
    segments(o.longueurs.map(([k, n]) => [k, esc(n)] as const), o.longueur, 'data-a="longueur"')}</div></details>`, { fond: 'parchemin' });
}
