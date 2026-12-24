/**
 * Migration #6326 — la contagion par contact rapproché :
 *   - les maladies de `PAR_CONTACT` portent `contagionParContact`, à l'édition nommée ; toute autre variante déclare `null` ;
 *   - la règle optionnelle `maladie-contact-heures` ;
 *   - l'enjeu de nuit `contagion` renvoie à la maladie exposée.
 *
 * ENTRÉES : `maladies.json`, `reglesOptionnelles.json`, `stakes.json` (les SEULS écrits). TABLES FIGÉES, relues au livre le
 * 2026-12-23. IDEMPOTENT : une édition qui déclare le champ, la règle sans maladie à tourner ou déjà posée, et l'enjeu absent
 * ou déjà tourné vers la maladie ne sont pas des gestes. Un document à écrire hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Maladie → l'édition qui la fait passer par le contact. MSR 08 l.72 ; EDO 11 l.113 ; Lustria 79 l.13, l.134 ; CRB 039 l.85 */
const PAR_CONTACT = {
  poux: 'base',
  'fievre-cerebrale-pourpre': 'base',
  'fievre-bilieuse': 'base',
  'fievre-du-crane-jaune': 'base',
  'verole-urticante': '5e',
};

const REGLE = {
  id: 'maladie-contact-heures',
  type: 'reglesOptionnelles',
  label: 'Contagion par contact : heures de vie commune par Test',
  ref: 'MSR 08 l.72',
  maison: 'Les livres font tester « après un contact rapproché » (MSR 08 l.72), « contact is made » (Lustria 79 l.13, l.134 ; CRB 039 l.85) ou « lors d’un contact physique avec un individu infecté (à raison de 1 Test par heure d’exposition) » (EDO 11 l.113), sans dire combien de contacts fait une vie commune. Valeur maison, révisable : un jour de vie commune vaut un contact rapproché, donc un Test, et une heure de contact physique pour la Fièvre Cérébrale Pourpre.',
  group: 'Maladies',
  kind: 'param',
  default: 24,
  min: 1,
  max: 168,
  step: 1,
  hint: 'Heures passées au même lieu qu’un porteur de Poux, de Fièvre Cérébrale Pourpre ou d’une autre maladie qui passe par contact, pour chaque Test de Contraction.',
};

const ENJEU = {
  template: 'Échec : la maladie est contractée — incubation, puis ses symptômes. Réussite : aucune infection.',
  form: 'descripteur',
  source: { book: 'livre-de-base', page: 186, note: 'LDB 20 l.11' },
  entryCategory: 'maladies',
};

const poserLeContact = (maladies) => {
  let n = 0;
  for (const m of maladies) {
    const voulue = PAR_CONTACT[m.id];
    if (voulue === 'base' && !('contagionParContact' in m)) { m.contagionParContact = true; n += 1; }
    for (const v of m.variants ?? []) {
      if ('contagionParContact' in v) continue;
      v.contagionParContact = voulue === v.when.coeur ? true : null;
      n += 1;
    }
  }
  return n;
};

const poserLaRegle = (regles, contacts) => {
  if (!contacts || regles.some((r) => r.id === REGLE.id)) return 0;
  regles.splice(regles.findIndex((r) => r.id === 'maladie-mode') + 1, 0, REGLE);
  return 1;
};

const tournerLEnjeu = (enjeux) => {
  const e = enjeux.find((x) => x.id === 'contagion');
  if (!e || e.entryCategory) return 0;
  delete e.rule;
  Object.assign(e, ENJEU);
  return 1;
};

const arrets = [];
let contacts = 0;
const sorties = Object.entries({ maladies: poserLeContact, reglesOptionnelles: poserLaRegle, stakes: tournerLEnjeu }).map(([nom, geste]) => {
  const chemin = join(ROOT, 'src/data', `${nom}.json`);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  const canonique = brut === serializeDataset(doc);
  const gestes = geste(doc, contacts);
  if (nom === 'maladies') contacts = gestes;
  if (gestes && !canonique) arrets.push(`${nom}.json : forme non canonique`);
  return { chemin, gestes, texte: serializeDataset(doc) };
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const { chemin, gestes, texte } of sorties) if (gestes) writeFileSync(chemin, texte, 'utf8');
console.log(`migration 6326 (contagion par contact) : ${sorties.reduce((n, s) => n + s.gestes, 0)} geste(s).`);
