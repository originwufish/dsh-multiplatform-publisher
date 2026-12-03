import { publish as browserPublish } from './browser.mjs';
export async function publish(ctx) { return browserPublish({ ...ctx, platform: 'zhihu' }); }
