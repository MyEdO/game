/** Le comptoir, la carte de la partie et la compagnie. Le jeu ne livre que des données et ses actions. MyEdO/game#5236, #6508 */
import type { DomaineEnVue } from '../../src/hote/domaines';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Entite, Ligne } from '../../src/hote/elements';
import { panoramaDeLaColonie } from './cote';
import type { CADRES } from './ecran';
import { champ } from './saisies';
import { type DessinsDeLHote, type GesteDePage, carteDeLEntite, dansLaCarte, dessinerLesElements } from './elements';
import { epreuveDuGroupe, fenetreHorsDuCombat } from './epreuve';
import { cartouche, choixDesRegles } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, esc, plaque } from './kit';
import { rondDuMenu } from './ouverture';
import { panneaux, PANNEAUX } from './panneaux';
import { glose, ligne, rubrique } from './textes';

const lien = (id: string, nom: string, actif = false) => plaque(esc(nom), `data-colonie="${esc(id)}" aria-pressed="${actif}"`, { taille: 'petite', armee: actif });
const faits = (liste: { libelle: string; valeur: string }[]) =>
  liste.map((f) => ligne({ libelle: esc(f.libelle), valeur: esc(f.valeur) })).join('');

/** L'en-tête du comptoir en table. */
export const EN_TETE_DU_COMPTOIR = { cadres: [], socle: [] } as const;

/** Ce que l'en-tête du comptoir montre. */
export interface Entete {
  titre: string;
  /** Le menu de la partie, que son rond ouvre (`rondDuMenu`). */
  menu: Pick<ZonesDeLEcran, 'partie.menu'>;
  fondee: boolean;
  accueil: boolean;
  journal: boolean;
  objectif: string;
  /** L'écran sert une étape du jeu : les pages du comptoir à consulter, en ronds au coin, à côté du menu. */
  etape: boolean;
  /** Les cœurs de règles offerts à la partie neuve, le choisi pressé (`choixDesRegles`). MyEdO/game#7000 */
  regles: readonly { valeur: string; presse: boolean }[];
}

/** Les pages du comptoir que le joueur consulte, chacune à son dessin. */
const PAGES: [id: string, nom: string, icone: string][] = [['colonie', 'Colonie', 'scenario/port'], ['carte', 'Carte', 'expedition/cartographie'], ['journal', 'Journal', 'navigation/journal']];

/** Les pages du comptoir en gestes de la page, que le menu de la partie offre sur un écran plein qui couvre l'en-tête,
 *  chacune à son dessin. */
export const pagesDuComptoir = (): GesteDePage[] => PAGES.map(([id, libelle, icone]) => ({ id, libelle, refus: null, icone }));

/** L'en-tête du comptoir : le rond du menu de la partie, à côté de lui ceux des pages à consulter pendant une étape, puis le cartouche
 *  de titre du kit, son nom, ce que l'écran sert en sous-titre (la fondation, le journal ou l'objectif) et, pendant la
 *  fondation, le choix des règles à son bout. */
export function enTeteDuComptoir({ titre, menu, fondee, accueil, journal, objectif, etape, regles }: Entete, dessins: DessinsDeLHote) {
  const fin = accueil ? choixDesRegles({ libelle: 'Règles', valeurs: regles.map((r) => ({ libelle: esc(r.valeur), presse: r.presse, refus: null, attrs: `data-colonie="coeur" data-coeur="${esc(r.valeur)}" aria-pressed="${r.presse}"` })) }) : '';
  const pages = etape ? PAGES.map(([id, libelle, icone]) => ({ libelle, attrs: `data-colonie="${id}"`, icone: dessins.icone(icone) })) : [];
  return (fondee && !accueil ? rondDuMenu(menu, dessins, pages) : '')
    + cartouche({ icone: dessins.icone('scenario/port'), nom: esc(titre), sous: esc(accueil ? 'Fondation de la colonie' : journal ? 'Journal' : objectif), taille: 'titre', cle: 'titre', fin });
}

