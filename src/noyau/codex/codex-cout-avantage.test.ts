// AA 49 l.11
import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { humanizeFlowSentence } from './mots/flux';
import { effectsSection } from './describe';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';

const CAT = catalogueDuProcessus();

/** Aucun état de campagne : les données du dépôt n'en déclarent pas (#767). */
const AUCUN_ETAT: readonly EtatDeclare[] = [];

/** Tout le texte JOUEUR que la section « Effets déclenchés » d'une fiche rend, aplati. */
function textesDeFiche(effects: Parameters<typeof effectsSection>[0]): string[] {
  const section = effectsSection(effects, AUCUN_ETAT, undefined, CAT);
  return (section?.rows ?? []).flatMap((r) => {
    const o = r as { text?: string; label?: string; summary?: string; show?: string };
    return [o.text, o.label, o.summary, o.show].filter((s): s is string => typeof s === 'string');
  });
}

describe('Codex des qualités — aucun template d’instance n’atteint le joueur', () => {
  const porteuses = collectionDuCatalogue('qualities', CAT).filter((q) => q.effects?.length);

  it('le scan VOIT le corpus (sinon un vert vide passerait)', () => {
    expect(porteuses.length, 'aucune qualité ne porte d’effet déclenché : le test ne mesure plus rien.').toBeGreaterThan(0);
  });

  it('le pli « Détail technique » ne paraît que s’il dit autre chose que la phrase du joueur', () => {
    const sections = ['qualities', 'traits', 'talents'].flatMap((d) => collectionDuCatalogue(d as 'qualities', CAT).map((q) => effectsSection(q.effects, AUCUN_ETAT, undefined, CAT)));
    const plis = sections.flatMap((s) => (s?.rows ?? []).flatMap((r, i, rows) => (r.t === 'fold' ? [{ pli: r.text, phrase: (rows[i - 1] as { text: string }).text }] : [])));
    expect(plis.length, 'aucun pli : le test ne mesure plus rien.').toBeGreaterThan(0);
    expect(plis.filter(({ pli, phrase }) => pli?.toLocaleLowerCase('fr') === phrase.toLocaleLowerCase('fr'))).toEqual([]);
  });

  it('aucune phrase ni rangée de fiche ne contient un « $ » — le fautif est NOMMÉ', () => {
    const fuites: string[] = [];
    for (const q of porteuses) {
      for (const e of q.effects!) {
        const phrase = humanizeFlowSentence(e.flow, AUCUN_ETAT, CAT);
        if (phrase.includes('$')) fuites.push(`${q.id} → phrase : ${phrase}`);
      }
      for (const t of textesDeFiche(q.effects)) if (t.includes('$')) fuites.push(`${q.id} → fiche : ${t}`);
    }
    expect(
      fuites,
      `Template(s) d'instance rendu(s) tel(s) quel(s) au joueur :\n  ${fuites.join('\n  ')}`,
    ).toEqual([]);
  });

  it('Taillade : le coût resté TEMPLATE se lit « X », comme le livre l’imprime (AA 49 l.11)', () => {
    const taillade = entreeDe('qualities', 'taillade', CAT)!;
    const phrase = humanizeFlowSentence(taillade.effects![0].flow, AUCUN_ETAT, CAT);
    expect(phrase).toContain('(X Avantage)');
    const fiche = textesDeFiche(taillade.effects);
    expect(fiche.some((t) => t.includes('(X Av.)')), `le repli technique n'imprime pas « (X Av.) » :\n  ${fiche.join('\n  ')}`).toBe(true);
    expect(phrase, 'un « ; sinon » pend sur une branche `no` absente.').not.toContain('sinon');
  });

  it('Déstabilisante : un coût LITTÉRAL reste chiffré, et sa branche `no` absente ne pend pas', () => {
    const destab = entreeDe('qualities', 'destabilisante', CAT)!;
    const phrase = humanizeFlowSentence(destab.effects![0].flow, AUCUN_ETAT, CAT);
    expect(phrase).toContain('(2 Avantage)');
    expect(phrase, 'un « ; sinon » pend sur une branche `no` absente.').not.toContain('sinon');
  });
});
