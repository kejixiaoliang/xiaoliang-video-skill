import { assets as baseAssets } from './shared-review.mjs';

export const assets = [
  ...baseAssets,
  ['/runtime/workflow.css', 'text/css', new URL('workflow.css', import.meta.url)],
  ['/runtime/workflow.js', 'text/javascript', new URL('workflow.js', import.meta.url)],
];