interface Action { choix?: { activite: string; membre: string }; id: string; titre: string; destination?: string; refus: string | null }
/** Ce que le tableau du comptoir montre de la colonie. */
export interface VueDuComptoir {
  nom: string;
  introduction: string;
  /** Ce que la partie neuve remplacera et le geste qui l'accepte (`avisDeRemplacement`), `null` si rien. */
  avis: { texte: string; remplacer: string } | null;
  aide: string;
  accueil: boolean;
  fondee: boolean;
  fin: boolean;
  jouer: boolean;
  page: string;
  depart: number;
  /** La carte de la partie que l'hôte dessine, sur la page de la carte. */
  plan?: string;
  base?: DomaineEnVue;
  ici?: DomaineEnVue;
  lieu?: DomaineEnVue;
  /** Les lieux de la carte, que le doigt choisit dans leur liste au téléphone. */
  lieux: readonly DomaineEnVue[];
  carte: boolean;
  batiment?: string;
  commandes: Action[];
  lignes: Ligne[];
  heros: Entite[];
  refus: string | null;
}

/** Le comptoir en table : le paysage de la colonie ou la carte de la partie, ce que l'on y décide, la compagnie. */
export const COMPTOIR = {
  cadres: [
    { role: 'page', ruban: '', zones: ['plan', 'base', 'lignes'] },
    { role: 'colonne-droite', ruban: '', zones: ['lieu', 'aide', 'commandes'] },
    { role: 'socle', ruban: 'La compagnie', zones: ['heros'] },
  ] satisfies { role: keyof typeof CADRES; ruban: string; zones: (keyof VueDuComptoir)[] }[],
  socle: [],
} as const;

export function tableauDuComptoir({
  nom, introduction, avis, aide, accueil, fondee, fin, jouer, page, depart, plan, base, ici, lieu, lieux, carte,
  batiment, commandes, lignes, heros, refus,
}: VueDuComptoir, dessins: DessinsDeLHote): string {
  const service = !carte && lieu?.etablissements.find((e) => e.id === batiment);
  const dessin = plan ?? (base ? panoramaDeLaColonie(base, batiment) : '');
  const action = (c: Action) => plaque(esc(c.titre), `data-commande="${esc(c.id)}"`, { fermee: c.refus !== null, titre: esc(c.refus ?? '') });
  // Les gestes ouverts, puis ceux que ferme une même raison, sous elle, dite une fois.
  const rangees = (cs: readonly Action[]) => [...new Set([null, ...cs.map((c) => c.refus)])].map((raison) => {
    const siens = cs.filter((c) => c.refus === raison).map(action).join('');
    return raison ? `<div class="gestes-fermes">${glose({ texte: esc(raison) })}${siens}</div>` : siens;
  }).join('');
  const disponibles = commandes.filter((c) => c.destination ? carte && c.destination === lieu?.id : !ici || ici === lieu);
  const activites = [...new Set(disponibles.flatMap((c) => c.choix ? [c.choix.activite] : []))];
  const activite = (nom: string) => {
    const membres = disponibles.filter((c) => c.choix?.activite === nom).map((c) => ({ ...c, titre: c.choix!.membre }));
    return `<fieldset class="choix-du-groupe"><legend>${esc(nom)}</legend>${rangees(membres)}</fieldset>`;
  };
  const actions = activites.map(activite).join('') + rangees(disponibles.filter((c) => !c.choix));
  const retour = page !== 'jeu' ? lien('jeu', 'Revenir sur place') : '';
  const route = carte && !disponibles.length && ici !== lieu
    ? glose({ texte: 'Aucun départ direct depuis ' + esc(ici?.nom ?? '') + '. Choisissez une étape reliée ou quittez le site.' }) : '';
  const boutons = accueil
    ? lien('fonder', avis ? avis.remplacer : 'Fonder la colonie', true) + (fondee || avis ? lien('jeu', 'Annuler') : '')
    : fin ? lien('nouvelle', 'Nouvelle partie') : jouer ? lien('jeu', 'Reprendre la partie', true)
      : actions + route + (!carte ? lien('carte', 'Choisir une destination', true) : retour);
  const note = accueil ? avis?.texte ?? introduction : aide;
  const graineDuDepart = accueil ? champ('Graine de la partie', 'data-graine min="0" max="65535" step="1" required', { nature: 'nombre', valeur: String(depart) }) : '';
  const texte = `<div class="but-colonie">${accueil ? '' : rubrique({ texte: lieu?.ici ? 'Sur place' : 'Destination' })}${glose({ texte: esc(note) })}</div>`;
  const detail = service ? rubrique({ texte: esc(service.nom), fin: lien('retour', 'Retour') }) + faits(service.faits) : faits(lieu?.faits ?? []);
  const legende = carte ? 'Choisissez un lieu sur la carte.' : 'Sélectionnez un bâtiment pour le consulter.';
  const consulter = !fondee || accueil || fin ? '' : `<div class="outils-colonie">${carte ? lien('colonie', 'Voir la colonie') : ''}${lien('journal', 'Journal')}</div>`;
  const surPlace = carte && page === 'jeu' && ici && ici !== base;
  const paysage = surPlace
    ? `<details class="itineraire"><summary>Consulter la carte</summary>${dessin}</details>`
    : dessin + glose({ texte: legende }) + (lieux.length ? `<div class="lieux-au-doigt">${lieux.map((l) => plaque(esc(l.nom), `data-colonie="carte" data-lieu="${esc(l.id)}" aria-pressed="${l === lieu}"`, { armee: l === lieu })).join('')}</div>` : '');
  const contenu = page === 'journal' ? cadre('<div class="gestes">' + lien('jeu', 'Retour à la partie') + '</div>' + (dessinerLesElements(lignes, dessins) || glose({ texte: 'Aucun événement consigné.', variante: 'vide' })), { ruban: 'Journal', fond: 'parchemin' })
    : `<div class="paysage-colonie${surPlace ? ' sur-place' : ''}">${cadre(paysage + consulter, { ruban: carte ? 'Carte' : 'La colonie', fond: 'bois' })}
      ${cadre(texte + graineDuDepart + '<div class="gestes">' + boutons + '</div>' + detail, { ruban: esc(lieu?.nom ?? nom), fond: 'parchemin' })}</div>`;
  const cartes = heros.map((h) => carteDeLEntite({
    ...h, elements: h.elements.filter((e) => dansLaCarte(e) && (e.type !== 'bouton' || (!accueil && !fin && !jouer))),
  }, dessins)).join('');
  return (refus ? `<p role="alert">${esc(refus)}</p>` : '') + contenu
    + (cartes ? cadre('<div class="colons">' + cartes + '</div>', { ruban: 'La compagnie', fond: 'bois' }) : '');
}

