import React from 'react';
import {Composition} from 'remotion';
import {Video01} from './Video01';
import {Episode, EpisodeProps, episodeTimeline} from './Episode';
// @ts-ignore
import {DURATION, FPS} from '../shared/video01.mjs';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Video01" component={Video01} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{safeZones: false}} />
    <Composition id="Episode" component={Episode} fps={FPS} width={1080} height={1920} durationInFrames={300}
      defaultProps={{numero: 2, residents: [], safeZones: false} as EpisodeProps}
      calculateMetadata={({props}) => ({durationInFrames: episodeTimeline(props as EpisodeProps).frames})} />
  </>
);
