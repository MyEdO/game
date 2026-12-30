/**
 * LA CRÉATION D'UN PERSONNAGE EN SCÈNE (MyEdO/game#7827 ; MyEdO/game#7875) : le personnage debout et ses étapes, chacune avec ce qu'elle a
 * retenu ; ce qui se choisit à l'étape ouverte ; à droite ce que dit le livre de ce qui est choisi ou regardé, et le geste qui avance.
 * Elle lit les zones de la création (`zonesDeLaCreation`) dans l'ordre de `CREATION`. Chaînes HTML que dessinent
 * `piecesDeScene.css` et `grandeScene.css`.
 */
import type { ZonesDeLaCreation } from '../../src/hote/creation';
import type { Bouton, Element, Entite, Formulaire, Jet, Puce } from '../../src/hote/elements';
import { CREATION } from './creation';
import { designe, elementDe, elementsDeLaPlace, gesteDeLaPuce, gesteDuBouton, joue, type DessinsDeLHote } from './elements';
import { saisieDeScene } from './elementsDeScene';
import { apercuDe, esc } from './kit';
import type { DispositionDeLEtape, PlaceDuParcours } from './parcours';
import { enLigne, prose } from './pages';
import {
  appelDeScene, familleDeScene, fondDeLEmpire, jaugeDeScene, ligneDeScene, mesureDeScene, modesDeScene, pageDeScene, panneauDeScene, piedDeScene, pucesDeScene, scoresDeScene, tuileDeScene,
} from './piecesDeScene';
import { dansLesPages } from './pieces';

export interface VueDeLaCreation {
  zones: Pick<ZonesDeLaCreation, 'groupe.gestes' | 'creation.titre' | 'creation.corps' | 'creation.gestes'>;
  /** L'id de ce que le joueur regarde ; vide, ce que l'étape a retenu. */
  regarde: string;
  refus: string | null;
  /** Hors de toute partie : elle porte son paysage, et la quitter la met de côté. */
  seule?: true;
}

/** Ce que le kit écrit lui-même à la création. */
const MOTS = { quitter: 'Abandonner', laisser: 'Finir plus tard', perdu: 'Tout ce que vous avez choisi sera perdu : cliquez encore pour abandonner.', retenu: 'Votre personnage', px: 'PX', competences: 'Compétences', talents: 'Talents' };
/** Les valeurs au plus d'un choix en segments, et les lettres au plus de chacune. */
const SEGMENTS = 4, LETTRES = 22;
/** Les valeurs au plus d'un compteur qui tient sur une demi-largeur. */
const COURT = 2;
/** Les lettres au plus d'une étape et de son gain sur une ligne. */
const LETTRES_DE_L_ETAPE = 28;
/** Les lettres au plus de ce que dit une puce. */
const LETTRES_DE_LA_PUCE = 28;

type AvecValeurs = Extract<Element, { type: 'choix' | 'liste' }>;
const aDesValeurs = (e: Element): e is AvecValeurs => e.type === 'choix' || e.type === 'liste';
const puces = (els: readonly Element[]): Puce[] => els.filter((e): e is Puce => e.type === 'puce');
const h3 = (titre: string): string => `<h3>${esc(titre)}</h3>`;
const pageDe = (e: Element): Entite | undefined => ('page' in e ? e.page : undefined);
const gains = (page: Entite | undefined): string[] => puces(page?.elements ?? []).filter((p) => p.id.startsWith('gain/')).map((p) => p.valeur ?? p.libelle);
/** Une page a-t-elle de quoi se lire à droite : un texte, un jet, des choses ? */
const seLit = (page: Entite | undefined): page is Entite => !!page?.elements.some((x) => x.type === 'ligne' || x.type === 'entite' || x.type === 'jauge' || (x.type === 'puce' && !/^(gain\/|plage$|carac$|de$)/.test(x.id)));
/** Les attributs qui ouvrent à droite la page de `e`, ou à défaut celle de `parent`. */
const regarder = (e: Element, parent?: Element): string => {
  const lu = [e, ...(parent ? [parent] : [])].find((x) => seLit(pageDe(x)));
  return `data-detail="${esc(lu?.id ?? '')}"`;
};
const attrsDe = (b: Bouton, parent?: Element): string => `${joue(b.jeu)} ${regarder(b, parent)}${apercuDe(b.apercu)}`;

