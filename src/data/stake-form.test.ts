/**
 * GARDE de FORME des enjeux (#1117 L0b) — la leçon des deux lots : une vérification one-shot
 * n'existe pas, elle se COMMITTE. Chaque entrée de `stakes.json` déclare STRUCTURELLEMENT ce qu'est
 * son `template` (champ `form`), et la garde tient la promesse correspondante :
 *
 *  • `verbatim` : CHAQUE bloc du `template` est une sous-chaîne CONTIGUË d'UNE ligne du chapitre
 *    cité par `source.note` — donc recollable tel quel (règle stricte 5), sans préfixe fabriqué et
 *    sans fragment qui enjambe une coupure de folio (les marqueurs `data-folio` coupent les lignes) ;
 *  • `descripteur` : assemblage MÉCANIQUE assumé (ce que l'applier fait) — aucune contiguïté promise ;
 *    la porte vers la règle est exigée par le schéma (`schemas/defs/regles/stakes.ts`), sauf au voyage.
 *
 * Un assemblage NON déclaré échoue : c'est exactement le défaut qu'avait `maladie-test-quotidien` (préfixes
 * « **Blessé :** »/« **Toxine :** » fabriqués, 2ᵉ fragment à cheval sur deux folios).
 *
 * Le chapitre cité se lit au lecteur que rend la porte du Source (`violationsDuLecteur`, #5573) ; les FAIL-CLOSED, à un
 * livre FORGÉ (`avecLivresForges`) au dossier que le registre déclare, prose inventée.
 */
import { texteDesIssues } from './schemas/catalogue/enjeux';
import { describe, it, expect } from 'vitest';
import type { LecteurDesFolios } from '../../scripts/source/lieux.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { avecLivresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';
import { fichierDuChapitre } from './schemas/source/decoupe/chapitre';
import { STAKES, ACTIVITIES, etats } from './index';
import { STAKE_FORMS } from '../engine/types';
import { coupeAuMot } from '../lib/coupeAuMot.mjs';

/** Lignes du fichier de CHAPITRE cité par une note (`<sigle> <ch> l.<n>` → le fichier du chapitre `<ch>`), au lecteur
 *  `lecteur`. */
function chapterLines(bookId: string, note: string, lecteur: LecteurDesFolios): string[] {
  const chap = /^\S+\s+(\d+)/.exec(note)?.[1];
  if (!chap) throw new Error(`note sans numéro de chapitre : « ${note} »`);
  const textes = lecteur.textes(bookId);
  const fichier = fichierDuChapitre(textes.map((t) => t.fichier), chap);
  const texte = textes.find((t) => t.fichier === fichier)?.texte;
  if (texte === undefined) throw new Error(`chapitre ${chap} introuvable pour le livre ${bookId}`);
  return texte.split('\n');
}

/** Un bloc est CONTIGU s'il est sous-chaîne d'UNE ligne du chapitre (jamais d'un corpus recollé :
 *  une concaténation ferait passer un fragment à cheval sur deux lignes/folios). */
const contigu = (lines: string[], bloc: string) => lines.some((l) => l.includes(bloc));

/** Un enjeu déclaré VERBATIM : son id, le livre et la note de sa source, et son texte. */
type Verbatim = { id: string; book: string; note: string | undefined; texte: string };

/** Les défauts de contiguïté des enjeux `verbatims` au lecteur `lecteur` : un enjeu sans note n'est pas localisable ;
 *  tout bloc doit être contigu au chapitre cité. */
const defautsAuLecteur = (verbatims: Verbatim[], lecteur: LecteurDesFolios): string[] =>
  verbatims.flatMap(({ id, book, note, texte }) => {
    if (!note) return [`${id} : verbatim sans source.note — passage non localisable`];
    const lines = chapterLines(book, note, lecteur);
    return texte.split('\n\n').filter((bloc) => !contigu(lines, bloc))
      .map((bloc) => `${id} : bloc NON contigu au Source (${note}) — « ${coupeAuMot(bloc, 70)} »`);
  });

