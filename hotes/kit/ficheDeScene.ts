/**
 * LA FICHE D'UN MEMBRE EN SCÈNE (MyEdO/game#7875) : toute la bande en tête, lui en pied avec ses Blessures et ses chiffres, sa page
 * sous ses onglets, et à droite la chose pressée, ce qu'en dit le livre et ses gestes ; le dossier d'un de ses biens se range aux
 * mêmes places. Elle lit les zones de la fiche (`zonesDeLaFiche`) et ce que la scène y ajoute (`ficheEnScene`). Chaînes HTML que
 * dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { ZonesDeLaFiche } from '../../src/hote/fiche';
import type { FicheEnScene } from '../../src/hote/ficheEnScene';
import type { Bouton, Choix, Element, Entite, Formulaire, Icone, Jauge, Portrait, Puce, Saisie } from '../../src/hote/elements';
import { COMMANDES } from './commandes';
import { designe, elementDe, gesteDeLaPuce, joue, presse, saisie, saisieALaPlace, type DessinsDeLHote } from './elements';
import { issuesDeLaCourse, type Course } from './epreuve';
import { esc } from './kit';
import { prose, type LecteurDeTable } from './pages';
import {
  appelDeScene, bourseDeScene, chargeDeScene, familleDeScene, insigneDeScene, jaugeDeScene, ligneDeScene, mesureDeScene, modesDeScene, ongletsDeScene, outilsDeScene, pageDeScene, panneauDeScene, peinture, piedDeScene, pucesDeScene,
  rondDeScene, scoresDeScene, tuileDeScene, vieDeScene, type GesteDeScene, type PuceDeScene, type ScoreDeScene,
} from './piecesDeScene';

/** Les onglets de la fiche, dans leur ordre. */
const ONGLETS = { combat: 'Combat', possessions: 'Possessions', sorts: 'Sorts', progression: 'Progression' } as const;
export type OngletDeFiche = keyof typeof ONGLETS;

export interface VueDeLaFiche {
  zones: ZonesDeLaFiche;
  scene: FicheEnScene;
  /** L'onglet montré ; à qui ne l'a pas, le premier. */
  onglet: OngletDeFiche;
  /** La chose ouverte à droite (`FicheOuverte.objet`). */
  objet?: string;
  /** Le joueur l'a pressée : au téléphone, une chose ouverte d'office reste repliée. */
  pressee: boolean;
  /** Le geste à choix que le joueur a déroulé, vide sans lui. */
  deroule: string;
  refus: string | null;
}

/** Ce que le kit écrit lui-même à la fiche. */
const MOTS = {
  blessures: 'Blessures', sur: 'sur', px: 'PX', aDepenser: 'PX à dépenser', qualites: 'Talents et traits', moment: 'En ce moment', rapides: 'Sous la main en bataille',
  libre: 'Libre', armure: 'Armure portée', biens: 'Ses biens', vide: 'Rien', sorts: 'Sorts', caracs: 'Caractéristiques', competences: 'Compétences', talents: 'Talents', traits: 'Traits',
  notes: 'Notes', test: 'Au Test', garder: 'Garder', ferme: 'Impossible pour le moment', fermer: 'Fermer',
};
/** Le score à partir duquel une Compétence se lit en vert. */
const BON_SCORE = 70;
/** Le geste d'une chose que le grand bouton joue : le premier de ceux-ci qui s'offre. */
const PRINCIPAUX = ['geste-offert', 'utiliser', 'porter', 'main', 'augmenter', 'apprendre', 'niveau', 'devenir', 'composant', 'nourrir', 'designer'];
/** La touche de chaque geste d'une chose, hors du grand bouton. */
const TOUCHES: Readonly<Record<string, string>> = { donner: 'D', poser: 'E', utiliser: 'U', augmenter: 'U', apprendre: 'U', porter: 'M', main: 'M', renvoi: 'L', 'poser-le-butin': 'T' };
const TOUCHE_DU_PLAN = 'S';

const puces = (els: readonly Element[]): Puce[] => els.filter((e): e is Puce => e.type === 'puce');
const boutons = (els: readonly Element[]): Bouton[] => els.filter((e): e is Bouton => e.type === 'bouton');
const entites = (els: readonly Element[]): Entite[] => els.filter((e): e is Entite => e.type === 'entite');
const h3 = (titre: string): string => `<h3>${esc(titre)}</h3>`;

const gesteDe = (b: Bouton, touche?: string): GesteDeScene =>
  ({ nom: b.libelle, touche, designe: `${designe('bouton', b.id, null, b.refus === null ? b.detail : null)}${b.presse ? ' aria-pressed="true"' : ''}`, attrs: joue(b.jeu), fermee: b.refus });
