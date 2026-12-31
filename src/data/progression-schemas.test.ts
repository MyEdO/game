/**
 * Garde du SCHÉMA DE PROGRESSION (#905, #5362) : l'affectation marque -> Caractéristique de chaque niveau
 * de Carrière est celle que le `Source/` imprime. `refs-migrated.test.ts` ne contrôle que la CARDINALITÉ
 * (3/1/1/1) et la DISJONCTION — une PERMUTATION entre deux niveaux les satisfait toutes les deux
 * (mesuré sur `tueur`, LDB folio 76, niveaux 3 et 4 intervertis, garde verte).
 *
 * La lecture des tables et la COMPARAISON vivent dans `scripts/guards/lib/progressionSchemas.mjs` —
 * partagé avec l'étape `docs:check` (`scripts/data/check-progression-schemas.mjs`) : un seul comparateur,
 * deux points d'entrée. Les contrats du comparateur se jouent sur un chapitre CONSTRUIT (`auditDeFixture`), ceux du
 * CLI sur le même chapitre posé en livre FORGÉ (`livresForges`, sa racine passée par `--racine`) ; sur la donnée et le
 * `Source/` réels, seuls des invariants joués sur toutes les entrées.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditProgressionSchemas,
  carriereDeLegende,
  formatViolation,
  normTitle,
  schemasDuChapitre,
  schemasDuSource,
} from '../../scripts/guards/lib/progressionSchemas.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { livresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';
import { parseChapitre } from './schemas/source/decoupe/chapitre';
import careers from './careers.json';
import careerLevels from './careerLevels.json';

/** L'audit de la donnée réelle, tables et prose adressée lues au lecteur que la porte du Source rend (`violationsDuLecteur`). */
const [audit] = violationsDuLecteur((lecteur) => [auditProgressionSchemas({ lecteur })]);
const CLI = fileURLToPath(new URL('../../scripts/data/check-progression-schemas.mjs', import.meta.url));

/** Fixture : la Carrière construite `arpenteur` du livre `livre-de-base`, sa table de schéma, ses niveaux. */
const LIVRE = 'livre-de-base';
const FICHIER = 'chapitre.md';
const TABLE = [
  '| CC | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
  '|--|--|--|--|--|--|--|--|--|--|',
  '| h |  | h | ② | ④ | ③ |  |  | h |  |',
].join('\n');
/** Les Caractéristiques que `TABLE` ouvre, niveau par niveau. */
const NIVEAUX = [['capacite-de-combat', 'force', 'force-mentale'], ['endurance'], ['agilite'], ['initiative']];

/** Un bloc de chapitre : une section ouverte au `folio` sous le `titre` imprimé, une légende, la table. */
const bloc = (folio: number, titre: string, legende = "Schéma de progression de l'Arpenteur") => [
  `# <span id="page-${folio + 2}-0" data-folio="${folio}"></span>**${titre}**`, '', `#### **${legende}**`, '', TABLE, '',
];

/** L'audit d'un chapitre construit, la Carrière `arpenteur` déclarée au folio `page` avec les niveaux `niveaux`. */
function auditDeFixture(lignes: string[], { page = 76, niveaux = NIVEAUX } = {}) {
  const lieu = { book: LIVRE, page };
  return auditProgressionSchemas({
    schemas: schemasDuChapitre(parseChapitre(lignes.join('\n')), { book: LIVRE, fichier: FICHIER }),
    careers: [{ id: 'arpenteur', label: 'Arpenteur', source: lieu }],
    careerLevels: niveaux.map((characteristics, i) => ({ carriere: { id: 'arpenteur' }, niveau: i + 1, source: lieu, characteristics })),
  });
}

/** Le livre FORGÉ du CLI : au dossier que le registre déclare pour `LIVRE`, un chapitre construit qui porte la table
 *  de l'Arpenteur au folio 76 et une table que la donnée ne réclame pas (exemple du Soldat) au folio 40. */
const CHAPITRE_FORGE = '03 - Arpenteur.md';
const forge = livresForges({
  [livreExtraitDe(LIVRE).dir]: {
    [CHAPITRE_FORGE]: [...bloc(40, 'EXEMPLE', 'Schéma de progression du Soldat'), ...bloc(76, 'ARPENTEUR')].join('\n'),
  },
});
afterAll(forge.effacer);
const duForge = schemasDuSource(forge.lecteur);

