/**
 * Le Statut d'un Niveau de Carrière est un objet d'ids (`statutSchema`) : un Échelon parmi `ECHELONS_DE_STATUT` et
 * un Standing entier de 0 sans borne haute. Un libellé, un Échelon hors vocabulaire ou un Standing négatif ou
 * fractionnaire saisis au Compendium sont refusés comme toute donnée invalide. LDB 08 l.9, l.101
 */
import { entreeDe } from '../../catalogue/catalogue';
import { specLabel } from '../../catalogue/libelles';
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../../validate';
import careerLevelsJson from '../../../careerLevels.json';
import { alternatifDeTest, lignesDeTest } from '../../../carriereDeTest.testkit';
import { catalogueAvec } from '../../../catalogueAvec.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { ficheDeHerosSchema } from '../../grammaire/ficheDeHeros';
import { CHAR_KEYS } from '../../../../engine/types';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { refLabel } from '../../../index';
import { rangDeLEmplacement } from '../../grammaire/avancement';
import { versDisque } from '../../grammaire/prose';
import type { RefASpecialisation } from '../../grammaire/ref';
import { violationsDesLivres } from '../../../../../scripts/source/porteDuSource.mjs';
import { fichierDuChapitre } from '../../source/decoupe/chapitre';
import { parseLineCitation } from '../../../../../scripts/guards/lib/folioLineAlign.mjs';

type Niveau = { id: string; statut: unknown; [k: string]: unknown };
/** Le document réel, dont le PREMIER Niveau porte le Statut `statut`. */
const avecStatut = (status: unknown): Niveau[] => {
  const doc = versDisque(careerLevelsJson) as unknown as Niveau[];
  doc[0] = { ...doc[0], statut: status };
  return doc;
};

