/**
 * LE JET D'UN PERSONNAGE, EN SCÈNE (MyEdO/game#7875) : qui le tente, ce qu'il tente, ses chances en grand, ce que donnent la réussite et
 * l'échec, qui lui répond ; le dé tombé, son issue à la place des chances et ce qui en découle. Une table que l'on tire dit sa rangée.
 * Le détail du calcul se lit en bulle. Sur les places de l'hôte (`fenetreDuCombat`) ; chaînes HTML que dessine `devantLaScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Element, Entite, Jet, Puce, Ton } from '../../src/hote/elements';
import { quiJette, type DessinsDeLHote } from './elements';
import { aLaSuite } from './elementsDeScene';
import { courantDe, de, testeursDe } from './epreuve';
import { apercuDe, esc, majuscule } from './kit';
import { enLigne } from './pages';
import { peinture, pucesDeScene, rondDeScene } from './piecesDeScene';

type Zones = Partial<ZonesDeLEcran>;

/** Ce que le kit écrit lui-même au jet. */
const MOTS = { enFace: 'En face', avec: 'Les autres', gagne: 'Réussite', perd: 'Échec' };
/** Ce que la fenêtre tait : le genre du Test, l'écart que l'issue dit déjà, la table nommée une seconde fois, un dé nu. */
export const TUS = /^(sorte|drNet|tirage(\/dit)?|relance|issue\/(table|nom))$/;
/** Les autres dés d'un tirage, que son dé dit en bulle. */
const DU_MEME_TIRAGE = /^autre\/\d+$/;
/** Le jet de qui tient la fenêtre, aux places de l'hôte (`fenetreDuCombat`). */
const TENU = new Set(['jet', 'defense/jet']);
/** Ce que l'hôte dit du coup en mots séparés, lu d'une ligne. */
const DU_COUP = new Set(['arme', 'cible']);

const unies = (parts: readonly (string | null | undefined)[], entre = ' · '): string => parts.filter(Boolean).join(entre);
const puceDite = (p: Puce): string => unies([p.libelle, p.valeur], ' ');
const enPuces = (puces: readonly Puce[]): string => pucesDeScene(puces.map((p) => ({ nom: p.libelle, valeur: p.prix ? `${p.prix.de} → ${p.prix.vers}` : p.valeur, apercu: apercuDe(p.apercu), mal: p.ton === 'echec' || p.ton === 'alerte' })));

/** L'icône de qui s'affronte sans que l'on sache qui vaut mieux. */
const EPEES = 'action/attaquer';

/** Le calcul du jet `j`, une part à la ligne, puis le `compte` du coup. */
export const calcul = (j: Jet, compte = ''): string => unies([unies([j.libelle, j.cible], ' '), j.detail, ...j.modificateurs.map(puceDite), j.resultat && unies([j.resultat, j.dr]), compte], '\n');
const sensDe = (ton: Ton): string => (ton === 'reussite' || ton === 'echec' ? ` ${ton}` : '');

/** Les chances du jet `j` qui attend son dé, ou son issue `mot` une fois tombé, le `compte` du coup en bulle ; `dr` : celui qu'on compare aux autres jets. */
function chancesOuIssue(j: Jet, mot: { texte: string; ton: Ton } | null, compte: string, dr: string | null): string {
  if (mot) return `<div class="gs-issue${sensDe(mot.ton)}" data-bulle="${esc(calcul(j, compte))}"><b>${esc(mot.texte)}</b>${dr ? `<small>${esc(dr)}</small>` : ''}</div>`;
  return j.chances ? lesChances(j, j.chances) : '';
}
/** Les chances du jet `j`, en grand et dorées ; effacées quand ce ne sont que celles de son propre jet. */
const lesChances = (j: Jet, { pourcent, dit, oppose }: NonNullable<Jet['chances']>): string =>
  `<div class="gs-chances${oppose === 'inconnu' ? ' seules' : ''}" data-bulle="${esc(unies([dit, calcul(j)], '\n'))}"><b>${pourcent} %</b></div>`;

/** Le face-à-face d'un Test opposé : les deux visages, chacun à ce qu'on en `dit`, et entre eux les chances de l'emporter, ou l'issue (`tranche`, HTML) une fois les dés
 *  tombés ; face à un adversaire inconnu, des épées entre eux, les seules chances du jet `j` à côté de son visage, et un point d'interrogation sur celui d'en face. */
function faceAFace(j: Jet, adverse: Jet, moi: string, lui: string, tranche: string, duCoup: string, d: DessinsDeLHote): string {
  const inconnu = !tranche && j.chances?.oppose === 'inconnu', dites = tranche || (j.chances ? lesChances(j, j.chances) : '');
  const noms = [j, adverse].map(quiJette), lettres = Math.max(...noms.map((n) => n.length));
  const camp = (x: Jet, dit: string, voile: string, pres: string): string => `<div class="gs-duelliste"><div>${pres}<span class="gs-face"${tranche ? ` data-bulle="${esc(calcul(x))}"` : ''}>${x.combattant ? rondDeScene(x.combattant, undefined, d) : '<span class="gs-rond"></span>'}${voile}</span></div><h3 style="--lettres:${lettres}">${esc(quiJette(x))}</h3>${dit ? `<small>${esc(dit)}</small>` : ''}</div>`;
  return `<div class="gs-duel${tranche ? ' tranche' : ''}${duCoup}">${camp(j, moi, '', inconnu ? dites : '')}${inconnu ? `<i class="gs-epees">${peinture(EPEES, d)}</i>` : dites}${camp(adverse, lui, inconnu ? '<b>?</b>' : '', '')}</div>`;
}

