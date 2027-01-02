/**
 * LA COMPAGNIE EN SCÈNE (MyEdO/game#7827 ; MyEdO/game#7875) : ses membres debout devant leur lieu, un petit groupe sur un rang, une
 * bande plus nombreuse derrière son chef et ses lieutenants, chaque troupe sous son nom ; à droite celui que le joueur a choisi, ce
 * qu'il vaut et ce qu'il porte, ou ce qu'une troupe a en commun et ses hommes, ou, au départ d'un voyage (`route`), ce que le membre
 * fera en chemin. Les rôles se rangent par famille, une seule ouverte à la fois. Le fond (`fondDeScene`) est ce que toute fenêtre
 * garde derrière elle : le lieu, assombri. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { Choix, Puce } from '../../src/hote/elements';
import type { MarcheurEnScene } from '../../src/hote/enScene';
import type { CommunDesMembres } from '../../src/hote/ficheEnScene';
import { enLettres } from './enLettres';
import { modesDeLaBande } from './besoinsDeScene';
import { designe, joue, type DessinsDeLHote } from './elements';
import { apercuDe, esc } from './kit';
import { pluriel } from './textes';
import {
  membreDeScene,
  blessuresDeScene,
  appelDeScene,
  bourseDeScene,
  chargeDeScene,
  familleDeScene,
  jaugeDeScene,
  ligneDeScene,
  mesureDeScene,
  modesDeScene,
  outilsDeScene,
  pageDeScene,
  panneauDeScene,
  piedDeScene,
  placesDeLieutenantDeScene,
  pxDeScene,
  scoresDeScene,
  type OutilDeScene,
  chosesDeScene,
  chosesLuesDeScene,
} from './piecesDeScene';

export interface VueDeLaCompagnie {
  /** Le nom que porte la compagnie, `null` sans nom. */
  nom: string | null;
  membres: readonly MarcheurEnScene[];
  /** Le membre choisi, ou la troupe choisie à sa place. */
  choisi: string;
  troupe: string | null;
  /** Ce que montre le membre choisi, ou ce que les hommes de la troupe ont en commun. */
  commun: CommunDesMembres;
  /** Où le membre choisi se tient au départ d'une bataille. */
  rang?: Choix;
  /** Son rang dans la bande et ce qu'il vaut. */
  rangDansLaBande?: Puce;
  /** Le joueur a demandé de renvoyer le membre choisi : reste à le confirmer. */
  renvoyer: boolean;
  /** Le groupe se prépare à la route : ses membres montrent leurs rôles, et non ce qu'ils portent. */
  route: boolean;
  /** Ce qui se dit du groupe sous son titre. */
  faits: readonly string[];
  /** Ses places de lieutenant ; `null` sans lieutenants, ou en route. */
  lieutenants?: { tenues: number; max: number } | null;
  bourse: Parameters<typeof bourseDeScene>[0];
  /** Leurs besoins ont une page à eux (`besoinsDeScene`). */
  besoins?: boolean;
  /** Les gestes de la page. */
  outils: readonly OutilDeScene[];
  /** Les gestes du membre choisi. */
  gestes: readonly OutilDeScene[];
  /** Le grand bouton de qui est choisi. */
  suite: OutilDeScene | null;
  refus: string | null;
  /** Ce que le dernier geste de la page a fait. */
  dit?: string | null;
}

/** Ce que le kit écrit lui-même à la page de la compagnie. */
const MOTS = {
  titre: 'Votre compagnie', route: 'Qui fait quoi sur la route', changer: 'Lui donner un autre rôle', enChemin: 'Sur la route', bataille: 'Au départ d’une bataille', hommes: 'Un par un', garder: 'Garder', chef: 'Votre chef', lieutenant: 'Lieutenant', blesse: 'Blessé', charge: 'Encombrement', tropCharge: 'Trop chargé',
  un: { porte: 'Sur soi', sac: 'Dans son sac', distingue: 'Talents et traits' }, tous: { porte: 'Chacun a sur soi', sac: 'Dans chaque sac', distingue: 'Tous ont' },
};
/** Au-delà, les hommes sans rang se rangent par troupe. */
const SUR_UN_RANG = 8;
/** Les familles de rôles, dans l'ordre où la page les range, et ce qu'elles disent d'elles. */
const FAMILLES = [['marche', 'Aider le groupe'], ['vivres', 'Trouver à manger'], ['exercice', 'S’entraîner']] as const;