/** L'étape du jeu en table : les panneaux de ce qui tient la main, puis la compagnie. */
export const ETAPE = { cadres: PANNEAUX.cadres, socle: ['groupe.heros'] } as const satisfies Gabarit;

/** Ce que la page dit de l'étape : le domaine dont la vue reste sous elle (`fond`), et ce qu'elle attend du joueur
 *  (`aide`), en tête de ses décisions. */
export interface TenueDeLEtape { fond?: DomaineEnVue; aide: string }

/** Les zones de la fenêtre que l'épreuve ou le choix d'une cascade prend. */
const SANS_FENETRE = { 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [] };

/** L'étape du jeu sur ses zones `z`, à la `disposition` de sa fenêtre. */
export function etapeDuComptoir(z: Partial<ZonesDeLEcran & ZonesDeLaSuite>, d: DessinsDeLHote, { fond, aide }: TenueDeLEtape, disposition = ''): string {
  const decor = fond ? cadre(panoramaDeLaColonie(fond, undefined, () => 'data-colonie="colonie"'), {
    ruban: esc(fond.nom), fond: 'bois',
  }) : '';
  const heros = z['groupe.heros'] ?? [], epreuve = epreuveDuGroupe(z, d) || (disposition.startsWith('cascade') ? fenetreHorsDuCombat(z, d) : '');
  const compagnie = heros.length ? cadre(`<div data-zone="groupe.heros" class="cartes-du-groupe">${heros.map((h) =>
    carteDeLEntite(h, d)).join('')}</div>`, { ruban: 'La compagnie', fond: 'bois' }) : '';
  return `<div class="etape-comptoir">${decor}<div class="decision">${aide ? glose({ texte: esc(aide) }) : ''}${epreuve ? `<div class="epreuve-du-groupe">${epreuve}</div>` : ''}${panneaux({ ...z, ...(epreuve ? SANS_FENETRE : {}), 'groupe.heros': [] }, d, { disposition })}</div></div>${compagnie}`;
}
