/**
 * LA FENÊTRE QUI ATTEND UN CHOIX, EN SCÈNE (MyEdO/game#7875) : au pied du lieu assombri, ou de la `gravure` de ce qui s'y passe, un panneau à
 * la hauteur de ce qu'il dit, sous les bandes que la rencontre met face à face (`rencontreEnScene`), puis une ligne large par choix, à son chiffre, avec ce qu'il entraîne. Un choix seul,
 * que la fenêtre n'aurait qu'à valider, se valide du même clic. Où un dé se joue, elle montre son jet (`jetDeScene.ts`), ses réglages
 * dessous. Chaînes HTML que dessinent `piecesDeScene.css` et `devantLaScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Appel, Bouton, Element, Jeu } from '../../src/hote/elements';
import type { RencontreEnScene, SigneDeBande } from '../../src/hote/rencontreEnScene';
import type { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { bandeAuJet, rangeesDeLaBande } from './bandeAuJet';
import { designe, joue, type DessinsDeLHote } from './elements';
import {
  auDe,
  courseDe,
  estUneQuestion,
  deLaRangee,
} from './epreuve';
import { aLaSuite } from './elementsDeScene';
import { jetDeScene, paragraphes } from './jetDeScene';
import { esc } from './kit';
import {
  appelDeScene,
  auSurvol,
  basculeDeScene,
  chosesDeScene,
  corpsDeScene,
  gravureDeScene,
  ligneDeScene,
  outilDeScene,
  outilsDeScene,
  panneauDeScene,
  peinture,
  pucesDeScene,
  troupeDeScene,
} from './piecesDeScene';

const VALIDER_LE_JET: typeof NOM_DE_VERBE.jetValider = 'jetValider', LANCER_LE_JET: typeof NOM_DE_VERBE.jetLancer = 'jetLancer', ANNULER_LE_JET: typeof NOM_DE_VERBE.jetAnnuler = 'jetAnnuler';
/** Le geste qui joue d'office toute la suite d'une séquence : en scène, chaque jet se lance et se lit à son tour. */
const TOUTE_LA_SUITE = `${LANCER_LE_JET}@cascade*`;
/** Les valeurs du choix que pose une étape, par leur id. */
const CHOIX_DE_L_ETAPE = 'jetRegler@cascade#choix/';
type Zones = Partial<Pick<ZonesDeLEcran, 'groupe.heros' | 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>>;
/** `passe` : la fenêtre n'a rien à faire lire, l'écran en joue le geste (`passerLaPauseNue`) ; `sansAttendre` : celui d'un dé que rien ne décide l'est de même, et son issue le temps de la lire (`.lue`) ; `enBandeau` : elle laisse la main au terrain, au pied de l'écran ; `decor` : celui de l'écran où elle s'ouvre (HTML), qui tient lieu de gravure. */
export interface VueDeLaFenetre { zones: Zones; rencontre: RencontreEnScene | null; gravure?: string | null; refus: string | null; passe?: boolean; sansAttendre?: boolean; enBandeau?: boolean; decor?: string }

/** Ce que le kit écrit lui-même à la fenêtre. */
const MOTS = { decision: 'À vous de choisir', suite: 'Continuer', vous: 'Votre bande' };
/** Où deux bandes se trouvent. */
const RUE_DE_LA_RENCONTRE = 'moment-rencontre';

/** Un dé se joue-t-il à la fenêtre des zones `z` ? */
const auJet = (z: Zones): boolean => [...(z['fenetre.corps'] ?? []), ...(z['groupe.heros'] ?? []).flatMap((h) => h.elements)].some(auDe);
/** L'élément `e` est-il l'un de ceux que `fenetreDuCombat` place : qui tient la fenêtre, ce qu'elle annonce, le Coup Critique ? */
const estPlace = (e: Element): boolean => e.type === 'entite' && /^(heros\/|autre\/|annonce$|critique$)/.test(e.id);

type Question = { nom: string; valeurs: readonly Bouton[]; corps?: string; bascule?: string };
/** Les choix parmi `els`, sous le nom de qui choisit (`qui`) ou le leur. */
const questionsDe = (els: readonly Element[], qui?: string): Question[] =>
  els.flatMap((e) => (e.type === 'choix' || e.type === 'liste' ? [{ nom: [qui, e.libelle].filter(Boolean).join(' · '), valeurs: e.valeurs, corps: e.corps, bascule: e.bascule }] : []));

