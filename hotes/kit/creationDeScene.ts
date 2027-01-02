/**
 * LA CRÉATION D'UN PERSONNAGE EN SCÈNE (MyEdO/game#7827 ; MyEdO/game#7875 ; MyEdO/game#6587) : la frise de ses étapes, chacune avec ce qu'elle a
 * retenu ; à gauche ce que dit le livre de ce qui est choisi ou regardé, au milieu ce qui se choisit, puis le personnage debout devant le décor de son métier et le geste qui avance.
 * Elle lit les zones de la création (`zonesDeLaCreation`) dans l'ordre de `ETAPES_DE_LA_CREATION`. Chaînes HTML que dessinent
 * `piecesDeScene.css` et `grandeScene.css`.
 */
import type { ZonesDeLaCreation } from '../../src/hote/creation';
import type { Bouton, Element, Entite, Formulaire, Jet, Puce } from '../../src/hote/elements';
import { dansLesPages, designe, elementDe, elementsDeLaPlace, gesteDeLaPuce, gesteDuBouton, joue, type DessinsDeLHote } from './elements';
import { choseDe, estDuProfil, lectureDeScene, motsEtChoses, profilDeScene, reservesDeScene, saisieDeScene } from './elementsDeScene';
import { apercuDe, esc } from './kit';
import { aPrendre, carteDuChoix, choixDeScene, valeursPresentees, type Presentee } from './choixDeScene';
import { ETAPES_DE_LA_CREATION, GAINS_D_UNE_ETAPE, type EtapeDeLaCreation, type PlaceDeLEtape } from './etapesDeLaCreation';
import { enLigne } from './pages';
import {
  appelDeScene, carteDeScene, chosesDeScene, etapesDeScene, familleDeScene, fondDeLEmpire, gravureDeScene, jaugeDeScene, ligneDeScene, mesureDeScene, modesDeScene, outilsDeScene, pageDeScene, peinture, regardeeDeScene, rondDeScene, type ChoseDeScene, type GesteDeScene,
} from './piecesDeScene';
import { astreDeScene, figuresDebout, vitrineDeScene } from './vitrineDeScene';

export interface VueDeLaCreation {
  zones: Pick<ZonesDeLaCreation, 'groupe.gestes' | 'creation.titre' | 'creation.corps' | 'creation.gestes'>;
  /** L'id de ce que le joueur regarde ; vide, ce que l'étape a retenu. */
  regarde: string;
  refus: string | null;
  /** Hors de toute partie : elle porte son paysage, et la quitter la met de côté. */
  seule?: true;
}

/** Ce que le kit écrit lui-même à la création. */
const MOTS = { quitter: 'Abandonner', laisser: 'Finir plus tard', perdu: 'Tout ce que vous avez choisi sera perdu : cliquez encore pour abandonner.', px: 'PX', competences: 'Compétences', talents: 'Talents', aChoisir: 'À choisir', reparti: 'Déjà réparti', garder: 'C’est décidé', revenir: 'Revenir', a: (palier: string) => `Compétences à ${palier}`, perdre: (n: number) => (n > 1 ? `${n} points non répartis seront perdus` : '1 point non réparti sera perdu'), encore: 'Cliquez encore pour continuer.' };
/** Les valeurs au plus d'un choix qui ne se replie pas, et les lettres au plus d'une valeur à la file. */
const SEGMENTS = 4, LETTRES = 30;
/** Les choses au plus qui se posent l'une ou l'autre. */
const A_COMPARER = 4;
/** Des valeurs en toutes lettres que l'étape étale au plus. */
const A_ETALER = 12;

/** Le personnage, debout à côté de ce qu'il choisit. */
const debout = (hauteur: number) => ({ debout: [{ x: 50, pied: 2, hauteur, plan: 3 }], sol: [], fond: [] });
const [DEBOUT, EN_GRAND] = [debout(94), debout(128)];

type AvecValeurs = Extract<Element, { type: 'choix' | 'liste' }>;
const aDesValeurs = (e: Element): e is AvecValeurs => e.type === 'choix' || e.type === 'liste';
/** L'attribut qui montre l'écran de la valeur `v` d'un choix important. */
const regarderLeChoix = (v: Presentee): string => `data-detail="${esc(v.id)}"`;
/** Ce que contient la puce `e` quand elle est un bagage : ses objets, chacun sa page (`dansLesPages`). */
const objetsDe = (e: Element): Puce[] => (e.type === 'puce' ? puces(dansLesPages([e])).filter((p) => p.icone && p.page) : []);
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
const faitSur = (nom: string, fait: number, sur: number): string => mesureDeScene({ nom, valeur: `${fait} / ${sur}`, barre: jaugeDeScene(fait, sur) });
/** Ce qui est déjà réparti du compteur `c`, et ce qui est pris de chacun de ses paliers ; vide quand il n'en dit rien. */
const aRepartir = (c: AvecValeurs): string => {
  const jauges = (c.page?.elements ?? []).filter((e) => e.type === 'jauge' && (e.id === 'reste' || e.id.startsWith('palier/')) && e.max);
  return jauges.length ? `<div class="gs-a-repartir">${jauges.map((j) => (j.type === 'jauge' ? faitSur(j.id === 'reste' ? MOTS.reparti : MOTS.a(j.libelle), j.id === 'reste' ? j.max - j.courant : j.courant, j.max) : '')).join('')}</div>` : '';
};

