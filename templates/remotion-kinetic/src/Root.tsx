import React from 'react';
import {Composition} from 'remotion';
import {KineticWords, kineticSchemaDefaults, durationFromWords} from './KineticWords';
import {LineStory, lineStoryDefaults} from './LineStory';
import {Text3D, text3DDefaults, durationFrom3DWords} from './Text3D';
import {Gallery3D} from './Gallery3D';
import {RigTest} from './teddy/RigTest';
import {TeddyEpisode, episodeDefaults} from './teddy/Episode';
import {TeddyEpisodeFull} from './teddy/EpisodeFull';
import {TeddyEpisode2} from './teddy/Episode2';
import {ProfilePic, profilePicDefaults} from './teddy/ProfilePic';
import {TeddyEpisode3} from './teddy/Episode3';
import {LegitCheck} from './nrd/LegitCheck';
import {PackPromo} from './nrd/PackPromo';
import {LuxeFinds} from './nrd/LuxeFinds';
import {LuxeFinds2} from './nrd/LuxeFinds2';
import {SetsPromo} from './nrd/SetsPromo';
import {GroupPromo} from './nrd/GroupPromo';
import {GuessResale} from './nrd/GuessResale';
import {Suppliers} from './nrd/Suppliers';
import {BurberryRegis} from './nrd/BurberryRegis';
import {WechatDivision} from './nrd/WechatDivision';
import {PersonalShoppers} from './nrd/PersonalShoppers';
import {Phenom250} from './nrd/Phenom250';
import {Phenom5} from './nrd/Phenom5';
import {nrdCfg, phenomCfg, techfleeceCfg, divisionCfg, underarmourCfg, underarmourHowtoCfg, thermavestCfg, thermamintCfg, aeroswiftCfg, trailCfg, phenomtokyoCfg, phenomgrisCfg, uawhiteCfg, aviateurCfg, techhoodieCfg, nrdstormCfg, uahybridpantCfg} from './nrd/configs';

