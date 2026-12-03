import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe, type Catalogue } from './schemas/catalogue/catalogue';

export const saisonParId = (id: string, cat: Catalogue = catalogueDuProcessus()) => entreeDe('weather', id, cat);
