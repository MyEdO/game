/**
 * LA BATAILLE RANGÉE EN SCÈNE (MyEdO/game#7801) : le champ derrière tout, les deux armées en tête. À gauche les Scènes du Round, à droite celle qu'on
 * règle : son effet, qui l'on y poste, son engagement. Le choc des armées et l'issue de la bataille se lisent face à face. Chaînes HTML que
 * dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Choix, Element, Entite } from '../../src/hote/elements';
import { decorDeLaBataille } from './decorDeLaBataille';
import { designe, joue, type DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe } from './elementsDeScene';
import { choixDe, de, ligneDe, texteDe } from './epreuve';
import { esc } from './kit';
import {
  appelDeScene,
  chiffreDeScene,
  jaugeDeScene,
  ligneDeScene,
  membreDeScene,
  mesureDeScene,
  outilsDeScene,
  panneauDeScene,
  rondDeScene,
} from './piecesDeScene';
import { aDeux, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

/** Ce que l'écran montre : les `zones` de l'hôte et la Scène `ouverte` dont on règle les postes. */
export interface VueDeLaBataille { zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>; ouverte: string; refus: string | null }

/** Le gabarit de la bataille rangée. */
export const BATAILLE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-bataille' } as const;

/** Ce que le kit écrit lui-même de la bataille. */
const MOTS = { scenes: 'Le Round', groupe: 'Tout le groupe', personne: 'Personne n’y est posté', jouee: 'Jouée', choc: 'Test spectaculaire de Puissance', ote: 'ôte', contre: 'contre', fuite: 'Le côté adverse doit fuir, sous peine d’être détruit.' };

const postesDe = (sc: Entite): Choix | undefined => choixDe(sc.elements).find((c) => c.id === 'postes');
const tenants = (sc: Entite): Bouton[] => postesDe(sc)?.valeurs.filter((b) => b.presse) ?? [];
const engagerDe = (sc: Entite): Bouton | undefined => de(sc.elements, 'bouton').find((b) => b.id === 'engager');
const puceDeLa = (e: Entite, id: string) => de(e.elements, 'puce').find((p) => p.id === id);
const puissanceDe = (a: Entite) => de(a.elements, 'jauge').find((j) => j.id === 'puissance');

/** Une armée en tête : sa Puissance et le bonus de ses Tests ce Round. */
function armee(a: Entite): string {
  const p = puissanceDe(a), bonus = puceDeLa(a, 'bonus');
  return mesureDeScene({ nom: a.nom, valeur: [p?.texte, bonus?.valeur && `${bonus.libelle} ${bonus.valeur}`].filter(Boolean).join(' · '), barre: p ? jaugeDeScene(p.courant, p.max) : '' });
}

/** Une Scène du Round sur sa ligne : son effet, qui s'y tient, où en est sa position. */
const sceneDuRound = (sc: Entite, tenue: boolean, d: DessinsDeLHote): string => ligneDeScene({
  tete: tenants(sc).map((b) => rondDeScene(b.sur ?? '', undefined, d)).join(''), nom: sc.nom, tenue, attrs: `data-bataille="${esc(sc.id)}" ${designe('entite', sc.id)}`,
  precision: [puceDeLa(sc, 'effet')?.libelle, sc.ton === 'reussite' ? null : !postesDe(sc) ? MOTS.groupe : tenants(sc).length ? null : MOTS.personne].filter(Boolean).join(' · '),
  marques: esc(sc.ton === 'reussite' ? MOTS.jouee : puceDeLa(sc, 'position')?.libelle ?? ''),
});

