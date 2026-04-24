/**
 * FloatingLines - Vanilla JS port of the React FloatingLines component
 * Depends on Three.js (loaded via CDN or import map)
 */
(function (global) {
  const vertexShader = `
precision highp float;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

  const fragmentShader = `
precision highp float;
uniform float iTime;
uniform vec3  iResolution;
uniform float animationSpeed;
uniform bool enableTop;
uniform bool enableMiddle;
uniform bool enableBottom;
uniform int topLineCount;
uniform int middleLineCount;
uniform int bottomLineCount;
uniform float topLineDistance;
uniform float middleLineDistance;
uniform float bottomLineDistance;
uniform vec3 topWavePosition;
uniform vec3 middleWavePosition;
uniform vec3 bottomWavePosition;
uniform vec2 iMouse;
uniform bool interactive;
uniform float bendRadius;
uniform float bendStrength;
uniform float bendInfluence;
uniform bool parallax;
uniform float parallaxStrength;
uniform vec2 parallaxOffset;
uniform vec3 lineGradient[8];
uniform int lineGradientCount;

const vec3 BLACK = vec3(0.0);
const vec3 PINK  = vec3(233.0, 71.0, 245.0) / 255.0;
const vec3 BLUE  = vec3(47.0,  75.0, 162.0) / 255.0;

mat2 rotate(float r) {
  return mat2(cos(r), sin(r), -sin(r), cos(r));
}

vec3 background_color(vec2 uv) {
  vec3 col = vec3(0.0);
  float y = sin(uv.x - 0.2) * 0.3 - 0.1;
  float m = uv.y - y;
  col += mix(BLUE, BLACK, smoothstep(0.0, 1.0, abs(m)));
  col += mix(PINK, BLACK, smoothstep(0.0, 1.0, abs(m - 0.8)));
  return col * 0.5;
}

vec3 getLineColor(float t, vec3 baseColor) {
  if (lineGradientCount <= 0) return baseColor;
  vec3 gradientColor;
  if (lineGradientCount == 1) {
    gradientColor = lineGradient[0];
  } else {
    float clampedT = clamp(t, 0.0, 0.9999);
    float scaled = clampedT * float(lineGradientCount - 1);
    int idx = int(floor(scaled));
    float f = fract(scaled);
    int idx2 = min(idx + 1, lineGradientCount - 1);
    gradientColor = mix(lineGradient[idx], lineGradient[idx2], f);
  }
  return gradientColor * 0.5;
}

float wave(vec2 uv, float offset, vec2 screenUv, vec2 mouseUv, bool shouldBend) {
  float time = iTime * animationSpeed;
  float amp = sin(offset + time * 0.2) * 0.3;
  float y = sin(uv.x + offset + time * 0.1) * amp;
  if (shouldBend) {
    vec2 d = screenUv - mouseUv;
    float influence = exp(-dot(d, d) * bendRadius);
    y += (mouseUv.y - screenUv.y) * influence * bendStrength * bendInfluence;
  }
  float m = uv.y - y;
  return 0.0175 / max(abs(m) + 0.01, 1e-3) + 0.01;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 baseUv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
  baseUv.y *= -1.0;
  if (parallax) baseUv += parallaxOffset;

  vec3 col = vec3(0.0);
  vec3 b = lineGradientCount > 0 ? vec3(0.0) : background_color(baseUv);

  vec2 mouseUv = vec2(0.0);
  if (interactive) {
    mouseUv = (2.0 * iMouse - iResolution.xy) / iResolution.y;
    mouseUv.y *= -1.0;
  }

  if (enableBottom) {
    for (int i = 0; i < bottomLineCount; ++i) {
      float fi = float(i);
      float t = fi / max(float(bottomLineCount - 1), 1.0);
      vec3 lineCol = getLineColor(t, b);
      float angle = bottomWavePosition.z * log(length(baseUv) + 1.0);
      vec2 ruv = baseUv * rotate(angle);
      col += lineCol * wave(ruv + vec2(bottomLineDistance * fi + bottomWavePosition.x, bottomWavePosition.y), 1.5 + 0.2 * fi, baseUv, mouseUv, interactive) * 0.2;
    }
  }
  if (enableMiddle) {
    for (int i = 0; i < middleLineCount; ++i) {
      float fi = float(i);
      float t = fi / max(float(middleLineCount - 1), 1.0);
      vec3 lineCol = getLineColor(t, b);
      float angle = middleWavePosition.z * log(length(baseUv) + 1.0);
      vec2 ruv = baseUv * rotate(angle);
      col += lineCol * wave(ruv + vec2(middleLineDistance * fi + middleWavePosition.x, middleWavePosition.y), 2.0 + 0.15 * fi, baseUv, mouseUv, interactive);
    }
  }
  if (enableTop) {
    for (int i = 0; i < topLineCount; ++i) {
      float fi = float(i);
      float t = fi / max(float(topLineCount - 1), 1.0);
      vec3 lineCol = getLineColor(t, b);
      float angle = topWavePosition.z * log(length(baseUv) + 1.0);
      vec2 ruv = baseUv * rotate(angle);
      ruv.x *= -1.0;
      col += lineCol * wave(ruv + vec2(topLineDistance * fi + topWavePosition.x, topWavePosition.y), 1.0 + 0.2 * fi, baseUv, mouseUv, interactive) * 0.1;
    }
  }

  fragColor = vec4(col, 1.0);
}

void main() {
  vec4 color = vec4(0.0);
  mainImage(color, gl_FragCoord.xy);
  gl_FragColor = color;
}`;

  const MAX_GRADIENT_STOPS = 8;

  function hexToVec3(hex, THREE) {
    let v = hex.trim().replace(/^#/, '');
    let r = 255, g = 255, b = 255;
    if (v.length === 3) {
      r = parseInt(v[0] + v[0], 16);
      g = parseInt(v[1] + v[1], 16);
      b = parseInt(v[2] + v[2], 16);
    } else if (v.length === 6) {
      r = parseInt(v.slice(0, 2), 16);
      g = parseInt(v.slice(2, 4), 16);
      b = parseInt(v.slice(4, 6), 16);
    }
    return new THREE.Vector3(r / 255, g / 255, b / 255);
  }

  /**
   * Mount FloatingLines into a container element.
   * @param {HTMLElement} container
   * @param {object} opts  - same props as the React component
   * @returns {function} destroy - call to clean up
   */
  function FloatingLines(container, opts = {}) {
    const THREE = global.THREE;
    if (!THREE) throw new Error('FloatingLines requires Three.js to be loaded globally as window.THREE');

    const {
      linesGradient,
      enabledWaves = ['top', 'middle', 'bottom'],
      lineCount = [6],
      lineDistance = [5],
      topWavePosition,
      middleWavePosition,
      bottomWavePosition = { x: 2.0, y: -0.7, rotate: -1 },
      animationSpeed = 1,
      interactive = true,
      bendRadius = 5.0,
      bendStrength = -0.5,
      mouseDamping = 0.05,
      parallax = true,
      parallaxStrength = 0.2,
      mixBlendMode = 'screen'
    } = opts;

    const getCount = (wave) => {
      if (typeof lineCount === 'number') return lineCount;
      if (!enabledWaves.includes(wave)) return 0;
      return lineCount[enabledWaves.indexOf(wave)] ?? 6;
    };
    const getDist = (wave) => {
      if (typeof lineDistance === 'number') return lineDistance;
      if (!enabledWaves.includes(wave)) return 0.1;
      return lineDistance[enabledWaves.indexOf(wave)] ?? 0.1;
    };

    const topLineCount    = enabledWaves.includes('top')    ? getCount('top')    : 0;
    const middleLineCount = enabledWaves.includes('middle') ? getCount('middle') : 0;
    const bottomLineCount = enabledWaves.includes('bottom') ? getCount('bottom') : 0;
    const topLineDist     = (enabledWaves.includes('top')    ? getDist('top')    : 1) * 0.01;
    const middleLineDist  = (enabledWaves.includes('middle') ? getDist('middle') : 1) * 0.01;
    const bottomLineDist  = (enabledWaves.includes('bottom') ? getDist('bottom') : 1) * 0.01;

    let active = true;

    const scene    = new THREE.Scene();
    const camera   = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    camera.position.z = 1;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.width  = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.mixBlendMode = mixBlendMode;
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const uniforms = {
      iTime:            { value: 0 },
      iResolution:      { value: new THREE.Vector3(1, 1, 1) },
      animationSpeed:   { value: animationSpeed },
      enableTop:        { value: enabledWaves.includes('top') },
      enableMiddle:     { value: enabledWaves.includes('middle') },
      enableBottom:     { value: enabledWaves.includes('bottom') },
      topLineCount:     { value: topLineCount },
      middleLineCount:  { value: middleLineCount },
      bottomLineCount:  { value: bottomLineCount },
      topLineDistance:  { value: topLineDist },
      middleLineDistance: { value: middleLineDist },
      bottomLineDistance: { value: bottomLineDist },
      topWavePosition:  { value: new THREE.Vector3(topWavePosition?.x ?? 10.0, topWavePosition?.y ?? 0.5, topWavePosition?.rotate ?? -0.4) },
      middleWavePosition: { value: new THREE.Vector3(middleWavePosition?.x ?? 5.0, middleWavePosition?.y ?? 0.0, middleWavePosition?.rotate ?? 0.2) },
      bottomWavePosition: { value: new THREE.Vector3(bottomWavePosition?.x ?? 2.0, bottomWavePosition?.y ?? -0.7, bottomWavePosition?.rotate ?? 0.4) },
      iMouse:           { value: new THREE.Vector2(-1000, -1000) },
      interactive:      { value: interactive },
      bendRadius:       { value: bendRadius },
      bendStrength:     { value: bendStrength },
      bendInfluence:    { value: 0 },
      parallax:         { value: parallax },
      parallaxStrength: { value: parallaxStrength },
      parallaxOffset:   { value: new THREE.Vector2(0, 0) },
      lineGradient:     { value: Array.from({ length: MAX_GRADIENT_STOPS }, () => new THREE.Vector3(1, 1, 1)) },
      lineGradientCount: { value: 0 }
    };

    if (linesGradient && linesGradient.length > 0) {
      const stops = linesGradient.slice(0, MAX_GRADIENT_STOPS);
      uniforms.lineGradientCount.value = stops.length;
      stops.forEach((hex, i) => {
        const c = hexToVec3(hex, THREE);
        uniforms.lineGradient.value[i].set(c.x, c.y, c.z);
      });
    }

    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
    const geometry = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(geometry, material));

    const clock = new THREE.Clock();

    const setSize = () => {
      if (!active) return;
      const w = container.clientWidth  || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      uniforms.iResolution.value.set(renderer.domElement.width, renderer.domElement.height, 1);
    };
    setSize();

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => { if (active) setSize(); })
      : null;
    if (ro) ro.observe(container);

    // Mouse state
    const targetMouse    = new THREE.Vector2(-1000, -1000);
    const currentMouse   = new THREE.Vector2(-1000, -1000);
    const targetParallax = new THREE.Vector2(0, 0);
    const currentParallax = new THREE.Vector2(0, 0);
    let targetInfluence  = 0;
    let currentInfluence = 0;

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const dpr = renderer.getPixelRatio();
      targetMouse.set(x * dpr, (rect.height - y) * dpr);
      targetInfluence = 1.0;
      if (parallax) {
        targetParallax.set(
          ((x - rect.width  / 2) / rect.width)  *  parallaxStrength,
          ((y - rect.height / 2) / rect.height)  * -parallaxStrength
        );
      }
    };
    const onPointerLeave = () => { targetInfluence = 0.0; };

    if (interactive) {
      renderer.domElement.addEventListener('pointermove',  onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    }

    let raf = 0;
    const loop = () => {
      if (!active) return;
      uniforms.iTime.value = clock.getElapsedTime();
      if (interactive) {
        currentMouse.lerp(targetMouse, mouseDamping);
        uniforms.iMouse.value.copy(currentMouse);
        currentInfluence += (targetInfluence - currentInfluence) * mouseDamping;
        uniforms.bendInfluence.value = currentInfluence;
      }
      if (parallax) {
        currentParallax.lerp(targetParallax, mouseDamping);
        uniforms.parallaxOffset.value.copy(currentParallax);
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    // Return destroy function
    return function destroy() {
      active = false;
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      if (interactive) {
        renderer.domElement.removeEventListener('pointermove',  onPointerMove);
        renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }

  global.FloatingLines = FloatingLines;
})(window);