/** Le nom de la valeur `b`, et ce qu'elle vaut au dé et en gains. */
const nomDe = (b: Bouton): string => (b.page?.nom && gains(b.page).length ? b.page.nom : b.libelle);
const marquesDe = (b: Bouton): string[] => [elementDe(b.page?.elements ?? [], 'puce', 'plage')?.valeur, ...gains(b.page)].filter((x) => !!x).map((x) => x!);
/** Une valeur à la ligne. */
const valeur = (b: Bouton, parent: Element): string => ligneDeScene({
  nom: nomDe(b), marques: marquesDe(b).map((x) => `<em>${esc(x)}</em>`).join(''), precision: b.detail, tenue: b.presse, designe: designe('bouton', b.id), attrs: attrsDe(b, parent), fermee: b.refus,
});

/** Un nombre à prendre : on passe de la valeur prise à la plus proche qui s'offre encore ; sa chose ouvre ce qu'il règle. */
function nombre(c: AvecValeurs, regardee: boolean): ChoseDeScene {
  const k = c.valeurs.findIndex((v) => v.presse), libre = (v: Bouton) => v.refus === null;
  const avant = c.valeurs.slice(0, Math.max(0, k)).reverse().find(libre), suite = c.valeurs.slice(k + 1), apres = suite.find(libre);
  const jouer = (v: Bouton | undefined): string | null => (v ? `${gesteDuBouton(v)} ${regarder(v, c)}` : null);
  return {
    designe: designe(c.type, c.id), dessin: c.icone, nom: c.page?.nom && /^(carac|augmentation)\//.test(c.id) ? c.page.nom : c.libelle, valeur: c.valeurs[k]?.libelle ?? '–', attrs: seLit(c.page) ? regarder(c) : undefined,
    apercu: apercuDe(c.apercu ?? puces(c.page?.elements ?? []).find((p) => p.apercu)?.apercu), vu: regardee, dose: { pris: Math.max(0, k), crans: c.valeurs.length - 1, moins: jouer(avant), plus: jouer(apres), ferme: apres ? null : suite[0]?.refus },
  };
}

/** Le décor de la valeur `v`, que sa page montre. */
const decorDe = (v: Bouton): readonly string[] | undefined => elementDe(v.page?.elements ?? [], 'paysage', 'gravure')?.paysage;
/** Le choix dont chaque valeur d'un autre ouvre l'écran, par l'id de cet autre (`EtapeDeLaCreation.ouvre`). */
type Ouvre = Readonly<Record<string, AvecValeurs>>;
/** Les valeurs de `c` qui ont leur décor, chacune une carte, son propos au survol ; celle qui mène à l'écran d'un autre choix, `ouvre`, y passe aussitôt, et la choisie nomme ce qui y est pris. */
const enDecors = (c: AvecValeurs, ouvre: AvecValeurs | undefined, d: DessinsDeLHote): string => `<div class="gs-cartes-de-choix gs-decors">${c.valeurs.filter(decorDe).map((v) => carteDeScene({
  nom: v.libelle, gravure: decorDe(v), dit: elementDe(v.page!.elements, 'ligne', 'propos')?.texte, precision: v.presse ? ouvre?.valeurs.find((x) => x.presse)?.libelle : undefined, tenue: v.presse, designe: designe('bouton', v.id),
  attrs: ouvre ? `${joue(v.jeu)} data-detail="${esc(ouvre.id)}/0"` : attrsDe(v, c), fermee: v.refus,
}, d)).join('')}</div>`;

/** Le Talent que tire le dé et ce qui peut en tenir lieu : un seul choix, et le Talent y garde sa page. */
function echangesFondus(els: readonly Element[]): Element[] {
  const tire = (c: Element): Element | undefined => (c.id.startsWith('echange/') ? els.find((e) => e.id === `tire/${c.id.slice('echange/'.length)}`) : undefined);
  const fondus = new Set(els.map(tire));
  return els.filter((e) => !fondus.has(e)).map((e) => {
    const de = tire(e), page = de && pageDe(de);
    return page && aDesValeurs(e) ? { ...e, valeurs: e.valeurs.map((v, k) => (k ? v : { ...v, page })) } : e;
  });
}