const puceDe = (p: Puce): PuceDeScene => ({ nom: p.libelle, valeur: p.valeur, tenue: p.ton === 'reussite', mal: p.ton === 'alerte' || p.ton === 'echec', pale: p.ton === 'ferme', ...(p.jeu ? { attrs: gesteDeLaPuce(p) } : {}) });
const ligneDuBouton = (b: Bouton, marques?: string): string => ligneDeScene({ nom: b.libelle, marques, precision: b.detail, tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus });

/** Une mesure et sa barre : les Blessures à leurs couleurs, une charge dépassée à celle de ce qui dessert. */
const mesure = (nom: string, courant: number, max: number, texte = `${courant} ${MOTS.sur} ${max}`, attrs?: string): string =>
  mesureDeScene({ nom, valeur: texte, attrs, passee: attrs === undefined && courant > max, barre: attrs === undefined ? jaugeDeScene(courant, max) : vieDeScene([courant, max]) });

/** L'écart d'une poursuite : qui l'on chasse ou fuit, sa mesure, et ce qui la finit à chaque bout. */
const distanceDeLaCourse = (c: Course): string =>
  mesureDeScene({ nom: `${c.course.role} : ${c.course.nom}`, valeur: `${c.courant} ${MOTS.sur} ${c.max}`, barre: jaugeDeScene(c.courant, c.max), cout: issuesDeLaCourse(c).join(' · ') });

/** Une saisie à écrire, à sa place ; les autres sont celles du kit. */
export function saisieDeScene(s: Saisie): string {
  if (s.type === 'saisieObjet') return saisieALaPlace(s, s.champs.map(saisieDeScene).join(''));
  if (s.type === 'fixe' || s.type === 'saisieChoix') return saisie(s);
  const nombre = s.type === 'saisieNombre';
  return saisieALaPlace(s, `<label><span>${esc(s.libelle)}</span>${s.type === 'saisieMultiligne' ? `<textarea rows="3">${esc(s.valeur)}</textarea>`
    : `<input type="${nombre ? 'number' : 'text'}"${nombre ? ` min="${s.min}" max="${s.max}" step="${s.pas}"` : ''} value="${esc(String(s.valeur))}">`}</label>`);
}
const formulaire = (f: Formulaire): string => `<form class="gs-formulaire" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.map(saisieDeScene).join('')}${
  f.refus === null ? `<button type="button" class="gs-outil" data-a="formulaire">${esc(f.libelle)}</button>` : ligneDeScene({ nom: f.libelle, fermee: f.refus })}</form>`;

/** Les éléments `els` à la suite, chacun à sa pièce : les puces de rang ensemble, un choix en segments, ou en lignes quand une valeur se refuse, une liste repliée sous son nom. */
export function aLaSuite(els: readonly Element[], table?: LecteurDeTable): string {
  const rendus: string[] = [];
  let file: Puce[] = [];
  const vider = () => { rendus.push(pucesDeScene(file.map(puceDe))); file = []; };
  for (const e of els) {
    if (e.type === 'puce') { file.push(e); continue; }
    vider();
    if (e.type === 'ligne') rendus.push(e.id.startsWith('groupe/') ? h3(e.texte) : prose([e.texte], e.id, { table }));
    else if (e.type === 'jauge') rendus.push(e.course ? distanceDeLaCourse({ ...e, course: e.course }) : mesure(e.libelle, e.courant, e.max, e.texte));
    else if (e.type === 'bouton') rendus.push(ligneDuBouton(e));
    else if (e.type === 'choix' && e.valeurs.some((v) => v.refus !== null)) rendus.push(h3(e.libelle) + e.valeurs.map((v) => ligneDuBouton(v)).join(''));
    else if (e.type === 'choix') rendus.push(h3(e.libelle) + modesDeScene(e.valeurs.map((v) => ({ nom: v.libelle, attrs: `${designe('bouton', v.id)} ${joue(v.jeu)}`, tenue: v.presse }))));
    else if (e.type === 'liste') rendus.push(familleDeScene({ groupe: 'choix', nom: e.libelle, combien: e.valeurs.filter((v) => v.refus === null).length, precision: e.refus, lignes: e.valeurs.map((v) => ligneDuBouton(v)).join(''), ouverte: false }));
    else if (e.type === 'entite') rendus.push(h3(e.nom) + aLaSuite(e.elements, table));
    else if (e.type === 'formulaire') rendus.push(formulaire(e));
  }
  vider();
  return rendus.join('');
}

/** Un nom, ce qui le précise et son chiffre, sur une ligne serrée ; `bon` : en vert. */
interface EntreeDeListe { nom: string; mot?: string; valeur: string; bon: boolean; attrs: string; tenue: boolean }
/** Des entrées sur trois colonnes, deux au doigt, lues de haut en bas. */
const liste = (entrees: readonly EntreeDeListe[]): string => (entrees.length ? `<div class="gs-entrees" style="--rangs:${Math.ceil(entrees.length / 3)};--rangs-au-doigt:${Math.ceil(entrees.length / 2)}">${entrees.map((e) =>
  `<button type="button" class="${e.bon ? 'bon' : ''}" aria-pressed="${e.tenue}" ${e.attrs}><span>${esc(e.nom)}</span>${e.mot ? `<i>${esc(e.mot)}</i>` : ''}<b>${esc(e.valeur)}</b></button>`).join('')}</div>` : '');
