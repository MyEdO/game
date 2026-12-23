/**
 * Le Statut d'un Niveau de Carrière est un objet d'ids (`statutSchema`) : un Échelon parmi `ECHELONS_DE_STATUT` et
 * un Standing entier de 0 sans borne haute. Un libellé, un Échelon hors vocabulaire ou un Standing négatif ou
 * fractionnaire saisis au Compendium sont refusés comme toute donnée invalide. LDB 08 l.9, l.101
 */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../validate';
import careerLevelsJson from '../../careerLevels.json';
import { CHAR_KEYS } from '../../../engine/types';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { findBookById, refLabel, specLabel } from '../../index';
import { rangDeLEmplacement } from '../grammaire/avancement';
import type { RefASpecialisation } from '../grammaire/ref';
import { violationsDesLivres } from '../../../../scripts/source/porteDuSource.mjs';
import { fichierDuChapitre } from '../source/decoupe';
import { parseLineCitation } from '../../../../scripts/guards/lib/folioLineAlign.mjs';

type Niveau = { id: string; status: unknown; [k: string]: unknown };
/** Le document réel, dont le PREMIER Niveau porte le Statut `status`. */
const avecStatut = (status: unknown): Niveau[] => {
  const doc = structuredClone(careerLevelsJson) as unknown as Niveau[];
  doc[0] = { ...doc[0], status };
  return doc;
};

describe('careerLevels — `status` est un Statut en ids (`statutSchema`)', () => {
  it('un Statut en ids passe, Standing 0 et Standing au-delà de 5 compris (LDB 08 l.9, l.101)', () => {
    expect(validateDataset('careerLevels.json', avecStatut({ tier: 'or', standing: 2 }), catalogueDuProcessus())).toBeNull();
    expect(validateDataset('careerLevels.json', avecStatut({ tier: 'bronze', standing: 0 }), catalogueDuProcessus())).toBeNull();
    expect(validateDataset('careerLevels.json', avecStatut({ tier: 'or', standing: 7 }), catalogueDuProcessus())).toBeNull();
  });
  it.each([
    ['un libellé', 'Or 2'],
    ['un Échelon en libellé', { tier: 'Or', standing: 2 }],
    ['un Échelon hors vocabulaire', { tier: 'gold', standing: 2 }],
    ['un Standing négatif', { tier: 'or', standing: -1 }],
    ['un Standing fractionnaire', { tier: 'or', standing: 1.5 }],
    ['un Standing absent', { tier: 'or' }],
  ])('%s est refusé', (_cas, status) => {
    expect(validateDataset('careerLevels.json', avecStatut(status), catalogueDuProcessus())).not.toBeNull();
  });
});

const reel = () => structuredClone(careerLevelsJson);

describe('careerLevels — identité `<career>-<level>`, quatre Niveaux, Schéma de Progression 3/1/1/1 (LDB 07 l.26 ; LDB 07 l.41-43)', () => {
  it('la donnée réelle passe', () => {
    expect(validateDataset('careerLevels.json', reel(), catalogueDuProcessus())).toBeNull();
  });
  it('un id désaccordé de sa paire est refusé, nommé', () => {
    const doc = reel();
    doc[0] = { ...doc[0], id: `${doc[0].career.id}-9` };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`l’id « ${doc[0].career.id}-9 » est désaccordé de la paire carrière+niveau qui le compose — attendu « ${doc[0].career.id}-1 »`);
  });
  it('un Niveau en double dans une carrière est refusé, nommé', () => {
    const doc = reel();
    const dernier = doc[doc.length - 1];
    const clone = { ...structuredClone(dernier), id: `${dernier.career.id}-${dernier.level}-bis`, level: dernier.level };
    const faute = validateDataset('careerLevels.json', [...doc, clone], catalogueDuProcessus());
    expect(faute).toContain(`la carrière « ${dernier.career.id} » doit porter les niveaux 1, 2, 3 et 4 une fois chacun`);
    expect(faute).toContain(clone.id);
  });
  it('un Niveau qui ouvre une caractéristique de trop est refusé, nommé', () => {
    const doc = reel();
    const i = doc.findIndex((n) => n.level === 2);
    const marquees = doc.filter((n) => n.career.id === doc[i].career.id).flatMap((n) => n.characteristics);
    const libre = CHAR_KEYS.find((k) => !marquees.includes(k))!;
    doc[i] = { ...doc[i], characteristics: [...doc[i].characteristics, libre] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`« ${doc[i].id} » ouvre 2 caractéristique(s) — le Schéma de Progression en ouvre 1 au niveau 2`);
  });
  it('une caractéristique marquée à deux Niveaux d’une carrière est refusée, nommée', () => {
    const doc = reel();
    const n1 = doc.find((n) => n.level === 1)!;
    const i = doc.findIndex((n) => n.career.id === n1.career.id && n.level === 2);
    doc[i] = { ...doc[i], characteristics: [n1.characteristics[0]] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`la carrière « ${n1.career.id} » ouvre deux fois [${n1.characteristics[0]}]`);
  });
});

