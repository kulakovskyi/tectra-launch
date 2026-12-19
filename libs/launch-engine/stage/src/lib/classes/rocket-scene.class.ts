import {
  MeshPhysicalMaterial,
  AdditiveBlending,
  BackSide,
  Color,
  HemisphereLight,
  MeshBasicMaterial,
  SphereGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  IUniform,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { REVEAL_STEPS, SMOKE, STAGING, clamp, damp, easeInOut, hash, launchPose, mix, smoothstep } from '@launch-engine/story';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PLUME_FRAGMENT, PLUME_VERTEX, SMOKE_FRAGMENT, SMOKE_VERTEX } from '../data/rocket-glsl.data';
import { LAUNCHER_MODEL, ROCKET_MODEL } from '../data/rocket.data';
import { bakeMeshes, buildRevealGroup, createRevealUniforms, splitByHeight } from '../functions/rocket-model.function';
import { RevealUniforms } from '../types/rocket.interface';
import { RocketFrame } from '../types/rocket-frame.interface';

const DEG = Math.PI / 180;
const VIEW_YAW = Math.PI - 0.62;

/** The launch: the pad and tower, the Saturn V in line art that floods with colour, ignition, roll, staging and orbit. */
export class RocketScene {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  ready = false;
  private readonly rocketPivot = new Group();
  private readonly towerPivot = new Group();
  private readonly towerSpace = new Group();
  private readonly rocketView = new Group();
  private readonly towerView = new Group();
  private readonly rocketModel = new Group();
  private readonly stages: Group[] = [new Group(), new Group(), new Group()];
  private readonly launcher = new Group();
  private readonly plumes: Mesh<CylinderGeometry, ShaderMaterial>[] = [];
  private readonly parts: RevealUniforms[] = [];
  private readonly launcherUniforms: RevealUniforms;
  private readonly xray: IUniform<Vector4> = { value: new Vector4(0, 0, 0, 0) };
  private readonly xrayOn: IUniform<number> = { value: 0 };
  private readonly fronts = [0, 0, 0];
  private readonly glow = new PointLight(0xffa24a, 0, 0, 1.4);
  private readonly sunDirection = new Vector3(-2700, 1300, 1500);
  private smoke!: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private hubble = new Group();
  private engineModel = new Group();
  private astronautModel = new Group();
  private readonly environments = new Map<WebGLRenderer, Texture>();
  private readonly spaceEnvironments = new Map<WebGLRenderer, Texture>();
  private darkness = 0;
  private readonly key = new DirectionalLight(0xffffff, 2.6);
  private readonly ambient = new HemisphereLight(0xffffff, 0x7d828c, 1.1);
  private readonly rim = new DirectionalLight(0xbcd0ff, 1.1);
  private readonly earthshine = new DirectionalLight(0x4f7db9, 0);
  private readonly trail = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial());
  private readonly engineGlow = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial());
  private readonly center = (ROCKET_MODEL.baseY + ROCKET_MODEL.topY) / 2;
  private readonly height = ROCKET_MODEL.topY - ROCKET_MODEL.baseY;
  private throttle = 0;
  private towerRect: DOMRect | null = null;

  constructor() {
    const cuts = ROCKET_MODEL.stageTops;
    const ranges: [number, number][] = [
      [ROCKET_MODEL.baseY, cuts[0]],
      [cuts[0], cuts[1]],
      [cuts[1], ROCKET_MODEL.topY],
    ];
    for (const [min, max] of ranges) {
      const part = createRevealUniforms(min, max, this.xray, this.xrayOn);
      part.uTint.value = 1;
      this.parts.push(part);
    }
    this.launcherUniforms = createRevealUniforms(0, ROCKET_MODEL.topY * LAUNCHER_MODEL.heightToRocket, this.xray, this.xrayOn);
    this.launcherUniforms.uTint.value = 2;
    this.scene.add(this.towerPivot, this.rocketPivot);
    this.towerPivot.add(this.towerSpace);
    this.towerSpace.add(this.towerView);
    this.towerView.add(this.launcher);
    this.rocketPivot.add(this.rocketView);
    this.rocketView.add(this.rocketModel);
    for (const stage of this.stages) this.rocketModel.add(stage);
    this.scene.add(this.ambient);
    this.scene.add(this.key);
    this.key.position.set(-0.7, 1, 0.8);
    this.scene.add(this.rim, this.earthshine, this.key.target);
    this.rim.position.set(1, 0.3, -0.7);
    this.earthshine.position.set(0.6, 1, 0.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.6;
    this.key.shadow.radius = 3;
    this.rocketModel.add(this.glow);
    this.createEngineGlow();
    this.createPlumes();
    this.createSmoke();
  }

  get engines(): Group {
    return this.engineModel;
  }

  get satellite(): Group {
    return this.hubble;
  }

  get astronaut(): Group {
    return this.astronautModel;
  }

  /** Points the scene at the environment map made for `renderer`; each WebGL context needs its own. */
  useRenderer(renderer: WebGLRenderer): Texture {
    let environment = this.environments.get(renderer);
    let space = this.spaceEnvironments.get(renderer);
    if (!environment || !space) {
      const pmrem = new PMREMGenerator(renderer);
      environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      space = pmrem.fromScene(createSpaceEnvironment(), 0.02).texture;
      pmrem.dispose();
      this.environments.set(renderer, environment);
      this.spaceEnvironments.set(renderer, space);
    }
    this.scene.environment = this.darkness > 0.5 ? space : environment;
    return environment;
  }

  /** The dark space environment made for `renderer`, for scenes outside this one. */
  spaceEnvironment(renderer: WebGLRenderer): Texture | undefined {
    this.useRenderer(renderer);
    return this.spaceEnvironments.get(renderer);
  }

  async load(renderer: WebGLRenderer): Promise<void> {
    this.useRenderer(renderer);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [rocket, launcher, hubble, astronaut] = await Promise.all([
      loader.loadAsync(ROCKET_MODEL.url),
      loader.loadAsync(ROCKET_MODEL.launcherUrl),
      loader.loadAsync(ROCKET_MODEL.hubbleUrl),
      loader.loadAsync(ROCKET_MODEL.astronautUrl),
    ]);
    this.buildRocket(rocket.scene);
    this.buildLauncher(launcher.scene);
    this.buildHubble(hubble.scene);
    this.buildAstronaut(astronaut.scene);
    this.ready = true;
  }

  update(frame: RocketFrame): void {
    if (!this.ready) return;
    const { width, height, screens: s, time, dt, pixelRatio } = frame;
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();

    if (frame.tower) this.towerRect = frame.tower;
    const rect = this.towerRect ?? defaultTowerRect(width, height);
    this.updateReveal(s, dt);
    this.placeLaunch(frame, rect, width, height, s, time);

    const staging = clamp((s - STAGING.from) / (STAGING.to - STAGING.from));
    this.updateStaging(staging, s, time);
    this.updateSmoke(s, time);

    const xray = frame.xray;
    this.xrayOn.value = xray ? 1 : 0;
    if (xray)
      this.xray.value.set(
        xray.left * pixelRatio,
        (height - xray.bottom) * pixelRatio,
        xray.right * pixelRatio,
        (height - xray.top) * pixelRatio,
      );

    this.updateHubble(frame);
  }

  private updateReveal(s: number, dt: number): void {
    const stepPos = (s - REVEAL_STEPS.start) / REVEAL_STEPS.step;
    for (let k = 0; k < 3; k++) {
      const on = stepPos >= k - REVEAL_STEPS.early;
      const rate = on ? 1 / REVEAL_STEPS.inSeconds : -1 / REVEAL_STEPS.outSeconds;
      this.fronts[k] = clamp(this.fronts[k] + rate * dt);
      const shown = this.fronts[k] > 0 ? 0.12 + 0.88 * easeInOut(this.fronts[k]) : 0;
      this.parts[k].uFront.value = s > 4.6 ? 1 : shown;
    }
    this.launcherUniforms.uFront.value = this.parts[0].uFront.value;
    const paper = s < 4.6 ? 1 : 0;
    for (const part of [...this.parts, this.launcherUniforms]) part.uPaper.value = paper;
  }

  private placeLaunch(frame: RocketFrame, rect: DOMRect, width: number, height: number, s: number, time: number): void {
    const pose = launchPose(s, rect, width, height, time);
    const scale = pose.towerHeight / (this.height * LAUNCHER_MODEL.heightToRocket);
    const space = smoothstep(9.55, 10.25, s);
    const toGL = (x: number, y: number): [number, number] => [x - width / 2, height / 2 - y];

    const [tx, ty] = toGL(pose.originX + pose.offsetX, pose.originY + pose.offsetY);
    const angle = -pose.angle * DEG;
    this.towerPivot.position.set(tx - pose.pan, ty, 0);
    this.towerPivot.rotation.z = angle;
    const [ox, oy] = toGL(pose.originX, pose.originY);
    this.towerSpace.position.set(-ox, -oy, 0);
    const [sx, sy] = toGL(pose.seatX, pose.seatY);
    this.towerView.position.set(sx, sy - this.height * 0.5 * scale, 0);
    this.towerView.scale.setScalar(scale);
    this.towerPivot.visible = pose.pan < width * 2.2 && s < 9.9;

    const spaceScale = mix(1, 0.52, space);
    const fall = frame.fall;
    const [fx, fy] = this.fallPosition(frame, width, height);
    const spaceX = mix(0, -width * 0.08, space);
    const spaceY = mix(0, height * 0.02, space) + Math.sin(time * 0.7) * 3 * space;
    this.rocketPivot.position.set(mix(tx + spaceX, fx, fall), mix(ty + spaceY, fy, fall), 600);
    const flight = mix(angle, -90 * DEG + Math.sin(time * 0.3) * 0.02 * space, smoothstep(0, 1, pose.roll));
    this.rocketPivot.rotation.z = mix(flight, this.orbitHeading(frame.screens, height), smoothstep(0.35, 1, fall));
    const fit = Math.min(1, (width * 0.82) / (this.height * scale));
    const fitted = mix(1, fit, smoothstep(0.3, 1, pose.roll));
    const size = scale * fitted * spaceScale * mix(1, 0.15, fall) * (1 - frame.swallowed);
    const stretch = 1 + 3.2 * Math.pow(smoothstep(16.2, 17, frame.screens), 2);
    this.rocketPivot.scale.set(size / Math.sqrt(stretch), size * stretch, size / Math.sqrt(stretch));
    this.rocketPivot.visible = frame.swallowed < 0.999;

    this.rocketView.rotation.set(0.16 * (1 - pose.roll), VIEW_YAW + pose.roll * 0.35 + this.spin(pose.climb, scale), 0);
    this.towerView.rotation.set(0.16, VIEW_YAW, 0);
    this.rocketModel.position.set(0.01, -this.center, -0.74);
    const launcherScale = (this.height * LAUNCHER_MODEL.heightToRocket) / LAUNCHER_MODEL.height;
    this.launcher.position.set(
      -LAUNCHER_MODEL.rocketOffset.x * launcherScale,
      -LAUNCHER_MODEL.deckHeight * launcherScale,
      -LAUNCHER_MODEL.rocketOffset.z * launcherScale,
    );

    const ignite = pose.ignition;
    const burn = s < STAGING.from ? ignite : 1;
    this.throttle = damp(this.throttle, burn, 8.6, frame.dt);
    this.glow.intensity = this.throttle * (1 - space) * 3.5 + space * 260;
    this.glow.color.setRGB(1 - space * 0.55, 0.64 - space * 0.04, 0.29 + space * 0.71);
    this.updateSpaceLight(space, s);
    this.updateEngineGlow(s, space, time);
  }

  private updateSpaceLight(space: number, s: number): void {
    const dark = Math.max(space, smoothstep(13.2, 14, s));
    this.darkness = dark;
    this.ambient.intensity = mix(0.3, 0.06, dark);
    this.key.intensity = mix(4.6, 4.2, dark);
    this.key.color.setRGB(1, mix(1, 0.97, dark), mix(1, 0.92, dark));
    this.earthshine.intensity = 1.1 * dark * (1 - smoothstep(13.2, 14.2, s));
    this.rim.intensity = mix(1.6, 0.35, dark);
    this.scene.environmentIntensity = mix(0.32, 1.0, dark);
    const focus = this.hubble.visible ? this.hubble : this.rocketPivot;
    this.key.target.position.copy(focus.position);
    this.key.position.copy(focus.position).add(this.sunDirection);
    const size = this.hubble.visible ? 700 : 900;
    const camera = this.key.shadow.camera;
    if (camera.right !== size) {
      camera.left = -size;
      camera.right = size;
      camera.top = size;
      camera.bottom = -size;
      camera.near = 10;
      camera.far = 6000;
      camera.updateProjectionMatrix();
    }
    this.trail.visible = space > 0.02 && this.throttle > 0.05;
    const trail = this.trail.material;
    if (trail.uniforms['uIntensity']) trail.uniforms['uIntensity'].value = space * this.throttle;
  }

  private createEngineGlow(): void {
    this.trail.material = new ShaderMaterial({
      vertexShader: TRAIL_VERTEX,
      fragmentShader: TRAIL_FRAGMENT,
      uniforms: { uIntensity: { value: 0 } },
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: AdditiveBlending,
    });
    this.trail.scale.set(1.9, 9, 1);
    this.trail.position.set(0, ROCKET_MODEL.stageTops[1] - this.center - 4.6, 40);
    this.trail.renderOrder = 19;
    this.rocketPivot.add(this.trail);
    this.engineGlow.material = new ShaderMaterial({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      uniforms: { uColor: { value: new Color(1, 0.7, 0.4) }, uCore: { value: new Color(1, 1, 1) }, uIntensity: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      premultipliedAlpha: true,
      blending: AdditiveBlending,
    });
    this.engineGlow.renderOrder = 20;
    this.engineGlow.frustumCulled = false;
    this.rocketPivot.add(this.engineGlow);
  }

  private updateEngineGlow(s: number, space: number, time: number): void {
    const staging = clamp((s - STAGING.from) / (STAGING.to - STAGING.from));
    const [first, second] = STAGING.separations;
    const nozzle = staging < first ? ROCKET_MODEL.baseY : staging < second ? ROCKET_MODEL.stageTops[0] : ROCKET_MODEL.stageTops[1];
    const vacuum = smoothstep(0, 0.8, staging);
    const gap = Math.abs(staging - first) < 0.03 || Math.abs(staging - second) < 0.03 ? 0.15 : 1;
    const material = this.engineGlow.material;
    material.uniforms['uColor'].value.setRGB(1 - vacuum * 0.6, 0.62 - vacuum * 0.1, 0.32 + vacuum * 0.68);
    material.uniforms['uCore'].value.setRGB(1, 1 - vacuum * 0.04, 1);
    const flicker = 1 + 0.06 * Math.sin(time * 37) + 0.04 * Math.sin(time * 23 + 1);
    material.uniforms['uIntensity'].value = this.throttle * gap * flicker * mix(vacuum > 0.5 ? 0.45 : 0.9, 0.9, this.darkness);
    this.engineGlow.position.set(0, nozzle - this.center - 1.1, 50);
    this.engineGlow.scale.setScalar(mix(4.2, 4.8, vacuum) * (1 - space * 0.2));
  }

  private spin(climb: number, scale: number): number {
    const length = this.height * scale;
    const t = clamp((climb - length * 1.2) / length);
    return (t * t * t - (t * t * t * t) / 2) * 0.5;
  }

  private orbitHeading(screens: number, height: number): number {
    const orbit = clamp((screens - 15.4) / 1.6);
    const start = Math.PI * 0.85;
    const a = orbit * Math.PI * 3.2 + start;
    const radius = mix(height * 0.32, 0, orbit);
    const spin = Math.PI * 3.2;
    const shrink = -height * 0.32;
    const vx = 1.6 * (-Math.sin(a) * radius * spin + Math.cos(a) * shrink);
    const vy = 0.35 * (Math.cos(a) * radius * spin + Math.sin(a) * shrink) - height * 0.18;
    const raw = Math.atan2(vy, vx) - Math.PI / 2;
    const reference = -Math.PI / 2 + (a - start);
    return raw + Math.round((reference - raw) / (Math.PI * 2)) * Math.PI * 2;
  }

  private fallPosition(frame: RocketFrame, width: number, height: number): [number, number] {
    const orbit = clamp((frame.screens - 15.4) / 1.6);
    const radius = mix(height * 0.32, 0, orbit) * (1 - frame.swallowed);
    const angle = orbit * Math.PI * 3.2 + Math.PI * 0.85;
    const holeY = -height * 0.12;
    return [Math.cos(angle) * radius * 1.6, holeY + Math.sin(angle) * radius * 0.35 + height * 0.18 * (1 - orbit)];
  }

  private updateStaging(staging: number, s: number, time: number): void {
    const length = this.height;
    const [first, second] = STAGING.separations;
    const altitude = smoothstep(0, 0.8, staging);
    for (let i = 0; i < 2; i++) {
      const at = i === 0 ? first : second;
      const t = Math.max(0, staging - at);
      const stage = this.stages[i];
      const drop = t * 2.4 + t * t * 7;
      stage.position.set(Math.sin(t * 3 + i) * t * 2.2, -drop * length * 0.5, Math.cos(t * 2) * t * 1.2);
      stage.rotation.set(t * (2.4 + i * 0.6), 0, t * (1.8 - i * 3.0));
      const fade = 1 - smoothstep(0.16, 0.38, t);
      this.parts[i].uFade.value = fade;
      stage.visible = fade > 0.002;
    }
    this.parts[2].uFade.value = 1;
    this.launcherUniforms.uFade.value = 1 - smoothstep(9.3, 9.8, s);

    const burns = [
      [0, first],
      [first + 0.04, second],
      [second + 0.04, 2],
    ];
    for (let i = 0; i < 3; i++) {
      const plume = this.plumes[i];
      const [from, to] = burns[i];
      const on = i === 0 ? (staging < to ? 1 : 0) : staging > from && staging < to ? 1 : 0;
      const throttle = i === 0 ? this.throttle * on : smoothstep(from, from + 0.04, staging) * on;
      const u = plume.material.uniforms;
      u['uTime'].value = time;
      u['uThrottle'].value = throttle * (i === 0 ? 1 : mix(0.38, 0.75, this.darkness));
      u['uAltitude'].value = i === 0 ? altitude * 0.5 : Math.max(altitude, 0.85);
      plume.scale.set(1, 0.8 * (0.25 + 0.75 * throttle), 1);
      plume.visible = throttle > 0.01;
    }
  }

  private updateSmoke(s: number, time: number): void {
    const material = this.smoke.material;
    material.uniforms['uTime'].value = s;
    material.uniforms['uScale'].value = this.towerView.scale.x;
    material.uniforms['uOpacity'].value = 1 - smoothstep(6.1, 6.7, s);
    material.uniforms['uGlowAmount'].value = this.throttle;
    this.smoke.visible = s > SMOKE.from - 0.05 && s < 6.7;
    void time;
  }

  private updateHubble(frame: RocketFrame): void {
    const t = clamp((frame.screens - 10.11) / 1.5);
    const visible = t > 0 && t < 1;
    this.hubble.visible = visible;
    if (!visible) return;
    const { width, height } = frame;
    const e = t;
    this.hubble.position.set(mix(width * 0.7, -width * 0.8, e), mix(-height * 0.36, -height * 0.16, e), 900);
    this.hubble.rotation.set(1.25 + e * 0.12, 0.3 - e * 0.25, 0.85 - e * 0.35);
    this.hubble.scale.setScalar((Math.min(height, width * 0.9) / 500) * 1.9 * 0.62);
  }

  private buildRocket(root: Object3D): void {
    const pieces = bakeMeshes(root);
    const cuts = [ROCKET_MODEL.stageTops[0], ROCKET_MODEL.stageTops[1]];
    const engines: typeof pieces = [];
    const byStage: (typeof pieces)[] = [[], [], []];
    for (const piece of pieces) {
      const split = splitByHeight(piece.geometry, cuts);
      split.forEach((geometry, i) => {
        if (geometry) byStage[i].push({ geometry, material: piece.material });
      });
      const engineParts = splitByHeight(piece.geometry, [ROCKET_MODEL.engineTop]);
      if (engineParts[0]) engines.push({ geometry: engineParts[0], material: piece.material });
    }
    byStage.forEach((list, i) => this.stages[i].add(buildRevealGroup(list, this.parts[i])));
    for (const stage of this.stages)
      stage.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.isMesh && !(mesh.material instanceof ShaderMaterial)) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
    const engineUniforms = createRevealUniforms(-1, 0, this.xray, { value: 0 });
    engineUniforms.uFront.value = 0;
    const engineGroup = buildRevealGroup(engines, engineUniforms);
    engineGroup.position.set(0.01, -0.55, -0.74);
    this.engineModel.add(engineGroup);
  }

  private buildLauncher(root: Object3D): void {
    const scale = (this.height * LAUNCHER_MODEL.heightToRocket) / LAUNCHER_MODEL.height;
    root.scale.setScalar(scale);
    const pieces = bakeMeshes(root);
    for (const piece of pieces) piece.material.side = DoubleSide;
    const group = buildRevealGroup(pieces, this.launcherUniforms);
    group.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh && !(mesh.material instanceof ShaderMaterial)) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    this.launcher.add(group);
    this.smoke.position.set(
      LAUNCHER_MODEL.rocketOffset.x * scale,
      LAUNCHER_MODEL.deckHeight * scale,
      LAUNCHER_MODEL.rocketOffset.z * scale,
    );
  }

  private buildHubble(root: Object3D): void {
    root.traverse((object) => {
      const mesh = object as Mesh<never, MeshStandardMaterial>;
      if (!mesh.isMesh) return;
      mesh.material = createHubbleMaterial(mesh.material.name);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    const holder = new Group();
    holder.add(root);
    holder.scale.setScalar(2.7);
    this.hubble.add(holder);
    this.hubble.visible = false;
    this.scene.add(this.hubble);
  }

  private buildAstronaut(root: Object3D): void {
    root.traverse((object) => {
      const mesh = object as Mesh<never, MeshPhysicalMaterial>;
      if (!mesh.isMesh) return;
      mesh.material.specularColorMap = null;
      mesh.material.specularIntensityMap = null;
      mesh.material.bumpMap = mesh.material.normalMap;
      mesh.material.bumpScale = 0.6;
      mesh.material.normalMap = null;
      mesh.material.envMapIntensity = 0.7;
      mesh.material.roughness = Math.max(mesh.material.roughness, 0.45);
      mesh.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\nfloat visorMask = 1.0 - smoothstep(0.05, 0.11, dot(texture2D(map, vMapUv, 5.0).rgb, vec3(0.299, 0.587, 0.114)));\nvisorMask *= 1.0 - smoothstep(0.08, 0.2, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));',
          )
          .replace(
            '#include <metalnessmap_fragment>',
            '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, visorMask);\nroughnessFactor = mix(roughnessFactor, 0.04, visorMask);',
          );
      };
      mesh.material.customProgramCacheKey = () => 'visor';
    });
    root.position.y = -1.05;
    this.astronautModel.add(root);
  }

  private createPlumes(): void {
    const geometry = new CylinderGeometry(0.62, 1.05, 7, 48, 32, true);
    geometry.translate(0, -3.5, 0);
    const positions: [number, number][] = [
      [ROCKET_MODEL.baseY, 0],
      [ROCKET_MODEL.stageTops[0] + 0.05, 1],
      [ROCKET_MODEL.stageTops[1] + 0.05, 2],
    ];
    for (const [y, i] of positions) {
      const material = new ShaderMaterial({
        vertexShader: PLUME_VERTEX,
        fragmentShader: PLUME_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uThrottle: { value: 0 }, uAltitude: { value: 0 }, uSeed: { value: i * 0.37 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      const plume = new Mesh(geometry, material);
      const width = i === 0 ? 1 : i === 1 ? 0.82 : 0.5;
      plume.position.set(-0.01, y, 0.74);
      plume.scale.set(width, 1, width);
      plume.renderOrder = 5;
      plume.visible = false;
      this.stages[Math.min(i, 2)].add(plume);
      this.plumes.push(plume);
    }
    this.glow.position.set(0, ROCKET_MODEL.baseY - 1.5, 0.74);
  }

  private createSmoke(): void {
    const count = SMOKE.count;
    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    const puffs = new Float32Array(count * 4);
    const lives = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const angle = hash(i * 3.1) * Math.PI * 2;
      const spread = 1.2 + hash(i * 5.7) * 4.2;
      const ground = hash(i * 7.7) < 0.7;
      puffs.set(
        [
          (hash(i * 1.3) - 0.5) * 1.2,
          ground ? hash(i * 2.9) * 0.4 : 0.4 + hash(i * 2.9) * 2.4,
          (hash(i * 4.1) - 0.5) * 1.2,
          1.6 + hash(i * 6.7) * 2.6,
        ],
        i * 4,
      );
      const spawn = mix(SMOKE.from, SMOKE.to, Math.pow(i / count, 1.25));
      const reach = ground ? spread : spread * 0.35;
      lives.set([spawn, 0.55 + hash(i * 8.3) * 0.6, Math.cos(angle) * reach, Math.sin(angle) * reach * 0.6], i * 4);
    }
    geometry.setAttribute('aPuff', new InstancedBufferAttribute(puffs, 4));
    geometry.setAttribute('aLife', new InstancedBufferAttribute(lives, 4));
    geometry.instanceCount = count;
    const material = new ShaderMaterial({
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uOpacity: { value: 1 },
        uGlow: { value: new Color(1, 0.55, 0.22) },
        uGlowAmount: { value: 0 },
      },
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    this.smoke = new Mesh(geometry, material);
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 6;
    this.smoke.position.set(0, LAUNCHER_MODEL.deckHeight, 0);
    this.smoke.scale.setScalar(1);
    this.launcher.add(this.smoke);
  }

  /** A perspective camera that frames an object of `size` units for a small view. */
  static framingCamera(aspect: number, size: number): PerspectiveCamera {
    const camera = new PerspectiveCamera(30, aspect, 0.01, 200);
    const distance = (size * 1.2) / Math.sin(15 * DEG);
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    return camera;
  }

  resize(): void {
    this.towerRect = null;
  }

  dispose(): void {
    for (const environment of [...this.environments.values(), ...this.spaceEnvironments.values()]) environment.dispose();
    this.scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
  }
}

function defaultTowerRect(width: number, height: number): DOMRect {
  const left = Math.max(12, width * 0.006);
  const w = Math.min(width * 0.345, height * 0.56);
  return new DOMRect(left, height * 0.125, w, height * 0.83);
}

function createHubbleMaterial(source: string): MeshStandardMaterial {
  const look: Record<string, [number, number, number, number, number]> = {
    foil: [0.82, 0.83, 0.85, 1, 0.3],
    silver: [0.7, 0.71, 0.73, 1, 0.24],
    solar: [0.16, 0.16, 0.32, 0.7, 0.24],
    handle: [0.85, 0.64, 0.15, 0.2, 0.45],
    gold: [0.9, 0.68, 0.3, 1, 0.3],
    chrome: [0.9, 0.9, 0.92, 1, 0.08],
    dark: [0.08, 0.08, 0.09, 0.5, 0.5],
    white: [0.86, 0.86, 0.85, 0, 0.62],
  };
  const n = source.toLowerCase();
  const name = /solcell|solar|material__20/.test(n)
    ? 'solar'
    : /yellow|handle/.test(n)
      ? 'handle'
      : /gold/.test(n)
        ? 'gold'
        : /chrome|mirror/.test(n)
          ? 'chrome'
          : /foil/.test(n)
            ? 'foil'
            : /silver|hinten/.test(n)
              ? 'silver'
              : /klappe|deckel|neu|sat/.test(n)
                ? 'white'
                : 'dark';
  const [r, g, b, metalness, roughness] = look[name] ?? look['foil'];
  const material = new MeshStandardMaterial({ color: new Color(r, g, b), metalness, roughness, side: DoubleSide });
  const kind = name === 'solar' ? 1 : name === 'foil' || name === 'silver' ? 2 : 0;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\n${HUBBLE_SURFACE}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\nhubbleSurface(normal, diffuseColor.rgb, roughnessFactor, ${kind}.0);`,
      );
  };
  material.customProgramCacheKey = () => `hubble-${kind}`;
  return material;
}

const HUBBLE_SURFACE = /* glsl */ `
float hubbleHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float hubbleNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hubbleHash(i), n100 = hubbleHash(i + vec3(1, 0, 0)), n010 = hubbleHash(i + vec3(0, 1, 0)), n110 = hubbleHash(i + vec3(1, 1, 0));
  float n001 = hubbleHash(i + vec3(0, 0, 1)), n101 = hubbleHash(i + vec3(1, 0, 1)), n011 = hubbleHash(i + vec3(0, 1, 1)), n111 = hubbleHash(i + vec3(1, 1, 1));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y), mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
void hubbleSurface(inout vec3 n, inout vec3 albedo, inout float rough, float kind) {
  if (kind > 1.5) {
    vec3 p = vLocal * 2.4;
    vec3 g = vec3(hubbleNoise(p + 1.3) - 0.5, hubbleNoise(p + 7.1) - 0.5, hubbleNoise(p + 3.7) - 0.5);
    vec3 g2 = vec3(hubbleNoise(p * 3.1) - 0.5, hubbleNoise(p * 3.1 + 5.0) - 0.5, hubbleNoise(p * 3.1 + 9.0) - 0.5);
    n = normalize(n + (g * 0.18 + g2 * 0.12));
    rough = clamp(rough + (hubbleNoise(p * 0.7) - 0.5) * 0.25, 0.12, 0.7);
    albedo *= 0.88 + 0.2 * hubbleNoise(p * 0.5);
  } else if (kind > 0.5) {
    vec2 cell = fract(vLocal.xy * vec2(0.9, 0.9));
    float line = step(0.9, max(cell.x, cell.y));
    albedo = mix(albedo, vec3(0.62, 0.48, 0.2), line);
    rough = mix(rough, 0.5, line);
  }
}
`;

const GLOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 scale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0);
  mv.xy += position.xy * scale.xy;
  gl_Position = projectionMatrix * mv;
}
`;

const GLOW_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uIntensity;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float halo = exp(-r * 4.2) * 0.9 + exp(-r * 12.0) * 1.6;
  float streak = exp(-abs(p.y) * 38.0) * exp(-abs(p.x) * 2.4) * 0.6;
  vec3 color = uColor * halo + uCore * (exp(-r * 22.0) * 1.4 + streak);
  vec3 outc = color * uIntensity * smoothstep(1.0, 0.6, r);
  gl_FragColor = vec4(outc, clamp(max(max(outc.r, outc.g), outc.b), 0.0, 1.0));
}
`;

const TRAIL_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uIntensity;
varying vec2 vUv;
void main() {
  float along = vUv.y;
  float across = abs(vUv.x - 0.5) * 2.0;
  float width = mix(0.18, 1.0, pow(1.0 - along, 1.4));
  float body = exp(-pow(across / width, 2.0) * 3.0) * pow(along, 2.2);
  vec3 color = mix(vec3(0.25, 0.4, 1.0), vec3(0.85, 0.92, 1.0), pow(along, 6.0));
  vec3 outc = color * body * uIntensity * 0.55;
  gl_FragColor = vec4(outc, 0.0);
}
`;

function createSpaceEnvironment(): Scene {
  const scene = new Scene();
  scene.background = new Color(0x000000);
  const earth = new Mesh(new SphereGeometry(6, 32, 16), new MeshBasicMaterial({ color: new Color(0.22, 0.42, 0.85) }));
  earth.position.set(9, 12, -4);
  const haze = new Mesh(new SphereGeometry(7, 32, 16), new MeshBasicMaterial({ color: new Color(0.08, 0.14, 0.3), side: BackSide }));
  haze.position.copy(earth.position);
  const sun = new Mesh(new SphereGeometry(0.9, 16, 8), new MeshBasicMaterial({ color: new Color(30, 28, 24) }));
  sun.position.set(-14, 8, 10);
  scene.add(earth, haze, sun);
  return scene;
}