const tuiles = (toutes: readonly string[]): string => (toutes.length ? `<div class="gs-tuiles">${toutes.join('')}</div>` : '');
/** Une chose à plusieurs gestes, sur une rangée : son nom, ses puces, ses outils. */
const rangee = (e: Entite): string => `<div class="gs-rangee"><b>${esc(e.nom)}</b>${pucesDeScene(puces(e.elements).map(puceDe))}${outilsDeScene(boutons(e.elements).map((b) => gesteDe(b)))}</div>`;

/** Ce qu'il a, puis ce qu'il peut apprendre (`groupe/offerts`). */
function acquisEtOfferts(els: readonly Element[]): [acquis: Puce[], offerts: Puce[]] {
  const k = els.findIndex((e) => e.id === 'groupe/offerts');
  return k < 0 ? [puces(els), []] : [puces(els.slice(0, k)), puces(els.slice(k))];
}
/** Le geste qui achète `p` au bout de sa ligne, et son prix au détail. */
const achatDe = (p: Puce): Bouton | undefined => elementDe(p.page?.elements ?? [], 'bouton', 'acheter');

/** Une page de la fiche : ce qui se tient en tête, puis son corps qui défile */
interface Page { tete: string; corps: string }
type Lue = Pick<VueDeLaFiche, 'zones' | 'scene' | 'objet' | 'deroule'> & { porteur: Entite; section: (id: string) => readonly Element[]; page: (id: string) => readonly Element[]; ouvrir: (objet: string) => string };

/** Une pièce d'armure ou une cape se montre à la page `possessions`. */
const enArmure = (possessions: readonly Element[]): boolean =>
  entites(elementDe(possessions, 'entite', 'armure')?.elements ?? []).some((l) => puces(l.elements).some((p) => p.id !== 'pa' && p.valeur !== null));

