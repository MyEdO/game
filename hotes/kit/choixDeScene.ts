/**
 * UN CHOIX IMPORTANT EN SCÈNE (MyEdO/game#6587) : le peuple, la carrière, le signe astral, le dieu à servir, la magie à étudier, l'Entreprise à fonder, chacun devant sa gravure, le personnage
 * près de qui l'attend là, ce qu'il donne et ce qu'il demande, puis l'écu de chaque autre. Les valeurs dont la création ou la fiche publie la
 * `presentation` (`src/hote/presentation.ts`) se choisissent là ; feuille `vitrineDeScene.css`.
 */
import type { Bouton, Choix, Entite } from '../../src/hote/elements';
import { ecu } from './ecu';
import { designe, elementDe, joue, type DessinsDeLHote } from './elements';
import { lectureDeScene } from './elementsDeScene';
import { esc, moinsPlus } from './kit';
import {
  appelDeScene,
  carteDeScene,
  gravureDeScene,
  ligneDeScene, modesDeScene,
  pageDeScene,
  reglageDeScene,
  regardeeDeScene,
  rondDeScene,
  type ChoseDeScene,
  type GesteDeScene,
} from './piecesDeScene';
import { astreDeScene, D_UN_RANG, debout, figuresDebout, vitrineDeScene, type Pose } from './vitrineDeScene';

/** Une valeur qui a son écran. */
export type Presentee = Bouton & { presentation: Entite };
const estPresentee = (b: Bouton): b is Presentee => !!b.presentation;
/** Les valeurs de `c` qui se choisissent sur leur écran, ensemble celles d'une même sorte. */
export const valeursPresentees = (c: { valeurs: readonly Bouton[] }): Presentee[][] => {
  const sortes = new Map<string, Presentee[]>();
  for (const v of c.valeurs.filter(estPresentee)) sortes.set(v.presentation.id, [...(sortes.get(v.presentation.id) ?? []), v]);
  return [...sortes.values()];
};

/** Ce que le kit écrit lui-même à un choix. */
const MOTS = { revenir: 'Revenir', garder: 'C’est décidé', combien: (n: number) => `${n} voies s’offrent à vous`, auDe: (de: string) => `Au ${de}`, aChoisir: 'Il vous reste à choisir.', oublier: 'Oublier', retenus: (n: number, sur: number) => `${n} sur ${sur}`, encore: (n: number) => `Encore ${n} à choisir` };
/** Le personnage d'un côté de ce que montre la gravure, qui l'attend de l'autre. */
const POSES: Readonly<Record<'debout' | 'sol' | 'fond', readonly Pose[]>> = {
  debout: [{ x: 17, pied: 0, hauteur: 84, plan: 3 }, debout(80, 2, 78, 2), debout(95, 7, 70, 1)], sol: [debout(80, 2, 70, 2)], fond: [debout(84, 8, 88, 1)],
};
/** Celui que le personnage devient, seul devant la gravure. */
const SEUL = { ...POSES, debout: [{ x: 74, pied: 1, hauteur: 92, plan: 3 }] };
/** Le même, à côté de la galerie de tous les autres. */
const A_COTE = { ...POSES, debout: [{ x: 50, pied: 3, hauteur: 80, plan: 3 }] };
/** La part de la couleur d'une chose dans le champ de son écu, le reste d'ombre : son emblème clair s'y lit. */
const CHAMP = 58;
const texte = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';
const gravureDe = (e: Entite): readonly string[] => elementDe(e.elements, 'paysage', 'gravure')?.paysage ?? [];
const blasonDe = ({ blason = {} }: Entite) => ({ ...blason, ...(blason.champ ? { champ: `color-mix(in srgb, ${blason.champ} ${CHAMP}%, #17100a)` } : {}) });

/** Les attributs qui mènent d'un écran à l'autre, à la mémoire de chaque page : regarder une valeur, l'engager, la fixer, revenir à la page. */
export interface Allees { regarder: (v: Presentee) => string; engager: (v: Presentee) => string; quitter: string }

/** Ce qu'il reste à prendre d'un choix où l'on en prend plusieurs, et combien en tout. */
export interface APrendre { reste: number; quota: number }
export const aPrendre = (c: Pick<Choix, 'page'>): APrendre | null => {
  const j = elementDe(c.page?.elements ?? [], 'jauge', 'reste');
  return j?.max ? { reste: j.courant, quota: j.max } : null;
};