/** L'appel que joue le bouton `b`, s'il en joue un seul. */
const appelDe = ({ jeu }: { jeu: Jeu }): Appel | null => ('type' in jeu ? jeu : null);
/** Le geste qui ne fait que valider la question seule de la fenêtre : le seul qu'elle offre, ou celui qu'ouvrira le choix d'une étape. */
function validation([question, ...autres]: readonly Question[], gestes: readonly Bouton[]): Appel | null {
  if (!question || autres.length || gestes.length > 1 || !question.valeurs.some(appelDe)) return null;
  if (gestes.length) return appelDe(gestes[0])?.type === VALIDER_LE_JET ? appelDe(gestes[0]) : null;
  return question.valeurs.every((b) => b.id.startsWith(CHOIX_DE_L_ETAPE)) ? { type: VALIDER_LE_JET, args: ['cascade'] } : null;
}

/** Le choix que joue Entrée à la question seule `q` que son clic valide : celui déjà pris, sinon celui que le jeu recommande, sinon le premier ouvert. */
const mene = ({ valeurs }: Question): Bouton | undefined => valeurs.find((b) => b.presse) ?? valeurs.find((b) => b.focus && b.refus === null) ?? valeurs.find((b) => b.refus === null);

/** Ce qu'entraîne la valeur `b` : son détail, sans la puce d'une liste à une seule entrée, sinon ce que dit sa page. */
const precisionDe = (b: Bouton): string | null => b.detail?.replace(/^[-*] (?=[^\n]*$)/, '') ?? (b.page?.elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : e.type === 'puce' && e.id === 'marque' ? [[e.valeur, e.libelle].filter(Boolean).join(' ')] : [])).join(' · ') || null);

/** Le geste `b`, le prix que son survol donne à une influence du jet écrit sur lui. */
const avecSonPrix = (b: Bouton): Bouton => ({ ...b, detail: b.detail ?? (b.apercu?.lignes?.map((l) => `${l.nom} ${l.valeur}`).join(' · ') || null) });

/** Ce que joue le clic d'une valeur : elle, puis `valider` s'il la suit. */
function jeuDuChoix(b: Bouton, valider: Appel | null): Jeu {
  const appel = appelDe(b);
  return valider && appel ? { suite: [appel, valider] } : b.jeu;
}

/** Une valeur à la ligne : son dessin, son nom, ce qu'elle entraîne, la raison qui la ferme, ce qu'elle fait au survol ; `valider` : ce que le même clic joue ensuite. */
function ligneDuChoix(b: Bouton, k: number, valider: Appel | null, d: DessinsDeLHote, tenue = b.presse): string {
  return ligneDeScene({
    tete: b.icone ? peinture(b.icone, d) : '', dit: b.apercu?.texte, nom: b.libelle, precision: b.refus === null ? precisionDe(b) : null, ...(b.exige ? { marques: `<em>${esc(b.exige)}</em>` } : {}), tenue, designe: designe('bouton', b.id), fermee: b.refus, ...(k < 9 ? { touche: String(k + 1) } : {}),
    attrs: joue(jeuDuChoix(b, valider)),
  });
}

/** Les lettres qu'une puce tient à côté de son nom. */
const LETTRES_DE_LA_PUCE = 24;
/** Les valeurs ouvertes `valeurs` d'un réglage du jet, en puces ; vide si l'une en dit trop pour la sienne. */
const enPuces = (valeurs: readonly Bouton[]): string => (valeurs.some((b) => (precisionDe(b) ?? '').length > LETTRES_DE_LA_PUCE) ? ''
  : pucesDeScene(valeurs.filter((b) => b.refus === null || b.presse).map((b) => ({ nom: b.libelle, valeur: precisionDe(b), tenue: b.presse, attrs: gesteDe(b) }))));
const gesteDe = (b: Bouton): string => `${designe('bouton', b.id)} ${joue(b.jeu)}`;
/** Le réglage `q` d'un jet, sous son nom : la Localisation visée sur un corps, oui ou non à un loquet, des armes à leur dessin, sinon des mots ; vide si l'un de ces mots en dit trop. */
function reglageDuJet({ nom, valeurs, corps, bascule }: Question, d: DessinsDeLHote): string {
  const titre = nom ? `<h3>${esc(nom)}</h3>` : '', ouvertes = valeurs.filter((b) => b.refus === null || b.presse), figure = corps === undefined ? undefined : d.figurine?.(corps, true);
  if (figure) return corpsDeScene({
    nom, figure, lieux: ouvertes.flatMap((b) => (b.localisation ? [{ localisation: b.localisation, nom: b.libelle, valeur: precisionDe(b), tenue: b.presse, attrs: gesteDe(b) }] : [])), ailleurs: enPuces(valeurs.filter((b) => !b.localisation)),
  });
  const oui = valeurs.find((b) => b.id === bascule), non = valeurs.find((b) => b !== oui);
  if (oui && non) { const autre = oui.presse ? non : oui; return basculeDeScene({ nom, valeur: precisionDe(oui), allumee: oui.presse, attrs: gesteDe(autre), fermee: autre.refus }); }
  if (ouvertes.length && ouvertes.every((b) => b.icone)) return titre + chosesDeScene(ouvertes.map((b) => ({ dessin: b.icone, nom: b.libelle, valeur: precisionDe(b), tenue: b.presse, attrs: gesteDe(b) })), d, { choisir: true });
  const mots = enPuces(valeurs);
  return mots && titre + mots;
}

