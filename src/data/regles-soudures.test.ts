/**
 * GARDE des SOUDURES de folio (#1117 L1a) — une fiche de `regles.json` ne peut pas AMPUTER le RAW.
 *
 * Le `data-folio` scinde un paragraphe en DEUX lignes du Markdown extrait : la première se termine en
 * pleine phrase (« …Comme vous lui »), la seconde ouvre le folio suivant (« tournez le dos, … »).
 * Nettoyer la balise sans recoller la phrase donne un verbatim MUTILÉ dont la CAUSE disparaît — c'est
 * arrivé à la fiche `fuite` (le +20 au toucher perdait « comme vous lui tournez le dos »).
 *
 * La garde relit le Source : pour toute ligne de la plage citée qui se termine SANS ponctuation
 * finale, la suite (première ligne non vide après le marqueur) doit se retrouver dans la `desc`. Le Source se lit au
 * lecteur que rend la porte (`violationsDuLecteur`, #5573) ; le FAIL-CLOSED, à un livre FORGÉ (`avecLivresForges`).
 */
import { describe, it, expect } from 'vitest';
import type { LecteurDesFolios } from '../../scripts/source/lieux.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { avecLivresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';
import { fichierDuChapitre } from './schemas/source/decoupe/chapitre';
import { regles } from './index';

type Fiche = { id: string; desc?: string; source: { book: string; note?: string } };

/** Les lignes du chapitre `ch` du livre `bookId` au lecteur `lecteur`, ou `null` (livre non extrait, chapitre absent). */
const lignesAuLecteur = (lecteur: LecteurDesFolios) => (bookId: string, ch: string): string[] | null => {
  const textes = lecteur.textes(bookId);
  const fichier = fichierDuChapitre(textes.map((t) => t.fichier), ch);
  return textes.find((t) => t.fichier === fichier)?.texte.split('\n') ?? null;
};

/** Une ligne « propre » finit sur une ponctuation finale, une emphase ou une cellule de tableau. */
const FIN = /[.!?»:)\]]$|\*$|\|$/;

/** Amputations détectées au lecteur `lecteur` : `fiche (ligne → suite perdue)`. */
function amputations(fiches: readonly Fiche[], lecteur: LecteurDesFolios): string[] {
  const chapitre = lignesAuLecteur(lecteur);
  const out: string[] = [];
  for (const r of fiches) {
    const m = /^\S+\s+(\d+)\s+l\.(\d+)(?:-(\d+))?/.exec(r.source.note ?? '');
    if (!m) continue;
    const L = chapitre(r.source.book, m[1]);
    if (!L) continue;
    const a = Number(m[2]);
    const b = Number(m[3] ?? m[2]);
    for (let i = a; i <= b; i++) {
      const t = (L[i - 1] ?? '').trim();
      if (!t || /^#|<span/.test(t) || FIN.test(t)) continue;
      let j = i;
      while (j < L.length && !/\S/.test(L[j])) j++;
      if (/^#/.test(L[j] ?? '')) continue;
      const tete = (L[j] ?? '').replace(/^.*<\/span>/, '').trim().split(' ').slice(0, 3).join(' ');
      if (tete && !r.desc?.includes(tete)) out.push(`${r.id} : l.${i} se termine sur « …${t.slice(-24)} », la suite « ${tete}… » manque à la desc`);
    }
  }
  return out;
}

describe('regles.json — aucune fiche n’AMPUTE le RAW à une soudure de folio (#1117)', () => {
  it('toute phrase scindée par un marqueur de folio est RECOLLÉE dans la desc', () => {
    const ampute = violationsDuLecteur((lecteur) => amputations(regles, lecteur));
    expect(ampute, 'verbatim mutilé : recoller la phrase et DÉCLARER la soudure en note').toEqual([]);
  });

  it('FAIL-CLOSED : une fiche amputée synthétique est DÉTECTÉE', () => {
    // Réf de FIXTURE construite, jamais écrite en graphie canonique (patron `fixtureRef` de `src/raw-ref-integrity.test.ts`).
    const note = ['LDB', '99', 'l.1-3'].join(' ');
    const chapitre = [
      'Une règle inventée se lit ainsi : la cible forgée vous',
      '',
      '<span id="page-1-0" data-folio="901"></span>regarde de travers, et le banc le constate.',
    ].join('\n');
    const entiere: Fiche = {
      id: 'fiche-forgee',
      desc: 'Une règle inventée se lit ainsi : la cible forgée vous regarde de travers, et le banc le constate.',
      source: { book: 'livre-de-base', note },
    };
    const mutilee: Fiche = { ...entiere, desc: 'Une règle inventée se lit ainsi : la cible forgée vous laisse.' };
    avecLivresForges({ [livreExtraitDe('livre-de-base').dir]: { '99 - Chapitre forge.md': chapitre } }, (lecteur) => {
      expect(amputations([mutilee], lecteur)).toHaveLength(1);
      expect(amputations([entiere], lecteur)).toEqual([]);
    });
  });
});
