import * as T from 'three';

/**
 * Shorter versions of parts that three.js puts into every lit material. They draw the same picture, but the graphics
 * driver has far less to translate, which is most of the loading time on a computer that opens the garden for the
 * first time. Written for three r180: `swap` complains in development when a part has changed in a newer version.
 */

function swap(chunk, from, to) {
  const text = T.ShaderChunk[chunk];
  const at = text.search(from);
  if (at < 0) {
    if (import.meta.env?.DEV) console.warn(`compactShaders: ${chunk} has changed, using the original`);
    return;
  }
  T.ShaderChunk[chunk] = text.replace(from, () => to);
}

// ---- Reflections of the sky. The side of the cube is found once for both sharpness levels, without branches
swap(
  'cube_uv_reflection_fragment',
  /float getFace\([\s\S]*?(?=\s*#define cubeUV_r0)/,
  /* glsl */ `
  // xy: place on the side (0..1), z: side
  vec3 cubeSide( vec3 d ) {
    vec3 a = abs( d );
    vec3 s = mix( vec3( -1.0 ), vec3( 1.0 ), greaterThan( d, vec3( 0.0 ) ) );
    bool isX = a.x > a.z && a.x > a.y;
    bool isZ = a.x <= a.z && a.z > a.y;
    vec4 side = isX ? vec4( s.x * d.z, d.y, a.x, 1.5 - 1.5 * s.x )
      : isZ ? vec4( - s.z * d.x, d.y, a.z, 3.5 - 1.5 * s.z )
      : vec4( - d.x, - s.y * d.z, a.y, 2.5 - 1.5 * s.y );
    return vec3( 0.5 * ( side.xy / side.z + 1.0 ), side.w );
  }
  vec3 cubeSideColor( sampler2D envMap, vec3 side, float mipInt ) {
    float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
    float faceSize = exp2( max( mipInt, cubeUV_minMipLevel ) );
    float lower = step( 2.5, side.z );
    highp vec2 uv = side.xy * ( faceSize - 2.0 ) + 1.0;
    uv += vec2( ( side.z - 3.0 * lower ) * faceSize + filterInt * 3.0 * cubeUV_minTileSize, lower * faceSize + 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize ) );
    return textureLod( envMap, uv * vec2( CUBEUV_TEXEL_WIDTH, CUBEUV_TEXEL_HEIGHT ), 0.0 ).rgb;
  }
  vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
    return cubeSideColor( envMap, cubeSide( direction ), mipInt );
  }
`
);
swap(
  'cube_uv_reflection_fragment',
  /vec4 textureCubeUV\([\s\S]*?(?=\s*#endif\s*$)/,
  /* glsl */ `vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
    float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
    float mipInt = floor( mip );
    vec3 side = cubeSide( sampleDir );
    return vec4( mix( cubeSideColor( envMap, side, mipInt ), cubeSideColor( envMap, side, mipInt + 1.0 ), mip - mipInt ), 1.0 );
  }`
);
// Light from all around always uses the softest level
swap('envmap_physical_pars_fragment', /textureCubeUV\( envMap, envMapRotation \* worldNormal, 1\.0 \)/, 'vec4( bilinearCubeUV( envMap, envMapRotation * worldNormal, cubeUV_m0 ), 1.0 )');

// ---- Lamps: one loop instead of a copy of the code for every lamp. No lamp in the garden casts shadows
swap(
  'lights_fragment_begin',
  /PointLight pointLight;[\s\S]*?#pragma unroll_loop_end/,
  /* glsl */ `for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }`
);

// ---- Soft shadows: the same sixteen samples and weights, four at a time
swap(
  'shadowmap_pars_fragment',
  /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;\s*float dx = texelSize\.x;[\s\S]*?\* \( 1\.0 \/ 9\.0 \);/,
  /* glsl */ `vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      vec2 f = fract( shadowCoord.xy * shadowMapSize + 0.5 );
      vec2 uv = shadowCoord.xy - f * texelSize;
      vec4 across = vec4( 1.0 - f.x, 1.0, 1.0, f.x );
      vec4 down = vec4( 1.0 - f.y, 1.0, 1.0, f.y );
      shadow = 0.0;
      for ( int row = 0; row < 4; row ++ ) {
        vec2 at = uv + vec2( 0.0, float( row - 1 ) ) * texelSize;
        vec4 depth = vec4(
          unpackRGBAToDepth( texture2D( shadowMap, at - vec2( texelSize.x, 0.0 ) ) ),
          unpackRGBAToDepth( texture2D( shadowMap, at ) ),
          unpackRGBAToDepth( texture2D( shadowMap, at + vec2( texelSize.x, 0.0 ) ) ),
          unpackRGBAToDepth( texture2D( shadowMap, at + vec2( 2.0 * texelSize.x, 0.0 ) ) ) );
        shadow += dot( step( shadowCoord.z, depth ), across ) * down[ row ];
      }
      shadow *= 1.0 / 9.0;`
);
