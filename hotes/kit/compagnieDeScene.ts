/**
 * LA COMPAGNIE EN SCÈNE (MyEdO/game#7827 ; MyEdO/game#7875) : ses membres debout devant leur lieu, un petit groupe sur un rang, une
 * bande plus nombreuse derrière son chef et ses lieutenants, chaque troupe sous son nom ; à droite celui que le joueur a choisi, ce
 * qu'il vaut et ce qu'il porte, ou ce qu'une troupe a en commun et ses hommes, ou, au départ d'un voyage (`route`), ce que le membre
 * fera en chemin. Les rôles se rangent par famille, une seule ouverte à la fois. Le fond (`fondDeScene`) est ce que toute fenêtre
 * garde derrière elle : le lieu, assombri. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { Choix } from '../../src/hote/elements';
import type { MarcheurEnScene, NominationsEnScene } from '../../src/hote/enScene';
import type { CommunDesMembres } from '../../src/hote/ficheEnScene';
import { enLettres } from './enLettres';
import { designe, joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene, bourseDeScene, chargeDeScene, familleDeScene, jaugeDeScene, ligneDeScene, mesureDeScene, modesDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene, pucesDeScene, scoresDeScene, vieDeScene,
  type OutilDeScene,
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
  /** Le joueur a demandé de renvoyer le membre choisi : reste à le confirmer. */
  renvoyer: boolean;
  /** Les places de lieutenant libres ; `ouvertes` : le joueur choisit qui en prendra une. */
  nominations: (NominationsEnScene & { ouvertes: boolean }) | null;
  /** Le groupe se prépare à la route : ses membres montrent leurs rôles, et non ce qu'ils portent. */
  route: boolean;
  /** Ce qui se dit du groupe sous son titre. */
  faits: readonly string[];
  bourse: Parameters<typeof bourseDeScene>[0];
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

/** Les gabarits de la compagnie et du fond d'une fenêtre. */
export const COMPAGNIE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même à la page de la compagnie. */
const MOTS = {
  titre: 'Votre compagnie', route: 'Qui fait quoi sur la route', changer: 'Lui donner un autre rôle', enChemin: 'Sur la route', bataille: 'Au départ d’une bataille', hommes: 'Un par un', garder: 'Garder', chef: 'Votre chef', lieutenant: 'Lieutenant', blesse: 'Blessé', nommer: 'Nommer un lieutenant', libre: 'Place libre', pasEncore: 'Pas encore', charge: 'Encombrement', tropCharge: 'Trop chargé',
  un: { porte: 'Sur soi', sac: 'Dans son sac', distingue: 'Talents et traits' }, tous: { porte: 'Chacun a sur soi', sac: 'Dans chaque sac', distingue: 'Tous ont' },
};
/** Au-delà, les hommes sans rang se rangent par troupe. */
const SUR_UN_RANG = 8;
/** Les familles de rôles, dans l'ordre où la page les range, et ce qu'elles disent d'elles. */
const FAMILLES = [['marche', 'Aider le groupe'], ['vivres', 'Trouver à manger'], ['exercice', 'S’entraîner']] as const;

/** Ce qui se lit sous le nom d'un membre : blessé, le rang qu'il tient, sinon son métier. */
const sousLeNom = ({ rang, vie, qui }: Pick<MarcheurEnScene, 'rang' | 'vie' | 'qui'>): string | null => (!rang ? qui : vie[0] < vie[1] ? MOTS.blesse : MOTS[rang]);
/** Un membre du groupe en pied, son nom, ce qu'il est, ses Blessures et ses États. */
export const compagnonDebout = ({ id, nom, qui, vie, etats, rang }: Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'vie' | 'etats' | 'rang'>, d: DessinsDeLHote): string =>
  `${piedDeScene(id, rang, d)}<b>${esc(nom)}</b>${sousLeNom({ rang, vie, qui }) ? `<span>${esc(sousLeNom({ rang, vie, qui })!)}</span>` : ''}${vieDeScene(vie)}${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}`;

