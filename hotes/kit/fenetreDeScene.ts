/**
 * LA FENÊTRE QUI ATTEND UN CHOIX, EN SCÈNE (MyEdO/game#7875) : au pied du lieu assombri, un panneau à la hauteur de ce qu'il dit, qui
 * le groupe a en face (`rencontreEnScene`), puis une ligne large par choix, à son chiffre, avec ce qu'il entraîne. Un choix seul,
 * que la fenêtre n'aurait qu'à valider, se valide du même clic. Où un dé se joue, elle montre son jet (`jetDeScene.ts`), ses réglages
 * dessous. Chaînes HTML que dessinent `piecesDeScene.css` et `devantLaScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Appel, Bouton, Element, Jeu } from '../../src/hote/elements';
import type { RencontreEnScene } from '../../src/hote/rencontreEnScene';
import type { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { bandeAuJet, deLaRangee, rangeesDeLaBande } from './bandeAuJet';
import { designe, dessinerLesElements, joue, type DessinsDeLHote } from './elements';
import { auDe, estUneQuestion } from './epreuve';
import { jetDeScene } from './jetDeScene';
import { esc } from './kit';
import { appelDeScene, ligneDeScene, outilsDeScene, panneauDeScene, pucesDeScene, rondDeScene } from './piecesDeScene';

const VALIDER_LE_JET: typeof NOM_DE_VERBE.jetValider = 'jetValider', LANCER_LE_JET: typeof NOM_DE_VERBE.jetLancer = 'jetLancer';
type Zones = Partial<Pick<ZonesDeLEcran, 'groupe.heros' | 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>>;
/** `passe` : la fenêtre n'a rien à faire lire, l'écran en joue le geste (`passerLaPauseNue`). */
export interface VueDeLaFenetre { zones: Zones; rencontre: RencontreEnScene | null; refus: string | null; passe?: boolean }

/** Le gabarit de la fenêtre. */
export const FENETRE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-devant' } as const;

/** Ce que le kit écrit lui-même à la fenêtre. */
const MOTS = { decision: 'À vous de choisir', suite: 'Continuer' };

/** Un dé se joue-t-il à la fenêtre des zones `z` ? */
const auJet = (z: Zones): boolean => [...(z['fenetre.corps'] ?? []), ...(z['groupe.heros'] ?? []).flatMap((h) => h.elements)].some(auDe);
/** L'élément `e` est-il l'un de ceux que `fenetreDuCombat` place : qui tient la fenêtre, ce qu'elle annonce, le Coup Critique ? */
const estPlace = (e: Element): boolean => e.type === 'entite' && /^(heros\/|autre\/|annonce$|critique$)/.test(e.id);

type Question = { nom: string; valeurs: readonly Bouton[] };
/** Les choix parmi `els`, sous le nom de qui choisit (`qui`) ou le leur. */
const questionsDe = (els: readonly Element[], qui?: string): Question[] =>
  els.flatMap((e) => (e.type === 'choix' || e.type === 'liste' ? [{ nom: [qui, e.libelle].filter(Boolean).join(' · '), valeurs: e.valeurs }] : []));

/** L'appel que joue le bouton `b`, s'il en joue un seul. */
const appelDe = ({ jeu }: { jeu: Jeu }): Appel | null => ('type' in jeu ? jeu : null);
/** Le geste qui ne fait que valider la question seule de la fenêtre, quand il est le seul. */
function validation(questions: readonly Question[], gestes: readonly Bouton[]): Appel | null {
  const seul = questions.length === 1 && gestes.length === 1 ? appelDe(gestes[0]) : null;
  return seul?.type === VALIDER_LE_JET ? seul : null;
}

/** Le choix que joue Entrée à la question seule `q` que son clic valide : celui déjà pris, sinon le premier ouvert. */
const mene = ({ valeurs }: Question): Bouton | undefined => valeurs.find((b) => b.presse) ?? valeurs.find((b) => b.refus === null);

/** Ce qu'entraîne la valeur `b` : son détail, sinon ce que dit sa page. */
const precisionDe = (b: Bouton): string | null => b.detail ?? (b.page?.elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : e.type === 'puce' && e.id === 'marque' ? [e.libelle] : [])).join(' · ') || null);

/** Une valeur à la ligne : son nom, ce qu'elle entraîne, la raison qui la ferme ; `valider` : ce que le même clic joue ensuite. */
function ligneDuChoix(b: Bouton, k: number, valider: Appel | null, tenue = b.presse): string {
  const appel = appelDe(b);
  return ligneDeScene({
    nom: b.libelle, precision: b.refus === null ? precisionDe(b) : null, ...(b.exige ? { marques: `<em>${esc(b.exige)}</em>` } : {}), tenue, designe: designe('bouton', b.id), fermee: b.refus, ...(k < 9 ? { touche: String(k + 1) } : {}),
    attrs: joue(valider && appel ? { suite: [appel, valider] } : b.jeu),
  });
}