/** Lance le CLI sur le livre forgé avec une donnée DÉCLARÉE à la place de `careers.json` et de `careerLevels.json`. */
function cliSur(donnee: { careers: unknown; careerLevels: unknown }) {
  const dir = mkdtempSync(join(tmpdir(), 'progression-schemas-'));
  try {
    const args = Object.entries(donnee).flatMap(([nom, v]) => {
      const chemin = join(dir, `${nom}.json`);
      writeFileSync(chemin, JSON.stringify(v), 'utf8');
      return [`--${nom}`, chemin];
    });
    return spawnSync(process.execPath, [CLI, '--racine', forge.racine, ...args], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** La table de l'Arpenteur du livre forgé. */
const table = duForge.schemas.find((s) => s.titres.includes('ARPENTEUR'))!;
/** Donnée déclarée : la Carrière construite `carriere-de-fixture` que `table` réclame, au folio `page`,
 *  ses niveaux tels que la table les imprime, sauf ceux de `niveaux`. */
function donneeDeFixture({ page = table.page!, niveaux = {} as Record<number, string[]> } = {}) {
  const career = { id: 'carriere-de-fixture', label: table.titres[0], source: { book: table.book, page } };
  const careerLevels = ([1, 2, 3, 4] as const).map((level) => ({
    carriere: { id: career.id },
    niveau: level,
    source: career.source,
    characteristics: niveaux[level] ?? table.lv[level].map((m) => m.characteristic),
  }));
  return { careers: [career], careerLevels };
}

describe('schémas de progression (Source/ -> careerLevels.json)', () => {
  it("l'affectation de chaque marque est celle du Source/, niveau par niveau", () => {
    expect(audit.violations.map(formatViolation)).toEqual([]);
  });

  it('chaque table de schéma est dans sa forme canonique', () => {
    expect(audit.horsForme).toEqual([]);
  });

  it('chaque table est rapprochée dune seule Carrière, et chaque Carrière dune seule table', () => {
    expect(audit.ambigus).toEqual([]);
    expect(audit.doublons).toEqual([]);
  });

  it('toutes les Carrières de la donnée sont couvertes — tout angle mort est NOMMÉ', () => {
    // Le jour où un livre à Carrières entre sans table lisible, ce test le nomme au lieu de le taire.
    expect(audit.nonCouvertes).toEqual({});
    expect(audit.couvertes + audit.adaptees).toBe(audit.totalCarrieres);
  });

  it('une Carrière adaptée suit la table de celle qu’elle remplace, aux ajustements que son livre écrit près (DSLF 039 l.17)', () => {
    expect(audit.ajustements).toEqual([{ career: 'detourneur-de-fonds', base: 'voleur', level: 1, ote: ['agilite'], mis: ['intelligence'] }]);
  });

  it('une table du Source/ que la donnée ne réclame pas est NOMMÉE à sa place, pas tue', () => {
    const lu = auditDeFixture([...bloc(40, 'EXEMPLE', 'Schéma de progression du Soldat'), ...bloc(76, 'ARPENTEUR')]);
    expect(lu.bandesHorsDonnee.map((b) => `${b.book} folio ${b.page} ${b.fichier}:${b.ligne}`)).toEqual([`${LIVRE} folio 40 ${FICHIER}:5`]);
    expect([lu.violations, lu.couvertes]).toEqual([[], 1]);
  });

  it('la légende imprimée nomme la Carrière de sa table', () => {
    expect(carriereDeLegende("Schéma de Progression de <sup>l</sup>'Herboriste")).toBe('Herboriste');
    expect(carriereDeLegende('Schéma de Progression de Marchand')).toBe('Marchand');
    expect(carriereDeLegende('SCHÉMA DE PROGRESSION DE LA FEMME DU FLEUVE')).toBe('FEMME DU FLEUVE');
    expect(carriereDeLegende('AGITATOR ADVANCE SCHEME')).toBe('AGITATOR');
    expect(carriereDeLegende('Évolution de Carrière')).toBeNull();
  });

  it('deux tables qui réclament une Carrière : le titre imprimé prime la légende, sinon DOUBLON', () => {
    // La légende de l'Arpenteur deux fois, au folio 40 (exemple) et au folio 76, où un titre imprimé nomme
    // aussi la Carrière — ou ne la nomme pas.
    const lu = (titre: string) => auditDeFixture([...bloc(40, 'EXEMPLE'), ...bloc(76, titre)]);
    const titre = lu('ARPENTEUR');
    expect([titre.doublons, titre.violations, titre.folioEcarts, titre.couvertes]).toEqual([[], [], [], 1]);
    expect(titre.bandesHorsDonnee.map((b) => `${b.page} ${b.fichier}:${b.ligne}`)).toEqual([`40 ${FICHIER}:5`]);
    expect(lu('AUTRE').doublons).toEqual([{ career: 'arpenteur', tables: [`${FICHIER}:5`, `${FICHIER}:13`] }]);
  });

  it('un folio qui titre deux Carrières : chaque table revient à celle que nomme sa légende, sinon AMBIGU (VDM 83 l.206, l.238)', () => {
    const lu = (legende: string) => {
      const lignes = [...bloc(76, 'ARPENTEUR'), ...bloc(76, 'GÉOMÈTRE', legende)];
      const lieu = { book: LIVRE, page: 76 };
      return auditProgressionSchemas({
        schemas: schemasDuChapitre(parseChapitre(lignes.join('\n')), { book: LIVRE, fichier: FICHIER }),
        careers: ['Arpenteur', 'Géomètre'].map((label) => ({ id: label, label, source: lieu })),
        careerLevels: ['Arpenteur', 'Géomètre'].flatMap((id) => NIVEAUX.map((characteristics, i) => ({ carriere: { id }, niveau: i + 1, source: lieu, characteristics }))),
      });
    };
    const nommees = lu('Schéma de progression du Géomètre');
    expect([nommees.ambigus, nommees.doublons, nommees.violations, nommees.couvertes]).toEqual([[], [], [], 2]);
    expect(lu('Évolution').ambigus.map((a) => [a.ligne, [...a.candidats].sort()])).toEqual([[13, ['Arpenteur', 'Géomètre']]]);
  });

  it('le folio déclaré qui ment est un écart NOMMÉ (#1640)', () => {
    expect(auditDeFixture(bloc(76, 'ARPENTEUR'), { page: 75 }).folioEcarts).toEqual([
      { career: 'arpenteur', book: LIVRE, declare: 75, imprime: 76 },
    ]);
  });

  it('la garde REFUSE une permutation entre deux niveaux (ce que la cardinalité laissait passer)', () => {
    const permutes = [NIVEAUX[0], NIVEAUX[1], NIVEAUX[3], NIVEAUX[2]];
    const ko = auditDeFixture(bloc(76, 'ARPENTEUR'), { niveaux: permutes });
    expect(ko.violations.map((v) => `${v.career} ${v.level}`)).toEqual(['arpenteur 3', 'arpenteur 4']);
    // Le rapport porte de quoi rouvrir la table : folio, `fichier:ligne` au Source/, colonne marquée.
    expect(formatViolation(ko.violations[0])).toBe(
      `arpenteur niveau 3 (${LIVRE} folio 76, ${FICHIER}:5) : JSON [initiative] vs Source [agilite] — colonnes marquées : Ag`,
    );
    // La cardinalité (3/1/1/1) et la disjonction, elles, restent satisfaites par la permutation :
    // c'est bien ce trou-là que cette garde ferme.
    expect(permutes.map((c) => c.length).sort()).toEqual([1, 1, 1, 3]);
    expect(new Set(permutes.flat()).size).toBe(6);
  });

  it('un niveau sans Caractéristique est refusé par la comparaison au Source/', () => {
    const ko = auditDeFixture(bloc(76, 'ARPENTEUR'), { niveaux: [...NIVEAUX.slice(0, 3), []] });
    expect(ko.violations.map((v) => `${v.career} ${v.level} ${v.motif}`)).toEqual(['arpenteur 4 affectation-divergente']);
  });

  it('la table d’origine se compare aux niveaux déclarés, alternatifs écartés', () => {
    const lieu = { book: LIVRE, page: 76 };
    const [schema] = schemasDuChapitre(parseChapitre(bloc(76, 'ARPENTEUR').join('\n')), { book: LIVRE, fichier: FICHIER });
    const marque = (characteristic: string) => ({ col: characteristic, characteristic });
    const auditer = (cinquieme: string) => auditProgressionSchemas({
      schemas: [{ ...schema, lv: { ...schema.lv, 5: [marque('dexterite')] } }],
      careers: [{ id: 'arpenteur', label: 'Arpenteur', source: lieu }],
      careerLevels: [
        ...[...NIVEAUX, [cinquieme]].map((characteristics, i) => ({ carriere: { id: 'arpenteur' }, niveau: i + 1, source: lieu, characteristics })),
        { id: 'variante', alternatifA: ['arpenteur-2'], source: { book: 'autre-livre', page: 3 }, characteristics: ['sociabilite'] },
      ],
    }).violations.map((v) => `${v.career} ${v.level} ${v.motif}`);
    expect([auditer('dexterite'), auditer('intelligence')]).toEqual([[], ['arpenteur 5 affectation-divergente']]);
  });

  it('un schéma à cinq niveaux, ou ouvert au niveau 3, se compare niveau par niveau', () => {
    const avec = (rangee: string) => bloc(76, 'ARPENTEUR').map((l) => (l === TABLE ? [...TABLE.split('\n').slice(0, 2), rangee].join('\n') : l));
    const cinq = avec('| h |  | h | ② | ④ | ③ | ⑤ |  | h |  |');
    expect(auditDeFixture(cinq, { niveaux: [...NIVEAUX, ['dexterite']] }).violations).toEqual([]);
    expect(auditDeFixture(cinq).violations.map((v) => `${v.career} ${v.level} ${v.motif}`)).toEqual(['arpenteur 5 niveau-absent-de-la-donnee']);
    const deTrois = auditDeFixture(avec('| ③ | ③ | ③ | ③ | ③ | ④ | ⑤ |  |  |  |'), { niveaux: [] });
    expect([deTrois.horsForme, deTrois.bandesHorsDonnee.length]).toEqual([[], 1]);
  });

  it('le CLI est vert sur une donnée déclarée fidèle à sa table', () => {
    const r = cliSur(donneeDeFixture());
    expect([r.status, r.stderr]).toEqual([0, '']);
    expect(r.stdout).toContain('progression : 1/1 Carrières appariées');
  });

  it('le CLI SORT en 1 et NOMME le désaccord (chemin d’échec, pas seulement le vert)', () => {
    const r = cliSur(donneeDeFixture({ niveaux: { 2: [] } }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('DÉSACCORD carriere-de-fixture niveau 2 (');
    expect(r.stderr).toContain('1 désaccord(s)');
  });

  it('le CLI SORT en 1 et NOMME la Carrière dont le folio déclaré ment (#1640)', () => {
    const r = cliSur(donneeDeFixture({ page: table.page! + 1 }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`FOLIO carriere-de-fixture (${table.book}) : careers.json déclare p.${table.page! + 1}, la table est au folio ${table.page}`);
    expect(r.stderr).toContain('1 désaccord(s)');
  });

  it('le CLI vert NOMME chaque table hors donnée à sa place', () => {
    const ok = cliSur(donneeDeFixture());
    expect(ok.status).toBe(0);
    const horsDonnee = auditProgressionSchemas({ schemas: duForge.schemas, ...donneeDeFixture() }).bandesHorsDonnee
      .map((b) => `TABLE HORS DONNÉE ${b.book} folio ${b.page} (${b.fichier}:${b.ligne})`);
    expect(horsDonnee).toEqual([`TABLE HORS DONNÉE ${LIVRE} folio 40 (${table.fichier}:5)`]);
    expect(horsDonnee.filter((ligne) => !ok.stdout.includes(ligne))).toEqual([]);
  });

  it('une Carrière au label que la page n’imprime pas se rapproche par le titre de la section qu’adresse son descRef', () => {
    const section = forge.lecteur.lire(LIVRE, CHAPITRE_FORGE.slice(0, 2))!.sections.find((s) => s.title === 'ARPENTEUR')!;
    const { careers: [career], careerLevels } = donneeDeFixture();
    const descRef = { book: LIVRE, ch: CHAPITRE_FORGE.slice(0, 2), parts: [{ kind: 'blocs', sec: section.slug, secOcc: section.occ, b0: 0, b1: 0, sum: '' }] };
    const a = auditProgressionSchemas({
      schemas: duForge.schemas,
      careers: [{ ...career, label: 'Géomètre', descRef }],
      careerLevels,
      lecteur: forge.lecteur,
    });
    expect({ couvertes: a.couvertes, nonCouvertes: a.nonCouvertes, violations: a.violations }).toEqual({ couvertes: 1, nonCouvertes: {}, violations: [] });
  });

  it('une prose qu’aucun titre au nom de la Carrière ne porte est NOMMÉE à sa section', () => {
    const { careers: [career], careerLevels } = donneeDeFixture();
    const ch = CHAPITRE_FORGE.slice(0, 2);
    const sansTitre = (titre: string, carriere: object = career, autres: object[] = []) => {
      const section = forge.lecteur.lire(LIVRE, ch)!.sections.find((s) => s.title === titre)!;
      const descRef = { book: LIVRE, ch, parts: [{ kind: 'blocs', sec: section.slug, secOcc: section.occ, b0: 0, b1: 0, sum: '' }] };
      return auditProgressionSchemas({ schemas: duForge.schemas, careers: [...autres, { ...carriere, descRef }], careerLevels, lecteur: forge.lecteur }).sansTitre;
    };
    expect(sansTitre('ARPENTEUR')).toEqual([]);
    expect(sansTitre('EXEMPLE')).toEqual([{ career: career.id, book: LIVRE, ch, ligne: 1, titres: ['EXEMPLE', ''] }]);
    expect(sansTitre('EXEMPLE', { ...career, id: 'adaptee', label: 'Adaptée', aLaPlaceDe: { id: career.id } }, [career])).toEqual([]);
  });

  it('une prose sous le titre de niveau de la Carrière précédente est sans titre ; sous un titre qui enferme son seul schéma, non', () => {
    const [tete, , legende, , ...table] = bloc(76, 'CONTREBANDIER');
    const audit = (titre: string) => {
      const livre = livresForges({ [livreExtraitDe(LIVRE).dir]: { [CHAPITRE_FORGE]: [tete.replace('CONTREBANDIER', titre), '', 'Prose.', '', legende.replace(/#+ /, ''), '', ...table].join('\n') } });
      try {
        const ch = CHAPITRE_FORGE.slice(0, 2);
        const [section] = livre.lecteur.lire(LIVRE, ch)!.sections.filter((s) => s.title === titre);
        const lieu = { book: LIVRE, page: 76 };
        return auditProgressionSchemas({
          careers: [{ id: 'arpenteur', label: 'Arpenteur', source: lieu, descRef: { book: LIVRE, ch, parts: [{ kind: 'blocs', sec: section.slug, secOcc: 1, b0: 0, b1: 0, sum: '' }] } }],
          careerLevels: NIVEAUX.map((characteristics, i) => ({ carriere: { id: 'arpenteur' }, niveau: i + 1, source: lieu, characteristics })),
          lecteur: livre.lecteur,
        }).sansTitre.map((s) => s.titres[0]);
      } finally {
        livre.effacer();
      }
    };
    expect(audit('CONTREBANDIER')).toEqual([]);
    expect(audit('Prophète – Bronze 4')).toEqual(['Prophète – Bronze 4']);
  });

  it('un sous-titre commun à deux Carrières cède au titre qui l’englobe', () => {
    const avecEspece = (folio: number, titre: string) => {
      const [tete, ...suite] = bloc(folio, titre, 'Schéma de progression');
      return [tete, '', '#### Haut elfe', '', `Prose de ${titre}.`, ...suite];
    };
    const lignes = [...avecEspece(76, 'ARPENTEUR'), ...avecEspece(78, 'VEILLEUR')].join('\n');
    const deuxCarrieres = livresForges({ [livreExtraitDe(LIVRE).dir]: { [CHAPITRE_FORGE]: lignes } });
    try {
      const ch = CHAPITRE_FORGE.slice(0, 2);
      const lieux = [['geometre', 76, 1], ['guetteur', 78, 2]] as const;
      const a = auditProgressionSchemas({
        schemas: schemasDuSource(deuxCarrieres.lecteur).schemas,
        careers: lieux.map(([id, page, secOcc]) => ({
          id, label: id, source: { book: LIVRE, page }, descRef: { book: LIVRE, ch, parts: [{ kind: 'blocs', sec: 'haut-elfe', secOcc, b0: 0, b1: 0, sum: '' }] },
        })),
        careerLevels: lieux.flatMap(([id, page]) => NIVEAUX.map((characteristics, i) => ({ carriere: { id }, niveau: i + 1, source: { book: LIVRE, page }, characteristics }))),
        lecteur: deuxCarrieres.lecteur,
      });
      expect({ couvertes: a.couvertes, ambigus: a.ambigus, folioEcarts: a.folioEcarts }).toEqual({ couvertes: 2, ambigus: [], folioEcarts: [] });
    } finally {
      deuxCarrieres.effacer();
    }
  });

  it('la prose titrée d’une race, que plusieurs schémas impriment, nomme la Carrière par la section qui l’enclot', () => {
    const { careers: [career], careerLevels } = donneeDeFixture();
    const section = (slug: string, title: string, level: number) => ({ slug, occ: 1, title, level, line: 1, folio: 40, blocks: [] });
    const descRef = { book: LIVRE, ch: CHAPITRE_FORGE.slice(0, 2), parts: [{ kind: 'blocs', sec: 'humain', secOcc: 1, b0: 0, b1: 0, sum: '' }] };
    const [schema] = duForge.schemas.filter((s) => s.titres.includes('ARPENTEUR'));
    const a = auditProgressionSchemas({
      schemas: [{ ...schema, titres: ['ARPENTEUR', 'Humain'] }, { ...schema, titres: ['AUTRE', 'Humain'], legendes: [], ligne: 99 }],
      careers: [{ ...career, label: 'Géomètre', descRef }],
      careerLevels,
      lecteur: { ...forge.lecteur, lire: () => ({ sections: [section('arpenteur', 'ARPENTEUR', 2), section('humain', 'Humain', 4)] }) },
    });
    expect({ couvertes: a.couvertes, ambigus: a.ambigus, nonCouvertes: a.nonCouvertes }).toEqual({ couvertes: 1, ambigus: [], nonCouvertes: {} });
  });

  it('le folio DÉCLARÉ par careers.json est celui de la table au Source/ (#1640)', () => {
    expect(
      audit.folioEcarts.map((e) => `${e.career} (${e.book}) déclare p.${e.declare}, table au folio ${e.imprime}`),
    ).toEqual([]);
  });

  it('la prose de chaque Carrière est sous un titre à son nom (#5379)', () => {
    expect(audit.sansTitre).toEqual([]);
  });

  it('chaque niveau déclare le folio de la Carrière qu’il prolonge (careers.json ⇄ careerLevels.json)', () => {
    // Un niveau porte SON `source.{book,page}` : rien ne l'arrime à celui de sa Carrière tant qu'une
    // garde ne le tient — un folio corrigé d'un côté seul se rétablit en silence. Jointure par id :
    // `careerLevels[].carriere` -> `careers[].id`, à l'emplacement de la Carrière dans le livre du niveau
    // (son ancre `source`, ou un `alsoIn` : une Carrière CRB ancre sa prose dans le livre de sa jumelle).
    const parId = new Map(careers.map((c) => [c.id, c]));
    const desaccords = careerLevels.flatMap((l) => {
      if (!l.carriere) return [];
      const c = parId.get(l.carriere.id);
      if (!c) return [`${l.id} : aucune Carrière « ${l.carriere.id} » dans careers.json`];
      const emplacements = [c.source, ...('alsoIn' in c ? (c.alsoIn ?? []) : [])];
      if (emplacements.some((e) => e.book === l.source.book && e.page === l.source.page)) return [];
      return [
        `${l.id} : niveau ${l.source.book} p.${l.source.page} vs Carrière ${emplacements.map((e) => `${e.book} p.${e.page}`).join(', ')}`,
      ];
    });
    expect(desaccords).toEqual([]);
  });

  it('chaque livre qui porte des niveaux de Carrière porte des tables de schéma au Source/', () => {
    // Vérité INDÉPENDANTE du comparateur : les livres qui portent un niveau de Carrière dans la DONNÉE.
    // Aucune liste n'est écrite ici : un livre à Carrières de plus se MESURE au lieu de se recopier (#1825).
    const porteursDeCarriere = [...new Set(careerLevels.map((l) => l.source.book))];
    expect(porteursDeCarriere.length).toBeGreaterThan(0);
    expect(porteursDeCarriere.filter((b) => !audit.livres.includes(b))).toEqual([]);
  });

  it('le rapprochement de titre ignore casse, accents et recollage de petites capitales', () => {
    expect(normTitle('Frère Loup')).toBe(normTitle('frèreloup'));
    expect(normTitle("Joueur d'épée")).toBe(normTitle('JOUEUR D’ÉPÉE'));
  });
});
