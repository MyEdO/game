/** Ce que le lieu lit et ajoute au Test d'un récit ou d'une dissipation. */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { estLangueMagick, testAuLieu } from './magic';
import { lignesDuLieu, type MagicEnvironment, type TestAuLieu } from './magicEnvironment';
import type { CeQueTeste, JetDeTest } from './tests';
import type { Combatant, LigneDeDR } from './types';

/** Le Test `jet` d'un récit ou d'une dissipation tel que le lit le lieu ; `null` : il n'est ni de Langue (Magick), ni de
 *  Focalisation, ni d'une dissipation. EDO 21 l.25 ; EER 040 l.15 */
export function testDuRecitAuLieu({ teste, contexte }: Pick<JetDeTest, 'teste' | 'contexte'>): TestAuLieu | null {
  if (contexte === 'dissipation') return testAuLieu('dissipation', teste);
  if (refCouvre({ id: 'focalisation' }, teste.skill ?? {})) return testAuLieu('focalisation', teste);
  return estLangueMagick(teste) ? { langueMagick: true } : null;
}

/** Ce que le lieu `env` ajoute au Test `teste` d'un récit que jette `c`. EDO 21 l.25 ; EER 040 l.15 */
export function lignesDuLieuAuRecit(c: Combatant, teste: CeQueTeste, env: MagicEnvironment, cat: Catalogue): LigneDeDR[] {
  const test = testDuRecitAuLieu({ teste });
  return test ? lignesDuLieu({ focalisation: test.joue === 'focalisation' && teste.skill?.spec !== undefined ? [teste.skill.spec] : [] }, test, 'toujours', env, c, cat) : [];
}