describe('careerLevels — `statut` est un Statut en ids (`statutSchema`)', () => {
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

const reel = () => versDisque(careerLevelsJson);
interface NiveauPropre { id: string; carriere: { id: string }; niveau: number; characteristics: string[]; skills: { id: string }[]; gain?: { id: string } }
/** Les Niveaux propres du document réel, sans les alternatifs. */
const propres = (): NiveauPropre[] => (reel() as unknown as NiveauPropre[]).filter((n) => n.carriere);

describe('careerLevels — identité `<career>-<level>`, suite de Niveaux, Schéma de Progression (LDB 07 l.26 ; LDB 07 l.41-43)', () => {
  it('la donnée réelle passe', () => {
    expect(validateDataset('careerLevels.json', reel(), catalogueDuProcessus())).toBeNull();
  });
  it('un id désaccordé de sa paire est refusé, nommé', () => {
    const doc = propres();
    doc[0] = { ...doc[0], id: `${doc[0].carriere.id}-9` };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`l’id « ${doc[0].carriere.id}-9 » est désaccordé de la paire carrière+niveau qui le compose — attendu « ${doc[0].carriere.id}-1 »`);
  });
  it('un Niveau en double dans une carrière est refusé, nommé', () => {
    const doc = propres();
    const dernier = doc[doc.length - 1];
    const clone = { ...structuredClone(dernier), id: `${dernier.carriere.id}-${dernier.niveau}-bis`, niveau: dernier.niveau };
    const faute = validateDataset('careerLevels.json', [...doc, clone], catalogueDuProcessus());
    expect(faute).toContain(`les niveaux de la carrière « ${dernier.carriere.id} » se suivent sans trou ni doublon`);
    expect(faute).toContain(clone.id);
  });
  it('un Niveau qui ouvre une caractéristique de trop est refusé, nommé', () => {
    const doc = propres();
    const i = doc.findIndex((n) => n.niveau === 2);
    const marquees = doc.filter((n) => n.carriere.id === doc[i].carriere.id).flatMap((n) => n.characteristics);
    const libre = CHAR_KEYS.find((k) => !marquees.includes(k))!;
    doc[i] = { ...doc[i], characteristics: [...doc[i].characteristics, libre] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`« ${doc[i].id} » ouvre 2 caractéristique(s) — le Schéma de Progression en ouvre 1 au niveau 2`);
  });
  it('une caractéristique marquée à deux Niveaux d’une carrière est refusée, nommée', () => {
    const doc = propres();
    const n1 = doc.find((n) => n.niveau === 1)!;
    const i = doc.findIndex((n) => n.carriere.id === n1.carriere.id && n.niveau === 2);
    doc[i] = { ...doc[i], characteristics: [n1.characteristics[0]] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`la carrière « ${n1.carriere.id} » ouvre deux fois [${n1.characteristics[0]}]`);
  });
});

describe('careerLevels — `gain` : une Compétence du premier Niveau (LDB 07 l.82 ; CRB 018 l.65)', () => {
  it('un `gain` hors du premier Niveau est refusé, nommé', () => {
    const doc = propres();
    const i = doc.findIndex((n) => n.niveau === 2);
    doc[i] = { ...doc[i], gain: doc[i].skills[0] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain(`« ${doc[i].id} » porte une compétence de gain — seul le premier niveau de la carrière (1) en porte une`);
  });
  it('un `gain` qui ne désigne aucune Compétence du Niveau est refusé, nommé', () => {
    const doc = propres();
    const i = doc.findIndex((n) => n.niveau === 1 && n.gain);
    const absente = doc.find((n) => n.niveau === 2 && n.carriere.id === doc[i].carriere.id)!.skills[0];
    doc[i] = { ...doc[i], gain: absente };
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
  it('`formes` ne borne que l’octroi de chaque spécialisation (DPG 21 l.147-173)', () => {
    const avec = (talent: object) => {
      const doc = reel() as unknown as Niveau[];
      doc[0] = { ...doc[0], talents: [talent] };
      return validateDataset('careerLevels.json', doc, catalogueDuProcessus());
    };
    expect(avec({ id: 'magie-des-runes', choix: 'toutes', formes: ['rune-de-protection'] })).toBeNull();
    expect(avec({ id: 'magie-des-runes', choix: true, formes: ['rune-de-protection'] })).toContain('`formes` exige `choix: "toutes"`');
    expect(avec({ id: 'magie-des-runes', choix: 'toutes', formes: ['forme-absente'] })).toContain('forme-absente');
  });
  it('un Trait hors du catalogue est refusé', () => {
    const doc = reel() as unknown as Niveau[];
    doc[0] = { ...doc[0], traits: ['trait-absent'] };
    expect(validateDataset('careerLevels.json', doc, catalogueDuProcessus())).toContain('trait-absent');
  });
});

describe('careerLevels — lignes de fixture : 1 à 5, 3 à 5, un alternatif de deux carrières (#7492)', () => {
  const { etude, suite, autre, variante, livre } = lignesDeTest();
  type Entree = Record<string, unknown> & { id: string };
  const niveaux = livre['careerLevels.json'] as unknown as Entree[];
  const cat = catalogueAvec(livre);
  /** Le verdict du dataset des niveaux : ceux de la bibliothèque, puis `entrees`. */
  const juger = (entrees: readonly unknown[]) => validateDataset('careerLevels.json', [...reel(), ...entrees], cat);
  /** Les niveaux de fixture, `champs` posés sur celui d'id `id` (`undefined` : retiré). */
  const avec = (id: string, champs: Record<string, unknown>) =>
    niveaux.map((n) => (n.id === id ? Object.fromEntries(Object.entries({ ...n, ...champs }).filter(([, v]) => v !== undefined)) : n));

  it('les trois lignes et l’alternatif passent, `gain` au premier niveau de chacune', () => {
    const competence = reel()[0].skills[0];
    expect(juger(niveaux)).toBeNull();
    expect(juger(avec(`${suite}-3`, { skills: [competence], gain: competence, augmentationsDeCaracteristique: 5 }))).toBeNull();
    expect(juger(avec(variante, { characteristics: ['sociabilite'] }))).toBeNull();
  });

  const gain = reel()[0].skills[0];
  it.each<[string, readonly unknown[], string]>([
    ['un trou', niveaux.filter((n) => n.id !== `${etude}-4`), `les niveaux de la carrière « ${etude} » se suivent sans trou ni doublon — niveaux présents [1, 2, 3, 5]`],
    ['aucun niveau', niveaux.filter((n) => !n.id.startsWith(suite)), `la carrière « ${suite} » n’a aucun niveau`],
    ['trop peu de marques au premier niveau d’une carrière 3 à 5', avec(`${suite}-3`, { characteristics: ['force', 'endurance', 'agilite'] }), `« ${suite}-3 » ouvre 3 caractéristique(s) — le Schéma de Progression en ouvre 5 au niveau 3`],
    ['un gain après le premier niveau', avec(`${suite}-4`, { skills: [gain], gain }), `« ${suite}-4 » porte une compétence de gain — seul le premier niveau de la carrière (3) en porte une`],
    ['un niveau propre sans carrière', avec(`${autre}-4`, { carriere: undefined }), `« ${autre}-4 » n’a pas de \`carriere\``],
    ['un niveau propre sans rang', avec(`${autre}-4`, { niveau: undefined }), `« ${autre}-4 » n’a pas de \`niveau\``],
    ['un niveau propre sans Caractéristiques', avec(`${autre}-4`, { characteristics: undefined }), `« ${autre}-4 » n’a pas de \`characteristics\``],
    ['un niveau propre à races', avec(`${autre}-4`, { races: ['nain'] }), `« ${autre}-4 » porte \`races\` sans \`alternatifA\``],
    ['un alternatif à carrière', avec(variante, { carriere: { id: etude } }), `« ${variante} » est un niveau alternatif et porte \`carriere\``],
    ['un alternatif à rang', avec(variante, { niveau: 2 }), `« ${variante} » est un niveau alternatif et porte \`niveau\``],
    ['un alternatif à gain', avec(variante, { skills: [gain], gain }), `« ${variante} » est un niveau alternatif et porte \`gain\``],
    ['un alternatif d’un premier niveau', avec(variante, { alternatifA: [`${suite}-3`] }), `« ${variante} » remplace « ${suite}-3 », premier niveau de sa carrière`],
    ['un alternatif d’un alternatif', [...niveaux, alternatifDeTest('second-de-test', [variante])], `« second-de-test » remplace « ${variante} », lui-même alternatif`],
    ['un alternatif de deux niveaux d’une même carrière', avec(variante, { alternatifA: [`${etude}-2`, `${autre}-2`, `${etude}-3`] }), `« ${variante} » remplace « ${etude}-2 » et « ${etude}-3 », deux niveaux de la carrière « ${etude} »`],
    ['un alternatif à deux marques', avec(variante, { characteristics: ['force', 'agilite'] }), `« ${variante} » ouvre 2 caractéristique(s) — le niveau remplacé « ${etude}-2 » en ouvre 1`],
    ['un alternatif d’un niveau inconnu', avec(variante, { alternatifA: ['niveau-inconnu'] }), '« niveau-inconnu » est absent du catalogue des niveaux de carrière'],
  ])('%s est refusé, nommé', (_cas, entrees, message) => {
    expect(juger(entrees)).toContain(message);
  });

  const jugerLesCarrieres = (id: string, prolonge: { id: string } | undefined) => validateDataset('careers.json',
    livre['careers.json'].map((c) => (c.id === id ? { ...c, ...(prolonge ? { prolonge } : { prolonge: undefined }) } : c)), cat);
  it('`prolonge` : exigé d’une carrière qui commence au-dessus du niveau 1, d’elle seule, vers celle qui porte le rang au-dessous', () => {
    expect(jugerLesCarrieres(suite, { id: etude })).toBeNull();
    expect(jugerLesCarrieres(suite, undefined)).toContain(`« ${suite} » commence au niveau 3 sans \`prolonge\``);
    expect(jugerLesCarrieres(autre, { id: etude })).toContain(`« ${autre} » commence au niveau 1 et porte \`prolonge\``);
    expect(jugerLesCarrieres(suite, { id: suite })).toContain(`« ${suite} » commence au niveau 3 et prolonge « ${suite} », qui n’a pas de niveau 2`);
  });

  it('un plan de carrière vise les niveaux déclarés de sa carrière, eux seuls', () => {
    const plan = (carriere: string, niveau: string) => validateDataset('plans-de-carriere.json', [{
      id: 'plan-de-test', type: 'plans-de-carriere', label: 'Plan de test', maison: 'Plan de test.', carriere: { id: carriere },
      talents: {}, skills: {}, characteristics: { [niveau]: ['force'] }, equipement: {},
    }], cat);
    expect([plan(etude, '5'), plan(suite, '3')]).toEqual([null, null]);
    expect(plan(autre, '5')).toContain(`la carrière « ${autre} » n’a pas de niveau 5 — ses niveaux : 1, 2, 3, 4.`);
    expect(plan(suite, '1')).toContain(`la carrière « ${suite} » n’a pas de niveau 1 — ses niveaux : 3, 4, 5.`);
  });

  it('une fiche de héros porte un niveau déclaré de chaque carrière', () => {
    const fautes = (carrieres: Record<string, number>) =>
      parserSousCatalogue(ficheDeHerosSchema.shape.carrieres, carrieres, cat).error?.issues.map((i) => i.message) ?? [];
    expect(fautes({ [etude]: 5, [suite]: 3 })).toEqual([]);
    expect(fautes({ [autre]: 5, [suite]: 2 })).toEqual([
      `la carrière « ${autre} » n’a pas de niveau 5 — ses niveaux : 1, 2, 3, 4.`,
      `la carrière « ${suite} » n’a pas de niveau 2 — ses niveaux : 3, 4, 5.`,
    ]);
  });
});

type NiveauCite = { id: string; carriere: { id: string }; niveau: number; skills: RefASpecialisation[]; gain?: RefASpecialisation; source: { book: string; note?: string } };

/** Les entrées de la ligne des Compétences (`**Skills:**`, `**Skills**:`, `**Compétences :**`) qui suit la ligne `ligne` (1-based) :
 *  ou qu'elle est, en liste (« - Athletics, … », DSLF 080 l.19) ; la ligne se recolle par-dessus ses coupures (fin en `,` ou `**or**`, suite qui s'ouvre sur une parenthèse) jusqu'au
 *  bloc des Talents ; une virgule happée par l'emphase (`*X,*`) se rend à la liste ; la liste se coupe aux virgules
 *  hors parenthèses, une entrée « (Deux au choix) » valant ses deux emplacements (VDM 83 l.216) ; `null` si aucune ligne des Compétences ne suit `ligne` dans le chapitre. */
function competencesDuSource(lignes: readonly string[], ligne: number): string[] | null {
  const ENTETE = /^\s*(?:\*\*(Compétences|Skills)\s*(?::\s*\*\*|\*\*\s*:)|\*\*At Tier 1 \([^)]*\) they choose from the following Skills:\*\*)/;
  const LISTE = /^- /;
  const i = LISTE.test(lignes[ligne - 1]) ? ligne - 1 : lignes.findIndex((l, k) => k >= ligne - 1 && ENTETE.test(l));
  if (i === -1) return null;
  const [tete, ...talents] = lignes[i].replace(ENTETE, '').replace(LISTE, '').split('**Talents');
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
  if (r.spec !== undefined) return parenthese !== undefined && cleDeLibelle(parenthese) === cleDeLibelle(String(specLabel('skills', r.id, r.spec, catalogueDuProcessus())));
  return r.choix !== undefined || parenthese === undefined;
}

describe('careerLevels — le `gain` de chaque Niveau 1 est la Compétence que le Source marque (LDB 07 l.82 ; CRB 018 l.65)', () => {
  it('chaque Niveau 1 cite sa ligne, et son `gain` est l’unique entrée en emphase de sa ligne des Compétences', () => {
    const niveaux = (careerLevelsJson as unknown as NiveauCite[]).filter((n) => n.niveau === 1);
    const cites = niveaux.map((n) => ({ n, book: n.source.book, cite: parseLineCitation(n.source.note) as { chapter: number; line: number } | null }));
    const sansCitation = cites.filter((c) => !c.cite).map(({ n }) => `${n.id} : aucune citation à la ligne (« ${n.source.note ?? ''} »)`);
    type Cite = (typeof cites)[number] & { cite: { chapter: number; line: number } };
    expect(sansCitation).toEqual([]);
    const ecarts = violationsDesLivres((chapitres, deLivre) => deLivre.flatMap(({ n, cite }) => {
      const fichier = fichierDuChapitre(chapitres.map((c) => c.fichier), cite.chapter);
      const texte = chapitres.find((c) => c.fichier === fichier)?.texte;
      if (texte === undefined) return [`${n.id} : aucun chapitre ${cite.chapter}`];
      const source = competencesDuSource(texte.split('\n'), cite.line);
      const remplacee = entreeDe('careers', n.carriere.id, catalogueDuProcessus())?.aLaPlaceDe?.id;
      if (source === null && remplacee) return JSON.stringify(n.gain) === JSON.stringify(niveaux.find((x) => x.carriere.id === remplacee)?.gain) ? [] : [`${n.id} : gain ${JSON.stringify(n.gain)}, autre que celui de « ${remplacee} »`];
      if (source === null) return [`${n.id} : aucune ligne des Compétences après la l.${cite.line} du chapitre ${cite.chapter}`];
      const marquees = source.flatMap((e, k) => (e.startsWith('*') ? [k] : []));
      const dit = `${n.id} : Source [${source.join(' | ')}], gain ${JSON.stringify(n.gain)}`;
      if (source.length !== n.skills.length || marquees.length > 1) return [dit];
      if (!n.gain) return marquees.length === 0 ? [] : [dit];
      if (marquees.length === 0) return [dit];
      const vo = entreeDe('books', n.source.book, catalogueDuProcessus())?.langue === 'VO';
      const juste = vo ? rangDeLEmplacement(n.skills, n.gain) === marquees[0] : nomme(source[marquees[0]], n.gain);
      return juste ? [] : [dit];
    }), { cites: cites.filter((c): c is Cite => c.cite !== null) });
    expect(ecarts).toEqual([]);
  });
});
