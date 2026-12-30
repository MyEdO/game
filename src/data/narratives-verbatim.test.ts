/** Toute op `narrative` d'un jeu de données se lit mot pour mot dans le livre de son porteur (règle 5 d'`AGENTS.md`). MyEdO/game#6746 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { lieuxDe, type LecteurDeLivres } from '../../scripts/source/lieux.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { estObjet } from '../lib/objet.mjs';

/** Le texte d'une op `narrative`, et le livre de la plus proche entité qui la porte. */
interface Narrative { ou: string; book?: string; texte: string }

function* narrativesDe(valeur: unknown, ou: string, book?: string): Generator<Narrative> {
  if (Array.isArray(valeur)) { for (const [i, v] of valeur.entries()) yield* narrativesDe(v, `${ou}[${i}]`, book); return; }
  if (!estObjet(valeur)) return;
  const { source, op, texte } = valeur as { source?: { book?: string }; op?: unknown; texte?: unknown };
  const livre = source?.book ?? book;
  if (op === 'narrative') yield { ou, ...(livre ? { book: livre } : {}), texte: String(texte) };
  for (const [cle, v] of Object.entries(valeur)) yield* narrativesDe(v, `${ou}.${cle}`, livre);
}

const horsDuLivre = (narratives: readonly Narrative[]) => violationsDuLecteur(
  (lecteur: LecteurDeLivres) => narratives.filter(({ book, texte }) => !book || !lieuxDe(book, texte, lecteur).length),
  { cites: narratives.flatMap(({ book }) => (book ? [{ book }] : [])) },
).map(({ ou, texte }) => `${ou} : ${texte}`);

const DU_DEPOT = listerDossier(__dirname).filter((f) => f.endsWith('.json') && !f.startsWith('_'))
  .flatMap((f) => [...narrativesDe(JSON.parse(readFileSync(join(__dirname, f), 'utf8')), f)]);

describe('une op `narrative` recopie son livre, elle ne le reformule jamais', () => {
  it('chaque narrative du dépôt se lit dans le livre de son porteur', () => {
    expect(DU_DEPOT.length, 'le relevé voit les narratives').toBeGreaterThan(0);
    expect(horsDuLivre(DU_DEPOT)).toEqual([]);
  });

  it('une phrase que le livre n’a pas, ou un porteur sans livre, ressort', () => {
    const juste = DU_DEPOT.find((n) => n.texte.length > 60)!;
    const forges = [juste, { ...juste, ou: 'forgee', texte: 'Phrase absente de tout livre.' }, { ou: 'sans-livre', texte: juste.texte }];
    expect(horsDuLivre(forges)).toEqual(['forgee : Phrase absente de tout livre.', `sans-livre : ${juste.texte}`]);
  });
});