/** Les mêmes, joués au lecteur que rend la porte du Source. */
const defautsDeContiguite = (verbatims: Verbatim[]): string[] =>
  violationsDuLecteur((lecteur) => defautsAuLecteur(verbatims, lecteur));

/** Un livre forgé, au dossier que le registre déclare pour `livre-de-base` : un chapitre `99` dont la phrase de la
 *  ligne 3 est coupée par un marqueur de folio. Réf de FIXTURE construite, jamais écrite en graphie canonique (patron
 *  `fixtureRef` de `src/raw-ref-integrity.test.ts`). */
const NOTE_FORGEE = ['LDB', '99', 'l.3'].join(' ');
const CHAPITRE_FORGE = [
  '### **Symptôme forgé**',
  '',
  'Chaque jour inventé, la cible forgée perd un point de banc, ou subit une gêne si elle',
  '',
  '<span id="page-1-0" data-folio="901"></span>n’en a pas déjà une.',
].join('\n');
const LIVRES_FORGES = { [livreExtraitDe('livre-de-base').dir]: { '99 - Chapitre forge.md': CHAPITRE_FORGE } };
const avecChapitreForge = (fn: (lines: string[]) => void) =>
  avecLivresForges(LIVRES_FORGES, (lecteur) => fn(chapterLines('livre-de-base', NOTE_FORGEE, lecteur)));

/** Chaque forme d'un enjeu : sa base, puis chacune de ses variantes, qui hérite de la base tout champ qu'elle ne
 *  republie pas ; nommée `<id>` ou `<id> › <cœur>`. #1816 */
const formesDesEnjeux = () => STAKES.flatMap((e) => [
  { nom: e.id, cascade: e.cascade, form: e.form, template: e.template, source: e.source },
  ...(e.variants ?? []).map((v) => ({
    nom: `${e.id} › ${Object.values(v.when).join(' ')}`, cascade: e.cascade,
    form: v.form ?? e.form, template: v.template ?? e.template, source: v.source ?? e.source,
  })),
]);

describe('stakes — la FORME de chaque enjeu est déclarée et tenue (#1117 L0b)', () => {
  it('tout `template` déclaré VERBATIM, base ou variante, est contigu au chapitre cité, bloc par bloc', () => {
    const defauts = defautsDeContiguite(formesDesEnjeux().filter((e) => e.form === 'verbatim')
      .map((e) => ({ id: e.nom, book: e.source.book, note: e.source.note ?? '', texte: e.template! })));
    expect(defauts, 'un assemblage qui se présente comme du verbatim : le déclarer `descripteur` ou le rendre contigu').toEqual([]);
  });

  it('le stock d’assemblages de la NUIT est NOMMÉ et borné', () => {
    // Chaque `descripteur` de nuit est un choix motivé, pas un repli.
    // `contagion` sert toute maladie transmise : LDB 20 l.200 ne vaut que pour la Toux ; MSR 53 l.21 ; EDO 81 l.13 ; #6326.
    // CRB 030 l.25, l.31, CRB 037 l.55-67, CRB 038 l.13+31 et CRB 039 l.173-175, l.179-181, l.197, l.201 ; SYL 16 l.72. Les enjeux de la VO résument les paliers et les effets en français.
    expect(formesDesEnjeux().filter((e) => e.cascade === 'nuit' && e.form === 'descripteur').map((e) => e.nom).sort())
      .toEqual(['abri-de-fortune › 5e', 'cauchemar', 'contagion', 'cueillette', 'epreuve-du-parasite', 'exposition-nocturne › 5e', 'extenue-tenace', 'faim › 5e', 'infection-plaie', 'localisation-de-maladie › 5e', 'maladie-fin-de-symptome › 5e', 'maladie-perte-localisee › 5e', 'maladie-test-quotidien', 'plaie-ouverte', 'protection-du-soignant › 5e', 'recuperation › 5e', 'risque-de-maladie', 'soif › 5e']);
  });

  it('FAIL-CLOSED : un fragment fabriqué ou à cheval sur deux lignes est DÉTECTÉ', () => {
    avecChapitreForge((lines) => {
      // Un passage du chapitre — contigu.
      expect(contigu(lines, 'la cible forgée perd un point de banc, ou subit une gêne si elle')).toBe(true);
      // Un préfixe FABRIQUÉ (le chapitre titre `### **Symptôme forgé**`, il n'écrit jamais « **Symptôme forgé :** »).
      expect(contigu(lines, '**Symptôme forgé :** Chaque jour')).toBe(false);
      // Un fragment recollé par-dessus la coupure de folio.
      expect(contigu(lines, 'une gêne si elle n’en a pas déjà une.')).toBe(false);
    });
  });
});

