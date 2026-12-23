import html2canvas from 'html2canvas';

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;

void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uSnapshot;
uniform vec2 uResolution;
uniform vec2 uSnapshotSize;
uniform vec2 uOrigin;
uniform float uScrollY;
uniform float uProgress;
uniform float uTime;
uniform float uTexture;

out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;

  for (int i = 0; i < 3; i++) {
    value += noise(p) * amplitude;
    p = p * 2.03 + vec2(17.1, 9.2);
    amplitude *= 0.5;
  }

  return value;
}

void main() {
  vec2 pixel = gl_FragCoord.xy;
  float pageY = uScrollY + (uResolution.y - pixel.y);
  vec2 pageUv = vec2(pixel.x / uSnapshotSize.x, pageY / uSnapshotSize.y);
  vec4 oldPage = texture(uSnapshot, clamp(pageUv, vec2(0.0), vec2(1.0)));

  vec2 center = vec2(uOrigin.x, uResolution.y - uOrigin.y);
  float unit = min(uResolution.x, uResolution.y);
  vec2 point = (pixel - center) / unit;
  float distanceFromOrigin = length(point);
  float turbulence = fbm(point * 2.2 + vec2(uTime * 0.08, -uTime * 0.06));
  float detail = noise(point * 5.5 + vec2(-uTime * 0.07, uTime * 0.05));
  float roughness = (turbulence - 0.5) * 0.11 + (detail - 0.5) * 0.025;
  float edge = distanceFromOrigin + roughness * smoothstep(0.0, 0.16, distanceFromOrigin) * uTexture;

  float farthestCorner = max(
    max(length(center), length(uResolution - center)),
    max(length(vec2(uResolution.x - center.x, center.y)), length(vec2(center.x, uResolution.y - center.y)))
  ) / unit;
  float easedProgress = uProgress * uProgress * (3.0 - 2.0 * uProgress);
  float spread = (farthestCorner + 0.42) * easedProgress + 0.025;
  float feather = max(fwidth(edge) * 2.5, 0.012);
  float keepOldPage = smoothstep(spread - feather, spread + feather, edge);

  outColor = vec4(oldPage.rgb, oldPage.a * keepOldPage);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create an ink shader.');

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || 'Unknown shader compilation error.';
    gl.deleteShader(shader);
    throw new Error(message);
  }

  return shader;
}

function createWebGLRenderer(canvas, snapshot, scrollY, origin, texture, pixelRatio) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false
  });

  if (!gl) return null;

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();

  if (!program) throw new Error('Could not create the ink shader program.');

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || 'Unknown shader link error.';
    gl.deleteProgram(program);
    throw new Error(message);
  }

  const positions = gl.createBuffer();
  if (!positions) throw new Error('Could not create the ink render buffer.');
  gl.bindBuffer(gl.ARRAY_BUFFER, positions);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const location = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

  const pageTexture = gl.createTexture();
  if (!pageTexture) throw new Error('Could not create the ink snapshot texture.');
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, pageTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapshot);
  if (gl.getError() !== gl.NO_ERROR) throw new Error('The captured page exceeds the WebGL texture limits.');

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'uResolution'),
    snapshotSize: gl.getUniformLocation(program, 'uSnapshotSize'),
    origin: gl.getUniformLocation(program, 'uOrigin'),
    scrollY: gl.getUniformLocation(program, 'uScrollY'),
    progress: gl.getUniformLocation(program, 'uProgress'),
    time: gl.getUniformLocation(program, 'uTime'),
    texture: gl.getUniformLocation(program, 'uTexture')
  };

  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'uSnapshot'), 0);
  gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
  gl.uniform2f(uniforms.snapshotSize, snapshot.width, snapshot.height);
  gl.uniform2f(uniforms.origin, origin.x * pixelRatio, origin.y * pixelRatio);
  gl.uniform1f(uniforms.scrollY, scrollY * pixelRatio);
  gl.uniform1f(uniforms.texture, texture ? 1 : 0);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);

  return {
    kind: 'webgl2',
    draw(progress, time) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.progress, progress);
      gl.uniform1f(uniforms.time, time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.deleteTexture(pageTexture);
      gl.deleteBuffer(positions);
      gl.deleteProgram(program);
    }
  };
}