const signeDeBande = ({ icone, nom, dit }: SigneDeBande, d: DessinsDeLHote): string => `<span${auSurvol(dit)}>${peinture(icone, d)}${esc(nom)}</span>`;
const camp = (classe: string, nom: string, signes: readonly SigneDeBande[], membres: readonly string[], parRang: number, d: DessinsDeLHote): string =>
  `<article class="${classe}"><header><h3>${esc(nom)}</h3><p>${signes.map((x) => signeDeBande(x, d)).join('')}</p></header>${troupeDeScene(membres, d, { versLaGauche: classe !== 'siens', parRang })}</article>`;
/** Les bandes que l'écran montre au large, et ce que chacune tient alors par rang ; au-delà, serrées. */
const AU_LARGE = { bandes: 2, parRang: 6, serres: 4 };
/** Les bandes face à face : celle du groupe, puis chacune de celles qu'elle croise, prêtes à se battre ou `neutre`. */
const enFace = ({ combien, siens, bandes }: RencontreEnScene, d: DessinsDeLHote): string => {
  const serre = bandes.length > AU_LARGE.bandes, parRang = serre ? AU_LARGE.serres : AU_LARGE.parRang;
  return `<div class="gs-en-face${serre ? ' serre' : ''}" style="--bandes:${bandes.length}">${camp('siens', MOTS.vous, [combien], siens, parRang, d)}${
    bandes.map((b) => camp(b.neutre ? 'neutre' : 'hostile', b.nom, b.signes, b.membres, parRang, d)).join('')}</div>`;
};