/** MÊME contrat de forme pour l'enjeu de RÉCUPÉRATION porté par l'État (`etats.json`, `recover.enjeu`). */
describe('etats — la FORME de chaque enjeu de récupération est tenue', () => {
  it('tout `recover.enjeu` déclaré VERBATIM est localisable ET contigu au chapitre cité, bloc par bloc', () => {
    const defauts = defautsDeContiguite(etats.filter((x) => x.recover?.form === 'verbatim')
      .map((e) => ({ id: e.id, book: e.source.book, note: (e.source as { note?: string }).note, texte: e.recover!.stake })));
    expect(defauts, 'le déclarer `descripteur` ou le rendre contigu').toEqual([]);
  });
});

/**
 * MÊME contrat de forme pour les ACTIVITÉS (#1117 L3), 4ᵉ dataset d'enjeux — porté par l'ENTITÉ
 * (`activities.json`, champs `stake`/`stakeForm`). La différence d'ancrage est nommée : une Activité
 * cite son folio (`source.page`), pas une ligne de chapitre — un enjeu déclaré `verbatim` doit donc
 * fournir `source.note` pour être localisable, faute de quoi la contiguïté n'est pas démontrable et
 * le régime est refusé. La branche `verbatim` est tenue par le FAIL-CLOSED ci-dessous, pas par un
 * échantillon.
 */
describe('activities — la FORME de chaque enjeu d’Activité est déclarée et tenue (#1117 L3)', () => {
  const avecEnjeu = ACTIVITIES.filter((a) => a.stake);

  it('toute Activité qui porte un enjeu DÉCLARE sa forme', () => {
    const sans = avecEnjeu.filter((a) => !STAKE_FORMS.includes(a.stakeForm as (typeof STAKE_FORMS)[number])).map((a) => a.id);
    expect(sans, 'un assemblage qui ne dit pas ce qu’il est').toEqual([]);
  });

  it('tout `stake` déclaré VERBATIM est localisable ET contigu au chapitre cité, bloc par bloc', () => {
    const defauts = defautsDeContiguite(avecEnjeu.filter((x) => x.stakeForm === 'verbatim')
      .map((a) => ({ id: a.id, book: a.source.book, note: (a.source as { note?: string }).note, texte: texteDesIssues(a.stake!) })));
    expect(defauts, 'le déclarer `descripteur` ou le rendre contigu').toEqual([]);
  });

  it('FAIL-CLOSED : le juge des `stake` VERBATIM tait un passage contigu, nomme le seul bloc assemblé, refuse un enjeu sans note', () => {
    const passage = 'Chaque jour inventé, la cible forgée perd un point de banc';
    // Un descripteur mécanique n'est PAS du verbatim — le déclarer tel échoue.
    const descripteur = 'Réussite : la cible forgée ne perd rien pendant cette Étape.';
    const defauts = avecLivresForges(LIVRES_FORGES, (lecteur) => defautsAuLecteur([
      { id: 'contigu', book: 'livre-de-base', note: NOTE_FORGEE, texte: passage },
      { id: 'assemble', book: 'livre-de-base', note: NOTE_FORGEE, texte: `${passage}\n\n${descripteur}` },
      { id: 'sans-note', book: 'livre-de-base', note: undefined, texte: passage },
    ], lecteur));
    expect(defauts).toEqual([
      `assemble : bloc NON contigu au Source (${NOTE_FORGEE}) — « ${coupeAuMot(descripteur, 70)} »`,
      'sans-note : verbatim sans source.note — passage non localisable',
    ]);
  });
});
