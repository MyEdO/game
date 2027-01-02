/**
 * L'apparence d'un familier créé, que lui donne le Domaine de son créateur, et sa personnalité : au plateau, à sa fiche et
 * d'une sauvegarde à l'autre ; celle de sa fiche du bestiaire, sans créateur connu. VDM 82 l.23-63, l.112-179 ; VDM 02 l.515
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Possession } from '../engine/possession';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { formeDuCombattant, porteeDuCombattant } from './apparence/combattant';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyLeafOps } from './effets/ops';
import { ficheDuPorteur } from './ficheDuPorteur';
import { laBeteHorsRencontre } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

type Bete = Possession & { nature: 'bete' };

/** Le banc où un sorcier vient de faire naître `creature` sous le Domaine `domaine`. */
function naitre(creature: string, domaine: string, graine = 13): Banc {
  const maitre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 1 });
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [maitre] } });
  banc.actions.lancerLaScene(testScene());
  draineCascade(banc.getState);
  banc.setState((s) => ({ possessions: [], suiteDesBrouillons: { ...s.suiteDesBrouillons, graine } }));
  applyLeafOps(banc.getState, banc.setState, banc.getState().party[0], { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id: creature }, domain: { id: domaine }, traits: [] } }] } as never,
    { idNeuf: idsDeTest, auteurId: banc.getState().party[0].id });
  draineCascade(banc.getState);
  return banc;
}
const familier = (b: Banc): Bete => garanti(b.getState().possessions.find((p): p is Bete => p.nature === 'bete'), 'familier', 'Possession');
const projete = (b: Banc) => laBeteHorsRencontre(familier(b), b.getState().catalogue);
const aLaFiche = (b: Banc) => Object.fromEntries((ficheDuPorteur(b.getState(), familier(b).uid)?.caractere?.rangees ?? []).map((r) => [r.etape, r]));

describe('l’apparence d’un familier créé', () => {
  it('le familier de combat de Shyish est un corbeau aux yeux améthyste, que sa fiche décrit avec sa personnalité (VDM 82 l.47-63, l.159)', () => {
    const b = naitre('familier-de-combat', 'mort');
    const { catalogue } = b.getState();
    expect(formeDuCombattant(projete(b), catalogue)?.corps).toMatchObject({ id: 'corbeau', palette: { yeux: entreeDe('materials', 'yeux-violets', catalogue)!.couleur } });
    const { Apparence, Personnalité } = aLaFiche(b);
    expect([Apparence.rangee.libelle, Apparence.texte]).toEqual(['Corbeau aux yeux améthyste', expect.stringContaining('Il se pavane partout comme s\'il était chez lui')]);
    const table = entreeDe('effectTables', 'personnalite-du-familier-shyish', catalogue)!;
    expect(table.entries.map((r) => r.label)).toContain(Personnalité.rangee.libelle);
    expect(Personnalité.rangee.renvoi).toMatchObject({ id: table.entries.find((r) => r.min === familier(b).creation!.personnalite)!.id });
  });

  it('une base humanoïde s’arme, un corps de la garde-robe non : le squelette d’améthyste et la lampe (VDM 82 l.120, l.163)', () => {
    const squelette = naitre('familier-de-sorts', 'mort'), lampe = naitre('familier-de-pouvoir', 'lumiere');
    expect([!!porteeDuCombattant(projete(squelette), squelette.getState().catalogue), porteeDuCombattant(projete(lampe), lampe.getState().catalogue)]).toEqual([true, null]);
  });

  it('un Domaine sans Vent donne celle de sa ligne du Tableau, sans personnalité à tirer (VDM 82 l.23-30)', () => {
    const b = naitre('familier-de-pouvoir', 'sorcellerie');
    expect(Object.entries(aLaFiche(b)).map(([etape, r]) => [etape, r.rangee.libelle, r.texte])).toEqual([['Apparence', 'Animal de compagnie', 'Animal de compagnie']]);
    expect(familier(b).creation).toEqual({ domaine: 'sorcellerie' });
  });

  it('la personnalité suit la graine de la partie, et se garde à la sauvegarde avec l’apparence', () => {
    const tirees = [1, 2, 3, 4, 5, 6].map((graine) => familier(naitre('familier-de-sorts', 'feu', graine)).creation!.personnalite);
    expect(new Set(tirees).size).toBeGreaterThan(1);
    const b = naitre('familier-de-sorts', 'feu');
    const avant = aLaFiche(b);
    chargerSurLeBanc(b, sauverLeBanc(b));
    expect(aLaFiche(b)).toEqual(avant);
  });

  it('sans créateur connu, celle de la fiche du bestiaire, sans rien à sa fiche (VDM 02 l.515)', () => {
    const b = naitre('familier-de-combat', 'mort');
    b.setState((s) => ({ possessions: s.possessions.map((p) => (p.nature === 'bete' ? { ...p, creation: undefined } : p)) }));
    expect(formeDuCombattant(projete(b), b.getState().catalogue)?.corps?.id).toBe('familier-de-combat');
    expect(aLaFiche(b)).toEqual({});
  });
});