/** Quelqu'un, à côté de qui tient la fenêtre : son visage, son nom, ce qu'on en `dit`, puis `bout`. */
const auPres = (id: string | null, nom: string, dit: string, bout: string, d: DessinsDeLHote): string =>
  `<li>${id ? rondDeScene(id, undefined, d) : ''}<b>${esc(nom)}</b><span>${esc(dit)}</span>${bout}</li>`;
/** Le jet de qui s'oppose à la main. */
const OPPOSE = /^(defense|attaque)$/;
/** L'issue du jet opposé `j` quand la main finit au ton `ton` : l'autre côté de la sienne. */
const contre = (j: Jet, ton: Ton | undefined): Jet => (!OPPOSE.test(j.id) || (ton !== 'reussite' && ton !== 'echec') ? j
  : ton === 'reussite' ? { ...j, verdict: MOTS.perd, ton: 'echec' } : { ...j, verdict: MOTS.gagne, ton: 'reussite' });
/** Ceux qui jettent sans tenir la main : son adversaire ou ses compagnons, chacun à ses chances ou à son issue ; `arme` : celle dont il frappe ; `memeTest` : son DR se compare à celui de la main. */
const autres = (titre: string, jets: readonly Jet[], arme: string, memeTest: boolean, d: DessinsDeLHote): string => (jets.length ? `<h3>${titre}</h3><ul class="gs-autres-jets">${jets.map((j) =>
  auPres(j.combattant, quiJette(j), unies([arme, j.libelle === quiJette(j) ? '' : j.libelle, memeTest ? j.dr : '']), `<em class="${sensDe(j.ton).trim()}" data-bulle="${esc(calcul(j))}">${esc(j.verdict ?? (j.chances ? `${j.chances.pourcent} %` : ''))}</em>`, d)).join('')}</ul>` : '');

