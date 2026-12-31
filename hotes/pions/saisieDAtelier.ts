/** Les blocs de saisie d'un personnage, communs aux modes de création. MyEdO/game#5236, #5815 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';
import { cadenas, caseACocher, champ, listeAChoisir, segments, type Branche } from '../kit/saisies';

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
/** Le titre d'une partie de la saisie. */
export const intertitre = (texte: string): string => `<h3>${esc(texte)}</h3>`;
/** Ce qui l'explique. */
export const note = (texte: string): string => `<p><small>${esc(texte)}</small></p>`;
/** Un geste de la saisie ; `refus` le ferme. */
export const geste = (nom: string, attrs: string, refus: string | null = null): string => outilDeScene({ nom, attrs, fermee: refus });
/** Un bloc de la saisie sous son titre, vide quand son onglet le dit déjà. */
export const bloc = (titre: string, corps: readonly string[], classe = '', attrs = ''): string =>
  `<section class="bloc${classe ? ` ${classe}` : ''}"${attrs}>${titre && intertitre(titre)}${corps.join('')}</section>`;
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
  return `<div class="base-du-pnj">${segments(modes.map(([k, n]) => [k, esc(n)] as const), mode, 'data-a="mode"')}${note(precision)}</div>${contenu}`;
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
    if (profil.accroche) corps.push(`<div class="accroche" data-bulle="${esc(profil.accroche)}">${note(coupeAuMot(profil.accroche, 160))}</div>`);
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
        verrous.length && rang === etapes.length - 1 ? `<span class="cadenas-de-carriere">${verrous.map(cadenasDe).join('')}</span>` : ''}${rang ? geste('Retirer', 'data-a="retirerCarriere"') : ''}</div>`);
    }
    corps.push(`<div class="barre">${geste('Ajouter une carrière suivante', 'data-a="ajouterCarriere"', ajout ? null : 'Choisissez d’abord la précédente.')}${
      tirage ? geste('Tirer une autre fiche', 'data-a="retirer"') : ''}</div>`);
    if (talents) corps.push(`<div class="talents-de-carriere">${intertitre('Talents de carrière')}${segments([['un', '1 par niveau'], ['tous', 'Tous']], talents, 'data-a="talentsDeCarriere"')}</div>`);
  }
  return bloc(titre, corps);
}

interface IdentiteDeCreation {
  nom: string; nomParDefaut: string; genre: string; peuple: string;
  nomFige?: Verrou; genreFige?: Verrou;
  sousTitre: string; sousTitreParDefaut: string; apparence: string;
  description: string; notes: string;
}
export function identiteDeCreation(i: IdentiteDeCreation): string {
  return bloc('', [`<div class="gs-identite"><div>${[
    `<div class="nom-et-tirage">${champ('Nom', 'data-a="nom"', { valeur: i.nom, attente: i.nomParDefaut })}${geste('Tirer', 'data-a="tirerNom"')}${cadenasDe(i.nomFige)}</div>`,
    `<div class="genre">${intertitre('Genre')}${segments([['M', 'Homme'], ['F', 'Femme']], i.genre, 'data-a="sexe"')}${cadenasDe(i.genreFige)}</div>`,
    i.peuple,
    champ('Sous-titre', 'data-a="sousTitre"', { valeur: i.sousTitre, attente: i.sousTitreParDefaut }),
    `<div class="nom-et-tirage">${champ('Apparence', 'data-a="apparence"', { valeur: i.apparence, attente: 'Âge, taille, yeux, cheveux' })}${geste('Tirer', 'data-a="tirerApparence"')}</div>`,
  ].join('')}</div><div>${
    champ('Description, à lire aux joueurs', 'data-a="description"', { valeur: i.description, nature: 'lignes' })}${
    champ('Notes, pour vous seul', 'data-a="notes"', { valeur: i.notes, nature: 'lignes' })}</div></div>`]);
}

export const variation = (refus: string | undefined, retour: boolean) => bloc('Variation', [
  `<div class="barre">${geste('Varier au hasard', 'data-a="varier"', refus ?? null)}${geste('Revenir au profil du livre', 'data-a="revenir"', retour ? null : 'Il est à ce profil.')}</div>`,
]);

export function entreesDuStatbloc({ sorte, titre, entrees, offerts }: {
  sorte: string; titre: string; offerts: ListeDAtelier;
  entrees: { nom: string; champs: { cle: string; libelle: string; nature: 'nombre' | 'texte'; valeur: unknown }[] }[];
}): string {
  const lignes = entrees.map((x, rang) => `<div class="entree-du-statbloc" data-sorte="${esc(sorte)}" data-rang="${rang}"><span>${esc(x.nom)}</span>${x.champs.map(({ cle, libelle, nature, valeur }) =>
    champ(esc(libelle), `data-a="champDuStatbloc" data-champ="${esc(cle)}"${nature === 'nombre' && valeur !== undefined && typeof valeur !== 'number' ? ' disabled' : ''}`,
      { valeur: typeof valeur === 'number' || typeof valeur === 'string' ? String(valeur) : '', nature })).join('')}${geste('Retirer', 'data-a="retirerDuStatbloc"')}</div>`).join('');
  return bloc(titre, [lignes, choix('', `data-a="ajouterAuStatbloc" data-sorte="${esc(sorte)}" data-codex="${esc(sorte)}"`, offerts, '', `Ajouter à « ${titre} »`)],
    'statbloc', ` data-sorte="${esc(sorte)}"`);
}