const membre = (m: MarcheurEnScene, choisi: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" data-membre-en-scene="${esc(m.id)}" aria-pressed="${choisi}">${compagnonDebout(m, d)}${chargeDeScene(m.charge)}</button>`;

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

type Troupe = readonly MarcheurEnScene[];
const blesses = (hommes: Troupe): number => hommes.filter((m) => m.vie[0] < m.vie[1]).length;
const nomDeTroupe = ([premier]: Troupe): string => premier.qui ?? premier.nom;
const etatDeTroupe = (hommes: Troupe): string => {
  const n = blesses(hommes);
  return hommes.length > 1 ? `${enLettres(hommes.length, true)}, ${n ? `${enLettres(n)} blessé${n > 1 ? 's' : ''}` : 'tous prêts'}` : `Un seul, ${n ? 'blessé' : 'indemne'}`;
};

const estTropCharge = ({ charge: { porte, limite } }: MarcheurEnScene): boolean => porte > limite;
/** L'Encombrement des hommes d'une troupe ensemble, et combien d'entre eux débordent, chacun en bulle. */
function chargeDeTroupe(hommes: Troupe): string {
  const [porte, limite] = (['porte', 'limite'] as const).map((k) => hommes.reduce((n, m) => n + m.charge[k], 0));
  const trop = hommes.filter(estTropCharge);
  return mesureDeScene({
    nom: MOTS.charge, valeur: `${porte} / ${limite}`, barre: jaugeDeScene(porte, limite), passee: trop.length > 0,
    cout: trop.length ? `${enLettres(trop.length, true)} porte${trop.length > 1 ? 'nt' : ''} trop` : null, bulle: trop.map((m) => `${m.nom} ${m.charge.porte} / ${m.charge.limite} : ${m.charge.cout}`).join('\n'),
  });
}

/** Une troupe : ses hommes debout derrière son nom, leurs Blessures et leur Encombrement ensemble. */
const troupeDebout = (hommes: Troupe, tenue: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-troupe" style="--hommes:${hommes.length}" data-troupe-en-scene="${esc(hommes[0].troupe!)}" aria-pressed="${tenue}"><span class="gs-foule">${hommes.map((m) => piedDeScene(m.id, undefined, d)).join('')}</span><b>${esc(nomDeTroupe(hommes))}</b><small>${esc(etatDeTroupe(hommes))}</small>${
    vieDeScene([hommes.reduce((n, m) => n + Math.max(0, m.vie[0]), 0), hommes.reduce((n, m) => n + m.vie[1], 0)])}${chargeDeTroupe(hommes)}</button>`;

/** Ce que `commun` dit de qui est choisi : ses scores, sa `charge`, ce qu'il porte, son sac, ce qui le distingue ; `milieu` avant ce dernier. */
function affairesDe({ scores, porte, sac, distingue }: CommunDesMembres, charge: string, mots: (typeof MOTS)['un'], milieu: string): string {
  return scoresDeScene(scores, 3) + charge
    + (porte.length ? `<h3>${mots.porte}</h3>${porte.map((p) => ligneDeScene(p)).join('')}` : '')
    + (sac.length ? `<h3>${mots.sac}</h3><p>${esc(sac.join(', '))}</p>` : '') + milieu
    + (distingue.length ? `<h3>${mots.distingue}</h3>${pucesDeScene(distingue.map((nom) => ({ nom })))}` : '');
}

/** Le panneau du membre `m`. */
function panneauDuMembre(m: MarcheurEnScene, v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const tenu = m.roles.find((r) => r.tenu);
  const milieu = (tenu?.famille ? `<h3>${MOTS.enChemin}</h3>${ligneDeScene({ nom: tenu.libelle, precision: tenu.effet })}` : '')
    + (v.rang ? `<h3>${MOTS.bataille}</h3>${modesDeScene(v.rang.valeurs.map((x) => ({ nom: x.libelle, attrs: `${designe('bouton', x.id)} ${joue(x.jeu)}`, tenue: x.presse })))}` : '');
  const conge = v.renvoyer && m.renvoi.refus === null
    ? `<h3>Renvoyer ${esc(m.nom)} ?</h3>${ligneDeScene({ nom: 'Renvoyer', precision: 'Ce départ est sans retour.', attrs: joue(m.renvoi.jeu) })}${ligneDeScene({ nom: MOTS.garder, attrs: 'data-renvoyer' })}` : '';
  return panneauDeScene({
    titre: m.nom, rang: m.rang, sousTitre: [m.qui, m.rang && (m.qui ? MOTS[m.rang].toLowerCase() : MOTS[m.rang])].filter(Boolean).join(', ') || null, cle: `${m.id}/${v.route}/${v.renvoyer}`,
    corps: conge + (m.caractere ? `<p>${esc(m.caractere)}</p>` : '') + (v.route ? rolesDe(m.roles) : affairesDe(v.commun, chargeDeScene(m.charge), MOTS.un, milieu)),
    pied: outilsDeScene(v.gestes) + (v.suite ? appelDeScene(v.suite) : ''),
  }, d);
}

/** Le panneau de la troupe `hommes` : ce qu'ils ont tous, puis chacun d'eux. */
const panneauDeLaTroupe = (hommes: Troupe, v: VueDeLaCompagnie, d: DessinsDeLHote): string => panneauDeScene({
  titre: nomDeTroupe(hommes), sousTitre: etatDeTroupe(hommes), cle: hommes[0].troupe!, pied: v.suite ? appelDeScene(v.suite) : '',
  corps: affairesDe(v.commun, chargeDeTroupe(hommes), MOTS.tous, '') + `<h3>${MOTS.hommes}</h3>${hommes.map((m) => ligneDeScene({ nom: m.nom, marques: `${estTropCharge(m) ? `<em class="mal">${MOTS.tropCharge}</em>` : ''}<em>${m.vie.join('/')}</em>`, precision: [...m.etats, `${MOTS.charge} ${m.charge.porte} / ${m.charge.limite}`].join(', '), attrs: `data-membre-en-scene="${esc(m.id)}"` })).join('')}`,
}, d);

/** Une place de lieutenant libre, sur la silhouette du chef `chef`. */
const placeLibre = (chef: string, tenue: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon gs-libre" data-nommer aria-pressed="${tenue}">${piedDeScene(chef, undefined, d)}<b>${MOTS.nommer}</b><span>${MOTS.libre}</span></button>`;

/** Le panneau d'une place libre : qui peut la prendre, puis les autres sous leur raison. */
export function panneauDeLaPlace({ candidats }: NominationsEnScene, d: DessinsDeLHote): string {
  const raisons = new Map<string, Set<string>>();
  for (const { nom, refus } of candidats) {
    if (refus === null) continue;
    const raison = refus.startsWith(`${nom} `) ? refus[nom.length + 1].toUpperCase() + refus.slice(nom.length + 2) : refus;
    raisons.set(raison, (raisons.get(raison) ?? new Set()).add(nom));
  }
  return panneauDeScene({
    titre: MOTS.nommer, sousTitre: MOTS.libre, cle: 'nommer',
    corps: candidats.flatMap((c) => (c.refus === null ? [ligneDeScene({ nom: c.nom, attrs: joue(c.jeu) })] : [])).join('')
      + (raisons.size ? `<h3>${MOTS.pasEncore}</h3>${[...raisons].map(([raison, noms]) => ligneDeScene({ nom: [...noms].join(', '), fermee: raison })).join('')}` : ''),
  }, d);
}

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
  const aNommer = v.nominations?.ouvertes ? v.nominations : null;
  const libres = v.nominations ? Math.min(v.nominations.libres, troupes.length ? Infinity : Math.max(0, SUR_UN_RANG - meneurs.length)) : 0;
  const debout = rangDeCompagnons(meneurs.map((m) => membre(m, !troupe && !aNommer && m.id === v.choisi, d)).join('') + Array.from({ length: libres }, (_, i) => placeLibre(meneurs[0]?.id ?? '', !!aNommer && i === 0, d)).join(''), meneurs.length + libres, 6);
  return pageDeScene({
    classe: 'gs-compagnie', titre: v.route ? MOTS.route : v.nom ?? MOTS.titre, sous: `<p>${v.faits.map(esc).join(' · ')}</p>${bourseDeScene(v.bourse, d)}`, outils: v.outils, refus: v.refus, dit: v.dit,
    corps: (troupes.length ? `<div class="gs-bande"><div class="gs-troupes">${troupes.map((t) => troupeDebout(t, !aNommer && (t === troupe || (!troupe && t.some((m) => m.id === v.choisi))), d)).join('')}</div>${debout}</div>` : debout)
      + (aNommer ? panneauDeLaPlace(aNommer, d) : troupe ? panneauDeLaTroupe(troupe, v, d) : choisi ? panneauDuMembre(choisi, v, d) : ''),
  });
}

/** Le fond d'une fenêtre : le lieu seul, assombri. */
export const fondDeScene = (): string => '<div class="gs-chrome gs-fond"></div>';
