// Post-traitement : lueur (bloom), aberration chromatique discrète, grain léger,
// vignette. Les effets actifs dépendent du palier de qualité.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { Vector2 } from 'three';
import { usePalier } from '../../hooks/usePalier.js';
import { scene } from '../../state/scene.js';

const DECALAGE = new Vector2(0.0011, 0.0007);

export default function PostTraitement() {
  const { post } = usePalier();
  const bloom = useRef();

  useFrame(() => {
    if (!bloom.current) return;
    const a = scene.allumage;
    // L'allumage provoque un bref éblouissement.
    const eblouissement = a < 1 ? Math.pow(Math.sin(Math.PI * a), 2) * 0.9 : 0;
    bloom.current.intensity = 0.7 * scene.pose.bloom + eblouissement;
  });

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom ref={bloom} mipmapBlur levels={post.bloom} radius={0.78} luminanceThreshold={0.72} luminanceSmoothing={0.25} intensity={0.7} />
      {post.aberration ? <ChromaticAberration offset={DECALAGE} radialModulation modulationOffset={0.32} /> : null}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {post.grain ? <Noise premultiply blendFunction={BlendFunction.ADD} opacity={0.11} /> : null}
      {post.vignette ? <Vignette offset={0.3} darkness={0.66} /> : null}
    </EffectComposer>
  );
}