/** Le titre du choix `c`, sauf s'il ne fait que nommer ses valeurs. */
const titreDe = (c: AvecValeurs): string => (c.valeurs.every((v) => c.libelle.includes(v.libelle)) ? '' : c.libelle);

/** Les spécialités de chaque entrée que `c` offre sous plus de `A_COMPARER` d'entre elles : un choix par entrée, à son nom, qui s'ouvre à sa page. */
const specialitesDe = (c: AvecValeurs): AvecValeurs[] => {
  const nommees = c.valeurs.filter((v) => elementDe(v.page?.elements ?? [], 'puce', 'specialisation'));
  return [...new Set(nommees.map((v) => v.page!.nom))].map((nom) => nommees.filter((v) => v.page!.nom === nom)).filter((vs) => vs.length > A_COMPARER).map((vs) => ({
    ...c, id: `${vs[0].id}/specialites`, libelle: vs[0].page!.nom, icone: vs[0].icone, page: vs.find((v) => v.presse)?.page ?? { ...vs[0].page!, elements: vs[0].page!.elements.filter((e) => e.id !== 'specialisation') }, valeurs: vs.map((v) => ({ ...v, libelle: elementDe(v.page!.elements, 'puce', 'specialisation')!.libelle })),
  }));
};
/** La chose qui ouvre la page du choix `c`, `dessin` : ce qui y est pris, ou qu'il reste à prendre. */
const quiOuvre = (c: AvecValeurs, dessin: string | undefined): ChoseDeScene => {
  const pris = c.valeurs.find((v) => v.presse);
  return { designe: designe('choix', c.id), dessin, nom: c.page?.nom ?? c.libelle, mot: pris?.libelle ?? MOTS.aChoisir, tenue: !!pris, attrs: `data-detail="${esc(c.id)}"`, fermee: c.valeurs.every((v) => v.refus !== null) ? c.valeurs[0].refus : null };
};

/** Un choix : des décors, des choses, quelques mots à la file, sinon une ligne par valeur ; une longue liste que `replie` range sous son nom ; `ouvre` : le choix dont chaque valeur mène à l'écran. */
function choix(c: AvecValeurs, replie: boolean, ouvre: AvecValeurs | undefined, d: DessinsDeLHote, titre: string): string {
  const aPart = valeursPresentees(c);
  const enChose = (v: Bouton): ChoseDeScene => ({ dessin: v.icone, nom: v.libelle, tenue: v.presse, designe: designe('bouton', v.id), attrs: attrsDe(v, c), fermee: v.refus });
  if (aPart.length) return h3(c.libelle) + `<div class="gs-cartes-de-choix">${aPart.map((s) => carteDuChoix(s, regarderLeChoix, d, aPrendre(c))).join('')}</div>` + chosesDeScene(c.valeurs.filter((v) => !v.presentation).map(enChose), d, { choisir: true });
  if (c.valeurs.some(decorDe)) return h3(c.libelle) + enDecors(c, ouvre, d);
  if (c.valeurs.every((v) => v.icone)) {
    const entrees = specialitesDe(c), rangees = new Set(entrees.flatMap((e) => e.valeurs.map((v) => v.id)));
    const choses = c.valeurs.flatMap((v) => { const e = entrees.find((x) => x.valeurs[0].id === v.id); return e ? [quiOuvre(e, e.icone)] : rangees.has(v.id) ? [] : [enChose(v)]; });
    return (titre ? h3(titre) : '') + chosesDeScene(choses, d, { choisir: true, ou: choses.length <= A_COMPARER });
  }
  // Quelques mots chacune : elles se lisent à la file, ce que chacune vaut au dé et en gains à sa suite.
  const courtes = c.valeurs.every((v) => nomDe(v).length <= LETTRES && !v.detail && v.refus === null);
  const lignes = courtes ? modesDeScene(c.valeurs.map((v) => ({ nom: nomDe(v), marque: gains(v.page).join(' '), attrs: `${designe('bouton', v.id)} ${attrsDe(v, c)}`, tenue: v.presse }))) : `<div class="gs-lignes">${c.valeurs.map((v) => valeur(v, c)).join('')}</div>`;
  const pris = c.valeurs.find((v) => v.presse);
  return replie ? familleDeScene({ groupe: c.id, nom: pris ? `${c.libelle} : ${pris.libelle}` : c.libelle, combien: c.valeurs.filter((v) => v.refus === null).length, precision: null, lignes, ouverte: !pris }) : h3(c.libelle) + lignes;
}