/** Un choix dont chaque valeur est un nombre. */
const estCompteur = (c: AvecValeurs): boolean => c.valeurs.length > 0 && c.valeurs.every((b) => /^[+−-]?\d+$/.test(b.libelle));
/** Ce qu'il reste à répartir du compteur `c`, vide quand il n'en dit rien. */
const aRepartir = (c: AvecValeurs): string => {
  const j = elementDe(c.page?.elements ?? [], 'jauge', 'reste');
  return j?.max ? mesureDeScene({ nom: j.libelle, valeur: `${j.courant} sur ${j.max}`, barre: jaugeDeScene(j.courant, j.max) }) : '';
};

/** Une valeur à la ligne : son nom, ce qu'elle vaut au dé et en gains. */
function valeur(b: Bouton, parent: Element): string {
  const plage = elementDe(b.page?.elements ?? [], 'puce', 'plage')?.valeur;
  const marques = [plage, ...gains(b.page)].filter(Boolean).map((x) => `<em>${esc(x!)}</em>`).join('');
  return ligneDeScene({ nom: b.page?.nom && gains(b.page).length ? b.page.nom : b.libelle, marques, precision: b.detail, tenue: b.presse, designe: designe('bouton', b.id), attrs: attrsDe(b, parent), fermee: b.refus });
}

/** Un nombre à prendre : son nom, qui ouvre ce qu'il règle, puis toutes ses valeurs, la sienne pleine. */
function nombre(c: AvecValeurs, regardee: boolean): string {
  const nom = c.page?.nom && c.id.startsWith('carac/') ? c.page.nom : c.libelle;
  const apercu = apercuDe(c.apercu ?? puces(c.page?.elements ?? []).find((p) => p.apercu)?.apercu);
  return `<div class="gs-compteur${regardee ? ' tenu' : ''}${c.valeurs.length <= COURT ? ' court' : ''}" ${designe(c.type, c.id)}>${seLit(c.page) ? `<button type="button" ${regarder(c)}${apercu}>${esc(nom)}</button>` : `<b${apercu}>${esc(nom)}</b>`}<span>${c.valeurs.map((v) =>
    `<button type="button" aria-pressed="${v.presse}" ${gesteDuBouton(v)} ${regarder(v, c)}${v.refus ? ` data-bulle="${esc(v.refus)}"` : ''}>${esc(v.libelle)}</button>`).join('')}</span></div>`;
}

/** Un choix : quelques mots en segments, sinon, ou en `colonne`, une ligne par valeur ; une longue liste que `replie` range sous son nom. */
function choix(c: AvecValeurs, replie: boolean, colonne: boolean): string {
  const nus = !colonne && c.valeurs.length <= SEGMENTS && c.valeurs.every((v) => v.libelle.length <= LETTRES && !v.detail && v.refus === null && !seLit(v.page) && !gains(v.page).length);
  if (nus) return `${h3(c.libelle)}${modesDeScene(c.valeurs.map((v) => ({ nom: v.libelle, attrs: `${designe('bouton', v.id)} ${attrsDe(v, c)}`, tenue: v.presse })))}`;
  const lignes = c.valeurs.map((v) => valeur(v, c)).join('');
  const pris = c.valeurs.find((v) => v.presse);
  return replie ? familleDeScene({ groupe: c.id, nom: pris ? `${c.libelle} : ${pris.libelle}` : c.libelle, combien: c.valeurs.filter((v) => v.refus === null).length, precision: null, lignes, ouverte: !pris }) : `${h3(c.libelle)}<div class="gs-lignes">${lignes}</div>`;
}

/** Un geste de l'étape : ce qu'il fait et ce qu'il rapporte ; celui qui se tient reste allumé. */
const geste = (b: Bouton): string => (b.refus !== null ? ligneDeScene({ nom: b.page?.nom ?? b.libelle, fermee: b.refus })
  : tuileDeScene({ nom: b.page?.nom ?? b.libelle, precision: gains(b.page).join(', ') || b.detail, attrs: `${designe('bouton', b.id)} ${attrsDe(b)}`, tenue: b.presse }));
const jet = (j: Jet): string => ligneDeScene({ nom: j.libelle, precision: j.detail, marques: `<em>${esc(j.resultat ?? '')}</em>`, ...(seLit(j.page) ? { attrs: regarder(j) } : {}) });