/** Les lettres qu'une puce tient à côté de son nom. */
const LETTRES_DE_LA_PUCE = 24;
/** Les valeurs ouvertes `valeurs` d'un réglage du jet, ou ses autres moyens, en puces ; vide si l'une en dit trop pour la sienne. */
const enPuces = (valeurs: readonly Bouton[]): string => (valeurs.some((b) => (precisionDe(b) ?? '').length > LETTRES_DE_LA_PUCE) ? ''
  : pucesDeScene(valeurs.filter((b) => b.refus === null || b.presse).map((b) => ({ nom: b.libelle, valeur: precisionDe(b), tenue: b.presse, attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}` }))));

const enFace = ({ bandes }: RencontreEnScene, d: DessinsDeLHote): string => `<div class="gs-en-face">${bandes.map((b) =>
  `<article>${b.chef === null ? '' : rondDeScene(b.chef, 'chef', d)}<div><h3>${esc(b.nom)}</h3><p>${esc(b.combien)}</p><small>${esc(b.presence)}</small></div></article>`).join('')}</div>`;

export function fenetreDeScene({ zones: z, rencontre, refus, passe }: VueDeLaFenetre, d: DessinsDeLHote): string {
  const [titres, etape, corps, reglages, gestes] = [z['fenetre.titre'] ?? [], z['fenetre.etape'] ?? [], z['fenetre.corps'] ?? [], z['fenetre.reglages'] ?? [], z['fenetre.gestes'] ?? []];
  const intitule = titres.map((l) => l.texte).join(' '), question = estUneQuestion(titres);
  const heros = z['groupe.heros'] ?? [];
  const questions = [...heros.flatMap((h) => questionsDe(h.elements, h.nom)), ...questionsDe([...corps, ...reglages, ...gestes])];
  // En bande, chacun met sa Chance à sa ligne, et un seul bouton lance tous les dés.
  const bande = rangeesDeLaBande(z), tousLesDes = bande.length > 0 && gestes.some((e) => e.id === `${LANCER_LE_JET}@cascadeEnBande*`);
  const boutons = [...heros.flatMap((h) => h.elements), ...gestes].filter((e): e is Bouton => e.type === 'bouton' && !('fiche' in e.jeu)
    && !deLaRangee(e, bande) && !(tousLesDes && e.id === `${LANCER_LE_JET}@cascadeEnBande`));
  const lance = auJet(z), placee = lance || corps.some(estPlace), dansLeCorps = placee ? [] : corps;
  const reste = [...dansLeCorps, ...reglages, ...gestes].filter((e) => e.type !== 'ligne' && e.type !== 'choix' && e.type !== 'liste' && e.type !== 'bouton');
  const jete = lance ? [...corps, ...heros.flatMap((h) => h.elements)].find((e) => e.type === 'jet') : undefined;
  const demande = question ? intitule : '', valeurs = questions.flatMap((q) => q.valeurs);
  const situe = etape.flatMap((e) => (e.type === 'ligne' ? e.texte.split(' · ') : [])).filter((x) => !valeurs.some((b) => b.libelle.includes(x))).join(' · ');
  const dits = rencontre || placee ? [] : [demande, situe, ...corps.flatMap((e) => (e.type === 'ligne' ? [e.texte, e.detail ?? ''] : []))];
  const valider = lance ? null : validation(questions, boutons), seule = !lance && questions.length === 1 && (!!valider || !boutons.length);
  let rang = 0;
  const lignes = questions.map(({ nom, valeurs }) => ((questions.length > 1 || lance) && nom ? `<h3>${esc(nom)}</h3>` : '')
    + ((lance && enPuces(valeurs)) || valeurs.map((b) => ligneDuChoix(b, rang++, valider, seule ? b === mene(questions[0]) : b.presse)).join(''))).join('');
  const premier = valider ? undefined : boutons.find((b) => b.focus) ?? boutons[0], autres = valider ? [] : boutons.filter((b) => b !== premier && (!lance || b.refus === null));
  const enLignes = !questions.length && !placee && boutons.length > 1;
  const pied = enLignes ? boutons.map((b, k) => ligneDuChoix(b, k, null, k === 0)).join('')
    : lignes + (lance ? enPuces(autres) || autres.map((b) => ligneDuChoix(b, rang++, null, false)).join('') : outilsDeScene(autres.map((b) => ({ nom: b.libelle, attrs: joue(b.jeu), designe: designe('bouton', b.id), fermee: b.refus }))))
      + (premier ? appelDeScene({ nom: lance && appelDe(premier)?.type === VALIDER_LE_JET ? MOTS.suite : premier.libelle, precision: premier.detail ?? undefined, touche: 'Entrée', designe: designe('bouton', premier.id), attrs: joue(premier.jeu), fermee: premier.refus }) : '');
  // Une pause que rien n'occupe : ce qu'elle annonce et le geste qui la passe.
  const nue = passe || corps.every((e) => e.id === 'annonce') && !!premier && !questions.length && !reste.length && !demande && !autres.length;
  return `<div class="gs-devant gs-chrome gs-fenetre${lance ? ' au-jet' : ''}${nue ? ' nue' : ''}">${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}${panneauDeScene({
    titre: question ? jete?.libelle ?? MOTS.decision : intitule, sousTitre: rencontre && `${rencontre.lieu} · ${rencontre.vous}`, pied,
    corps: (rencontre ? enFace(rencontre, d) : '') + (bande.length ? bandeAuJet(z, bande, d) : placee ? jetDeScene(z, [demande, situe.includes(intitule) ? '' : situe].filter(Boolean).join(' · '), d) : '') + dits.filter((x) => x && (question || x !== intitule)).map((x) => `<p>${esc(x)}</p>`).join('') + (reste.length ? `<div class="gs-pieces">${dessinerLesElements(reste, d)}</div>` : ''),
  }, d)}</div>`;
}