/** Le corps de la fenêtre des zones `z` où un dé se joue ; `question` : ce qu'elle demande, quand son titre ne le dit pas. */
export function jetDeScene(z: Zones, question: string, d: DessinsDeLHote): string {
  const titre = (z['fenetre.titre'] ?? []).map((l) => l.texte).join(' ');
  const corps = z['fenetre.corps'] ?? [], testeurs = testeursDe(z), courant = testeurs.find((x) => TENU.has(x.jet.id)) ?? courantDe(testeurs);
  const [entites, puces, lignes] = [de(corps, 'entite'), de(corps, 'puce').filter((p) => !TUS.test(p.id)), de(corps, 'ligne').filter((l) => !TUS.test(l.id))];
  const [tenant, ...presents] = entites.filter((e) => /^(heros|autre)\//.test(e.id)), duTenant = tenant?.elements ?? [];
  const jet = courant?.jet, qui = jet?.combattant ?? duTenant.find((e) => e.type === 'portrait')?.combattant ?? null, nom = (jet && quiJette(jet)) || tenant?.nom || '';
  const tombe = !!jet && jet.resultat !== null, tranche = lignes.find((l) => l.id === 'verdict');
  const issue = tranche ? { texte: tranche.texte, ton: tranche.ton } : tombe && jet.verdict ? { texte: majuscule(jet.verdict), ton: jet.ton } : null;
  const enjeux = enjeuxDe(corps);
  const suites = [...puces.filter((p) => !/^(terme|modificateur)\//.test(p.id)), ...de(duTenant, 'puce').filter((p) => !TUS.test(p.id))];
  const tables = entites.filter((e) => e !== tenant && !presents.includes(e) && e.id !== 'enjeu');
  // Une table tirée dit elle-même d'où elle vient.
  const duTirage = duTenant.some((e) => e.id === 'issue/table') ? [] : de(duTenant, 'ligne').filter((l) => !TUS.test(l.id));
  // À la Défense, l'arme est celle d'en face, et la cible celui qui se défend.
  const coup = lignes.filter((l) => DU_COUP.has(l.id)), defend = jet?.id === 'defense/jet';
  // Le compte d'un coup que les puces chiffrent déjà passe en bulle, sauf s'il a touché un autre que sa cible.
  const vise = coup.find((l) => l.id === 'cible')?.texte ?? '', blesses = suites.filter((p) => p.id.includes('/blessures/')).map((p) => p.detail?.split(' · ')[0] ?? '');
  const compte = blesses.length && blesses.every((x) => vise.includes(x)) ? lignes.find((l) => l.id === 'issue') : undefined;
  const dits = [question, defend ? '' : unies(coup.map((l) => l.texte)), ...lignes.filter((l) => l !== tranche && l !== compte && !DU_COUP.has(l.id)).flatMap((l) => [l.texte, l.detail]), ...duTirage.map((l) => l.texte)].filter(Boolean);
  const duDe = tables.find((e) => e.id === 'tirage')?.elements ?? [], deNu = de(duDe, 'puce').find((p) => p.id === 'de')?.valeur, autresDes = de(duDe, 'ligne').filter((l) => DU_MEME_TIRAGE.test(l.id)).map((l) => l.texte);
  const libelles = dits.length || !jet ? dits : [jet.libelle];
  const enFace = testeurs.filter((x) => x !== courant).map((x) => contre(x.jet, issue?.ton)), duel = enFace.some((j) => OPPOSE.test(j.id));
  // Le Test opposé se lit en face-à-face, avant le dé comme après ; les autres jets restent dessous.
  const rival = enFace.find((j) => OPPOSE.test(j.id)), adverse = issue ? rival : jet?.chances?.oppose ? rival ?? enFace[0] : undefined, aPart = enFace.filter((j) => j !== adverse);
  const armeAdverse = defend ? coup.find((l) => l.id === 'arme')?.texte ?? '' : '', reserves = tombe ? '' : (jet?.reserves ?? []).filter((r) => r.valeur !== '0').map(puceDite).join(' · ');
  const sansCible = coup.filter((l) => l.id !== 'cible').map((l) => l.texte);
  const duCoup = vise && !defend ? ' au-coup' : '';
  const entete = jet && adverse
    ? `${faceAFace(jet, adverse, unies([...(defend ? [] : sansCible), reserves]), defend ? armeAdverse : adverse.libelle, issue ? chancesOuIssue(jet, issue, compte?.texte ?? '', null) : '', duCoup, d)}<div class="gs-exposition">${paragraphes(dits.filter((x) => x !== unies(coup.map((l) => l.texte))))}</div>`
    : `<div class="gs-jet${duCoup}">${qui ? rondDeScene(qui, undefined, d) : ''}<div>${nom && nom !== titre ? `<h3 style="--lettres:${nom.length}">${esc(nom)}</h3>` : ''}${paragraphes(libelles)}${reserves ? `<small>${esc(reserves)}</small>` : ''}</div>${
      jet && (jet.cible !== null || issue) ? chancesOuIssue(jet, issue, compte?.texte ?? '', enFace.length && !duel ? jet.dr : null) : deNu ? `<div class="gs-chances"${autresDes.length ? ` data-bulle="${esc(autresDes.join('\n'))}"` : ''}><b>${esc(deNu)}</b></div>` : ''}</div>`;
  const reste = corps.filter((e) => !['entite', 'puce', 'ligne', 'jet', 'choix', 'liste', 'bouton'].includes(e.type));
  return entete
    + (tombe ? '' : issuesDuTest(enjeux)) + enPuces(suites) + tables.map((e) => laTable(e, [titre, nom, ...libelles])).join('')
    + (presents.length ? `<ul class="gs-autres-jets">${presents.map((e) => auPres(e.id.split('/')[1], e.nom, de(e.elements, 'ligne').filter((l) => !l.id.startsWith('issue/')).map((l) => l.texte).join(' · '), enPuces(de(e.elements, 'puce').filter((p) => p.id === 'blessures')), d)).join('')}</ul>` : '')
    + autres(duel ? MOTS.enFace : MOTS.avec, aPart, armeAdverse, !duel, d)
    + aLaSuite(reste, d);
}

export const paragraphes = (dits: readonly (string | null)[]): string => [...new Set(dits)].flatMap((x) => (x ? x.split(/\n+/) : [])).map((x) => `<p>${enLigne(x)}</p>`).join('');
/** Les issues que la fenêtre annonce au `corps`. */
export const enjeuxDe = (corps: readonly Element[]): Puce[] =>
  [...de(corps, 'puce').filter((p) => p.id.startsWith('terme/')), ...de(corps, 'entite').filter((e) => e.id === 'enjeu').flatMap((e) => de(e.elements, 'puce'))];
/** Ce que donne chaque issue. */
export const issuesDuTest = (enjeux: readonly Puce[]): string => (enjeux.length ? `<dl class="gs-issues">${enjeux.map((e) =>
  `<div><dt>${esc(majuscule(e.libelle))}</dt><dd>${esc(e.valeur ?? '')}</dd></div>`).join('')}</dl>` : '');
/** Une table tirée, ou à tirer : son nom, quand rien de `dits` ne le dit, et ce que dit sa rangée. */
const laTable = (e: Entite, dits: readonly (string | null | undefined)[]): string => `<div class="gs-tirage">${e.nom && !dits.includes(e.nom) ? `<h3>${esc(e.nom)}</h3>` : ''}${paragraphes(de(e.elements, 'ligne').filter((l) => !TUS.test(l.id) && !DU_MEME_TIRAGE.test(l.id)).map((l) => l.texte))}</div>`;
