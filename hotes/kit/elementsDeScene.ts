/**
 * LES ÉLÉMENTS DE L'HÔTE EN SCÈNE (MyEdO/game#7875) : chaque élément d'une zone à la pièce qui le dit, pour un écran qui les
 * reçoit sans les connaître d'avance, et ce qu'un formulaire y fait écrire ou choisir. Chaînes HTML que dessinent `piecesDeScene.css` et
 * `grandeScene.css` ; `brancherLesElements` les joue.
 */
import type { Bouton, Curseur, Element, Formulaire, Jet, Puce, Saisie } from '../../src/hote/elements';
import { de, issuesDeLaCourse, type Course } from './epreuve';
import { attenteDes, designe, dessinDuPlan, gesteDeLaPuce, joue, quiJette, saisieALaPlace, type DessinsDeLHote } from './elements';
import { apercuDe, esc, picto } from './kit';
import { prose } from './pages';
import {
  curseurDeScene,
  familleDeScene,
  jaugeDeScene,
  ligneDeScene,
  mesureDeScene,
  modesDeScene,
  outilDeScene,
  pucesDeScene,
  reglageDeScene,
  rondDeScene,
  vieDeScene,
  type GesteDeScene,
  type PuceDeScene,
  blessuresDeScene,
  chosesDeScene,
  chosesLuesDeScene,
  faitsDeScene,
  peinture,
  scoresDeScene,
  type ChoseDeScene,
  type ScoreDeScene,
} from './piecesDeScene';

/** Le geste du bouton `b`, à sa `touche`. */
export const gesteDe = (b: Bouton, touche?: string): GesteDeScene =>
  ({ nom: b.libelle, touche, designe: `${designe('bouton', b.id, null, b.refus === null ? b.detail : null)}${b.presse ? ' aria-pressed="true"' : ''}`, attrs: joue(b.jeu), fermee: b.refus });
/** Le nom entier de la puce `p`, celui de l'entrée qu'elle abrège. */
const nomDe = (p: Puce): string => (p.detail !== null && p.detail === p.apercu?.nom ? p.detail : p.libelle);
/** La puce `p` est-elle une colonne du profil, sa Caractéristique abrégée ? */
export const estDuProfil = (p: Puce): boolean => p.detail !== null && p.detail === p.apercu?.nom && p.libelle !== p.detail;
/** Les Blessures parmi les colonnes d'un profil. */
const estLaVie = (p: Puce): boolean => p.id === 'profil/b' || p.id === 'carac/blessure';
/** Un profil en chiffres, le même sur tous les écrans : ses Blessures en barre (`vie`, sinon celles de ses colonnes `ps`), puis chaque colonne sous son abréviation ; `avec` : ce que l'écran y change. */
export function profilDeScene(ps: readonly Puce[], { vie, attrsDeLaVie, avec = (p) => ({ attrs: p.jeu ? gesteDeLaPuce(p) : undefined, tenue: p.ton === 'reussite' }) }: { vie?: readonly [number, number]; attrsDeLaVie?: string; avec?: (p: Puce) => Partial<ScoreDeScene> } = {}): string {
  const b = ps.find(estLaVie), n = Number(b?.valeur ?? NaN), blessures = vie ?? (Number.isNaN(n) ? undefined : [n, n] as const);
  return (blessures ? blessuresDeScene(blessures, attrsDeLaVie ?? (b && avec(b).attrs)) : '')
    + scoresDeScene(ps.filter((p) => !estLaVie(p)).map((p) => ({ valeur: p.valeur ?? '–', nom: p.libelle, apercu: apercuDe(p.apercu), mal: p.ton === 'alerte', ...avec(p) })), 6);
}
/** Les réserves de Points `ps` de quelqu'un, chacune à son dessin. */
export const reservesDeScene = (ps: readonly Puce[], d: DessinsDeLHote): string =>
  (ps.length ? `<dl class="gs-reserves">${ps.map((p) => `<div${apercuDe(p.apercu)}><dt>${p.icone ? `<i>${peinture(p.icone, d)}</i>` : ''}${esc(p.libelle)}</dt><dd>${esc(p.valeur ?? '')}</dd></div>`).join('')}</dl>` : '');