const estScore = (p: Puce): boolean => !p.id.startsWith('competence/') && p.libelle.length <= 4 && p.valeur !== null && /^[+−-]?\d+$/.test(p.valeur);
/** Les attributs de la puce `p` quand elle se `presse` : ce qui l'ouvre à droite ; aucun quand rien ne s'y lit. */
const attrsDeLaPuce = (p: Puce, presse: boolean): string | undefined => (presse && seLit(p.page) ? `${gesteDeLaPuce(p)} ${regarder(p)}` : undefined);
/** Des puces ensemble : les chiffres en scores, un long mot sur sa ligne, le reste à la file. */
function desPuces(ps: readonly Puce[], presse: boolean, regarde = ''): string {
  const scores = ps.filter(estScore), longues = ps.filter((p) => (p.valeur ?? '').length > LETTRES_DE_LA_PUCE), autres = ps.filter((p) => !scores.includes(p) && !longues.includes(p));
  return scoresDeScene(scores.map((p) => ({ valeur: p.valeur!, nom: p.libelle, mal: p.ton === 'alerte', bulle: p.detail ?? undefined, attrs: attrsDeLaPuce(p, presse), tenue: p.id === regarde })), scores.length > 10 ? 6 : 5)
    + pucesDeScene(autres.map((p) => ({ nom: p.libelle, valeur: p.valeur, mal: p.ton === 'alerte' || p.ton === 'echec', attrs: attrsDeLaPuce(p, presse), apercu: apercuDe(p.apercu), tenue: p.id === regarde })))
    + longues.map((p) => ligneDeScene({ nom: p.libelle, precision: p.valeur })).join('');
}

/** Ce que l'étape fait écrire, joué dès que c'est écrit. */
const ecrit = (f: Formulaire): string => `<form class="gs-formulaire" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit" data-au-fil>${f.champs.map(saisieDeScene).join('')}</form>`;

/** Les éléments `els` à la suite, chacun à sa pièce, ceux d'une sorte ensemble ; ce qu'ils ont à répartir en commun une seule fois ; `suivent` : ceux qui dépendent du précédent ; en `colonne`, à l'étroit. */
function aLaSuite(els: readonly Element[], regarde: string, suivent: ReadonlySet<Element>, colonne = false): string {
  const rendus: string[] = [];
  for (let k = 0; k < els.length;) {
    const e = els[k];
    const memes = els.slice(k).findIndex((x) => x.type !== e.type);
    const suite = memes < 0 ? els.slice(k) : els.slice(k, k + memes);
    if (e.type === 'puce') { rendus.push(desPuces(puces(suite), true, regarde)); k += suite.length; continue; }
    if (e.type === 'bouton') { rendus.push(`<div class="gs-gestes">${(suite as Bouton[]).map(geste).join('')}</div>`); k += suite.length; continue; }
    if (aDesValeurs(e)) {
      const deNombres = suite.filter(aDesValeurs).findIndex((c) => !estCompteur(c));
      const compteurs = suite.filter(aDesValeurs).slice(0, deNombres < 0 ? undefined : deNombres);
      if (compteurs.length) {
        const jauges = [...new Set(compteurs.map(aRepartir))].filter(Boolean);
        rendus.push(jauges.length > 1 ? compteurs.map((c) => aRepartir(c) + nombre(c, c.id === regarde)).join('') : jauges.join('') + `<div class="gs-compteurs">${compteurs.map((c) => nombre(c, c.id === regarde)).join('')}</div>`);
        k += compteurs.length;
        continue;
      }
      rendus.push(choix(e, suivent.has(e) && e.valeurs.length > SEGMENTS, colonne));
    } else if (e.type === 'jet') rendus.push(jet(e));
    else if (e.type === 'ligne') rendus.push(`<p>${enLigne(e.texte)}</p>`);
    else if (e.type === 'formulaire') rendus.push(ecrit(e));
    else if (e.type === 'entite') rendus.push(h3(e.nom) + aLaSuite(e.elements, regarde, suivent, colonne));
    k += 1;
  }
  return rendus.join('');
}

/** Ce que dit la page `page`, à droite : ses chiffres, ses choses par rubrique, son texte ; ce qu'elle énumère s'y lit, et se choisit au milieu. */
function detail(page: Entite, d: DessinsDeLHote): string {
  const corps: string[] = [];
  let file: Puce[] = [];
  const vider = () => { corps.push(desPuces(file, false)); file = []; };
  for (const e of page.elements) {
    if (e.type === 'puce') { if (!e.id.startsWith('gain/') && e.id !== 'fait/reserves') file.push(e); continue; }
    vider();
    if (e.type === 'ligne' && e.id !== 'sous') corps.push(prose([e.texte], e.id, { table: d.table }));
    else if (e.type === 'jauge' && e.max) corps.push(mesureDeScene({ nom: e.libelle, valeur: `${e.courant} sur ${e.max}`, barre: jaugeDeScene(e.courant, e.max) }));
    else if (e.type === 'entite' && e.elements.length) corps.push(h3(e.nom) + desPuces(puces(e.elements), false));
    else if (aDesValeurs(e)) corps.push(h3(e.libelle) + pucesDeScene(e.valeurs.map((v) => ({ nom: v.libelle, pale: v.refus !== null && !v.presse }))));
    else if (e.type === 'fond') corps.push(`<div class="gs-ciel">${d.fond(e.fond)}</div>`);
  }
  vider();
  return corps.join('');
}

