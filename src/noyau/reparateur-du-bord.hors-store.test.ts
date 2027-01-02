import { testeurPrevu } from './jetDeGroupe';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { skillBaseValue, testValue } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { aguerrir, mettreAQuai } from './descente.testkit';
import { reparationDeCommande } from './riverVoyageFlow';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('#1341 — la spec d’un Test se demande par ID (la donnée en stocke un), jamais par LABEL', () => {
  /** Un charpentier : Dextérité figée à 30, +30 avances en Métier (Charpentier) → 60 s'il est TROUVÉ. */
  function charpentier(): Combatant {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Bran', seed: 21, id: 'r-bran' });
    h.characteristics.dexterite = 30;
    aguerrir(h, 'metier', 30, 'charpentier');
    return h;
  }

  it('testValue trouve la spécialisation par son ID — le LIBELLÉ ne matche rien et perd les avances', () => {
    const h = charpentier();
    expect(testValue(h, { skill: { id: 'metier', spec: 'charpentier' } }), 'par id : Dextérité 30 + 30 avances').toBe(60);
    const libelle = entreeDe('skills', 'metier', banc.getState().catalogue)?.specs?.find((s) => s.id === 'charpentier')?.label;
    expect(testValue(h, { skill: { id: 'metier', spec: libelle } }), 'par libellé : la compétence est réputée absente').toBe(30);
  });

  it('la porte du Test de groupe jauge le charpentier AVEC ses avances', () => {
    const h = charpentier();
    const parId = testeurPrevu({ membres: [h] }, { skill: { id: 'metier', spec: 'charpentier' } });
    expect(parId?.value, 'la porte du seam voit la compétence du charpentier').toBe(60);
  });

  it('la spec demandée par le flux fluvial EXISTE dans `skills.json` (id, pas libellé)', () => {
    const specs = entreeDe('skills', 'metier', banc.getState().catalogue)?.specs ?? [];
    for (const id of ['construction-de-bateaux', 'charpentier']) {
      expect(specs.some((s) => s.id === id), `spec « ${id} » absente de skills.json`).toBe(true);
    }
  });

  it('BOUT-EN-BOUT : l’étape de réparation du gréement porte la valeur RÉELLE du charpentier du bord', () => {
    mettreAQuai(banc);
    const bran = charpentier();
    banc.getState().fixerLeGroupe([...banc.getState().party, bran]);
    const plan = planDeDescente(banc.getState, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), banc.getState().worldMap!.routes[0], 'barge-fluviale')!;
    banc.setState({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    const repair = reparationDeCommande(banc.getState);
    expect(repair, 'gréement brisé → une étape de réparation est montée').toBeTruthy();
    const attendu = testeurPrevu({ membres: banc.getState().party }, { skill: { id: 'metier', spec: 'construction-de-bateaux' } })!;
    expect(attendu.value, 'la fixture a bien un réparateur compétent').toBeGreaterThan(45);
    expect(repair!.base, 'Niveau de Compétence NU du réparateur (jamais la carac nue)')
      .toBe(skillBaseValue(banc.getState().party.find((h) => h.id === attendu.id)!, { skill: { id: 'metier', spec: 'construction-de-bateaux' } }));
  });
});