export const puceDe = (p: Puce): PuceDeScene =>
  ({ nom: nomDe(p), valeur: p.valeur, tenue: p.ton === 'reussite', mal: p.ton === 'alerte' || p.ton === 'echec', pale: p.ton === 'ferme', ...(p.jeu ? { attrs: gesteDeLaPuce(p) } : {}) });
/** La puce `p` d'une chose qui se dessine. */
export const choseDe = (p: Puce): ChoseDeScene => ({ ...puceDe(p), dessin: p.dessin ?? p.icone, ...(p.jeu ? {} : { apercu: apercuDe(p.apercu) }) });
/** Les puces `ps` : les choses qui se dessinent ensemble, les mots à la file ; `avec` : ce que l'écran y change. */
export function motsEtChoses(ps: readonly Puce[], d: DessinsDeLHote, avec: (p: Puce) => Partial<ChoseDeScene> = () => ({})): string {
  return chosesDeScene(ps.filter(seDessine).map((p) => ({ ...choseDe(p), ...avec(p) })), d) + pucesDeScene(ps.filter((p) => !seDessine(p)).map((p) => ({ ...puceDe(p), ...avec(p) })));
}
/** Le dessin de l'icône que portent les éléments `els`. */
export const signeDe = (els: readonly Element[], d: DessinsDeLHote): string => { const i = els.find((e) => e.type === 'icone'); return i ? peinture(i.icone, d) : ''; };
export const ligneDuBouton = (b: Bouton, marques?: string): string => ligneDeScene({ nom: b.libelle, marques, precision: b.detail?.replace(/\*/g, ''), tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus });

/** Une mesure et sa barre : les Blessures (`attrs`) à leurs couleurs, une charge dépassée à celle de ce qui dessert. */
export const mesure = (nom: string, courant: number, max: number, texte = `${courant} / ${max}`, attrs?: string): string =>
  mesureDeScene({ nom, valeur: texte, attrs, passee: attrs === undefined && courant > max, barre: attrs === undefined ? jaugeDeScene(courant, max) : vieDeScene([courant, max]) });

/** L'écart d'une poursuite : qui l'on chasse ou fuit, sa mesure, et ce qui la finit à chaque bout. */
const distanceDeLaCourse = (c: Course): string =>
  mesureDeScene({ nom: `${c.course.role} : ${c.course.nom}`, valeur: `${c.courant} sur ${c.max}`, barre: jaugeDeScene(c.courant, c.max), cout: issuesDeLaCourse(c).join(' · ') });

/** Le curseur `c`, dit `texte`, sinon en pour cent. */
export const curseurDe = (c: Curseur, texte = `${c.valeur} %`): string =>
  curseurDeScene({ nom: c.libelle, valeur: c.valeur, min: c.min, max: c.max, pas: c.pas, texte, attrs: `${designe('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments }))}"`, ferme: c.refus !== null });

/** Ce qui se règle, à son nom. */
export const reglage = (c: Curseur): string => reglageDeScene({ nom: c.libelle, reglage: curseurDe(c, c.texte ?? String(c.valeur)) });

/** L'adresse d'une part dans une dépense commune, et celle de leur total (`partsDeBourse`). */
export const PART = 'part/', TOTAL = 'part/total';

/** Ce que chacun paie d'une dépense commune parmi `elements`, sous le titre `titre`, sa bourse au survol ; une part qui se règle, à son curseur. MyEdO/game#3004 */
export function partsDeScene(elements: readonly Element[], titre: string): string {
  const puces = de(elements, 'puce').filter((p) => p.id.startsWith(PART) && p.id !== TOTAL), regles = de(elements, 'curseur').filter((c) => c.id.startsWith(PART));
  return puces.length || regles.length ? `<h3>${esc(titre)}</h3>${pucesDeScene(puces.map((p) => ({ nom: p.libelle, valeur: p.valeur, dit: p.detail })))}${regles.map(reglage).join('')}` : '';
}