/** Un geste de l'étape : ce qu'il fait et ce qu'il rapporte ; celui qui se tient reste pressé. */
const geste = (b: Bouton, d: DessinsDeLHote): GesteDeScene => ({
  nom: [b.page?.nom ?? b.libelle, gains(b.page).map((x) => `(${x})`).join(' ')].filter(Boolean).join(' '), signe: b.icone ? peinture(b.icone, d) : '', designe: `${designe('bouton', b.id)}${b.presse ? ' aria-pressed="true"' : ''}`, attrs: attrsDe(b), fermee: b.refus,
});
const jet = (j: Jet): string => ligneDeScene({ nom: j.libelle, precision: j.detail, marques: `<em>${esc(j.resultat ?? '')}</em>`, ...(seLit(j.page) ? { attrs: regarder(j) } : {}) });

/** Des puces ensemble : le profil, les choses, chacune pressée pour s'ouvrir à gauche, puis les mots. */
const desPuces = (ps: readonly Puce[], d: DessinsDeLHote, regarde: string): string => profilDeScene(ps.filter(estDuProfil), { avec: (p) => ({ attrs: seLit(p.page) ? `${gesteDeLaPuce(p)} ${regarder(p)}` : undefined, tenue: p.id === regarde }) }) + motsEtChoses(ps.filter((p) => !estDuProfil(p)), d, (p) => ({ attrs: seLit(p.page) ? `${gesteDeLaPuce(p)} ${regarder(p)}` : undefined, apercu: apercuDe(p.apercu), vu: p.id === regarde, tenue: false }));

/** Ce que l'étape fait écrire, joué dès que c'est écrit. */
const ecrit = (f: Formulaire): string => `<form class="gs-formulaire" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit" data-au-fil>${f.champs.map(saisieDeScene).join('')}</form>`;

/** Les éléments `els` à la suite, chacun à sa pièce, ceux d'une sorte ensemble, et les nombres que rien ne lie (l'âge, la taille) côte à côte ; ce qu'ils ont à répartir en commun une seule fois ; `suivent` : ceux qui dépendent du précédent ; `ouvre`, le choix dont chaque valeur de celui-là mène à l'écran ; `manque`, celui que l'hôte amène en vue (`gs-a-completer`). */
function aLaSuite(elements: readonly Element[], regarde: string, suivent: ReadonlySet<Element>, x: EtapeDeLaCreation, ouvre: Ouvre, manque: Element | undefined, d: DessinsDeLHote): string {
  const libres = elements.filter((e) => aDesValeurs(e) && estCompteur(e) && !aRepartir(e) && !suivent.has(e)), els = elements.flatMap((e) => (e === libres[0] ? libres : libres.includes(e) ? [] : [e]));
  const rendus: string[] = [];
  let dernier = '';
  for (let k = 0; k < els.length;) {
    const e = els[k];
    const siManque = (rendu: string) => (e === manque ? `<div class="gs-a-completer">${rendu}</div>` : rendu);
    const memes = els.slice(k).findIndex((x) => x.type !== e.type);
    const suite = memes < 0 ? els.slice(k) : els.slice(k, k + memes);
    if (objetsDe(e).length) { rendus.push(h3((e as Puce).libelle) + chosesDeScene(objetsDe(e).map((p) => ({ ...choseDe(p), mot: p.valeur ?? undefined, valeur: null, attrs: regarder(p), vu: p.id === regarde })), d)); k += 1; continue; }
    if (e.type === 'puce') { rendus.push(desPuces(puces(suite), d, regarde)); k += suite.length; continue; }
    if (e.type === 'bouton') { rendus.push(outilsDeScene((suite as Bouton[]).map((b) => geste(b, d)))); k += suite.length; continue; }
    const seul = aDesValeurs(e) ? dessinAPart(e, x) : undefined;
    if (aDesValeurs(e) && seul) {
      rendus.push(siManque(chosesDeScene([quiOuvre(e, seul)], d, { choisir: true })));
    } else if (aDesValeurs(e)) {
      const deNombres = suite.filter(aDesValeurs).findIndex((c) => !estCompteur(c));
      const compteurs = suite.filter(aDesValeurs).slice(0, deNombres < 0 ? undefined : deNombres);
      if (compteurs.length) {
        const jauges = [...new Set(compteurs.map(aRepartir))].filter(Boolean);
        const doses = (cs: readonly AvecValeurs[]) => chosesDeScene(cs.map((c) => nombre(c, c.id === regarde)), d, { choisir: true });
        rendus.push(jauges.length > 1 ? compteurs.map((c) => aRepartir(c) + doses([c])).join('') : jauges.join('') + doses(compteurs));
        k += compteurs.length;
        continue;
      }
      const titre = titreDe(e);
      rendus.push(siManque(choix(e, suivent.has(e) && e.valeurs.length > SEGMENTS, ouvre[e.id], d, titre === dernier ? '' : titre)));
      if (e.valeurs.every((v) => v.icone)) dernier = titre;
    } else if (e.type === 'jet') rendus.push(jet(e));
    else if (e.type === 'ligne') rendus.push(`<p>${enLigne(e.texte)}</p>`);
    else if (e.type === 'formulaire') rendus.push(ecrit(e));
    else if (e.type === 'entite') rendus.push(h3(e.nom) + aLaSuite(e.elements, regarde, suivent, x, ouvre, manque, d));
    k += 1;
  }
  return rendus.join('');
}