export function fenetreDeScene({ zones: z, rencontre, gravure = rencontre && RUE_DE_LA_RENCONTRE, refus, passe, sansAttendre, enBandeau, decor = '' }: VueDeLaFenetre, d: DessinsDeLHote): string {
  const [titres, etape, corps, reglages, gestes] = [z['fenetre.titre'] ?? [], z['fenetre.etape'] ?? [], z['fenetre.corps'] ?? [], z['fenetre.reglages'] ?? [], (z['fenetre.gestes'] ?? []).filter((e) => e.id !== TOUTE_LA_SUITE)];
  const intitule = titres.map((l) => l.texte).join(' '), question = estUneQuestion(titres);
  const heros = z['groupe.heros'] ?? [];
  // En bande, chacun met sa Chance et choisit son Test à sa ligne, et un seul bouton lance tous les dés.
  const bande = rangeesDeLaBande(z), auxRangees = reglages.filter((e) => deLaRangee(e, bande));
  const questions = [...heros.flatMap((h) => questionsDe(h.elements, h.nom)), ...questionsDe([...corps, ...reglages.filter((e) => !auxRangees.includes(e)), ...gestes])];
  const tousLesDes = bande.length > 0 && gestes.some((e) => e.id === `${LANCER_LE_JET}@cascadeEnBande*`);
  const joues = [...heros.flatMap((h) => h.elements), ...gestes].filter((e): e is Bouton => e.type === 'bouton' && !('fiche' in e.jeu));
  const boutons = joues.filter((e) => !deLaRangee(e, bande) && !(tousLesDes && e.id === `${LANCER_LE_JET}@cascadeEnBande`)).map(avecSonPrix);
  const lance = auJet(z), placee = lance || corps.some(estPlace), course = courseDe(corps), dansLeCorps = !placee ? corps : course ? [course] : [];
  const reste = [...dansLeCorps, ...reglages, ...gestes].filter((e) => e.type !== 'ligne' && e.type !== 'choix' && e.type !== 'liste' && e.type !== 'bouton');
  const jete = lance ? [...corps, ...heros.flatMap((h) => h.elements)].find((e) => e.type === 'jet') : undefined;
  const demande = question ? intitule : '', valeurs = questions.flatMap((q) => q.valeurs);
  const situe = etape.flatMap((e) => (e.type === 'ligne' ? e.texte.split(' · ') : [])).filter((x) => !valeurs.some((b) => b.libelle.includes(x))).join(' · ');
  const dits = rencontre || placee ? [] : [demande, situe, ...corps.flatMap((e) => (e.type === 'ligne' ? [e.texte, e.detail ?? ''] : []))];
  const valider = lance ? null : validation(questions, boutons), seule = !lance && questions.length === 1 && (!!valider || !boutons.length);
  // Une seule réponse ouverte n'est pas un choix : elle s'offre comme tout geste qui passe à la suite.
  const reponse = seule && valider && questions[0].valeurs.length === 1 && questions[0].valeurs[0].refus === null ? questions[0].valeurs[0] : undefined;
  let rang = 0;
  const lignes = reponse ? '' : questions.map((q) => {
    const titre = (questions.length > 1 || !seule) && q.nom ? `<h3>${esc(q.nom)}</h3>` : '';
    return (lance && reglageDuJet(q, d)) || titre + ((enBandeau && enPuces(q.valeurs)) || q.valeurs.map((b) => ligneDuChoix(b, rang++, valider, d, seule ? b === mene(questions[0]) : b.presse)).join(''));
  }).join('');
  const premier = valider ? undefined : boutons.find((b) => b.focus) ?? boutons[0], autres = valider ? [] : boutons.filter((b) => b !== premier && (!lance || b.refus === null));
  const enLignes = !questions.length && !placee && boutons.length > 1;
  // Renoncer au jet se tient à côté de son lancer, pas parmi ce qui le règle.
  const renoncer = lance ? autres.find((b) => appelDe(b)?.type === ANNULER_LE_JET) : undefined;
  const choix = lignes + (lance ? autres.filter((b) => b !== renoncer).map((b) => ligneDuChoix(b, rang++, null, d, false)).join('') : outilsDeScene(autres.map((b) => ({ nom: b.libelle, attrs: joue(b.jeu), designe: designe('bouton', b.id), fermee: b.refus }))));
  const suite = reponse ? appelDeScene({ nom: reponse.libelle, precision: precisionDe(reponse) ?? undefined, touche: 'Entrée', designe: designe('bouton', reponse.id), attrs: joue(jeuDuChoix(reponse, valider)) })
    : premier ? appelDeScene({ nom: lance && appelDe(premier)?.type === VALIDER_LE_JET ? MOTS.suite : premier.libelle, precision: premier.detail ?? undefined, touche: 'Entrée', designe: designe('bouton', premier.id), attrs: joue(premier.jeu), fermee: premier.refus }) : '';
  const fin = renoncer ? `<div class="gs-decision">${outilDeScene({ nom: renoncer.libelle, touche: String(rang + 1), designe: designe('bouton', renoncer.id), attrs: joue(renoncer.jeu), fermee: renoncer.refus })}${suite}</div>` : suite;
  const pied = enLignes ? boutons.map((b, k) => ligneDuChoix(b, k, null, d, b === premier)).join('') : lignes && suite ? `<div class="gs-choix">${choix}</div>${fin}` : choix + fin;
  // Une pause que rien n'occupe : ce qu'elle annonce et le geste qui la passe, ou le dé que rien ne décide.
  const auGeste = (type: string) => sansAttendre && (lance || bande.length > 0) && !questions.length && !auxRangees.length && boutons.length > 0 && boutons.every((b) => appelDe(b)?.type === type && b.refus === null)
    && joues.every((b) => !deLaRangee(b, bande) || b.refus !== null || appelDe(b)?.type === type);
  const duSeulDe = auGeste(LANCER_LE_JET), lue = auGeste(VALIDER_LE_JET);
  const nue = passe || duSeulDe || !enBandeau && corps.every((e) => e.id === 'annonce') && !!premier && !questions.length && !auxRangees.length && !reste.length && !demande && !autres.length;
  return `<div class="gs-devant gs-chrome gs-fenetre${lance ? ' au-jet' : ''}${lance || (questions.length ? rang : enLignes ? boutons.length : 0) > 1 ? ' en-deux' : ''}${nue ? ' nue' : lue ? ' lue' : ''}${gravure || decor ? ' a-gravure' : ''}${rencontre ? ' affiche' : ''}${enBandeau ? ' gs-moment' : ''}">${gravure ? gravureDeScene(gravure, d) : decor}${rencontre ? enFace(rencontre, d) : ''}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}${panneauDeScene({
    titre: rencontre?.reponse ?? (question ? jete?.libelle ?? MOTS.decision : intitule), dit: titres.map((l) => l.detail ?? '').join(' ').trim(), sousTitre: rencontre?.lieu, pied,
    corps: (bande.length ? bandeAuJet(z, bande, d) : placee ? jetDeScene({ ...z, 'fenetre.corps': corps.filter((e) => e !== course) }, [demande, situe.includes(intitule) ? '' : situe].filter(Boolean).join(' · '), d) : '') + paragraphes(dits.filter((x) => question || x !== intitule)) + aLaSuite(reste, d),
  }, d)}</div>`;
}
