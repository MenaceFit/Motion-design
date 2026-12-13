import {parentPort} from 'node:worker_threads';
import {makePortrait} from './portrait.mjs';
parentPort.on('message', async ({id, buf}) => {
  let result;
  try {result = await makePortrait(buf ? Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength) : null);}
  catch (e) {result = {png: null, palette: [], secours: `erreur de calcul (${e?.message ?? e})`, ms: 0};}
  parentPort.postMessage({id, result});
});