/** La Scène réglée : ce qu'elle fait, chaque héros au Test qu'il y ferait, son engagement. */
function sceneReglee(sc: Entite, refus: string, d: DessinsDeLHote): string {
  const engager = engagerDe(sc), effet = puceDeLa(sc, 'effet');
  return panneauDeScene({
    titre: sc.nom, sousTitre: effet?.libelle, cle: sc.id,
    corps: `${refus}${effet?.detail ? `<p class="gs-prose">${esc(effet.detail)}</p>` : ''}${(postesDe(sc)?.valeurs ?? []).map((b) =>
      membreDeScene({ id: b.sur ?? '', nom: b.libelle, dits: b.exige ? [b.exige] : [], mal: b.refus, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}`, tenu: b.presse, fermee: b.refus !== null }, d)).join('')}`,
    pied: engager ? appelDeScene({ nom: engager.libelle, designe: designe('bouton', engager.id), attrs: joue(engager.jeu), fermee: engager.refus }) : '',
  }, d);
}

/** Les deux armées face à face : le choc de leurs Tests spectaculaires, ou l'issue de la bataille. */
function faceAFace(armees: readonly [Entite, Entite], corps: readonly Element[], pied: string, d: DessinsDeLHote): string {
  const issue = ligneDe(corps, 'bataille/issue');
  const cote = (a: Entite): string => {
    const p = puissanceDe(a), jet = issue ? undefined : a.choc?.jet;
    return `<div><h3>${esc(a.nom)}</h3>${jet ? `${chiffreDeScene({ valeur: jet.resultat ?? '', nom: [jet.libelle, jet.cible, ...jet.modificateurs.map((m) => m.valeur)].filter(Boolean).join(' ') })}
      <p class="gs-note">${esc([jet.verdict, jet.dr, `${MOTS.ote} ${a.choc?.ote ?? ''}`].filter(Boolean).join(' · '))}</p>` : p ? mesureDeScene({ nom: p.libelle, valeur: p.texte, barre: jaugeDeScene(p.courant, p.max) }) : ''}</div>`;
  };
  const fuite = issue && issue.ton !== 'neutre' && armees.every((a) => (puissanceDe(a)?.courant ?? 0) > 0);
  return `<div class="gs-devant gs-chrome">${panneauDeScene({
    titre: issue?.texte ?? MOTS.choc, sousTitre: issue ? issue.detail : armees.map((a) => puissanceDe(a)?.courant).join(` ${MOTS.contre} `), corps: `<div class="gs-face-a-face">${armees.map(cote).join('')}</div>${fuite ? `<p class="gs-prose">${esc(MOTS.fuite)}</p>` : ''}`, pied,
  }, d)}</div>`;
}

export function batailleDeScene({ zones: z, ouverte, refus }: VueDeLaBataille, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], entites = de(corps, 'entite');
  const allie = entites.find((e) => e.id === 'armee/allie'), ennemi = entites.find((e) => e.id === 'armee/ennemi');
  if (!allie || !ennemi) return '';
  const scenes = entites.filter((e) => e.id.startsWith('scene/')), issue = ligneDe(corps, 'bataille/issue'), engageable = (sc: Entite) => engagerDe(sc)?.refus === null;
  const reglee = scenes.find((sc) => sc.id === ouverte) ?? scenes.find((sc) => engageable(sc) && tenants(sc).length) ?? scenes.find(engageable) ?? scenes.find((sc) => sc.ton !== 'reussite');
  const boutons = de(corps, 'bouton'), nommer = (b: Bouton): string => (b.sur ? `${b.libelle} : ${z['groupe.heros']?.find((h) => h.id === `heros/${b.sur}`)?.nom ?? ''}` : b.libelle);
  const gestes = boutons.filter((b) => b.id.startsWith('bataille/geste/')).map((b) => ({ ...gesteDe(b), nom: nommer(b) })), [suite, ...autres] = gestes;
  const sortie = de(z['fenetre.gestes'] ?? [], 'bouton').find((b) => b.id.startsWith('fenetreFermer')), dejaDits = /^bataille\/(round|terrain|issue|geste)/;
  const duRound = corps.filter((e) => e.type !== 'entite' && e.id.startsWith('bataille/') && !dejaDits.test(e.id));
  const pied = suite ? outilsDeScene(autres) + appelDeScene({ ...suite, touche: 'Entrée' }) : issue && sortie ? appelDeScene({ ...gesteDe(sortie), touche: 'Entrée' }) : '';
  const round = texteDe(corps, 'bataille/round'), terrain = texteDe(corps, 'bataille/terrain');
  return pleinEcranDeScene({
    classe: 'gs-bataille', fond: decorDeLaBataille(d), titre: z['fenetre.titre']?.[0]?.texte ?? '', sous: `<p>${esc([round, terrain].filter(Boolean).join(' · '))}</p>`,
    milieu: `<div class="gs-armees">${armee(allie)}${armee(ennemi)}</div>`, droite: outilsDeScene(sortie && !issue ? [gesteDe(sortie, 'Échap')] : []),
    pied: issue || allie.choc ? faceAFace([allie, ennemi], corps, pied, d)
      : aDeux(panneauDeScene({ titre: MOTS.scenes, cle: 'scenes', corps: scenes.map((sc) => sceneDuRound(sc, sc === reglee, d)).join('') + aLaSuite(duRound, d), pied }, d), reglee ? sceneReglee(reglee, refusDeScene(refus), d) : ''),
  });
}
