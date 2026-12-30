import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import lettering from '@/lib/lettering.json';
import { asset } from './assets';

export type Kind = 'lenses' | 'parcel' | 'school' | 'college' | 'title';
export type Controls = { drag: number; tilt: number; paused: boolean };

function dispose(object: T.Object3D) {
  const materials = new Set<T.Material>();
  object.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      for (const m of [obj.material].flat()) materials.add(m);
    }
  });
  materials.forEach((m) => {
    for (const value of Object.values(m)) if (value instanceof T.Texture) value.dispose();
    m.dispose();
  });
}

function headline() {
  const svg = new SVGLoader().parse(
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="' + lettering.path + '"/></svg>',
  );
  const shapes = svg.paths.flatMap((path) => path.toShapes());
  const geometry = new T.ExtrudeGeometry(shapes, {
    depth: 146,
    bevelSegments: 3,
    bevelSize: 8,
    bevelThickness: 8,
    curveSegments: 16,
  });
  geometry.center();
  geometry.scale(1 / lettering.box[2], -1 / lettering.box[3], 1 / lettering.box[3]);
  const face = new T.ShaderMaterial({
    vertexShader:
      'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;
    void main(){
      float t=clamp(.5+v.y,0.,1.);
      vec3 red=mix(vec3(.13,.041,.028),vec3(.93,.183,.059),smoothstep(.02,.83,t));
      red+=vec3(.07,.126,.076)*smoothstep(.64,1.,t);
      gl_FragColor=vec4(red,1.);
    }`,
    side: T.DoubleSide,
  });
  const bevel = new T.MeshBasicMaterial({ color: 0xc82c10, side: T.DoubleSide });
  return new T.Mesh(geometry, [face, bevel]);
}

const configs = {
  school: [0.39, -0.42, 0, 12.7],
  college: [0.39, 0.42, 0, 12.7],
  lenses: [0.36, -0.51, -0.087, 8.75],
  parcel: [0.36, -0.53, 0.06, 9],
  title: [0, 0, 0, 1.03],
} as const;

export function mountScene(host: HTMLDivElement, kind: Kind, control: Controls) {
  let ended = false,
    frame = 0,
    isVisible = false,
    first = true,
    start = 0;
  const isTitle = kind === 'title';
  const campus = kind === 'school' || kind === 'college';
  const detail = !!host.closest('.project-page');
  const root = new T.Group(),
    scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  camera.position.z = 30;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!ctx && isTitle) return () => {};
  const gl = ctx ? new T.WebGLRenderer({ canvas, context: ctx, alpha: true, antialias: true }) : null;
  let software: ReturnType<typeof import('./cpu-scene').softwareRenderer> | undefined;
  const [rx, ry, rz, span] = configs[kind];
  let env: T.WebGLRenderTarget | undefined;
  let right: T.Object3D | undefined, left: T.Object3D | undefined;
  let mx = 0,
    my = 0,
    x = 0,
    y = 0,
    drag = 0,
    lift = 0,
    slide = 0;
  const parent = host.closest<HTMLElement>('.hero,.story-visual,.campus,.project-tile') || host;
  function size() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    const width = isTitle ? span : Math.max(span, (span * 0.635 * w) / h);
    const height = isTitle ? 1.045 : (width * h) / w;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    if(!gl){ software?.size(w,h); return; }
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, isTitle ? 1.75 : 1.55));
    gl.setSize(w, h, false);
  }
  let lastDraw = 0;
  // A dormant campus keeps one rendered frame while the other campus is visible.
  const campusChange = new MutationObserver(playIfActive);
  if (campus) campusChange.observe(parent, { attributes: true, attributeFilter: ['class'] });
  function playIfActive() {
    if (parent.classList.contains('active')) play();
  }
  function tick(now: number) {
    if (ended || !isVisible || document.hidden || !root.children.length) return;
    if (!first && campus && parent.hasAttribute('inert')) return;
    if (!start) start = now;
    const moving =
      control.paused ||
      Math.abs(mx - x) > 0.01 ||
      Math.abs(my - y) > 0.01 ||
      Math.abs(drag - control.drag) > 0.02;
    if (!first && (gl ? (!moving && now - start > 1500 && now - lastDraw < 31) : (now - lastDraw < (moving ? 30 : 43)))) {
      frame = requestAnimationFrame(tick);
      return;
    }
    lastDraw = now;
    const t = (now - start) / 1000;
    const rect = host.getBoundingClientRect();
    const p = T.MathUtils.clamp((rect.y + rect.height * 0.5) / innerHeight - 0.5, -1, 1);
    const story = parent.closest<HTMLElement>('.case-layout,.journey-layout');
    let through = 0;
    if (story)
      through = T.MathUtils.clamp(
        (-story.getBoundingClientRect().y + 60) / Math.max(1, story.offsetHeight - innerHeight),
        0,
        1,
      );
    const speed = control.paused ? 0.22 : 0.092;
    x += (mx - x) * speed;
    y += (my - y) * speed;
    slide += (through - slide) * 0.085;
    drag += (control.drag - drag) * 0.19;
    lift += (control.tilt - lift) * 0.19;
    if (isTitle) {
      root.rotation.set(0.024 + 0.033 * y + 0.045 * Math.sin(t * 0.57), -0.012 + 0.045 * x, 0.001 * x);
    } else {
      const ease = 1 - Math.pow(1 - Math.min(1, t / 1.3), 3);
      const orbit = detail ? slide * 1.45 : campus ? (slide - 0.5) * 0.63 : p * 0.58;
      root.rotation.set(
        rx + 0.035 * Math.sin(t * 0.86) + y * 0.095 + lift,
        ry + orbit + 0.082 * Math.sin(t * 0.71) + x * 0.19 + drag - (1 - ease) * 0.42,
        rz + Math.sin(t * 0.72) * 0.021,
      );
      root.position.y = Math.sin(t * 1.1) * 0.066;
      if (detail && right && left) {
        right.rotation.y = 1.23 * (1 - ease);
        left.rotation.y = -1.21 * (1 - ease);
      }
    }
    try {
      if(gl)gl.render(scene,camera);
      else software?.draw(scene,camera);
    }catch{ console.warn('3D rendering unavailable',kind); destroy(); return; }
    if (first) {
      host.classList.add('ready');
      first = false;
    }
    frame = requestAnimationFrame(tick);
  }
  const play = () => {
    cancelAnimationFrame(frame);
    if (isVisible && !ended && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    play();
  });
  const resize = new ResizeObserver(size);
  function move(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    const r = parent.getBoundingClientRect();
    mx = ((e.clientX - r.x) / r.width) * 2 - 1;
    my = ((e.clientY - r.y) / r.height) * 2 - 1;
  }
  function reset() {
    mx = 0;
    my = 0;
  }
  function destroy() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(frame);
    campusChange.disconnect();
    visibility.disconnect();
    resize.disconnect();
    parent.removeEventListener('pointermove', move);
    parent.removeEventListener('pointerleave', reset);
    document.removeEventListener('visibilitychange', play);
    canvas.removeEventListener('webglcontextlost', destroy);
    host.classList.remove('ready');
    canvas.remove();
    dispose(scene);
    env?.dispose();
    gl?.dispose();
    gl?.forceContextLoss();
  }
  async function load() {
    if (isTitle) root.add(headline());
    else {
      const { scene: object } = await new GLTFLoader().loadAsync(asset(kind + '.glb'));
      if (ended) {
        dispose(object);
        return;
      }
      root.add(object);
      const center = new T.Box3().setFromObject(object).getCenter(new T.Vector3());
      if (campus) center.set(0, 1.68, 0);
      object.position.sub(center);
      right = object.getObjectByName('Temple_R');
      left = object.getObjectByName('Temple_L');
      if(gl){
        const room = new RoomEnvironment();
        const pmrem = new T.PMREMGenerator(gl);
        env = pmrem.fromScene(room, 0.055);
        room.dispose();
        pmrem.dispose();
        scene.environment = env.texture;
        scene.environmentIntensity = campus ? 0.38 : 0.76;
        const key = new T.DirectionalLight(0xfff3e4, 2.25);
        key.position.set(-4, 7, 5);
        const rim = new T.DirectionalLight(0xff8855, 2.9);
        rim.position.set(4, 3, -4);
        scene.add(key, rim, new T.HemisphereLight(0xfff9ef, 0x766755, 0.84));
        gl.toneMapping = T.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
      } else {
        const {softwareRenderer}=await import('./cpu-scene');
        if(ended)return;
        software=softwareRenderer(canvas);
      }
    }
    scene.add(root);
    host.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', destroy);
    visibility.observe(host);
    resize.observe(host);
    parent.addEventListener('pointermove', move);
    parent.addEventListener('pointerleave', reset);
    document.addEventListener('visibilitychange', play);
    size();
    play();
  }
  void load().catch((e) => {
    console.warn('3D scene unavailable',kind,e instanceof Error ? e.message.slice(0,140) : '');
    destroy();
  });
  return destroy;
}
