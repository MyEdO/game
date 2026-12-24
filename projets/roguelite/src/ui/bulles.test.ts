// @vitest-environment jsdom
import { rendre } from '../../../../hotes/pions/renduDAventure';
import { beforeAll, describe, expect, it } from 'vitest';
import { gesteDeTalent, installerLesBulles } from '../../../../hotes/pions/aventure.testkit';
import { achat } from './pieces';
import { entreeDe } from '../../../../src/data/schemas/catalogue/catalogue';
import { JEU_DU_ROGUELITE } from '../noyau';
import { texteDe } from '../../../../src/lib/insecables.testkit';
import { composerLeJeu } from '../../../../src/hote/catalogue';

beforeAll(installerLesBulles);

const survoler = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  document.body.append(hote);
  hote.querySelector('button')!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  return document.querySelector<HTMLElement>('.apercu-du-jeu')!;
};

describe('le survol d’une plaque qui porte un aperçu', () => {
  it('fermée, dit sa raison au pied de l’aperçu', () => {
    const apercu = survoler(rendre(achat({ verbe: 'Apprendre', prix: 200, avoir: 50, commande: gesteDeTalent({ nom: 'Très résistant', texte: 'Blessures 12 → 14' }) })));
    expect(apercu.textContent).toContain('Blessures 12 → 14');
    expect(apercu.querySelector('.pied')?.textContent).toBeTruthy();
  });
  it('armée, n’a pas de pied', () => {
    const apercu = survoler(rendre(achat({ verbe: 'Apprendre', prix: 200, avoir: 900, commande: gesteDeTalent({ nom: 'Très résistant', texte: 'Blessures 12 → 14' }) })));
    expect(apercu.querySelector('.pied')).toBeNull();
  });
});

describe('le texte du livre dans un aperçu', () => {
  it('rend le tableau de « Magie des Arcanes » en table, ses en-têtes et ses rangées, sans barre de Markdown', () => {
    const apercu = survoler(rendre(achat({ verbe: 'Apprendre', prix: 200, avoir: 900, commande: gesteDeTalent({ nom: 'Magie des Arcanes', texte: entreeDe('talents', 'magie-des-arcanes', composerLeJeu(JEU_DU_ROGUELITE.composition))!.desc }) })));
    const table = apercu.querySelector('.corps-apercu table')!;
    expect([...table.querySelectorAll('thead th')].map((c) => c.textContent)).toEqual(['Nbre de Sorts actuellement connus', 'Coût en PX pour un nouveau sort']);
    expect(texteDe(table.querySelector('tbody tr'))).toBe('Bonus d\'Intelligence x 1100 PX');
    expect(apercu.textContent).not.toContain('|');
  });
});