/** Ce que dit la page de la chose regardée, à gauche : son dessin ou son `image` en grand, son nom et son chiffre, d'où il vient, puis ce que le livre en dit ; ce qu'elle a à répartir ou rapporte se lit au milieu. */
function detail(vu: Element, page: Entite, image: string | undefined, d: DessinsDeLHote): string {
  const els = page.elements.filter((e) => !(e.type === 'puce' && (e.id.startsWith('gain/') || e.id === 'specialisation')) && !(e.type === 'jauge' && e.id.startsWith('palier/')) && !['reste', 'sous', 'valeur', 'icone', 'ciel'].includes(e.id));
  const ciel = elementDe(page.elements, 'paysage', 'ciel'), dessin = elementDe(page.elements, 'icone', 'icone')?.icone ?? ('icone' in vu ? vu.icone : undefined), chiffre = elementDe(page.elements, 'puce', 'valeur')?.valeur, sous = [elementDe(page.elements, 'puce', 'specialisation')?.libelle, elementDe(page.elements, 'ligne', 'sous')?.texte].filter((x) => !!x).join(' · ');
  return regardeeDeScene({ dessin, image: ciel ? astreDeScene(ciel.paysage.slice(1), d) : image, nom: page.nom, sous, chiffre }, d) + lectureDeScene(els, d);
}

/** Ce que dit déjà le titre du personnage : ce qu'il est, d'où il vient. */
const DANS_SON_TITRE = ['metier', 'carriere', 'espece', 'classe'];
/** Le titre du personnage `porteur`, chaque mot une fois ; sa classe se lit à sa carrière. */
const titreDuPersonnage = (porteur: Entite): string => [...new Set(DANS_SON_TITRE.slice(0, 3).flatMap((id) => elementDe(porteur.elements, 'puce', id)?.valeur ?? []))].join(' · ');

/** Le personnage tel qu'il est : son état civil et son profil, ce que `corps` y ajoute, sans ce que la page montre déjà `ailleurs` ; puis ses Compétences et ses Talents. */
function personnage(porteur: Entite, { corps, ailleurs }: { corps: readonly Element[]; ailleurs: readonly Puce[] }, d: DessinsDeLHote): [profil: string, acquis: string] {
  const montres = new Set(ailleurs.map((p) => p.libelle)), siennes = puces(porteur.elements).filter((p) => p.id !== 'px' && !montres.has(p.libelle));
  const de = (prefixe: string) => siennes.filter((p) => p.id.startsWith(prefixe));
  const competences = de('competence/'), talents = de('talent/'), reserves = de('reserve/'), profil = siennes.filter(estDuProfil), dits = new Set(siennes.map((p) => p.libelle));
  const lire = (ps: readonly Puce[]) => lectureDeScene(ps, d);
  return [profilDeScene(profil) + reservesDeScene(reserves, d)
    + lire([...siennes.filter((p) => ![competences, talents, reserves, profil].some((ps) => ps.includes(p)) && !DANS_SON_TITRE.includes(p.id)), ...puces(corps).filter((p) => !['nom', 'px', ...DANS_SON_TITRE].includes(p.id) && !estDuProfil(p) && !dits.has(p.libelle))]),
    (competences.length ? h3(MOTS.competences) + lire(competences) : '') + (talents.length ? h3(MOTS.talents) + lire(talents) : '')];
}

/** Les titres que `e` porte lui-même. */
const titresDe = (e: Element): string[] => (aDesValeurs(e) ? [titreDe(e)] : e.type === 'formulaire' ? e.champs.flatMap((c) => ('libelle' in c && c.libelle ? [c.libelle] : [])) : []);

/** Une place de l'étape et ses éléments. */
interface Rubrique { place: PlaceDeLEtape; els: readonly Element[] }

