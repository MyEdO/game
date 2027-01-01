/** Le texte normalisé d'un livre, ses unités de sens, leur alignement et leur empreinte. */
import { normalize as normalizeCitation, sansBr } from '../normalize.ts';
import { hash32 } from '../../../../lib/hash.ts';
import { HEADING, mdDuTitre, stripSpans, titreDeSection } from './bloc.ts';
import { estSeparateur, parseTable, type TableParse } from './table.ts';

/** Slugifie un titre de section (`titreDeSection`) : minuscules, accents TRANSLITTÉRÉS, tout le reste en tirets. */
export function slugify(titre: string): string {
  return titre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalisation de COMPARAISON (verbatim tolérant à l'habillage) : délègue au normaliseur de
 * citations de l'Atlas (`normalize` : emphase, guillemets, apostrophes, tirets, casse, espaces
 * insécables, accents CONSERVÉS) après retrait des balises `<span>` et absorption du `<br>` de
 * cellule (`sansBr` : un saut imprimé compte pour une espace — une clé de ligne ou un en-tête
 * coupé par l'extraction reste ADRESSABLE tel qu'il se lit), puis aplatit la ponctuation de
 * table (espaces autour des `|`, tirets de la ligne de séparation).
 */
export function normText(s: string): string {
  return normalizeCitation(sansBr(stripSpans(s)))
    .replace(/\s*\|\s*/g, '|')
    .replace(/-{2,}/g, '-')
    .trim();
}

/**
 * Joint des fragments DÉJÀ normalisés en une chaîne comparable : l'espace de jointure est réabsorbé
 * autour des `|` de table (`normText` colle déjà les cellules, un bloc-table recollé à la prose qui
 * le précède ne doit pas rouvrir cet espace).
 */
export const joinNorm = (parts: string[]): string =>
  parts.filter(Boolean).join(' ').replace(/\s*\|\s*/g, '|');

/**
 * Deux textes BRUTS sont-ils le même texte au sens de `normText` ? La comparaison « clé contre rendu »
 * et « rendu contre rendu » ; le texte libre contre un rendu passe par `aligner`.
 */
export const memeTexte = (a: string, b: string): boolean => normText(a) === normText(b);

/** Position d'une unité : section et rang du bloc (unité d'adresse ; `-1` pour le TITRE de la
 *  section, qui précède son bloc 0) ou rang du paragraphe (unité de texte), rang de ligne dans un
 *  bloc-table. */
export interface PositionDUnite { sec?: string; secOcc?: number; rang: number; ligne?: number }

/**
 * Unité de texte : ce que produisent le rendu d'un fragment (`unitesDe`) et la préparation d'un texte
 * libre (`unitesDuTexte`), et ce que compare `aligner`. Un rendu est la concaténation des `sep + md`.
 */
export interface Unite {
  md: string;
  /** Ce qui précède l'unité : rien pour la première, une ligne vide entre deux blocs ou deux
   *  paragraphes, un saut de ligne entre deux lignes d'un bloc-table. */
  sep: '' | '\n' | '\n\n';
  norm: string;
  pos: PositionDUnite;
  /** Descriptif : aucune décision ne le lit. */
  kind: 'titre' | 'bloc' | 'ligne' | 'cellule' | 'paragraphe';
  /** HABILLAGE d'adresse : la bannière absorbée par `parseTable` (`TableParse.titre`), la légende posée
   *  par `tablesOf` (`TableDeSection.legende`). `aligner` la consomme entière ou la saute ; une unité de
   *  texte n'en porte jamais. */
  habillage?: true;
}

/** Une unité, sa norme calculée. */
export const unite = (md: string, sep: Unite['sep'], pos: PositionDUnite, kind: Unite['kind'], habillage = false): Unite =>
  ({ md, sep, norm: normText(md), pos, kind, ...(habillage ? { habillage: true as const } : {}) });

/** Une unité de CONTENU : de norme non vide, et pas une ligne délimiteuse de table (`estSeparateur`),
 *  qui est de la SYNTAXE. `aligner` ne compare que le contenu, des deux côtés. */
export const estDeContenu = (u: Unite): boolean => u.norm !== '' && !estSeparateur(u.md);

/**
 * LA découpe d'un paragraphe en morceaux d'unités, commune au rendu (`unitesDuBloc`) et au texte libre
 * (`unitesDuTexte`) : une unité par ligne si `parseTable` le lit comme une table, une seule sinon. Rend
 * aussi la lecture de table, dont le rendu tire sa bannière.
 */
export function decoupeDuParagraphe(md: string): { lue: TableParse | null; morceaux: string[] } {
  const lue = parseTable(md);
  return { lue, morceaux: lue ? md.split('\n') : [md] };
}

/** Une ligne de titre markdown (`HEADING`) traduite en titre du fil (`mdDuTitre`) ; toute autre
 *  ligne telle quelle. */
const titreTraduit = (ligne: string): string => {
  const m = HEADING.exec(ligne);
  return m ? mdDuTitre(titreDeSection(m[2])) : ligne;
};

/**
 * Unités d'un TEXTE LIBRE, sa seule préparation : ses paragraphes (séparés par une ligne vide), découpés
 * comme un bloc (`decoupeDuParagraphe`), ceux de norme vide écartés ; une ligne de titre markdown y est
 * traduite comme le fil rend un titre de section (`titreTraduit`).
 */
export function unitesDuTexte(md: string): Unite[] {
  const out: Unite[] = [];
  md.split(/\n\s*\n/).forEach((p, rang) => {
    const { lue, morceaux } = decoupeDuParagraphe(p);
    morceaux.forEach((m, ligne) => {
      const pos = lue ? { rang, ligne } : { rang };
      const sep = !out.length ? '' : lue && ligne ? '\n' : '\n\n';
      const u = unite(m.split('\n').map(titreTraduit).join('\n'), sep, pos, lue ? 'ligne' : 'paragraphe');
      if (u.norm) out.push(u);
    });
  });
  return out;
}

/** Une coupe d'`aligner` : l'indice d'une unité d'adresse et la position de la coupe dans son `norm`. */
export interface Coupe { unite: number; coupe: number }

/** Ce qu'une adresse ajoute au texte : une unité non couverte (`entiere`), ou le reste d'une unité
 *  coupée, du côté où elle déborde. Nommé, jamais une chaîne ; un habillage sauté est `entiere`. */
export interface Ajout {
  unite: number;
  pos: PositionDUnite;
  kind: Unite['kind'];
  habillage?: true;
  cote: 'entiere' | 'gauche' | 'droite';
}

/** Témoin d'`aligner` : la LOCALISATION — la première et la dernière unité d'adresse touchées qui ne sont
 *  pas d'habillage, avec leurs coupes (début du texte dans la première, fin du texte dans la dernière),
 *  `null` quand le texte ne touche que de l'habillage —, et ce que l'adresse ajoute. */
export interface Alignement { couvertes: { premiere: Coupe; derniere: Coupe } | null; ajoute: Ajout[] }

/** Unités de contenu d'une adresse (`estDeContenu`), avec leur indice, et ce qu'`aligner` en tire. */
interface AdressePreparee { contenu: readonly { k: number; u: Unite }[]; chaine: string; habillee: boolean }

/** Mémo par IDENTITÉ d'une adresse GELÉE (`unitesDuBloc`) : sa préparation ne dépend que d'elle. */
const _preparees = new WeakMap<readonly Unite[], AdressePreparee>();

function preparee(adresse: readonly Unite[]): AdressePreparee {
  const memo = _preparees.get(adresse);
  if (memo) return memo;
  const contenu = adresse.flatMap((u, k) => (estDeContenu(u) ? [{ k, u }] : []));
  const p = { contenu, chaine: joinNorm(contenu.map((x) => x.u.norm)), habillee: contenu.some((x) => x.u.habillage) };
  if (Object.isFrozen(adresse)) _preparees.set(adresse, p);
  return p;
}

/** Ce qui sépare deux normes dans une chaîne jointe (`joinNorm`) : rien au contact d'un `|`. */
const jonction = (a: string, b: string): string => (a.endsWith('|') || b.startsWith('|') ? '' : ' ');

/** Un alignement candidat : les indices de contenu touchés, la coupe dans le premier, la fin dans le dernier. */
interface Chemin { touchees: number[]; coupe: number; fin: number }

/** `c` est-il préférable à `m` : plus d'unités touchées, puis la position la plus tôt ? */
const prefere = (c: Chemin, m: Chemin | null): boolean =>
  !m || c.touchees.length > m.touchees.length
  || (c.touchees.length === m.touchees.length && (c.touchees[0] < m.touchees[0] || (c.touchees[0] === m.touchees[0] && c.coupe < m.coupe)));

/**
 * Les alignements de `t` sur le contenu d'une adresse, le préféré (`prefere`) retenu : `t` y commence
 * dans une unité, se poursuit unité après unité — un habillage se saute —, et un habillage touché l'est
 * en entier.
 */
function meilleurChemin(t: string, contenu: AdressePreparee['contenu']): Chemin | null {
  let meilleur: Chemin | null = null;
  const retenir = (c: Chemin) => { if (prefere(c, meilleur)) meilleur = c; };
  const prolonger = (i: number, lu: number, chemin: number[], coupe: number) => {
    for (let q = i + 1; q < contenu.length; q++) {
      const u = contenu[q].u;
      const j = jonction(contenu[i].u.norm, u.norm);
      if (t.startsWith(j, lu)) {
        const m = lu + j.length;
        if (u.norm.startsWith(t.slice(m))) {
          if (!u.habillage || u.norm.length === t.length - m) retenir({ touchees: [...chemin, q], coupe, fin: t.length - m });
        } else if (t.startsWith(u.norm, m)) {
          prolonger(q, m + u.norm.length, [...chemin, q], coupe);
        }
      }
      if (!u.habillage) break;
    }
  };
  contenu.forEach(({ u }, p) => {
    for (let o = u.norm.indexOf(t[0]); o >= 0 && (!u.habillage || o === 0); o = u.norm.indexOf(t[0], o + 1)) {
      if (u.norm.startsWith(t, o)) {
        if (!u.habillage || u.norm.length === t.length) retenir({ touchees: [p], coupe: o, fin: o + t.length });
      } else if (t.startsWith(u.norm.slice(o))) {
        prolonger(p, u.norm.length - o, [p], o);
      }
    }
  });
  return meilleur;
}

/**
 * LA décision « texte libre contre rendu », sur le CONTENU des deux côtés (`estDeContenu` : la syntaxe
 * n'est ni comparée ni un ajout) : la chaîne du texte (`joinNorm` de ses unités) est-elle une sous-chaîne
 * de celle de l'adresse, dont chaque unité d'HABILLAGE est soit CONSOMMÉE ENTIÈRE, soit SAUTÉE — jamais
 * consommée en partie ? Entre deux alignements, le plus d'unités touchées, puis la position la plus tôt
 * (`meilleurChemin`). `null` sinon. L'ÉGALITÉ est un alignement dont `ajoute` est vide, la PARTIE STRICTE
 * un alignement dont `ajoute` ne l'est pas ; un habillage sauté est un ajout. Un texte sans unité de
 * contenu est refusé.
 */
export function aligner(texte: readonly Unite[], adresse: readonly Unite[]): Alignement | null {
  const t = joinNorm(texte.filter(estDeContenu).map((u) => u.norm));
  if (!t) throw new RangeError('aligner : texte sans unité de contenu');
  const { contenu, chaine, habillee } = preparee(adresse);
  if (!habillee && !chaine.includes(t)) return null;
  const choisi = meilleurChemin(t, contenu);
  if (!choisi) return null;

  const touchees = new Set(choisi.touchees);
  const tete = choisi.touchees[0];
  const queue = choisi.touchees[choisi.touchees.length - 1];
  const ajoute: Ajout[] = [];
  contenu.forEach(({ k, u }, i) => {
    const nomme = (cote: Ajout['cote']): Ajout =>
      ({ unite: k, pos: u.pos, kind: u.kind, ...(u.habillage ? { habillage: true as const } : {}), cote });
    if (!touchees.has(i)) { ajoute.push(nomme('entiere')); return; }
    if (i === tete && choisi.coupe > 0) ajoute.push(nomme('gauche'));
    if (i === queue && choisi.fin < u.norm.length) ajoute.push(nomme('droite'));
  });
  const localisees = choisi.touchees.filter((i) => !contenu[i].u.habillage);
  if (!localisees.length) return { couvertes: null, ajoute };
  const premiere = localisees[0];
  const derniere = localisees[localisees.length - 1];
  return {
    couvertes: {
      premiere: { unite: contenu[premiere].k, coupe: premiere === tete ? choisi.coupe : 0 },
      derniere: { unite: contenu[derniere].k, coupe: derniere === queue ? choisi.fin : contenu[derniere].u.norm.length },
    },
    ajoute,
  };
}

/** Un entier 32 bits en 8 hex. */
const hex8 = (n: number): string => n.toString(16).padStart(8, '0');

/**
 * Empreinte d'un texte résolu — helper UNIQUE : 64 bits en 16 hex, deux passes FNV-1a du texte
 * NORMALISÉ sous DEUX SELS distincts (`'a'` et `'b'` : un sel unique rendrait deux moitiés
 * identiques, donc 32 bits utiles). Portée par chaque fragment (`sum`) et vérifiée à la résolution :
 * une source ré-extraite qui bouge sous une adresse se signale au lieu de rendre un autre texte.
 */
export function sumOf(md: string): string {
  const n = normText(md);
  return hex8(hash32('a', n)) + hex8(hash32('b', n));
}