function createCanvasRenderer(canvas, snapshot, scrollY, origin, pixelRatio) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Neither WebGL2 nor 2D canvas rendering is available.');

  const sourceY = Math.min(scrollY * pixelRatio, Math.max(0, snapshot.height - canvas.height));

  return {
    kind: 'canvas2d',
    draw(progress) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        snapshot,
        0,
        sourceY,
        Math.min(canvas.width, snapshot.width),
        Math.min(canvas.height, snapshot.height - sourceY),
        0,
        0,
        canvas.width,
        canvas.height
      );
      context.globalCompositeOperation = 'destination-out';
      context.beginPath();
      context.arc(
        origin.x * pixelRatio,
        origin.y * pixelRatio,
        Math.hypot(canvas.width, canvas.height) * progress,
        0,
        Math.PI * 2
      );
      context.fill();
      context.globalCompositeOperation = 'source-over';
    },
    destroy() {}
  };
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function animate(renderer, duration) {
  return new Promise((resolve) => {
    const startedAt = performance.now();

    function frame(now) {
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / duration);
      renderer.draw(progress, elapsed / 1000);

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        resolve();
      }
    }

    requestAnimationFrame(frame);
  });
}

export async function transitionInk({ duration, origin, texture, forceFallback, onThemeChange }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onThemeChange();
    return;
  }

  const page = document.querySelector('.site-shell');
  if (!page) throw new Error('The Ink Bleed page root is missing.');

  const scrollY = window.scrollY;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  let snapshot;

  try {
    snapshot = await html2canvas(page, {
      backgroundColor: getComputedStyle(page).backgroundColor,
      logging: false,
      scale: pixelRatio,
      useCORS: true,
      windowWidth: window.innerWidth,
      windowHeight: Math.max(window.innerHeight, page.scrollHeight),
      scrollX: 0,
      scrollY: 0
    });
  } catch (error) {
    console.error('Could not capture the page for the ink transition; changing theme without the canvas reveal.', error);
    onThemeChange();
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'ink-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.html2canvasIgnore = '';
  canvas.width = Math.round(window.innerWidth * pixelRatio);
  canvas.height = Math.round(window.innerHeight * pixelRatio);
  canvas.dataset.inkRenderer = 'webgl2';

  let renderer;
  try {
    renderer = forceFallback
      ? null
      : createWebGLRenderer(canvas, snapshot, scrollY, origin, texture, pixelRatio);
  } catch (error) {
    console.warn('WebGL2 ink rendering failed; using the 2D canvas fallback.', error);
    canvas.remove();
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.className = 'ink-canvas';
    fallbackCanvas.setAttribute('aria-hidden', 'true');
    fallbackCanvas.width = Math.round(window.innerWidth * pixelRatio);
    fallbackCanvas.height = Math.round(window.innerHeight * pixelRatio);
    fallbackCanvas.dataset.inkRenderer = 'canvas2d';
    renderer = createCanvasRenderer(fallbackCanvas, snapshot, scrollY, origin, pixelRatio);
    fallbackCanvas.dataset.html2canvasIgnore = '';
    document.body.append(fallbackCanvas);
    renderer.draw(0);
    await nextFrame();
    onThemeChange();
    await animate(renderer, duration);
    renderer.destroy();
    fallbackCanvas.remove();
    return;
  }

  if (!renderer) {
    canvas.dataset.inkRenderer = 'canvas2d';
    renderer = createCanvasRenderer(canvas, snapshot, scrollY, origin, pixelRatio);
  }

  document.body.append(canvas);
  renderer.draw(0, 0);
  await nextFrame();
  onThemeChange();
  await animate(renderer, duration);
  renderer.destroy();
  canvas.remove();
}