/** Les rubriques de l'étape `x` sur les éléments `corps` : chaque place dans l'ordre de l'étape, ce qui dépend d'un élément à sa suite, puis ce qu'aucune ne prend. */
function rubriquesDe(x: EtapeDeLaCreation, corps: readonly Element[]): { rubriques: Rubrique[]; suivent: Set<Element> } {
  const lire = (ids: readonly string[]) => elementsDeLaPlace({ zone: 'corps', ids }, { corps });
  const pris = new Set<Element>(), suivent = new Set<Element>();
  // Ce que `avec` range à la suite d'un élément que l'étape montre ; sans lui, sa place le prend.
  const suivis = Object.entries(x.avec ?? {}).flatMap(([cle, prefixes]) => corps.filter((e) => e.id === cle || (cle.endsWith('/') && e.id.startsWith(cle))).flatMap((e) => prefixes.map((p) => `${p}${cle.endsWith('/') ? e.id.slice(cle.length) : ''}`)));
  const dependants = new Set(corps.filter((e) => suivis.includes(e.id)));
  const prendre = (els: readonly Element[]) => els.filter((e) => !pris.has(e) && !dependants.has(e)).flatMap((e) => {
    pris.add(e);
    const [cle, prefixes] = Object.entries(x.avec ?? {}).find(([c]) => e.id === c || (c.endsWith('/') && e.id.startsWith(c))) ?? ['', []];
    const siens = prefixes.flatMap((p) => corps.filter((s) => s.id === `${p}${cle.endsWith('/') ? e.id.slice(cle.length) : ''}` && !pris.has(s)));
    for (const s of siens) { pris.add(s); suivent.add(s); }
    return [e, ...siens];
  });
  const nommes = x.places.map((place) => ({ place, els: place.ids ? prendre(lire(place.ids)) : [] }));
  const lus = new Set<Element>(lire(x.regarde).filter((e) => !aDesValeurs(e)));
  const restes = [...prendre(corps.filter((e) => !lus.has(e) && !GAINS_D_UNE_ETAPE.includes(e.id))), ...corps.filter((e) => dependants.has(e) && !pris.has(e))];
  const sansIds = nommes.find((r) => !r.place.ids) ?? nommes[nommes.length - 1];
  sansIds.els = [...sansIds.els, ...restes];
  return { rubriques: nommes.filter((r) => r.els.length), suivent };
}

/** Le personnage `porteur` a-t-il un corps à montrer, sa carrière choisie ? */
const aUnCorps = (porteur: Entite): boolean => !!elementDe(porteur.elements, 'puce', 'carriere');

/** Ce que l'étape `b` a retenu, en image : qui il est né, qui il devient, sa constellation. */
function imageDe(b: Bouton, porteur: Entite, d: DessinsDeLHote): string | undefined {
  const acquis = elementDe(porteur.elements, 'entite', `acquis/${b.id}`)?.elements ?? [], qui = elementDe(acquis, 'portrait', 'incarne'), ciel = elementDe(acquis, 'paysage', 'ciel');
  return qui ? rondDeScene(qui.combattant, undefined, d) : ciel ? astreDeScene(ciel.paysage.slice(1), d) : undefined;
}

/** Le dessin sous lequel le choix `c` s'ouvre à sa page : celui que l'étape `x` lui donne, le sien quand il a trop de valeurs pour s'étaler. */
const dessinAPart = (c: AvecValeurs, x: EtapeDeLaCreation): string | undefined => x.aPart?.[c.id] ?? (!estCompteur(c) && c.valeurs.length > A_ETALER && c.valeurs.every((v) => !v.icone) ? c.icone : undefined);

/** La page du choix `c`, seul : ses valeurs, et à gauche ce que dit le livre de celle qui est prise. */
function choixSeul(c: AvecValeurs, { porteur, fil, refus, decor }: { porteur: Entite; fil: string; refus: string | null; decor?: readonly string[] }, d: DessinsDeLHote): string {
  const pris = c.valeurs.find((v) => v.presse), ici = `data-detail="${esc(c.id)}"`, quitter = 'data-detail=""';
  return pageDeScene({
    classe: 'gs-vitrine gs-creation etal', titre: c.libelle, refus, outils: [{ nom: MOTS.revenir, touche: 'Échap', attrs: quitter }],
    corps: (decor ? gravureDeScene(decor, d) : fondDeLEmpire(d)) + fil + vitrineDeScene({
      figures: aUnCorps(porteur) ? figuresDebout([{ combattant: porteur.id }], DEBOUT, d) : '', etal: true,
      lu: `<div class="gs-corps" data-cle="${esc(`${c.id}/${pris?.id ?? ''}`)}">${c.page ? detail(c, c.page, undefined, d) : pris ? `${regardeeDeScene({ nom: pris.libelle }, d)}${lectureDeScene([{ type: 'ligne', id: 'texte', ton: 'neutre', texte: pris.apercu?.texte ?? '', detail: null, touche: null }], d)}` : ''}</div>`,
      appel: appelDeScene({ nom: MOTS.garder, touche: 'Entrée', attrs: quitter, fermee: pris ? null : MOTS.aChoisir }),
      choses: `<div class="gs-corps gs-a-choisir" data-cle="${esc(c.id)}"><section>${modesDeScene(c.valeurs.map((v) => ({ nom: v.libelle, tenue: v.presse, attrs: `${gesteDuBouton(v)} ${ici}${apercuDe(v.apercu)}` })))}</section></div>`,
    }, d),
  });
}