/** La carte d'une seule valeur, qui ouvre son écran. */
export const carteDeLaValeur = (v: Presentee, regarder: Allees['regarder'], d: DessinsDeLHote): string => carteDeScene({
  nom: v.presentation.nom, gravure: gravureDe(v.presentation), dit: texte(v.presentation, 'propos'), tenue: v.presse, designe: designe('bouton', v.id), attrs: regarder(v), fermee: v.refus,
}, d);

/** La carte qui ouvre l'écran des valeurs `sorte` : celle que le personnage a prise, sinon la question qu'elles posent ; où il en prend plusieurs (`plusieurs`), celles qu'il a retenues. */
export function carteDuChoix(sorte: readonly Presentee[], regarder: Allees['regarder'], d: DessinsDeLHote, plusieurs: APrendre | null = null): string {
  if (plusieurs) {
    const prises = sorte.filter((v) => v.presse), vue = prises[0] ?? sorte[0], e = vue.presentation;
    return carteDeScene({ nom: texte(e, 'question'), precision: [MOTS.retenus(plusieurs.quota - plusieurs.reste, plusieurs.quota), ...prises.map((v) => v.presentation.nom)].join(' · '), gravure: gravureDe(e), attrs: regarder(vue), designe: designe('choix', e.id) }, d);
  }
  const prise = sorte.find((v) => v.presse), vue = prise ?? sorte.find((v) => v.refus === null) ?? sorte[0], e = vue.presentation;
  return carteDeScene({
    nom: prise ? e.nom : texte(e, 'question'), precision: prise ? texte(e, 'sous') : [texte(e, 'don'), MOTS.combien(sorte.length)].filter(Boolean).join(' · '), gravure: gravureDe(e), attrs: regarder(vue), designe: designe('choix', e.id),
  }, d);
}

/** Ce qui se lit de la valeur `v` : ce que son entrée dit d'elle, sa plage au dé et ce qu'elle rapporte. */
const luDe = (v: Presentee, d: DessinsDeLHote): string => lectureDeScene([
  ...v.presentation.elements.filter((x) => x.type !== 'ligne' || x.id === 'propos' || x.id.startsWith('texte/')),
  ...(v.page?.elements ?? []).flatMap((x) => (x.type === 'puce' && (x.id === 'plage' || x.id.startsWith('gain/')) ? [x.id === 'plage' ? { ...x, libelle: MOTS.auDe(x.libelle) } : x] : [])),
], d);
/** Le dessin d'une chose qui se peint elle-même : un sort, une prière. */
const dessinDe = (e: Entite): string | undefined => elementDe(e.elements, 'icone', 'dessin')?.icone;
/** Ce qui montre une chose à choisir : son dessin, la tête de qui la porte, son ciel, ou son écu. */
function imageDe(e: Entite, d: DessinsDeLHote): Pick<ChoseDeScene, 'dessin' | 'image'> {
  const qui = elementDe(e.elements, 'portrait', 'incarne'), ciel = gravureDe(e), dessin = dessinDe(e);
  return dessin ? { dessin } : { image: qui ? rondDeScene(qui.combattant, undefined, d) : e.blason ? ecu(blasonDe(e), d) : astreDeScene(ciel.slice(1), d) };
}

/** Le réglage `c` d'une valeur prise, sous l'écran de `v` : d'un cran à l'autre, ou une ligne par valeur, la tête de qui elle désigne devant. */
function reglage(c: Choix, v: Presentee, { regarder }: Allees, d: DessinsDeLHote): string {
  const jouer = (b: Bouton | undefined): string | null => (b ? `${designe('bouton', b.id)} ${joue(b.jeu)} ${regarder(v)}` : null);
  const k = c.valeurs.findIndex((b) => b.presse), prise = c.valeurs[k];
  const moins = jouer(c.valeurs[k - 1]), plus = jouer(c.valeurs[k + 1]);
  if (c.echelle && prise) return reglageDeScene({
    nom: c.libelle, precision: prise.detail, reglage: moinsPlus(`<b class="chiffres">${esc(prise.libelle)}</b>`, { dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, taille: 'petit', attrsMoins: moins ?? '', attrsPlus: plus ?? '', moins: moins !== null, plus: plus !== null }),
  });
  const quiDe = (b: Bouton) => b.page?.elements.find((x) => x.type === 'portrait');
  if (c.valeurs.every((b) => !quiDe(b) && !b.detail && b.refus === null)) return `<h3>${esc(c.libelle)}</h3>${modesDeScene(c.valeurs.map((b) => ({ nom: b.libelle, tenue: b.presse, attrs: jouer(b)! })))}`;
  return `<h3>${esc(c.libelle)}</h3><div class="gs-lignes">${c.valeurs.map((b) => {
    const qui = quiDe(b);
    return ligneDeScene({ tete: qui ? rondDeScene(qui.combattant, undefined, d) : '', nom: b.libelle, precision: b.detail, tenue: b.presse, attrs: jouer(b)!, fermee: b.refus });
  }).join('')}</div>`;
}

