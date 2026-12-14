import handler from '../../.open-next/worker.js';
import buildStage from '../../.open-next/blue-stage.mjs';
import snapshots from '../../.open-next/blue-public-api.mjs';
import { withPublicApi } from './public-api.mjs';
import { serve } from './policy.mjs';

const app = withPublicApi(handler, snapshots);

export default {
  fetch(request, env, ctx) {
    return serve(request, env, ctx, buildStage, app);
  },
};
