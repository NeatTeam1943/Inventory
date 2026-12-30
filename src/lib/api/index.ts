import { feedbackApi } from './feedback';
import { itemsApi } from './items';
import { locationsApi } from './locations';
import { lookupsApi } from './lookups';
import { packingApi } from './packing';
import { peopleApi } from './people';
import { stockApi } from './stock';

export { ApiError } from './client';

/** Everything the site asks of the server, one file per subject. */
export const api = {
  ...peopleApi, ...lookupsApi, ...locationsApi, ...itemsApi, ...stockApi, ...packingApi, ...feedbackApi,
};