/** Le personnage tel qu'il est : son état civil et son profil, ce que `corps` y ajoute, ses Compétences, ses Talents. */
function personnage(porteur: Entite, corps: readonly Element[]): string {
  const siennes = puces(porteur.elements).filter((p) => p.id !== 'px');
  const de = (prefixe: string) => siennes.filter((p) => p.id.startsWith(prefixe));
  const competences = de('competence/'), talents = de('talent/'), dits = new Set(siennes.map((p) => p.libelle));
  return desPuces([...siennes.filter((p) => !competences.includes(p) && !talents.includes(p)), ...puces(corps).filter((p) => p.id !== 'nom' && p.id !== 'px' && !dits.has(p.libelle))], false)
    + (competences.length ? h3(MOTS.competences) + desPuces(competences, false) : '') + (talents.length ? h3(MOTS.talents) + desPuces(talents, false) : '');
}

/** Les titres que `e` porte lui-même. */
const titresDe = (e: Element): string[] => (aDesValeurs(e) ? [e.libelle] : e.type === 'formulaire' ? e.champs.flatMap((c) => ('libelle' in c && c.libelle ? [c.libelle] : [])) : []);

/** Une place de l'étape et ses éléments. */
interface Rubrique { nom: string; place: PlaceDuParcours; els: readonly Element[] }

/** Les rubriques de l'étape `x` sur les éléments `corps` : chaque place dans l'ordre de l'étape, ce qui dépend d'un élément à sa suite, puis ce qu'aucune ne prend. */
function rubriquesDe(x: DispositionDeLEtape, corps: readonly Element[]): { rubriques: Rubrique[]; suivent: Set<Element> } {
  const lire = (ids: readonly string[]) => elementsDeLaPlace({ zone: 'corps', ids }, { corps });
  const places = Object.entries(x.choix).filter(([, p]) => !p.lit);
  const pris = new Set<Element>(), suivent = new Set<Element>();
  const dependants = new Set(lire(Object.values(x.detail.avec ?? {}).flat()));
  const prendre = (els: readonly Element[]) => els.filter((e) => !pris.has(e) && !dependants.has(e)).flatMap((e) => {
    pris.add(e);
    const [cle, prefixes] = Object.entries(x.detail.avec ?? {}).find(([c]) => e.id === c || (c.endsWith('/') && e.id.startsWith(c))) ?? ['', []];
    const siens = prefixes.flatMap((p) => corps.filter((s) => s.id === `${p}${cle.endsWith('/') ? e.id.slice(cle.length) : ''}` && !pris.has(s)));
    for (const s of siens) { pris.add(s); suivent.add(s); }
    return [e, ...siens];
  });
  const nommes = places.map(([nom, place]) => ({ nom, place, els: place.ids ? prendre(lire(place.ids)) : [] }));
  const lus = new Set<Element>(lire(x.detail.ids).filter((e) => !aDesValeurs(e)));
  const restes = [...prendre(corps.filter((e) => !lus.has(e) && !CREATION.gains.includes(e.id))), ...corps.filter((e) => dependants.has(e) && !pris.has(e))];
  const sansIds = nommes.find((r) => !r.place.ids) ?? nommes[nommes.length - 1];
  sansIds.els = [...sansIds.els, ...restes];
  return { rubriques: nommes.filter((r) => r.els.length), suivent };
}