export interface VueDuChoix {
  /** La page qui pose le choix, et ce qu'elle dit sous son titre, en HTML. */
  titre: string;
  sous: string;
  /** Les valeurs d'une même sorte, et celle que le joueur regarde. */
  sorte: readonly Presentee[];
  regardee: Presentee;
  /** L'id du personnage qui choisit, quand il a déjà un corps. */
  heros: string | null;
  /** Ce qui se règle une fois la valeur prise ; `null` : la prendre suffit. */
  reglages: readonly Choix[] | null;
  /** Où il en prend plusieurs, ce qu'il lui reste à prendre ; `null`, une seule. */
  plusieurs: APrendre | null;
  /** Ce qui se règle en tête de la page, et les étapes du parcours qui y mène, en HTML. */
  enTete?: string;
  etapes?: string;
  /** L'écran est une étape à lui seul : ses outils à la place du retour, et ce qui la suit une fois la valeur prise. */
  etape?: { outils: readonly GesteDeScene[]; suite: GesteDeScene & { precision?: string } };
  allees: Allees;
  refus: string | null;
}

export function choixDeScene({ titre, sous, sorte, regardee: v, heros, reglages, plusieurs, enTete = '', etapes = '', etape, allees, refus }: VueDuChoix, d: DessinsDeLHote): string {
  const e = v.presentation;
  const regles = v.presse ? reglages : null, manque = regles?.some((c) => !c.valeurs.some((b) => b.presse)) ? MOTS.aChoisir : null;
  const incarne = elementDe(e.elements, 'portrait', 'incarne'), dessin = dessinDe(e);
  const galerie = !!incarne && sorte.length > D_UN_RANG, etal = !!dessin || galerie;
  const comptes = plusieurs ? MOTS.retenus(plusieurs.quota - plusieurs.reste, plusieurs.quota) : undefined;
  const figures = incarne ? [incarne] : [...(heros === null ? [] : [{ combattant: heros }]), ...(dessin ? [] : e.elements.filter((x) => x.type === 'portrait'))];
  const garder = { nom: MOTS.garder, touche: 'Entrée', attrs: allees.quitter };
  return pageDeScene({
    classe: `gs-vitrine gs-choix${etal ? ' etal' : ''}`, titre, sous: `${sous}${enTete}`, refus,
    outils: etape?.outils ?? [...(plusieurs && v.presse ? [{ nom: MOTS.oublier, touche: 'O', attrs: allees.engager(v) }] : []), { nom: MOTS.revenir, touche: 'Échap', attrs: allees.quitter }],
    corps: gravureDeScene(gravureDe(e), d) + etapes + vitrineDeScene({
      figures: figuresDebout(figures, etal ? A_COTE : incarne ? SEUL : heros === null ? { ...POSES, debout: POSES.debout.slice(1) } : POSES, d),
      lu: regardeeDeScene({ ...imageDe(e, d), nom: e.nom, sous: texte(e, 'sous') }, d) + (regles ? regles.map((c) => reglage(c, v, allees, d)).join('') : '') + luDe(v, d),
      appel: plusieurs?.reste === 0 || (v.presse && plusieurs) ? appelDeScene({ ...garder, precision: comptes, fermee: plusieurs.reste ? MOTS.encore(plusieurs.reste) : null })
        : v.presse ? appelDeScene(etape ? { ...etape.suite, fermee: manque ?? etape.suite.fermee } : { ...garder, fermee: manque })
        : appelDeScene({ nom: texte(e, 'engager'), touche: 'Entrée', designe: designe('bouton', v.id), attrs: allees.engager(v), precision: comptes ?? v.detail ?? undefined, fermee: v.refus }),
      etal,
      choses: sorte.map((x) => ({ nom: texte(x.presentation, 'court') || x.presentation.nom, ...imageDe(x.presentation, d), attrs: allees.regarder(x), vu: x === v, tenue: x.presse })),
    }, d),
  });
}