describe('careerLevels — `gain` : une Compétence du Niveau 1 (LDB 07 l.82 ; CRB 018 l.65)', () => {
  it('un `gain` hors du Niveau 1 est refusé, nommé', () => {
    const doc = reel();
    const i = doc.findIndex((n) => n.level === 2);
    doc[i] = { ...doc[i], gain: doc[i].skills[0] } as (typeof doc)[number];
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`« ${doc[i].id} » porte une compétence de gain — seul le Niveau 1 en porte une`);
  });
  it('un `gain` qui ne désigne aucune Compétence du Niveau est refusé, nommé', () => {
    const doc = reel();
    const i = doc.findIndex((n) => n.level === 1 && 'gain' in n);
    const absente = doc.find((n) => n.level === 2 && n.career.id === doc[i].career.id)!.skills[0];
    doc[i] = { ...doc[i], gain: absente } as (typeof doc)[number];
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`la compétence de gain de « ${doc[i].id} »`);
  });
});

describe('careerLevels — les champs du familier (ADE3 72 l.23-47)', () => {
  it('`connueDuMaitre` ne borne qu’un choix libre de Compétence', () => {
    const avec = (skill: object) => {
      const doc = reel() as unknown as Niveau[];
      doc[0] = { ...doc[0], gain: undefined, skills: [skill] };
      return validateDataset('careerLevels.json', doc, catalogueDuProcessus());
    };
    expect(avec({ id: 'langue', choix: true, connueDuMaitre: true })).toBeNull();
    for (const skill of [{ id: 'langue', spec: 'magick' }, { id: 'langue', choix: ['estalien', 'tileen'] }, { id: 'calme' }])
      expect(avec({ ...skill, connueDuMaitre: true })).toContain('`connueDuMaitre` exige `choix: true`');
  });
  it('un Trait hors du catalogue est refusé', () => {
    const doc = reel() as unknown as Niveau[];
    doc[0] = { ...doc[0], traits: ['trait-absent'] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain('trait-absent');
  });
});

type NiveauCite = { id: string; level: number; skills: RefASpecialisation[]; gain?: RefASpecialisation; source: { book: string; note?: string } };

/** Les entrées de la ligne des Compétences (`**Skills:**`, `**Compétences :**`) qui suit la ligne `ligne` (1-based) :
 *  la ligne se recolle par-dessus ses coupures (fin en `,` ou `**or**`, suite qui s'ouvre sur une parenthèse) jusqu'au
 *  bloc des Talents ; une virgule happée par l'emphase (`*X,*`) se rend à la liste ; la liste se coupe aux virgules
 *  hors parenthèses, une entrée « (Deux au choix) » valant ses deux emplacements (VDM 13 l.575) ; `null` si aucune ligne des Compétences ne suit `ligne` dans le chapitre. */
function competencesDuSource(lignes: readonly string[], ligne: number): string[] | null {
  const ENTETE = /^\s*\*\*(Compétences|Skills)\s*:\s*\*\*/;
  const i = lignes.findIndex((l, k) => k >= ligne - 1 && ENTETE.test(l));
  if (i === -1) return null;
  const [tete, ...talents] = lignes[i].replace(ENTETE, '').split('**Talents');
  let texte = tete.trim();
  let close = talents.length > 0;
  for (let j = i + 1; !close; j++) {
    while (j < lignes.length && !lignes[j].trim()) j++;
    if (j === lignes.length || (!/(,|\*\*or\*\*)$/.test(texte) && !/^\*?\(/.test(lignes[j].trim()))) break;
    const [suite, ...fin] = lignes[j].trim().split('**Talents');
    texte += ` ${suite.trim()}`;
    close = fin.length > 0;
  }
  texte = texte.split('*,*').join(',').split(',*').join('*,').replace(/\*\s+\*/g, ' ').replace(/[.,\s]+$/, '');
  const entrees: string[] = [];
  let profondeur = 0;
  let courante = '';
  for (const c of texte) {
    if (c === ',' && profondeur === 0) {
      entrees.push(courante.trim());
      courante = '';
      continue;
    }
    if (c === '(') profondeur++;
    if (c === ')') profondeur--;
    courante += c;
  }
  return [...entrees, courante.trim()].filter(Boolean).flatMap((e) => (/\(Deux au choix\)$/.test(e) ? [e, e] : [e]));
}

/** Clé de comparaison d'un libellé : casse, accents, traits d'union, apostrophes et pluriels effacés. */
const cleDeLibelle = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[-'’]/g, ' ').split(/\s+/).filter(Boolean).map((m) => m.replace(/s$/, '')).join(' ');

/** L'entrée imprimée `imprimee` (VF) nomme-t-elle la référence `r` : même Compétence, même spécialisation désignée ; un
 *  emplacement `choix` admet toute parenthèse. */
function nomme(imprimee: string, r: RefASpecialisation): boolean {
  const [, base, parenthese] = /^(.*?)\s*(?:\((.*)\))?$/.exec(imprimee.replace(/\*/g, '').trim())!;
  if (cleDeLibelle(base) !== cleDeLibelle(String(refLabel('skills', { id: r.id })))) return false;
  if (r.spec !== undefined) return parenthese !== undefined && cleDeLibelle(parenthese) === cleDeLibelle(String(specLabel('skills', r.id, r.spec)));
  return r.choix !== undefined || parenthese === undefined;
}

describe('careerLevels — le `gain` de chaque Niveau 1 est la Compétence que le Source marque (LDB 07 l.82 ; CRB 018 l.65)', () => {
  it('chaque Niveau 1 cite sa ligne, et son `gain` est l’unique entrée en emphase de sa ligne des Compétences', () => {
    const niveaux = (careerLevelsJson as unknown as NiveauCite[]).filter((n) => n.level === 1);
    const cites = niveaux.map((n) => ({ n, book: n.source.book, cite: parseLineCitation(n.source.note) as { chapter: number; line: number } | null }));
    const sansCitation = cites.filter((c) => !c.cite).map(({ n }) => `${n.id} : aucune citation à la ligne (« ${n.source.note ?? ''} »)`);
    type Cite = (typeof cites)[number] & { cite: { chapter: number; line: number } };
    expect(sansCitation).toEqual([]);
    const ecarts = violationsDesLivres((chapitres, deLivre) => deLivre.flatMap(({ n, cite }) => {
      const fichier = fichierDuChapitre(chapitres.map((c) => c.fichier), cite.chapter);
      const texte = chapitres.find((c) => c.fichier === fichier)?.texte;
      if (texte === undefined) return [`${n.id} : aucun chapitre ${cite.chapter}`];
      const source = competencesDuSource(texte.split('\n'), cite.line);
      if (source === null) return [`${n.id} : aucune ligne des Compétences après la l.${cite.line} du chapitre ${cite.chapter}`];
      const marquees = source.flatMap((e, k) => (e.startsWith('*') ? [k] : []));
      const dit = `${n.id} : Source [${source.join(' | ')}], gain ${JSON.stringify(n.gain)}`;
      if (source.length !== n.skills.length || marquees.length > 1) return [dit];
      if (!n.gain) return marquees.length === 0 ? [] : [dit];
      if (marquees.length === 0) return [dit];
      const vo = findBookById(n.source.book)?.language === 'VO';
      const juste = vo ? rangDeLEmplacement(n.skills, n.gain) === marquees[0] : nomme(source[marquees[0]], n.gain);
      return juste ? [] : [dit];
    }), { cites: cites.filter((c): c is Cite => c.cite !== null) });
    expect(ecarts).toEqual([]);
  });
});
