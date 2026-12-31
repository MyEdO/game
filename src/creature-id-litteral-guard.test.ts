/**
 * GARDE (#1882 T2d) — aucun littéral d'id de créature hors dataset dans les suites Vitest de `src/**`.
 *
 * QUESTION : une fixture qui pose une créature par un id que le bestiaire ne connaît pas (`'bandit-de-grand-chemin'`,
 * un libellé pris pour un id `'Villageois'`) teste-t-elle ce qu'elle croit ? Non : elle testait le mannequin de
 * repli mort avec #1882. Sites lus : `spawnEnemy({ ref: 'x' }`, `creatureId: 'x'`, le corps `creature: { id: 'x' }`
 * d'un littéral `kind: 'personnage'`, la `ref` d'un outil de pose de personnage. Résolution : le bestiaire pour
 * la réf d'une créature ; le bestiaire, les véhicules et les engins de siège
 * et les STRUCTURES pour le `creatureId` d'un combattant (`inanimateCombatant`, `engine/inanimate.ts`, `creatureId: s.refId`, posé par
 * `structureCombatant`, `engine/structures.ts`, `refId: struct.id` et par le spawn des coques et engins) ; le bestiaire SEUL pour la
 * référence d'un vivant (`livingRefSchema`, `defs-scenes/effets.ts`) :
 * `possession: { id, type: 'creature' }` (`givePossession`), le `ref: { id }` d'une possession, qui n'ouvre
 * jamais son objet (un `{ ref: … }` est un tirage ou une offre de Compétence), et l'adversaire de poursuite,
 * `{ id }` posé dans `foes:`. Dans une Condition `has`, `what` désigne le catalogue de `ref`. Le `ref: { id }` d'un
 * littéral `genre: 'objet'` (`AchatDObjet`, `noyau/monde/planDuNiveau.ts`) se résout aux trappings (`findTrappingById`).
 * Exemptés au SITE (`fichier|ligne du site`) : les tests dont la réf MORTE est le SUJET (refus prouvé).
 */
import { catalogueDuProcessus } from './data/catalogueDuProcessus';
import { entreeDe } from './data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
import { avecAnalyse, typescript, type FichierSource } from '../scripts/guards/lib/dialecte.mjs';
import { estSuiteVitest } from '../scripts/guards/lib/fichierVitest.mjs';
import { findTrappingById, structures } from './data';

/** Les réfs MORTES que leur test PROUVE (refus, repli signalé) — `fichier|ligne du site` (texte, espaces réduits). */
const MORTES_PROUVEES = new Set<string>([
  "src/noyau/give-possession-effect.hors-store.test.ts|expect(refs({ type: 'givePossession', nature: 'bete', possession: { id: '', type: 'creature' } } as never, ctx)).toEqual([{ level: 'error', message: 'Possession → créature inexistante « (aucune) »' }]);",
  "src/noyau/give-possession-effect.hors-store.test.ts|expect(refs({ type: 'givePossession', nature: 'bete', possession: { id: 'licorne-mauve', type: 'creature' } } as never, ctx)).toEqual([{ level: 'error', message: 'Possession → créature inexistante « licorne-mauve »' }]);",
  "src/noyau/validateScene-contenu.test.ts|expect(() => spawnEnemy({ ref: 'ref-qui-nexiste-nulle-part' }, 'e-1', { x: 2, y: 2 }, sourceDeLaGraine, undefined, CAT)).toThrow(RefIrresoluble);",
]);

/** Une créature du bestiaire. */
const creature = (id: string) => !!entreeDe('creatures', id, catalogueDuProcessus());
/** Le `creatureId` d'un combattant : une créature, une coque ou un engin, ou l'id d'une STRUCTURE (objet inanimé). */
const refDeCombattant = (id: string) => creature(id) || !!entreeDe('vehicles', id, catalogueDuProcessus())?.hull || !!entreeDe('siegeEngines', id, catalogueDuProcessus()) || structures.some((st) => st.id === id);

/** Un objet du catalogue des trappings. */
const trapping = (id: string) => !!findTrappingById(id);