export const RemotionRoot: React.FC = () => (
  <>
    {/* Style A : "Neon Word Pop" (famille ref01/ref02) — 1 mot à l'écran, synchro voix */}
    <Composition
      id="KineticWords"
      component={KineticWords}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={durationFromWords(kineticSchemaDefaults.words, 30)}
      defaultProps={kineticSchemaDefaults}
      calculateMetadata={({props}) => ({durationInFrames: durationFromWords(props.words, 30)})}
    />
    {/* Style B : "Minimal Line" (famille ref04/ref05) — line art blanc + sous-titres mot à mot */}
    <Composition
      id="LineStory"
      component={LineStory}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={150}
      defaultProps={lineStoryDefaults}
    />
    {/* Texte 3D extrudé (Three.js) — 60 fps pour la fluidité */}
    <Composition
      id="Text3D"
      component={Text3D}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={durationFrom3DWords(text3DDefaults.words, 60)}
      defaultProps={text3DDefaults}
      calculateMetadata={({props}) => ({durationInFrames: durationFrom3DWords(props.words, 60, props.captions)})}
    />
    {/* Même composition en 30 fps : aperçus rapides (rendu ~2x plus court) */}
    <Composition
      id="Text3D30"
      component={Text3D}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={durationFrom3DWords(text3DDefaults.words, 30)}
      defaultProps={text3DDefaults}
      calculateMetadata={({props}) => ({durationInFrames: durationFrom3DWords(props.words, 30, props.captions)})}
    />
    <Composition id="Gallery3D" component={Gallery3D} width={1080} height={1920} fps={30} durationInFrames={60} />
    <Composition id="TeddyProfilePic" component={ProfilePic} width={1080} height={1080} fps={30} durationInFrames={1} defaultProps={profilePicDefaults} />
    <Composition id="TeddyRigTest" component={RigTest} width={1080} height={1920} fps={30} durationInFrames={30} />
    <Composition id="TeddyEp" component={TeddyEpisode} width={1080} height={1920} fps={60} durationInFrames={900}
      defaultProps={episodeDefaults} calculateMetadata={({props}) => ({durationInFrames: Math.ceil(props.duration * 60)})} />
    <Composition id="TeddyEpFull" component={TeddyEpisodeFull} width={1080} height={1920} fps={60} durationInFrames={3600}
      defaultProps={episodeDefaults} calculateMetadata={({props}) => ({durationInFrames: Math.ceil(props.duration * 60)})} />
    <Composition id="TeddyEp02" component={TeddyEpisode2} width={1080} height={1920} fps={60} durationInFrames={3600}
      defaultProps={episodeDefaults} calculateMetadata={({props}) => ({durationInFrames: Math.ceil(props.duration * 60)})} />
    <Composition id="TeddyEp03" component={TeddyEpisode3} width={1080} height={1920} fps={60} durationInFrames={3600}
      defaultProps={episodeDefaults} calculateMetadata={({props}) => ({durationInFrames: Math.ceil(props.duration * 60)})} />
    {/* Quiz legit-check pixel (ref09/ref10) — bas Nike Running Division : 1:1 vs authentique */}
    <Composition id="LegitCheck" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={1245} defaultProps={{cfg: nrdCfg}} />
    <Composition id="LegitCheckPhenom" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(phenomCfg.duration * 30)} defaultProps={{cfg: phenomCfg}} />
    <Composition id="LegitCheckTechFleece" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(techfleeceCfg.duration * 30)} defaultProps={{cfg: techfleeceCfg}} />
    <Composition id="LegitCheckDivision" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(divisionCfg.duration * 30)} defaultProps={{cfg: divisionCfg}} />
    <Composition id="LegitCheckUnderArmour" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(underarmourCfg.duration * 30)} defaultProps={{cfg: underarmourCfg}} />
    <Composition id="LegitHowtoUnderArmour" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(underarmourHowtoCfg.duration * 30)} defaultProps={{cfg: underarmourHowtoCfg}} />
    <Composition id="LegitCheckThermaVest" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(thermavestCfg.duration * 30)} defaultProps={{cfg: thermavestCfg}} />
    <Composition id="LegitCheckThermaMint" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(thermamintCfg.duration * 30)} defaultProps={{cfg: thermamintCfg}} />
    <Composition id="LegitCheckAeroSwift" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(aeroswiftCfg.duration * 30)} defaultProps={{cfg: aeroswiftCfg}} />
    <Composition id="LegitCheckTrail" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(trailCfg.duration * 30)} defaultProps={{cfg: trailCfg}} />
    <Composition id="LegitHowtoPhenomTokyo" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(phenomtokyoCfg.duration * 30)} defaultProps={{cfg: phenomtokyoCfg}} />
    <Composition id="LegitHowtoPhenomGris" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(phenomgrisCfg.duration * 30)} defaultProps={{cfg: phenomgrisCfg}} />
    <Composition id="LegitHowtoUAWhite" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(uawhiteCfg.duration * 30)} defaultProps={{cfg: uawhiteCfg}} />
    <Composition id="LegitHowtoAviateur" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(aviateurCfg.duration * 30)} defaultProps={{cfg: aviateurCfg}} />
    <Composition id="LegitCheckTechHoodie" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(techhoodieCfg.duration * 30)} defaultProps={{cfg: techhoodieCfg}} />
    <Composition id="LegitCheckNrdStorm" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(nrdstormCfg.duration * 30)} defaultProps={{cfg: nrdstormCfg}} />
    <Composition id="LegitCheckUAHybridPant" component={LegitCheck} width={1080} height={1920} fps={30} durationInFrames={Math.ceil(uahybridpantCfg.duration * 30)} defaultProps={{cfg: uahybridpantCfg}} />
    <Composition id="PersonalShoppers" component={PersonalShoppers} width={1080} height={1920} fps={30} durationInFrames={523} />
    <Composition id="Phenom250" component={Phenom250} width={1080} height={1920} fps={30} durationInFrames={704} />
    <Composition id="Phenom5" component={Phenom5} width={1080} height={1920} fps={30} durationInFrames={855} />
    <Composition id="WechatDivision" component={WechatDivision} width={1080} height={1920} fps={30} durationInFrames={659} />
    <Composition id="BurberryRegis" component={BurberryRegis} width={1080} height={1920} fps={30} durationInFrames={650} />
    <Composition id="Suppliers" component={Suppliers} width={1080} height={1920} fps={30} durationInFrames={730} />
    <Composition id="GuessResale" component={GuessResale} width={1080} height={1920} fps={30} durationInFrames={882} />
    <Composition id="GroupPromo" component={GroupPromo} width={1080} height={1920} fps={30} durationInFrames={1116} />
    <Composition id="SetsPromo" component={SetsPromo} width={1080} height={1920} fps={30} durationInFrames={813} />
    <Composition id="LuxeFinds2" component={LuxeFinds2} width={1080} height={1920} fps={30} durationInFrames={1266} />
    <Composition id="LuxeFinds" component={LuxeFinds} width={1080} height={1920} fps={30} durationInFrames={1185} />
    <Composition id="PackPromo" component={PackPromo} width={1080} height={1920} fps={30} durationInFrames={966} />
  </>
);