export function creationDeScene({ zones: z, regarde, refus, seule }: VueDeLaCreation, d: DessinsDeLHote): string {
  const [abandonner] = z['groupe.gestes'], porteur = abandonner.page!, etapes = z['creation.titre'][0].etapes!, corps = z['creation.corps'];
  const rang = etapes.findIndex((b) => b.presse), ouverte = etapes[rang];
  const x: DispositionDeLEtape = CREATION.etapes[ouverte.id as keyof typeof CREATION.etapes];
  const { rubriques, suivent } = rubriquesDe(x, corps);
  const rendre = ({ nom, place, els }: Rubrique): string => `<section>${place.rubrique && !els.some((e) => titresDe(e).includes(place.rubrique!)) && !els.every((e) => e.type === 'bouton' || e.type === 'jet') ? h3(place.rubrique) : ''}${aLaSuite(els, regarde, suivent, nom.startsWith('colonne-'))}</section>`;
  const [cotes, autres] = [rubriques.filter((r) => r.nom.startsWith('colonne-')), rubriques.filter((r) => !r.nom.startsWith('colonne-'))];
  const milieu = cotes.length
    ? rubriques.flatMap((r) => (r === cotes[0] ? [`<div class="gs-colonnes">${cotes.map(rendre).join('')}</div>`] : autres.includes(r) ? [rendre(r)] : [])).join('')
    : rubriques.map(rendre).join('');
  const lisibles = [...corps, ...corps.flatMap((e) => (aDesValeurs(e) ? e.valeurs : [])), ...dansLesPages(corps)].filter((e) => seLit(pageDe(e)));
  const retenus = elementsDeLaPlace({ zone: 'corps', ids: x.detail.ids }, { corps }).flatMap((e): Element[] => (aDesValeurs(e) ? [...e.valeurs.filter((v) => v.presse), e] : [e]));
  const vu = lisibles.find((e) => e.id === regarde) ?? retenus.find((e) => e.id === 'bagage') ?? retenus.find((e) => lisibles.includes(e) && pageDe(e)!.elements.some((l) => l.type === 'ligne'));
  const page = vu && pageDe(vu);
  const px = elementDe(porteur.elements, 'puce', 'px');
  const gestes = z['creation.gestes'], avance = gestes[gestes.length - 1], suivante = etapes[rang + 1];
  const acquis = (b: Bouton) => elementDe(porteur.elements, 'entite', `acquis/${b.id}`);
  const etape = (b: Bouton): string => {
    const valeur = elementDe(acquis(b)?.elements ?? [], 'puce', 'valeur')?.libelle, gagne = gains(acquis(b)), aCote = (b.libelle + gagne.join('')).length <= LETTRES_DE_L_ETAPE;
    return ligneDeScene({
      nom: b.libelle, precision: [valeur, ...(aCote ? [] : gagne)].filter(Boolean).join(' · ') || null, marques: aCote ? gagne.map((g) => `<em>${esc(g)}</em>`).join('') : '',
      ...(b.refus === null ? { tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu) } : {}),
    });
  };
  // À la fin, le personnage entier se lit d'un seul panneau.
  const fini = !suivante && corps.every((e) => e.type === 'puce' && !seLit(e.page));
  return pageDeScene({
    classe: `gs-creation${seule ? ' gs-seule' : ''}`, titre: ouverte.libelle, refus,
    sous: `<p>Étape ${rang + 1} sur ${etapes.length}</p>`,
    outils: [
      ...gestes.slice(0, -1).map((b) => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus })),
      { nom: seule ? MOTS.laisser : MOTS.quitter, touche: 'Échap', designe: designe('bouton', abandonner.id), attrs: `${joue(abandonner.jeu)}${rang > 0 && !seule ? ` data-confirme="${esc(MOTS.perdu)}"` : ''}` },
    ],
    corps: `${seule ? fondDeLEmpire(d) : ''}<div class="gs-heros">${elementDe(porteur.elements, 'puce', 'carriere') ? piedDeScene(porteur.id, undefined, d) : ''}<div class="gs-son-nom"><b>${esc(porteur.nom)}</b>${px && px.valeur !== '0' ? `<small>${esc(px.valeur ?? '0')} ${MOTS.px}</small>` : ''}</div>
      <nav class="gs-etapes">${etapes.map(etape).join('')}</nav></div>
      ${fini ? '' : panneauDeScene({ corps: milieu, cle: ouverte.id }, d)}
      ${panneauDeScene({
        titre: page?.nom ?? MOTS.retenu, sousTitre: page ? elementDe(page.elements, 'ligne', 'sous')?.texte : null, cle: `${ouverte.id}/${vu?.id ?? ''}`, corps: page ? detail(page, d) : personnage(porteur, fini ? corps : []),
        pied: appelDeScene({ nom: avance.libelle, touche: 'Entrée', designe: designe('bouton', avance.id), attrs: joue(avance.jeu), fermee: avance.refus, precision: suivante?.libelle }),
      }, d)}`,
  });
}