/** Une saisie à sa place : ce qui s'écrit dans son champ, ce qui se choisit en puces. */
export function saisieDeScene(s: Saisie): string {
  if (s.type === 'fixe') return saisieALaPlace(s, '', ` data-valeur="${esc(JSON.stringify(s.valeur))}"`);
  if (s.type === 'saisieObjet') return saisieALaPlace(s, s.champs.map(saisieDeScene).join(''));
  if (s.type === 'saisieChoix') {
    return saisieALaPlace(s, `<span class="gs-libelle">${esc(s.libelle)}</span>${pucesDeScene(s.valeurs.map((v, k) => ({ nom: v.libelle, attrs: `data-a="valeur" data-k="${k}"`, tenue: v.presse, fermee: v.refus, dit: v.detail })))}`,
      ` data-valeurs="${esc(JSON.stringify(s.valeurs.map((v) => v.valeur)))}"${s.optionnel ? '' : ` data-attente="${esc(s.attente)}"`}`);
  }
  const nombre = s.type === 'saisieNombre';
  return saisieALaPlace(s, `<label><span>${esc(s.libelle)}</span>${s.type === 'saisieMultiligne' ? `<textarea rows="3">${esc(s.valeur)}</textarea>`
    : `<input type="${nombre ? 'number' : 'text'}"${nombre ? ` min="${s.min}" max="${s.max}" step="${s.pas}"` : ''} value="${esc(String(s.valeur))}">`}</label>`);
}
/** Un formulaire : ses saisies dans l'ordre des arguments de son verbe, puis l'outil qui le joue, fermé tant qu'une saisie à choix requise attend sa valeur, ou la raison qui le ferme. */
export const formulaireDeScene = (f: Formulaire): string => `<form class="gs-formulaire" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.map(saisieDeScene).join('')}${
  f.refus === null ? outilDeScene({ nom: f.libelle, designe: 'data-a="formulaire" data-attente', attrs: '', fermee: attenteDes(f.champs) }) : ligneDeScene({ nom: f.libelle, fermee: f.refus })}</form>`;

/** Le jet `j` sur une ligne : qui le tente et quoi, puis son issue, sinon son dé, ses chances ou ce qu'il faut battre. */
const jetEnLigne = (j: Jet, d: DessinsDeLHote): string => ligneDeScene({
  tete: j.combattant ? rondDeScene(j.combattant, undefined, d) : '', nom: quiJette(j) || j.libelle, precision: quiJette(j) ? j.libelle : null, dit: j.detail, designe: designe('jet', j.id, j.ton), apercu: apercuDe(j.apercu),
  marques: esc([j.verdict ?? j.resultat, j.dr].filter(Boolean).join(' · ') || (j.chances ? `${j.chances.pourcent} %` : j.cible ?? '')),
});

/** Les éléments `els` à la suite, chacun à sa pièce : les puces de rang ensemble, un choix en segments, ou en lignes quand une valeur se refuse, une liste repliée sous son nom et la valeur qu'elle tient. */
export function aLaSuite(els: readonly Element[], d: DessinsDeLHote): string {
  const rendus: string[] = [];
  let file: Puce[] = [];
  const vider = () => { rendus.push(motsEtChoses(file, d)); file = []; };
  for (const e of els) {
    if (e.type === 'puce') { file.push(e); continue; }
    vider();
    rendus.push(piece(e, d));
  }
  vider();
  return rendus.join('');
}