/** Ce qui se lit sous le nom d'un membre : blessé, le rang qu'il tient, sinon son métier. */
const sousLeNom = ({ rang, vie, qui }: Pick<MarcheurEnScene, 'rang' | 'qui'> & { vie: MarcheurEnScene['vie'] | null }): string | null => (!rang ? qui : vie && vie[0] < vie[1] ? MOTS.blesse : MOTS[rang]);
/** Un membre du groupe en pied, son nom, ce qu'il est, ses PX à dépenser, ses Blessures (`null` hors d'une partie) et ses États. */
export const compagnonDebout = ({ id, nom, qui, vie, etats, rang, nommable, px = 0 }: Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'etats' | 'rang'> & Partial<Pick<MarcheurEnScene, 'px' | 'nommable'>> & { vie: MarcheurEnScene['vie'] | null }, d: DessinsDeLHote): string =>
  `${piedDeScene(id, rang ?? (nommable ? 'nommable' : undefined), d)}<b style="--lettres:${nom.length}">${esc(nom)}</b>${sousLeNom({ rang, vie, qui }) || px ? `<span>${esc(sousLeNom({ rang, vie, qui }) ?? '')}${pxDeScene(px)}</span>` : ''}${vie ? blessuresDeScene(vie) : ''}${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}`;