const REF_SANS_TYPE = /(?<!\{\s*)\bref:\s*\{\s*id:\s*'([^']*)'\s*\}/g;
/** Un porteur dont la forme change le catalogue de `ref` : une Condition `has`, un littéral `genre: 'objet'`. */
const PORTEUR_RESOLVANT = /['"]has['"]|\bgenre:\s*['"]objet['"]/;

type Resolveur = (id: string) => boolean;
type RefLue = { m: RegExpMatchArray; resout: Resolveur };

/**
 * Le littéral porteur de `ref` choisit son catalogue : une Condition `has` sort du scan (`what` le nomme), un
 * `genre: 'objet'` se résout aux trappings, tout autre porteur au résolveur du motif.
 */
function refsSansType(fichier: FichierSource, resout: Resolveur): RefLue[] {
  const refs = [...fichier.text.matchAll(REF_SANS_TYPE)];
  if (!refs.length || !PORTEUR_RESOLVANT.test(fichier.text)) return refs.map((m) => ({ m, resout }));
  return avecAnalyse(fichier, undefined, undefined, (source) => {
    const ts = typescript();
    const catalogue = (index: number | undefined): Resolveur | null => {
      if (index === undefined) return resout;
      const ref = ts.getTokenAtPosition(source, index);
      if (!ts.isIdentifier(ref) || ref.text !== 'ref' || ref.getStart(source) !== index) return resout;
      const propriete = ref.parent;
      if (!propriete || !ts.isPropertyAssignment(propriete) || propriete.name !== ref) return resout;
      const porteur = propriete.parent;
      if (!porteur || !ts.isObjectLiteralExpression(porteur)) return resout;
      const champs = new Map(porteur.properties
        .filter(ts.isPropertyAssignment)
        .filter((p) => ts.isIdentifier(p.name))
        .map((p) => [p.name.getText(source), p.initializer]));
      const litteral = (champ: string) => {
        const valeur = champs.get(champ);
        return valeur && ts.isStringLiteral(valeur) ? valeur.text : undefined;
      };
      if (porteur.properties.length === 4 && litteral('kind') === 'has' && champs.has('who') && champs.has('what')) return null;
      return litteral('genre') === 'objet' ? trapping : resout;
    };
    return refs.flatMap((m) => {
      const c = catalogue(m.index);
      return c ? [{ m, resout: c }] : [];
    });
  });
}

/** Chaque site et la famille qu'il admet : une créature, ou un combattant. */
const MOTIFS: { re: RegExp; resout: Resolveur }[] = [
  { re: /spawnEnemy\(\s*\{\s*ref:\s*'([^']*)'/g, resout: creature },
  { re: /\b(?:ref|possession):\s*\{\s*id:\s*'([^']*)',\s*type:\s*'creature'/g, resout: creature },
  { re: REF_SANS_TYPE, resout: creature },
  { re: /(?<=foes:\s*\[[^\]]*)\{\s*id:\s*'([^']*)'\s*\}/g, resout: creature },
  { re: /creatureId:\s*'([^']*)'/g, resout: refDeCombattant },
  { re: /\{[^{}]*kind:\s*'personnage'[^{}]*?\bcreature:\s*\{\s*id:\s*'([^']*)'/g, resout: creature },
  { re: /mode:\s*'entite',\s*kind:\s*'personnage',\s*ref:\s*'([^']*)'/g, resout: creature },
];

function sites(): { rel: string; ligne: number; id: string; resolu: boolean; motif: number; texte: string }[] {
  const out: { rel: string; ligne: number; id: string; resolu: boolean; motif: number; texte: string }[] = [];
  for (const fichier of readCorpus(['src'], { tests: true })) {
    const { rel, text: src } = fichier;
    if (!estSuiteVitest(rel) || rel === 'src/creature-id-litteral-guard.test.ts') continue;
    const lignes = src.split('\n');
    MOTIFS.forEach(({ re, resout }, motif) => {
      const lues = re === REF_SANS_TYPE ? refsSansType(fichier, resout) : [...src.matchAll(re)].map((m) => ({ m, resout }));
      for (const { m, resout: resoutLu } of lues) {
        const ligne = src.slice(0, m.index).split('\n').length;
        out.push({ rel, ligne, id: m[1], resolu: resoutLu(m[1]), motif, texte: lignes[ligne - 1].trim().replace(/\s+/g, ' ') });
      }
    });
  }
  return out;
}

describe('creature-id-litteral-guard (#1882)', () => {
  const vus = sites();

  it('aucune fixture ne pose une créature par un id hors du faisceau du spawn', () => {
    const fautes = vus
      .filter((s) => !s.resolu && !MORTES_PROUVEES.has(`${s.rel}|${s.texte}`))
      .map((s) => `${s.rel}|${s.texte}`);
    expect(fautes, 'poser un id du bestiaire (`creatures.json`), ou exempter le SITE dont la réf morte est le sujet').toEqual([]);
  });

  it('MORSURE : une Condition à côté de la possession ne masque pas une créature morte', () => {
    const text = `const fixture = {
      condition: { who: 'target', what: 'immunity', ref: { id: 'poison' }, kind: 'has' },
      possession: { ...bete(), ref: { id: 'creature-introuvable' } },
      animal: { nature: 'bete', ref: { id: 'mule' } },
    };`;
    expect(refsSansType({ rel: 'fixture.test.ts', text }, creature).map(({ m, resout }) => [m[1], resout(m[1])])).toEqual([
      ['creature-introuvable', false],
      ['mule', true],
    ]);
  });

  it('MORSURE : la `ref` d’un achat d’objet se résout aux trappings, un objet inconnu reste une faute', () => {
    const text = `const fixture = [
      { genre: 'objet', ref: { id: 'objet-qui-n-existe-pas' } },
      { genre: 'objet', ref: { id: 'plastron' }, cout: 0 },
      { genre: 'heros', ref: { id: 'plastron' } },
    ];`;
    expect(refsSansType({ rel: 'fixture.test.ts', text }, creature).map(({ m, resout }) => [m[1], resout(m[1])])).toEqual([
      ['objet-qui-n-existe-pas', false],
      ['plastron', true],
      ['plastron', false],
    ]);
  });

  it('PEUPLEMENT : chaque exemption est VUE par le scan (sinon exemption périmée)', () => {
    const vues = new Set(vus.filter((s) => !s.resolu).map((s) => `${s.rel}|${s.texte}`));
    expect([...MORTES_PROUVEES].filter((e) => !vues.has(e))).toEqual([]);
  });

  it('PEUPLEMENT : chaque motif lit au moins un site (sinon motif mort)', () => {
    expect(MOTIFS.map((_, i) => vus.filter((s) => s.motif === i).length).filter((n) => n === 0)).toEqual([]);
  });
});