const h3 = (titre: string): string => `<h3>${esc(titre)}</h3>`;
const seDessine = (p: Puce): boolean => (p.dessin ?? p.icone) !== undefined;
/** Une rubrique de ce qui se lit : ses choses, celles d'une entité l'une ou l'autre ; ce qui s'y mesure en faits, le reste à la file. */
function rubrique(els: readonly Element[], d: DessinsDeLHote): string {
  const lues = els.filter((e): e is Puce => e.type === 'puce'), chiffrees = lues.filter((p) => estDuProfil(p) && p.valeur !== null), profil = chiffrees.length > 1 ? chiffrees : [];
  const puces = lues.filter((p) => !profil.includes(p)), dites = puces.filter((p) => !seDessine(p));
  return profilDeScene(profil) + chosesLuesDeScene(puces.filter(seDessine).map((p) => ({ ...choseDe(p), apercu: apercuDe(p.apercu) })), d)
    + els.map((e) => (e.type === 'entite' ? chosesDeScene(e.elements.filter((x): x is Puce => x.type === 'puce').map((p) => ({ ...choseDe(p), apercu: apercuDe(p.apercu) })), d, { ou: true }) : e.type === 'ligne' ? ligneDeScene({ nom: e.texte }) : '')).join('')
    + faitsDeScene(dites.flatMap((p) => (p.valeur === null ? [] : [{ libelle: p.libelle, valeur: p.valeur }]))) + pucesDeScene(dites.filter((p) => p.valeur === null).map((p) => ({ nom: p.libelle, apercu: apercuDe(p.apercu) })));
}
/** Ce que le livre et les règles disent d'une chose, partout dans le même ordre : son propos, ses choses et ses faits, ses rubriques, ce qui s'y mesure, puis son texte. */
export function lectureDeScene(els: readonly Element[], d: DessinsDeLHote): string {
  const lignes = els.filter((e) => e.type === 'ligne'), propos = lignes.find((l) => l.id === 'propos');
  return (propos ? `<p class="gs-propos">${esc(propos.texte)}</p>` : '') + rubrique(els.filter((e) => e.type === 'puce'), d)
    + els.map((e) => (e.type === 'entite' && e.elements.length ? h3(e.nom) + rubrique(e.elements, d)
      : e.type === 'jauge' && e.max ? mesure(e.libelle, e.courant, e.max)
      : e.type === 'choix' || e.type === 'liste' ? h3(e.libelle) + pucesDeScene(e.valeurs.map((v) => ({ nom: v.libelle, pale: v.refus !== null && !v.presse, tenue: v.presse }))) : '')).join('')
    + prose(lignes.filter((l) => l !== propos).map((l) => l.texte), 'texte du livre', { table: d.table });
}
/** L'élément `e` à la pièce qui le dit. */
function piece(e: Exclude<Element, Puce>, d: DessinsDeLHote): string {
  switch (e.type) {
    case 'ligne': return e.id.startsWith('groupe/') ? h3(e.texte) : prose([e.texte], e.id, { table: d.table });
    case 'jauge': return e.course ? distanceDeLaCourse({ ...e, course: e.course }) : mesure(e.libelle, e.courant, e.max, e.texte);
    case 'bouton': return ligneDuBouton(e);
    case 'choix': return h3(e.libelle) + (e.valeurs.some((v) => v.refus !== null) ? e.valeurs.map((v) => ligneDuBouton(v)).join('') : modesDeScene(e.valeurs.map((v) => ({ nom: v.libelle, attrs: `${designe('bouton', v.id)} ${joue(v.jeu)}`, tenue: v.presse }))));
    case 'liste': return familleDeScene({ groupe: 'choix', nom: [e.libelle, e.valeurs.find((v) => v.presse)?.libelle].filter(Boolean).join(' : '), combien: e.valeurs.filter((v) => v.refus === null).length, precision: e.refus, lignes: e.valeurs.map((v) => ligneDuBouton(v)).join(''), ouverte: false });
    case 'curseur': return h3(e.libelle) + curseurDe(e, String(e.valeur));
    case 'entite': return h3(e.nom) + aLaSuite(e.elements, d);
    case 'jet': return jetEnLigne(e, d);
    case 'formulaire': return formulaireDeScene(e);
    case 'portrait': return rondDeScene(e.combattant, undefined, d);
    case 'icone': return picto(d.icone(e.icone));
    case 'fond': return d.fond(e.fond);
    case 'paysage': return d.paysage(e.paysage);
    case 'plan': return dessinDuPlan(e, d) + e.points.filter((x) => x.elements.length).map((x) => h3(x.nom) + aLaSuite(x.elements, d)).join('');
    default: return saisieDeScene(e);
  }
}