const membre = (m: MarcheurEnScene, choisi: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" data-membre-en-scene="${esc(m.id)}" aria-pressed="${choisi}">${compagnonDebout(m, d)}${chargeDeScene({ ...m.charge, cout: null, bulle: m.charge.cout ?? m.charge.bulle })}</button>`;

/** Les compagnons `debout`, qui sont `combien` : sur un rang d'au plus `large`, ou sur deux de même longueur quand la place manque. */
export const rangDeCompagnons = (debout: string, combien: number, large = 5): string => {
  const auPlus = (n: number) => (combien > n ? Math.ceil(combien / 2) : combien);
  return `<div class="gs-rang" style="--membres:${combien};--colonnes:${auPlus(large)};--colonnes-serrees:${auPlus(3)}">${debout}</div>`;
};

const role = (r: MarcheurEnScene['roles'][number], effet: string | null): string =>
  ligneDeScene({ nom: r.competence ?? r.libelle, precision: r.refus === null ? effet : null, fermee: r.refus, tenue: r.tenu, attrs: joue(r.jeu) });

/** Une famille de rôles ; l'effet que tous ses rôles partagent s'écrit une fois, en tête. */
function familleDeRoles(nom: string, roles: MarcheurEnScene['roles']): string {
  const commun = roles.length > 1 && roles.every((r) => r.effet === roles[0].effet) ? roles[0].effet : null;
  return familleDeScene({
    groupe: 'roles', nom, combien: roles.filter((r) => r.refus === null).length, precision: commun, ouverte: roles.some((r) => r.tenu),
    lignes: roles.map((r) => role(r, commun === null ? r.effet : null)).join(''),
  });
}

/** Ce que le membre fera sur la route, puis les autres rôles par famille ; le choix du jeu se rend en tête quand il ne le tient pas. */
function rolesDe(roles: MarcheurEnScene['roles']): string {
  const tenu = roles.find((r) => r.tenu);
  return `${tenu ? ligneDeScene({ nom: tenu.libelle, precision: tenu.effet, tenue: true }) : ''}<h3>${MOTS.changer}</h3>
    ${roles.filter((r) => r.famille === null && !r.tenu).map((r) => role(r, null)).join('')}${FAMILLES.flatMap(([f, titre]) => {
      const siens = roles.filter((r) => r.famille === f);
      return siens.length ? [familleDeRoles(titre, siens)] : [];
    }).join('')}`;
}

/** Les Blessures de `membres` ensemble. */
export const viesEnsemble = (membres: readonly { vie: Readonly<MarcheurEnScene['vie']> }[]): [number, number] => [membres.reduce((n, m) => n + Math.max(0, m.vie[0]), 0), membres.reduce((n, m) => n + m.vie[1], 0)];

type Troupe = readonly MarcheurEnScene[];
const blesses = (hommes: Troupe): number => hommes.filter((m) => m.vie[0] < m.vie[1]).length;
const nomDeTroupe = ([premier]: Troupe): string => premier.qui ?? premier.nom;
const etatDeTroupe = (hommes: Troupe): string => {
  const n = blesses(hommes);
  return hommes.length > 1 ? `${enLettres(hommes.length, true)}, ${n ? pluriel(n, 'blessé', enLettres(n)) : 'tous prêts'}` : `Un seul, ${n ? 'blessé' : 'indemne'}`;
};

const estTropCharge = ({ charge: { porte, limite } }: MarcheurEnScene): boolean => porte > limite;
/** L'Encombrement des hommes d'une troupe ensemble, et combien d'entre eux débordent, chacun en bulle. */
function chargeDeTroupe(hommes: Troupe): string {
  const [porte, limite] = (['porte', 'limite'] as const).map((k) => hommes.reduce((n, m) => n + m.charge[k], 0));
  const trop = hommes.filter(estTropCharge);
  return mesureDeScene({
    nom: MOTS.charge, valeur: `${porte} / ${limite}`, barre: jaugeDeScene(porte, limite), passee: trop.length > 0,
    cout: trop.length ? pluriel(trop.length, 'surchargé', enLettres(trop.length, true)) : null, bulle: trop.map((m) => `${m.nom} ${m.charge.porte} / ${m.charge.limite} : ${m.charge.cout}`).join('\n'),
  });
}

/** Une troupe : ses hommes debout derrière son nom, leurs Blessures et leur Encombrement ensemble. */
const troupeDebout = (hommes: Troupe, tenue: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-troupe" style="--hommes:${hommes.length}" data-troupe-en-scene="${esc(hommes[0].troupe!)}" aria-pressed="${tenue}"><span class="gs-foule">${hommes.map((m) => piedDeScene(m.id, undefined, d)).join('')}</span><b>${esc(nomDeTroupe(hommes))}</b><small>${esc(etatDeTroupe(hommes))}</small>${
    blessuresDeScene(viesEnsemble(hommes))}${chargeDeTroupe(hommes)}</button>`;

/** Ce que `commun` dit de qui est choisi : ses scores, ses `mesures`, ce qu'il porte, son sac, ce qui le distingue ; `milieu` avant ce dernier. */
function affairesDe({ scores, porte, sac, distingue }: CommunDesMembres, mesures: string, mots: (typeof MOTS)['un'], milieu: string, d: DessinsDeLHote): string {
  const choses = (titre: string, siennes: CommunDesMembres['porte']): string => (siennes.length
    ? `<h3>${titre}</h3>${chosesLuesDeScene(siennes.map((x) => ({ dessin: typeof x.icone === 'string' ? x.icone : undefined, nom: x.nom, valeur: x.valeur, mal: x.mal, apercu: apercuDe(x.apercu) })), d)}` : '');
  return scoresDeScene(scores, Math.max(3, scores.length)) + mesures
    + choses(mots.porte, porte) + choses(mots.sac, sac) + milieu
    + (distingue.length ? `<h3>${mots.distingue}</h3>${chosesDeScene(distingue.map((x) => ({ dessin: x.icone, nom: x.nom, apercu: apercuDe(x.apercu) })), d)}` : '');
}

/** Le panneau du membre `m`. */
function panneauDuMembre(m: MarcheurEnScene, v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const tenu = m.roles.find((r) => r.tenu);
  const milieu = (tenu?.famille ? `<h3>${MOTS.enChemin}</h3>${ligneDeScene({ nom: tenu.libelle, precision: tenu.effet })}` : '')
    + (v.rang ? `<h3>${MOTS.bataille}</h3>${modesDeScene(v.rang.valeurs.map((x) => ({ nom: x.libelle, attrs: `${designe('bouton', x.id)} ${joue(x.jeu)}`, tenue: x.presse })))}` : '')
    + (v.rangDansLaBande ? ligneDeScene({ nom: v.rangDansLaBande.libelle, dit: v.rangDansLaBande.detail }) : '');
  const conge = v.renvoyer && m.renvoi.refus === null
    ? `<h3>Renvoyer ${esc(m.nom)} ?</h3>${ligneDeScene({ nom: 'Renvoyer', precision: 'Ce départ est sans retour.', attrs: joue(m.renvoi.jeu) })}${ligneDeScene({ nom: MOTS.garder, attrs: 'data-renvoyer' })}` : '';
  return panneauDeScene({
    titre: m.nom, rang: m.rang, sousTitre: [m.qui, m.rang && (m.qui ? MOTS[m.rang].toLowerCase() : MOTS[m.rang])].filter(Boolean).join(', ') || null, cle: `${m.id}/${v.route}/${v.renvoyer}`,
    corps: conge + (m.caractere ? `<p>${esc(m.caractere)}</p>` : '') + (v.route ? rolesDe(m.roles) : affairesDe(v.commun, blessuresDeScene(m.vie) + chargeDeScene(m.charge), MOTS.un, milieu, d)),
    pied: outilsDeScene(v.gestes) + (v.suite ? appelDeScene(v.suite) : ''),
  }, d);
}

/** Le panneau de la troupe `hommes` : ce qu'ils ont tous, puis chacun d'eux. */
const panneauDeLaTroupe = (hommes: Troupe, v: VueDeLaCompagnie, d: DessinsDeLHote): string => panneauDeScene({
  titre: nomDeTroupe(hommes), sousTitre: etatDeTroupe(hommes), cle: hommes[0].troupe!, pied: v.suite ? appelDeScene(v.suite) : '',
  corps: affairesDe(v.commun, blessuresDeScene(viesEnsemble(hommes)) + chargeDeTroupe(hommes), MOTS.tous, '', d) + `<h3>${MOTS.hommes}</h3>${hommes.map((m) => membreDeScene({ id: m.id, nom: m.nom, dits: m.etats, mesure: blessuresDeScene(m.vie) + chargeDeScene(m.charge), attrs: `data-membre-en-scene="${esc(m.id)}"` }, d)).join('')}`,
}, d);

/** Les troupes de `membres`, dans leur ordre ; aucune quand tous tiennent sur un rang. */
export function troupesDe(membres: Troupe): Troupe[] {
  if (membres.length <= SUR_UN_RANG) return [];
  return [...new Set(membres.flatMap((m) => m.troupe ?? []))].map((t) => membres.filter((m) => m.troupe === t));
}

export function compagnieDeScene(v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const troupes = troupesDe(v.membres);
  const meneurs = troupes.length ? v.membres.filter((m) => m.troupe === null) : v.membres;
  const troupe = troupes.find(([m]) => m.troupe === v.troupe);
  const choisi = v.membres.find((m) => m.id === v.choisi);
  const debout = rangDeCompagnons(meneurs.map((m) => membre(m, !troupe && m.id === v.choisi, d)).join(''), meneurs.length, 6);
  return pageDeScene({
    classe: 'gs-compagnie', titre: v.route ? MOTS.route : v.nom ?? MOTS.titre, sous: `<p>${v.faits.map(esc).join(' · ')}${v.lieutenants ? placesDeLieutenantDeScene(v.lieutenants, d) : ''}</p>${v.besoins ? modesDeLaBande(false) : ''}${bourseDeScene(v.bourse, d)}`, outils: v.outils, refus: v.refus, dit: v.dit,
    corps: (troupes.length ? `<div class="gs-bande"><div class="gs-troupes">${troupes.map((t) => troupeDebout(t, t === troupe || (!troupe && t.some((m) => m.id === v.choisi)), d)).join('')}</div>${debout}</div>` : debout)
      + (troupe ? panneauDeLaTroupe(troupe, v, d) : choisi ? panneauDuMembre(choisi, v, d) : ''),
  });
}

/** Le fond d'une fenêtre : le lieu seul, assombri. */
export const fondDeScene = (): string => '<div class="gs-chrome gs-fond"></div>';
