import handler from '../../.open-next/worker.js';
import buildStage from '../../.open-next/blue-stage.mjs';
import { serve } from './policy.mjs';

export default {
  fetch(request, env, ctx) {
    return serve(request, env, ctx, buildStage, handler);
  },
};
