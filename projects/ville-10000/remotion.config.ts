import {Config} from '@remotion/cli/config';
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
Config.setPixelFormat('yuv420p');
Config.setCodec('h264');
// Conteneur cloud : Chromium préinstallé + WebGL logiciel (SwiftShader). En local avec GPU : commenter 'swangle'.
if (process.env.CHROMIUM_PATH) Config.setBrowserExecutable(process.env.CHROMIUM_PATH);
Config.setChromiumOpenGlRenderer((process.env.GL as 'swangle' | 'angle') ?? 'swangle');
Config.setDelayRenderTimeoutInMilliseconds(120000);