export function creationDeScene({ zones: z, regarde, refus, seule }: VueDeLaCreation, d: DessinsDeLHote): string {
  const [abandonner] = z['groupe.gestes'], porteur = abandonner.page!, etapes = z['creation.titre'][0].etapes!;
  const rang = etapes.findIndex((b) => b.presse), ouverte = etapes[rang], suivante = etapes[rang + 1];
  const x = ETAPES_DE_LA_CREATION[ouverte.id as keyof typeof ETAPES_DE_LA_CREATION];
  const gestes = z['creation.gestes'], avance = gestes[gestes.length - 1];
  const reglages = (c: string) => elementsDeLaPlace({ zone: 'corps', ids: x.ecran?.[c] ?? [] }, { corps: z['creation.corps'] });
  const tete = elementsDeLaPlace({ zone: 'corps', ids: x.enTete ?? [] }, { corps: z['creation.corps'] });
  const enTete = tete.filter(aDesValeurs).map((c) => modesDeScene(c.valeurs.map((v) => ({ nom: v.libelle, attrs: gesteDuBouton(v), tenue: v.presse })))).join('');
  const px = elementDe(porteur.elements, 'puce', 'px'), sonNom = `<p class="gs-son-nom"><b>${esc(porteur.nom)}</b>${px ? `<small>${esc(px.valeur ?? '0')} ${MOTS.px}</small>` : ''}</p>`;
  const fil = etapesDeScene(etapes.map((b, k) => ({
    nom: b.libelle, dessin: ETAPES_DE_LA_CREATION[b.id as keyof typeof ETAPES_DE_LA_CREATION].icone, image: imageDe(b, porteur, d), dit: k < rang ? elementDe(elementDe(porteur.elements, 'entite', `acquis/${b.id}`)?.elements ?? [], 'puce', 'valeur')?.libelle : undefined,
    faite: k < rang, tenue: k === rang, ...(b.refus === null ? { attrs: `${designe('bouton', b.id)} ${joue(b.jeu)}` } : {}),
  })), d);
  const outils: GesteDeScene[] = [
    ...tete.filter((e) => e.type === 'bouton').map((b) => geste(b, d)),
    ...gestes.slice(0, -1).map((b) => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus })),
    { nom: seule ? MOTS.laisser : MOTS.quitter, touche: 'Échap', designe: designe('bouton', abandonner.id), attrs: `${joue(abandonner.jeu)}${rang > 0 && !seule ? ` data-confirme="${esc(MOTS.perdu)}"` : ''}` },
  ];
  // Le dé sans lequel l'étape ne finit pas tient la place du geste qui avance, tant qu'il n'est pas jeté.
  const de = z['creation.corps'].find((e): e is Bouton => e.type === 'bouton' && e.focus);
  // Ce qui reste d'un compteur quand l'étape peut finir se perd : le geste le dit, et se confirme. CRB 014 l.11
  const perdus = avance.refus === null ? Math.max(0, ...z['creation.corps'].filter(aDesValeurs).filter(estCompteur).map((c) => elementDe(c.page?.elements ?? [], 'jauge', 'reste')?.courant ?? 0)) : 0;
  const suite = de ? { ...geste(de, d), touche: 'Entrée' } : {
    nom: avance.libelle, touche: 'Entrée', designe: designe('bouton', avance.id), attrs: `${joue(avance.jeu)}${perdus ? ` data-confirme="${esc(`${MOTS.perdre(perdus)}. ${MOTS.encore}`)}"` : ''}`, fermee: avance.refus, precision: perdus ? MOTS.perdre(perdus) : suivante?.libelle,
  };
  for (const c of z['creation.corps'].filter(aDesValeurs)) {
    const sortes = valeursPresentees(c), vue = sortes.flat().find((v) => v.id === regarde) ?? (x.dEmblee === c.id ? sortes[0].find((v) => v.presse) ?? sortes[0].find((v) => v.refus === null) ?? sortes[0][0] : undefined);
    if (vue) {
      const siens = reglages(c.id).filter(aDesValeurs), plusieurs = aPrendre(c);
      return choixDeScene({
        titre: ouverte.libelle, sous: sonNom,
        allees: { regarder: regarderLeChoix, quitter: 'data-detail=""', engager: (v) => `${joue(v.jeu)} data-detail="${x.dEmblee === c.id || x.ecran?.[c.id] || plusieurs ? esc(v.id) : ''}"` },
        sorte: sortes.find((s) => s.includes(vue))!, regardee: vue, heros: aUnCorps(porteur) ? porteur.id : null, refus,
        enTete, etapes: fil, reglages: siens.length ? siens : null, plusieurs, ...(x.dEmblee === c.id ? { etape: { outils, suite } } : {}),
      }, d);
    }
  }
  const seul = z['creation.corps'].filter(aDesValeurs).flatMap((c) => [...(dessinAPart(c, x) ? [c] : []), ...specialitesDe(c)]).find((c) => c.id === regarde);
  if (seul) return choixSeul(seul, { porteur, fil, refus, decor: elementDe(porteur.elements, 'paysage', 'gravure')?.paysage }, d);
  const ouvre: Ouvre = Object.fromEntries(Object.entries(x.ouvre ?? {}).map(([de, a]) => [de, z['creation.corps'].find((e) => e.id === a) as AvecValeurs]));
  const surLEcran = new Set<Element>([...tete.filter((e) => e.type !== 'jet'), ...(de ? [de] : []), ...Object.keys(x.ecran ?? {}).flatMap(reglages), ...Object.values(ouvre)]), corps = echangesFondus(z['creation.corps'].filter((e) => !surLEcran.has(e)));
  const { rubriques, suivent } = rubriquesDe(x, corps);
  // Tant que le joueur n'en regarde pas d'autre, le premier choix qui retient l'étape se montre et se lit.
  const ranges = rubriques.flatMap((r) => r.els), manque = x.aCompleter && !regarde && !de && avance.refus !== null ? ranges.filter(aDesValeurs).find((c) => !estCompteur(c) && !c.valeurs.some((v) => v.presse) && c.valeurs.some((v) => v.refus === null)) : undefined;
  const rendre = ({ place, els }: Rubrique, vue: string): string => `<section>${place.rubrique && place.rubrique !== ouverte.libelle && !els.some((e) => titresDe(e).includes(place.rubrique!)) && !els.every((e) => e.type === 'bouton' || e.type === 'jet' || (aDesValeurs(e) && !estCompteur(e) && !!titreDe(e))) ? h3(place.rubrique) : ''}${aLaSuite(els, vue, suivent, x, ouvre, manque, d)}</section>`;
  const lisibles = [...corps, ...corps.flatMap((e) => (aDesValeurs(e) ? e.valeurs : [])), ...dansLesPages(corps)].filter((e) => seLit(pageDe(e)));
  const retenus = elementsDeLaPlace({ zone: 'corps', ids: x.regarde }, { corps }).flatMap((e): Element[] => (aDesValeurs(e) ? [...e.valeurs.filter((v) => v.presse), e] : [e]));
  const lu = manque && [manque, ...(suivent.has(manque) ? [ranges[ranges.indexOf(manque) - 1]] : [])].flatMap((e) => [e, ...(aDesValeurs(e) ? [...e.valeurs.filter((v) => v.presse), e.valeurs[0]] : [])]).find((e) => lisibles.includes(e));
  const vu = lisibles.find((e) => e.id === regarde) ?? lu ?? retenus.flatMap(objetsDe).find((p) => seLit(p.page)) ?? retenus.find((e) => lisibles.includes(e) && pageDe(e)!.elements.some((l) => l.type === 'ligne'));
  const milieu = rubriques.filter((r) => !(de && r.place.apresLeDe)).map((r) => rendre(r, vu?.id ?? '')).join('');
  // À la fin, le personnage entier se lit, ce qu'il a appris au milieu.
  const fini = !suivante && corps.every((e) => e.type === 'puce' && !seLit(e.page));
  const [profil, appris] = personnage(porteur, { corps: fini ? corps : [], ailleurs: fini ? [] : puces(corps) }, d), decor = elementDe(porteur.elements, 'paysage', 'gravure')?.paysage;
  return pageDeScene({
    classe: 'gs-vitrine gs-creation etal', titre: ouverte.libelle, refus, outils,
    sous: sonNom + enTete,
    corps: (decor ? gravureDeScene(decor, d) : fondDeLEmpire(d)) + fil + vitrineDeScene({
      figures: aUnCorps(porteur) ? figuresDebout([{ combattant: porteur.id }], fini ? EN_GRAND : DEBOUT, d) : '',
      lu: `<div class="gs-corps" data-cle="${esc(`${ouverte.id}/${vu?.id ?? (fini ? 'profil' : '')}`)}">${vu ? detail(vu, pageDe(vu)!, lisibles.some((e) => e.id === regarde) ? undefined : imageDe(ouverte, porteur, d), d) : `${regardeeDeScene({ nom: porteur.nom, ...(aUnCorps(porteur) ? { image: rondDeScene(porteur.id, undefined, d) } : {}), sous: titreDuPersonnage(porteur) }, d)}${profil}${fini ? '' : appris}`}</div>`,
      appel: appelDeScene(suite), etal: true,
      choses: `<div class="gs-corps gs-a-choisir" data-cle="${esc(ouverte.id)}">${fini ? `<section>${appris}</section>` : milieu}</div>`,
    }, d),
  });
}
