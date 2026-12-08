import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

export class Dino3DStage {
  constructor(container, onTap) {
    this.container = container;
    this.onTap = onTap;
    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this.dinoGroup = null;
    this.tailMesh = null;
    this.headGroup = null;
    this.particles = [];
    this.animMode = 'idle'; // 'idle' | 'jump' | 'eat' | 'shake'
    this.animTimer = 0;
    this.targetRotY = 0.45;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastX = 0;

    const w = container.clientWidth || 340;
    const h = container.clientHeight || 240;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.camera.position.set(0, 2.2, 5.4);
    this.camera.lookAt(0, 0.9, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Освещение (тёплое, сказочное)
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8bc34a, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e0, 1.25);
    sun.position.set(4, 7, 5);
    sun.castShadow = true;
    this.scene.add(sun);

    this.buildIsland();
    this.bindInput();
    this.resizeHandler = () => this.onResize();
    window.addEventListener('resize', this.resizeHandler);
    this.animate();
  }

  buildIsland() {
    const island = new THREE.Group();

    // Зелёный холм-островок
    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 1.9, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.85 })
    );
    grass.position.y = -0.22;
    grass.receiveShadow = true;
    island.add(grass);

    const earth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.35, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.95 })
    );
    earth.position.y = -0.66;
    island.add(earth);

    // Пальма сзади
    const palm = new THREE.Group();
    palm.position.set(-1.55, 0, -1.0);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.14, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x795548, roughness: 0.9 })
    );
    trunk.position.y = 0.8;
    trunk.rotation.z = 0.14;
    palm.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.7 });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.0, 5), leafMat);
      leaf.position.set(-0.1, 1.6, 0);
      leaf.rotation.z = Math.PI / 2.2;
      leaf.rotation.y = (i * Math.PI * 2) / 5;
      palm.add(leaf);
    }
    island.add(palm);

    // Пара камушков
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.9 });
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), rockMat);
    r1.position.set(1.45, 0.1, -0.7);
    island.add(r1);

    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), rockMat);
    r2.position.set(1.7, 0.06, -0.45);
    island.add(r2);

    this.scene.add(island);
  }

  setDino(dino) {
    if (this.dinoGroup) {
      this.scene.remove(this.dinoGroup);
    }

    const g = new THREE.Group();
    const mainMat = new THREE.MeshStandardMaterial({ color: dino.color, roughness: 0.55 });
    const accentMat = new THREE.MeshStandardMaterial({ color: dino.accent, roughness: 0.5 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: dino.belly, roughness: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2 });

    const headGroup = new THREE.Group();
    let tailMesh = null;

    const addEyes = (parent, x, y, z) => {
      for (const s of [-1, 1]) {
        const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), whiteMat);
        eyeW.position.set(x, y, s * z);
        parent.add(eyeW);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), blackMat);
        pupil.position.set(x + 0.06, y, s * (z + 0.03));
        parent.add(pupil);
      }
    };

    const t = dino.bodyType;

    if (t === 'trex' || t === 'raptor') {
      const scale = t === 'raptor' ? 0.85 : 1.0;
      // Тело
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.78), mainMat);
      body.position.set(0, 1.05, 0);
      body.rotation.z = 0.22;
      g.add(body);

      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 0.8), bellyMat);
      belly.position.set(0.12, 0.92, 0);
      belly.rotation.z = 0.22;
      g.add(belly);

      // 2 мощные ноги
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, 0.26), mainMat);
        leg.position.set(-0.08, 0.38, s * 0.28);
        g.add(leg);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.28), accentMat);
        foot.position.set(0.02, 0.07, s * 0.28);
        g.add(foot);
      }

      // Маленькие передние лапки
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.12), accentMat);
        arm.position.set(0.55, 1.05, s * 0.36);
        arm.rotation.z = -0.4;
        g.add(arm);
      }

      // Хвост
      tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 6), mainMat);
      tailMesh.rotation.z = Math.PI / 2.1;
      tailMesh.position.set(-1.0, 0.88, 0);
      g.add(tailMesh);

      // Голова
      headGroup.position.set(0.62, 1.62, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.62), mainMat);
      headGroup.add(head);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.54), bellyMat);
      jaw.position.set(0.05, -0.32, 0);
      headGroup.add(jaw);
      addEyes(headGroup, 0.12, 0.12, 0.28);

      // Зубки
      for (let i = 0; i < 3; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), whiteMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(0.15 + i * 0.12, -0.24, 0.24);
        headGroup.add(tooth);
      }

      // Перья на голове раптора
      if (t === 'raptor') {
        for (let i = 0; i < 3; i++) {
          const feather = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 5), accentMat);
          feather.position.set(-0.2 - i * 0.1, 0.34, 0);
          feather.rotation.z = 0.65;
          headGroup.add(feather);
        }
      }

      g.add(headGroup);
      g.scale.setScalar(scale);
    } else if (t === 'brachio') {
      // Длинношеий Брахиозавр
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 0.82), mainMat);
      body.position.set(-0.1, 0.95, 0);
      body.rotation.z = 0.15;
      g.add(body);

      // 4 ноги (передние длиннее)
      for (const s of [-1, 1]) {
        const fLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.24), mainMat);
        fLeg.position.set(0.35, 0.48, s * 0.3);
        g.add(fLeg);
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.24), mainMat);
        bLeg.position.set(-0.55, 0.39, s * 0.3);
        g.add(bLeg);
      }

      // Длинная шея
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.55, 10), mainMat);
      neck.position.set(0.62, 1.78, 0);
      neck.rotation.z = -0.22;
      g.add(neck);

      // Голова высоко наверху
      headGroup.position.set(0.88, 2.52, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.42), mainMat);
      headGroup.add(head);
      addEyes(headGroup, 0.08, 0.06, 0.19);
      g.add(headGroup);

      // Хвост
      tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.2, 6), mainMat);
      tailMesh.rotation.z = Math.PI / 1.85;
      tailMesh.position.set(-1.2, 0.75, 0);
      g.add(tailMesh);
      g.scale.setScalar(0.88);
    } else {
      // Четвероногие: triceratops, stego, ankylo
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.9), mainMat);
      body.position.set(0, 0.82, 0);
      g.add(body);

      for (const s of [-1, 1]) {
        for (const x of [-0.48, 0.48]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.26), mainMat);
          leg.position.set(x, 0.28, s * 0.32);
          g.add(leg);
        }
      }

      tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 6), mainMat);
      tailMesh.rotation.z = Math.PI / 2;
      tailMesh.position.set(-1.15, 0.72, 0);
      g.add(tailMesh);

      headGroup.position.set(0.95, 0.95, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.54), mainMat);
      headGroup.add(head);
      addEyes(headGroup, 0.08, 0.08, 0.25);

      if (t === 'triceratops') {
        // Костяной воротник
        const frill = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 0.14, 12), accentMat);
        frill.rotation.z = Math.PI / 2.2;
        frill.position.set(-0.26, 0.16, 0);
        headGroup.add(frill);
        // 3 рога
        for (const z of [-0.18, 0.18]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), whiteMat);
          horn.rotation.z = -Math.PI / 2.4;
          horn.position.set(0.32, 0.2, z);
          headGroup.add(horn);
        }
        const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 6), whiteMat);
        noseHorn.rotation.z = -Math.PI / 3;
        noseHorn.position.set(0.34, 0.05, 0);
        headGroup.add(noseHorn);
      } else if (t === 'stego') {
        // Пластины на спине
        for (let i = 0; i < 4; i++) {
          for (const z of [-0.16, 0.16]) {
            const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), accentMat);
            plate.scale.set(0.8, 1.25, 0.25);
            plate.position.set(-0.5 + i * 0.34, 1.32, z);
            g.add(plate);
          }
        }
      } else if (t === 'ankylo') {
        // Броня-панцирь + булава на хвосте
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), accentMat);
        shell.scale.set(1.1, 0.65, 0.8);
        shell.position.set(0, 0.95, 0);
        g.add(shell);

        const club = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), accentMat);
        club.position.set(-1.68, 0.72, 0);
        g.add(club);
      }

      g.add(headGroup);
    }

    g.rotation.y = this.targetRotY;
    this.dinoGroup = g;
    this.headGroup = headGroup;
    this.tailMesh = tailMesh;
    this.scene.add(g);
  }

  celebrate() {
    this.animMode = 'jump';
    this.animTimer = 0.9;
    this.spawnStars();
  }

  eat() {
    this.animMode = 'eat';
    this.animTimer = 0.75;
    this.spawnStars();
  }

  shake() {
    this.animMode = 'shake';
    this.animTimer = 0.45;
  }

  spawnStars() {
    const colors = [0xffeb3b, 0xff9800, 0x4caf50, 0x03a9f4, 0xe91e63];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
      );
      m.position.set((Math.random() - 0.5) * 0.8, 1.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8);
      m.userData = {
        vx: (Math.random() - 0.5) * 3.2,
        vy: 2.2 + Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 3.2,
        life: 0.9
      };
      this.scene.add(m);
      this.particles.push(m);
    }
  }

  bindInput() {
    const el = this.renderer.domElement;
    const onDown = (x) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastX = x;
    };
    const onMove = (x) => {
      if (!this.isDragging) return;
      const dx = x - this.lastX;
      if (Math.abs(dx) > 3) this.dragMoved = true;
      this.targetRotY += dx * 0.014;
      this.lastX = x;
    };
    const onUp = () => {
      if (this.isDragging && !this.dragMoved) {
        this.celebrate();
        if (this.onTap) this.onTap();
      }
      this.isDragging = false;
    };

    el.addEventListener('pointerdown', (e) => onDown(e.clientX));
    window.addEventListener('pointermove', (e) => onMove(e.clientX));
    window.addEventListener('pointerup', onUp);
  }

  onResize() {
    const w = this.container.clientWidth || 340;
    const h = this.container.clientHeight || 240;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (this.dinoGroup) {
      // Плавный поворот к углу от пальца + лёгкое автопокачивание
      this.dinoGroup.rotation.y += (this.targetRotY - this.dinoGroup.rotation.y) * 0.14;

      if (this.animTimer > 0) {
        this.animTimer -= dt;
        if (this.animMode === 'jump') {
          const p = 1 - this.animTimer / 0.9;
          this.dinoGroup.position.y = Math.abs(Math.sin(p * Math.PI * 2)) * 0.65;
          this.dinoGroup.rotation.y += dt * 4.5;
        } else if (this.animMode === 'eat') {
          if (this.headGroup) this.headGroup.rotation.z = -Math.abs(Math.sin(t * 18)) * 0.35;
        } else if (this.animMode === 'shake') {
          this.dinoGroup.position.x = Math.sin(t * 40) * 0.12;
        }
        if (this.animTimer <= 0) {
          this.animMode = 'idle';
          this.dinoGroup.position.set(0, 0, 0);
          if (this.headGroup) this.headGroup.rotation.z = 0;
        }
      } else {
        // Живое дыхание и виляние хвостом
        this.dinoGroup.position.y = Math.sin(t * 2.5) * 0.04;
        if (this.tailMesh) this.tailMesh.rotation.y = Math.sin(t * 4) * 0.22;
        if (this.headGroup) this.headGroup.rotation.z = Math.sin(t * 1.8) * 0.05;
      }
    }

    // Частицы-звёздочки
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.userData.life -= dt;
      p.position.x += p.userData.vx * dt;
      p.position.y += p.userData.vy * dt;
      p.position.z += p.userData.vz * dt;
      p.userData.vy -= 6.5 * dt;
      p.rotation.x += dt * 5;
      p.rotation.y += dt * 5;
      if (p.userData.life <= 0) {
        this.scene.remove(p);
        this.particles.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