function enCombat({ zones, scene, objet, porteur, section, page, ouvrir }: Lue): Page {
  const armes = entites(page('attaques')).map((a) => {
    const chiffre = (id: string, avant = ''): ScoreDeScene[] => puces(a.elements).filter((p) => p.id === id).map((p) => ({ valeur: `${avant}${p.valeur}`, nom: p.libelle }));
    return tuileDeScene({
      nom: a.nom, precision: puces(a.elements).filter((p) => /^(qualite\/|conditionnels$)/.test(p.id)).map((p) => p.libelle).join(', '),
      scores: [...chiffre('test'), ...chiffre('degats/total', '+'), ...chiffre('portee'), ...chiffre('allonge')],
      attrs: ouvrir(a.id), tenue: objet === a.id || !!objet?.startsWith(`${a.id}/`),
    });
  });
  const [competences] = acquisEtOfferts(section('competences'));
  const dits = [...scene.dits.armes, ...(enArmure(page('possessions')) ? scene.dits.armure : [])];
  const qualites = [...acquisEtOfferts(section('talents'))[0], ...acquisEtOfferts(section('traits'))[0].filter((p) => !dits.includes(p.id)), ...puces(section('mutations'))];
  const seules = qualites.filter((p, i) => qualites.findIndex((q) => q.libelle === p.libelle) === i);
  const moment = puces(porteur.elements).filter((p) => /^(etat|sequelle|maladie|garde|aventure|marque|jauge|effet)\//.test(p.id));
  const partie = (titre: string, dedans: string) => (dedans ? `<section>${h3(titre)}${dedans}</section>` : '');
  return {
    tete: tuiles(armes),
    corps: liste(competences.map((p) => ({ nom: p.libelle, mot: puces(p.page?.elements ?? [])[0]?.libelle, valeur: p.valeur ?? '', bon: Number(p.valeur) >= BON_SCORE, attrs: gesteDeLaPuce(p), tenue: p.ton === 'reussite' })))
      + partie(MOTS.moment, pucesDeScene(moment.map(puceDe)))
      + partie(MOTS.qualites, pucesDeScene(seules.map((p) => ({ ...puceDe(p), ...(p.id.startsWith('trait/') ? { valeur: null } : {}) }))))
      + partie(MOTS.rapides, pucesDeScene(zones['fiche.rapides'].map((b, k) => ({ nom: b.icone ? b.libelle : MOTS.libre, touche: String(k + 1), pale: !b.icone, tenue: b.presse, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}` })))),
  };
}

/** Une possession, une Faveur, un Contact : son nom, puis ce que sa page en dit. */
const tuileDuBouton = (b: Bouton): string => tuileDeScene({
  nom: b.page?.nom ?? b.libelle, precision: (b.page?.elements ?? []).flatMap((e) => (e.type === 'puce' ? [[e.libelle, e.valeur].filter(Boolean).join(' ')] : e.type === 'jauge' ? [`${e.libelle} ${e.texte}`] : [])).join(' · '),
  attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}`, tenue: b.presse,
});

/** Ce qui vide un sac de son butin : son outil et, une fois pressé, ce qu'il pose et sa valeur, à confirmer. */
function poseDuButin(butin: Choix, ouverte: boolean): string {
  return outilsDeScene([{ nom: butin.libelle, touche: TOUCHES[butin.id], attrs: presse(butin, ouverte) }])
    + (ouverte ? `<div class="gs-a-confirmer">${butin.valeurs.map((v) => ligneDuBouton(v)).join('')}${ligneDeScene({ nom: MOTS.garder, attrs: presse(butin, true) })}</div>` : '');
}

/** La dette du porteur, ce qu'il doit, à qui, et le prochain intérêt ; rien sans elle. MyEdO/game#8004 */
function detteDuPorteur(porteur: Entite): string {
  const pret = elementDe(porteur.elements, 'puce', 'pret');
  return pret ? `${h3(pret.libelle)}<p>${esc([pret.valeur, ...(pret.apercu?.lignes ?? []).map((l) => `${l.nom} : ${l.valeur}`)].join(' · '))}</p>` : '';
}

function auSac({ porteur, scene, section, page, deroule }: Lue, d: DessinsDeLHote): Page {
  const butin = elementDe(page('possessions'), 'liste', 'poser-le-butin'), parts = entites(page('possessions'));
  const groupe = (e: Entite): string => {
    if (e.id === 'armure') {
      if (!enArmure(parts)) return '';
      return h3(e.nom) + `<div class="gs-tuiles gs-armure">${entites(e.elements).map((l) => {
        const pa = elementDe(l.elements, 'puce', 'pa');
        return `<div class="gs-rangee"><b>${esc(l.nom)}</b>${pa ? `<em>${esc(`${pa.libelle} ${pa.valeur}`)}</em>` : ''}${pucesDeScene(puces(l.elements).filter((p) => p !== pa)
          .map((p) => ({ nom: p.valeur ?? p.libelle, pale: p.valeur === null, tenue: p.ton === 'reussite', attrs: gesteDeLaPuce(p) })))}</div>`;
      }).join('')}</div>`;
    }
    if (e.id === 'panoplies') return h3(e.nom) + entites(e.elements).map(rangee).join('') + outilsDeScene(boutons(e.elements).map((b) => gesteDe(b)));
    return h3(e.nom) + (butin && e.id === 'vrac' ? poseDuButin(butin, deroule === butin.id) : '') + (tuiles(boutons(e.elements).map(tuileDuBouton)) || `<p>${MOTS.vide}</p>`);
  };
  const rang = (e: Entite) => ['porte', 'vrac'].indexOf(e.id) >>> 0;
  const biens = entites(section('possessions')), mentions = puces(section('possessions'));
  return {
    tete: scene.charge && scene.bourse ? `<div class="gs-avoirs">${bourseDeScene({ argent: scene.bourse }, d)}${chargeDeScene(scene.charge)}</div>` : '',
    corps: detteDuPorteur(porteur) + [...parts].sort((a, b) => rang(a) - rang(b)).map(groupe).join('') + (biens.length ? h3(MOTS.biens) + biens.map(rangee).join('') : '')
      + mentions.map((m) => `${h3(m.libelle)}<p>${esc(m.valeur ?? '')}</p>`).join(''),
  };
}

/** Une tuile par puce, à son prix quand elle s'apprend. */
const tuilesDesPuces = (toutes: readonly Puce[]): string => tuiles(toutes.map((p) => {
  const achat = achatDe(p);
  return tuileDeScene({ nom: p.libelle, precision: [p.valeur, p.detail, achat?.refus].filter(Boolean).join(' · '), scores: achat?.detail ? [{ valeur: achat.detail, nom: achat.libelle }] : [], attrs: gesteDeLaPuce(p), tenue: p.ton === 'reussite', pale: !!achat?.refus });
}));

function auxSorts({ section }: Lue): Page {
  const partie = (titre: string, els: readonly Element[]): string => {
    if (!els.length) return '';
    const groupes: { titre: string; puces: Puce[] }[] = [{ titre, puces: [] }];
    for (const e of els) {
      if (e.type === 'ligne' && e.id.startsWith('groupe/')) groupes.push({ titre: e.texte, puces: [] });
      else if (e.type === 'puce') groupes[groupes.length - 1].puces.push(e);
    }
    return groupes.filter((g) => g.puces.length).map((g) => h3(g.titre) + tuilesDesPuces(g.puces)).join('');
  };
  return { tete: '', corps: partie(MOTS.sorts, section('sorts')) + partie('Foi et prières', section('prieres')) };
}

function enProgression({ zones, scene, objet, porteur, section, ouvrir }: Lue, d: DessinsDeLHote): Page {
  const parcours = section('parcours'), desc = elementDe(section('desc'), 'ligne', 'desc');
  const etre = puces(porteur.elements).filter((p) => ['espece', 'carriere', 'conscience'].includes(p.id));
  const carriere = etre.some((p) => p.id === 'carriere') ? elementDe(parcours, 'entite', 'carriere') : undefined;
  const passage = carriere && elementDe(carriere.elements, 'entite', 'passage');
  const niveau = carriere && elementDe(carriere.elements, 'ligne', 'niveau');
  const px = elementDe(porteur.elements, 'puce', 'experience');
  const office = carriere && elementDe(carriere.elements, 'bouton', 'plan-d-office');
  const achetable = (p: Puce): EntreeDeListe[] => {
    const achat = achatDe(p);
    return achat ? [{ nom: p.libelle, mot: p.valeur ?? undefined, valeur: achat.detail ?? '', bon: achat.refus === null, attrs: gesteDeLaPuce(p), tenue: p.ton === 'reussite' }] : [];
  };
  const achats: [string, EntreeDeListe[]][] = [
    [MOTS.caracs, scene.caracs.map((c) => ({ nom: c.nom, mot: String(c.valeur), valeur: c.px === null ? '' : `${c.px} ${MOTS.px}`, bon: c.refus === null, attrs: ouvrir(`carac/${c.cle}`), tenue: objet === `carac/${c.cle}` }))],
    ...([['competences', MOTS.competences], ['talents', MOTS.talents], ['traits', MOTS.traits]] as const).map(([id, titre]): [string, EntreeDeListe[]] => [titre, puces(section(id)).flatMap(achetable)]),
  ];
  const partage = porteur.elements.filter((e) => ['proprietaire', 'proprietaire/px', 'donner-des-px'].includes(e.id));
  return {
    tete: carriere || etre.length ? `<div class="gs-carriere">${niveau ? `<p>${esc(niveau.texte)}</p>` : ''}${passage ? `${h3(passage.nom)}${scoresDeScene([...(px ? [{ valeur: px.valeur ?? '0', nom: MOTS.px }] : []), ...puces(passage.elements).map((c) => ({ valeur: c.valeur ?? '', nom: c.libelle }))], 1 + passage.elements.length)}` : ''}
      <div>${pucesDeScene(etre.map(puceDe))}${office ? outilsDeScene([gesteDe(office)]) : ''}</div></div>` : px ? `<p>${esc(px.valeur ?? '0')} ${MOTS.aDepenser}</p>` : '',
    corps: (desc ? prose([desc.texte], 'description', { table: d.table }) : '') + achats.map(([titre, entrees]) => (entrees.length ? h3(titre) + liste(entrees) : '')).join('')
      + aLaSuite(partage) + aLaSuite(parcours.filter((e) => e.id !== 'carriere'))
      + ['caractere', 'enfants', 'notes'].map((id) => { const s = elementDe(zones['fiche.sections'], 'entite', `section/${id}`); return s ? aLaSuite([s]) : ''; }).join('') + aLaSuite(zones['fiche.source']),
  };
}

const PAGES: Record<OngletDeFiche, (l: Lue, d: DessinsDeLHote) => Page> = { combat: enCombat, possessions: auSac, sorts: auxSorts, progression: enProgression };

/** La chose que l'onglet `onglet` ouvre de lui-même : sa première arme, sa première possession, son premier sort, sa carrière. */
function premiereChose(z: ZonesDeLaFiche, onglet: OngletDeFiche): string | undefined {
  const section = (id: string) => elementDe(z['fiche.sections'], 'entite', `section/${id}`);
  if (onglet === 'combat') return section('attaques')?.elements[0]?.id ?? puces(section('competences')?.elements ?? [])[0]?.id;
  if (onglet === 'possessions') {
    const [premiere] = ['porte', 'vrac'].flatMap((id) => boutons(elementDe(section('possessions')?.page?.elements ?? [], 'entite', id)?.elements ?? []));
    return premiere?.id.slice('possession/'.length);
  }
  if (onglet === 'sorts') return [...section('sorts')?.elements ?? [], ...section('prieres')?.elements ?? []].find((e) => e.type === 'puce')?.id;
  return section('parcours') && elementDe(z['fiche.porteur'][0]?.elements ?? [], 'puce', 'carriere')?.id;
}

/** La chose que la fiche ouvre à droite quand le joueur n'en a pressé aucune : la première de l'onglet `onglet`, sinon, hors de la page
 *  d'une carrière, celle du combat. */
export const choseDOffice = (z: ZonesDeLaFiche, onglet: OngletDeFiche): string | undefined =>
  premiereChose(z, onglet) ?? (onglet === 'progression' && elementDe(z['fiche.sections'], 'entite', 'section/parcours') ? undefined : premiereChose(z, 'combat'));

/** Au bout de la ligne qui donne à un membre de la bande `bande`, ce qu'il porte sur sa limite. */
function chargeDuReceveur({ jeu }: Bouton, bande: FicheEnScene['bande']): string {
  const appel = 'suite' in jeu ? jeu.suite[0] : jeu;
  const membre = 'args' in appel ? bande.find((m) => appel.args[1] === m.id) : undefined;
  return membre ? `<em${membre.charge.porte > membre.charge.limite ? ' class="mal"' : ''}>${membre.charge.porte} / ${membre.charge.limite}</em>` : '';
}

/** Les gestes `gestes` d'une chose : le `principal` en grand bouton, les ouverts en outils, celui qui a un choix l'ouvrant en tête du
 *  corps ; les fermés au corps, sous la raison qu'ils partagent. */
function gestesDeLaChose(gestes: readonly (Bouton | Choix)[], principal: Bouton | undefined, touchePrincipale: string, deroule: string, bande: FicheEnScene['bande'] = []): { enTete: string; fermes: string; pied: string } {
  const prises = new Set([touchePrincipale]);
  const touche = (id: string): string | undefined => {
    const t = TOUCHES[id];
    if (t === undefined || prises.has(t)) return undefined;
    prises.add(t);
    return t;
  };
  const ouverts = gestes.filter((g) => g !== principal && g.refus === null && (g.type === 'bouton' || g.valeurs.length));
  const choisi = ouverts.find((g): g is Choix => g.type !== 'bouton' && g.id === deroule);
  const raisons = new Map<string, string[]>();
  for (const g of gestes) if (g !== principal && g.refus !== null) raisons.set(g.refus, [...raisons.get(g.refus) ?? [], g.libelle]);
  return {
    enTete: choisi ? h3(choisi.libelle) + choisi.valeurs.map((v) => ligneDuBouton(v, choisi.id === 'donner' ? chargeDuReceveur(v, bande) : undefined)).join('') : '',
    fermes: raisons.size ? h3(MOTS.ferme) + [...raisons].map(([raison, noms]) => ligneDeScene({ nom: noms.join(', '), precision: raison })).join('') : '',
    pied: outilsDeScene(ouverts.map((g) => (g.type === 'bouton' ? gesteDe(g, touche(g.id)) : { nom: g.libelle, touche: touche(g.id), attrs: presse(g, g === choisi) })))
      + (principal ? appelDeScene(gesteDe(principal, touchePrincipale)) : ''),
  };
}

/** Des faits, un par rangée, ou côte à côte quand ce ne sont que des nombres. */
const faits = (toutes: readonly Puce[]): string => (toutes.length > 1 && toutes.every((p) => /^[+−-]?\d+$/.test(p.valeur ?? ''))
  ? scoresDeScene(toutes.map((p) => ({ valeur: p.valeur!, nom: p.libelle })), Math.min(4, toutes.length))
  : toutes.length ? `<dl class="gs-faits">${toutes.map((p) => `<div><dt>${esc(p.libelle)}</dt><dd>${esc(p.valeur ?? '')}</dd></div>`).join('')}</dl>` : '');

/** Le panneau de la chose `v` : ce qu'elle est, ce qu'en dit le livre, le calcul de son Test, ses gestes ; `plan` : celui de l'onglet Progression. */
function chose(v: Entite, { scene, objet, deroule, onglet }: Omit<VueDeLaFiche, 'refus'>, plan: Bouton | undefined, cle: string, d: DessinsDeLHote): string {
  const page = v.page?.elements ?? [];
  const lignes = page.filter((e) => e.type === 'ligne');
  const sous = elementDe(page, 'ligne', 'sous')?.texte, texte = elementDe(page, 'ligne', 'texte')?.texte, source = elementDe(page, 'ligne', 'source')?.texte;
  const desFaits = puces(page).filter((p) => p.id.startsWith('fait/'));
  const gestes = v.elements.filter((e): e is Bouton | Choix => e.type === 'bouton' || e.type === 'liste');
  const offert = PRINCIPAUX.flatMap((id) => gestes.find((g): g is Bouton => g.type === 'bouton' && g.id === id && g.refus === null && !g.presse && !(id === 'porter' && v.ton === 'reussite')) ?? [])[0];
  const principal = onglet === 'progression' && plan ? plan : offert ?? (plan?.refus === null ? plan : undefined);
  const combien = elementDe(v.elements, 'choix', 'combien');
  const { enTete, fermes, pied } = gestesDeLaChose(gestes, principal, principal === plan ? TOUCHE_DU_PLAN : 'Entrée', deroule, scene.bande);
  const corps = [
    combien ? aLaSuite([combien]) : '',
    enTete,
    scene.test.length ? h3(MOTS.test) + scoresDeScene(scene.test, scene.test.length) : '',
    ...[...(texte ? [{ nom: null, texte }] : []), ...scene.textes].map((x) => prose([x.nom === null || x.texte.replace(/^\*+/, '').startsWith(x.nom) ? x.texte : `**${x.nom}.** ${x.texte}`], 'texte du livre', { table: d.table })),
    faits(desFaits),
    aLaSuite(lignes.filter((l) => !['sous', 'texte', 'source'].includes(l.id))),
    aLaSuite(page.filter((e) => e.type !== 'ligne' && e.type !== 'icone' && !desFaits.includes(e as Puce))),
    aLaSuite(v.elements.filter((e) => e.type !== 'bouton' && e.type !== 'liste' && e !== combien)),
    fermes,
    source ? `<p class="gs-source">${esc(source)}</p>` : '',
  ].join('');
  return panneauDeScene({ titre: v.nom, sousTitre: sous, corps, pied, cle: `${cle}/${objet}/${deroule}` }, d);
}

/** Les places de la fiche : lui en pied, ses mesures, ses onglets, la page ouverte, à droite le panneau, que `replier` ferme au téléphone (`null` : ouvert d'office, il y reste replié ; vide : toujours là), et `appel` dessous. */
interface Places { pied: string; mesures: string; onglets: string; page: Page; panneau: string; replier: string | null; appel: string; cle: string }
const auxPlaces = ({ pied, mesures, onglets, page, panneau, replier, appel, cle }: Places): string =>
  `${onglets}<div class="gs-lecture" data-cle="${esc(cle)}"><div class="gs-lui">${pied}<div class="gs-mesures">${mesures}</div></div><div class="gs-en-tete">${page.tete}</div><div class="gs-page" data-cle="${esc(cle)}">${page.corps}</div></div><div class="gs-a-droite${replier === null ? ' d-office' : ''}">${replier ? `<button type="button" class="gs-replier" aria-label="${MOTS.fermer}" ${replier}>×</button>` : ''}${panneau}${appel}</div>`;

/** Le dossier du bien `bien` (`dossier/<uid>`) aux places de la fiche : ses volets en onglets, son profil et ses jauges sous son dessin. */
function dossierDeScene(bien: Entite, deroule: string, d: DessinsDeLHote): string {
  const partie = (id: string) => elementDe(bien.elements, 'entite', id);
  const infos = partie('identite')?.elements ?? [], contenu = partie('contenu');
  const jauges = infos.filter((e): e is Jauge => e.type === 'jauge');
  const porteur = infos.find((e): e is Portrait => e.type === 'portrait')?.combattant, dessin = infos.find((e): e is Icone => e.type === 'icone');
  const retour = elementDe(bien.elements, 'bouton', 'retour');
  const gestes = partie('gestes')?.elements ?? [];
  const { enTete, fermes, pied } = gestesDeLaChose(gestes.filter((e): e is Bouton | Choix => e.type === 'bouton' || e.type === 'liste'), retour, 'Entrée', deroule);
  const modele = elementDe(infos, 'puce', 'modele')?.valeur;
  const cle = `${bien.id}/${contenu?.id}/${contenu?.nom}`;
  return auxPlaces({
    cle, replier: '', appel: '',
    pied: porteur ? piedDeScene(porteur, undefined, d) : `<span class="gs-pied gs-dessin">${dessin ? peinture(dessin.icone, d) : ''}</span>`,
    mesures: jauges.map((j) => (j.id === 'blessures' ? mesureDeScene({ nom: j.libelle, valeur: j.texte, barre: vieDeScene([j.courant, j.max]) }) : mesure(j.libelle, j.courant, j.max, j.texte))).join('')
      + scoresDeScene(puces(partie('profil')?.elements ?? []).map((p) => ({ valeur: p.valeur ?? '–', nom: p.libelle })), 7),
    onglets: ongletsDeScene(boutons(partie('volets')?.elements ?? []).map((b) => ({ nom: b.libelle, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}`, tenue: b.presse }))),
    page: { tete: '', corps: aLaSuite(contenu?.elements ?? [], d.table) },
    panneau: panneauDeScene({
      titre: bien.nom, sousTitre: [modele === bien.nom ? null : modele, elementDe(infos, 'puce', 'nature')?.libelle].filter(Boolean).join(' · '), cle: `${cle}/${deroule}`, pied,
      corps: enTete + faits(puces(infos).filter((p) => !['modele', 'nature'].includes(p.id)).map((p) => (p.valeur === null ? { ...p, libelle: '', valeur: p.libelle } : p))) + aLaSuite([...infos.filter((e) => e.type === 'ligne'), ...gestes.filter((e) => e.type === 'formulaire')]) + fermes,
    }, d),
  });
}

/** Le corps de la fiche du porteur de `v`, sous la tête de sa page ; à droite la chose ouverte, `appel` (HTML) à son pied. */
export function corpsDeLaFiche(v: Omit<VueDeLaFiche, 'refus'>, d: DessinsDeLHote, appel = ''): string {
  const { zones, scene } = v;
  const [porteur] = zones['fiche.porteur'];
  const ouvrir = (objet: string) => joue({ fiche: { porteur: porteur.id, objet } });
  const sections = zones['fiche.sections'];
  const lue: Lue = {
    zones, scene, objet: v.objet, deroule: v.deroule, porteur, ouvrir,
    section: (id) => elementDe(sections, 'entite', `section/${id}`)?.elements ?? [],
    page: (id) => elementDe(sections, 'entite', `section/${id}`)?.page?.elements ?? [],
  };
  const pages = (Object.keys(ONGLETS) as OngletDeFiche[]).map((o) => ({ o, page: PAGES[o](lue, d) })).filter(({ page }) => page.tete || page.corps);
  const ouverte = pages.find(({ o }) => o === v.onglet) ?? pages[0];
  const objet = zones['fiche.objet'][0], bien = objet?.id.startsWith('dossier/') ? objet : undefined;
  if (bien) return dossierDeScene(bien, v.deroule, d);
  const parcours = elementDe(lue.section('parcours'), 'entite', 'carriere')?.elements ?? [];
  const blessures = elementDe(porteur.elements, 'jauge', 'blessures'), px = elementDe(porteur.elements, 'puce', 'experience');
  const chiffres: ScoreDeScene[] = zones['fiche.profil'].filter((p) => p.id !== 'profil/b').map((p) => ({ valeur: p.valeur ?? '', nom: p.libelle, attrs: gesteDeLaPuce(p), tenue: p.ton === 'reussite' }));
  const reserves = puces(porteur.elements).filter((p) => p.id.startsWith('reserve/'));
  const plan = elementDe(parcours, 'bouton', 'suivre-le-plan');
  const ouvertAuVolet = scene.arme ?? objet;
  const cle = `${porteur.id}/${ouverte?.o}`;
  return auxPlaces({
    cle, appel, replier: v.pressee ? joue({ fiche: { porteur: porteur.id } }) : plan && ouverte?.o === 'progression' ? '' : null, pied: piedDeScene(porteur.id, undefined, d),
    mesures: (blessures ? mesure(MOTS.blessures, blessures.courant, blessures.max, undefined, ouvrir('profil/b')) : '') + scoresDeScene(chiffres, 7)
      + (reserves.length ? `<dl class="gs-reserves">${reserves.map((p) => `<div><dt>${esc(p.libelle)}</dt><dd>${esc(p.valeur ?? '')}</dd></div>`).join('')}</dl>` : ''),
    onglets: ongletsDeScene(pages.map(({ o, page }) => ({ nom: o === 'progression' && !page.tete ? MOTS.notes : ONGLETS[o], marque: o === 'progression' && Number(px?.valeur) > 0 ? `${px!.valeur} ${MOTS.aDepenser}` : undefined, attrs: `data-onglet-de-fiche="${o}"`, tenue: o === ouverte?.o }))),
    page: ouverte?.page ?? { tete: '', corps: '' },
    panneau: ouvertAuVolet ? chose(ouvertAuVolet, { ...v, onglet: ouverte?.o ?? v.onglet }, plan, cle, d) : '',
  });
}

/** La fiche du porteur de `v`. */
export function ficheDeScene(v: VueDeLaFiche, d: DessinsDeLHote): string {
  const { zones, scene, refus } = v;
  const [porteur] = zones['fiche.porteur'], [fermer] = zones['fiche.gestes'];
  const rang = scene.bande.findIndex((m) => m.id === porteur.id);
  const suivant = scene.bande.length > 1 ? scene.bande[(rang + 1) % scene.bande.length] : undefined;
  return pageDeScene({
    classe: 'gs-fiche', titre: porteur.nom, insigne: insigneDeScene(scene.bande[rang]?.rang, d), refus,
    sous: scene.bande.length < 2 ? '' : `<div class="gs-file">${scene.bande.map((m, k) => `<button type="button" class="${k && m.troupe !== scene.bande[k - 1].troupe ? 'saut' : ''}" aria-pressed="${m.id === porteur.id}" aria-label="${esc(m.nom)}" data-bulle="${esc(m.nom)}" ${joue({ fiche: { porteur: m.id } })}>${rondDeScene(m.id, m.rang, d)}${vieDeScene(m.vie)}</button>`).join('')}</div>`,
    outils: [...(suivant ? [{ ...COMMANDES.suivant, attrs: joue({ fiche: { porteur: suivant.id } }) }] : []), ...(fermer ? [gesteDe(fermer, COMMANDES.menu.touche)] : [])],
    corps: corpsDeLaFiche(v, d),
  });
}

/** Le gabarit de la fiche en scène. */
export const FICHE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;
