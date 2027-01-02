/**
 * La prose d'une rangée de table se lit à sa fiche de Codex : le tirage, les rangées à poser et la garde de deux jets la
 * désignent, l'écran la dit. MyEdO/game#6769 ; MSRC 61 l.181
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { plageNaturelle } from '../engine/dice';
import { startCascade } from '../noyau/cascade';
import { tableStepDef } from '../noyau/tableDEtape';
import { rangeesAPoser } from '../noyau/naturelsDeTable';
import { gardeDeDeuxJets, tableStep } from '../noyau/etapesATable';
import { cleDeFixture } from '../noyau/noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { elementsDesZones, zonesDeLEtat } from './ecran.testkit';
import { proseDe } from './proseDeRangee';

const cat = catalogueDuProcessus();
const proseDuJet = (de: number) => findEffectTableById(table, cat).entries.find((r) => de >= r.min && de <= r.max)!.desc;
const etape = () => ({ id: 't', kind: cleDeFixture('note'), label: fixtureText('Tirage'), actorId: 'h1', table: { tableId: table }, stake: combatStakeRef('structure-critique', undefined, catalogueDuProcessus()) } as const);

let banc: Banc;
/** Une table tirable dont la prose de chaque rangée vit à sa fiche seule, et que son dé nu atteint toutes. */
let table: string;
beforeEach(() => {
  banc = ouvrirLeBanc();
  table = garanti(collectionDuCatalogue('effectTables', cat).find(({ id }) => {
    const def = tableStepDef(id, cat);
    return def?.entryCategory === 'effectTableRows' && def.rows.length > 2 && def.rows.every((r) => r.min <= plageNaturelle(def.die).max && !def.lines(r.min).length);
  }), 'effectTables', 'table tirable à prose').id;
  banc.setState({ battle: null, pendingCascade: null, party: [combattantDeTest({ id: 'h1', label: 'h1', camp: 'groupe' })] });
});
const courante = () => banc.getState().pendingCascade!.participants[0];

describe('la prose d’une rangée tirée se lit à sa fiche', () => {
  it('les rangées à poser désignent leur fiche, dont la prose est celle de la table', () => {
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [tableStep(etape())!] });
    const rangees = rangeesAPoser(banc.getState(), courante());
    expect(rangees.map((r) => proseDe(r.dit))).toEqual(findEffectTableById(table, cat).entries.map((r) => r.label ?? r.desc));
  });

  it('le jet tombé ne copie aucune prose, et l’écran dit celle de sa rangée', () => {
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [tableStep(etape())!] });
    banc.getState().jetLancer('cascadeTirage', 't');
    const { die, lines } = courante().table!.result!;
    expect(lines).toEqual([]);
    expect(elementsDesZones(zonesDeLEtat(banc.getState())).flatMap((e) => (e.type === 'jet' ? [e.verdict] : []))).toContain(proseDuJet(die));
  });

  it('la garde de deux jets désigne la rangée de chacun, et l’écran dit son dé puis sa prose', () => {
    const garde = gardeDeDeuxJets(banc.getState, etape(), 'h1')!;
    expect(garde.options!.map((o) => o.rangee?.category)).toEqual(['effectTableRows', 'effectTableRows']);
    const jets = garde.deuxJets!.jets as readonly { roll: number; die: number }[];
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [garde] });
    const libelles = elementsDesZones(zonesDeLEtat(banc.getState())).flatMap((e) => (e.type === 'bouton' ? [e.libelle] : []));
    expect(libelles).toEqual(expect.arrayContaining(jets.map((j) => t('step.jetDeGarde', { roll: j.roll, ligne: proseDuJet(j.die)! }))));
  });
});
