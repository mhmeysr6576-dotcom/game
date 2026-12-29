(() => {
  'use strict';

  const TAU = Math.PI * 2;

  function createCube() {
    const positions = [];
    const normals = [];
    const indices = [];
    const faces = [
      { normal: [1, 0, 0], vertices: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]] },
      { normal: [-1, 0, 0], vertices: [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]] },
      { normal: [0, 1, 0], vertices: [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]] },
      { normal: [0, -1, 0], vertices: [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]] },
      { normal: [0, 0, 1], vertices: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
      { normal: [0, 0, -1], vertices: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] }
    ];
    for (const face of faces) {
      const offset = positions.length / 3;
      for (const vertex of face.vertices) {
        positions.push(...vertex);
        normals.push(...face.normal);
      }
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    }
    return { positions, normals, indices };
  }

  function createSphere(segments = 14, rings = 10) {
    const positions = [];
    const normals = [];
    const indices = [];
    for (let y = 0; y <= rings; y += 1) {
      const theta = (y / rings) * Math.PI;
      for (let x = 0; x <= segments; x += 1) {
        const phi = (x / segments) * TAU;
        const nx = Math.sin(theta) * Math.cos(phi);
        const ny = Math.cos(theta);
        const nz = Math.sin(theta) * Math.sin(phi);
        positions.push(nx, ny, nz);
        normals.push(nx, ny, nz);
      }
    }
    for (let y = 0; y < rings; y += 1) {
      for (let x = 0; x < segments; x += 1) {
        const a = y * (segments + 1) + x;
        const b = a + segments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { positions, normals, indices };
  }

  function createCylinder(segments = 16) {
    const positions = [];
    const normals = [];
    const indices = [];
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * TAU;
      const b = ((i + 1) / segments) * TAU;
      const x1 = Math.cos(a);
      const z1 = Math.sin(a);
      const x2 = Math.cos(b);
      const z2 = Math.sin(b);
      let offset = positions.length / 3;
      positions.push(x1, -1, z1, x2, -1, z2, x2, 1, z2, x1, 1, z1);
      normals.push(x1, 0, z1, x2, 0, z2, x2, 0, z2, x1, 0, z1);
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
      offset = positions.length / 3;
      positions.push(0, 1, 0, x1, 1, z1, x2, 1, z2);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      indices.push(offset, offset + 1, offset + 2);
      offset = positions.length / 3;
      positions.push(0, -1, 0, x2, -1, z2, x1, -1, z1);
      normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
      indices.push(offset, offset + 1, offset + 2);
    }
    return { positions, normals, indices };
  }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ];
  }

  function subtract(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function normalize(vector) {
    const length = Math.hypot(...vector) || 1;
    return vector.map((value) => value / length);
  }

  function lookAt(eye, center, up) {
    const z = normalize(subtract(eye, center));
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return [
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ];
  }

  function multiply(a, b) {
    const result = new Array(16).fill(0);
    for (let column = 0; column < 4; column += 1) {
      for (let row = 0; row < 4; row += 1) {
        result[column * 4 + row] =
          a[row] * b[column * 4] +
          a[4 + row] * b[column * 4 + 1] +
          a[8 + row] * b[column * 4 + 2] +
          a[12 + row] * b[column * 4 + 3];
      }
    }
    return result;
  }

  function modelMatrix(item) {
    const x = item.x || 0;
    const y = item.y || 0;
    const z = item.z || 0;
    const sx = item.sx ?? 1;
    const sy = item.sy ?? 1;
    const sz = item.sz ?? 1;
    const angle = item.ry || 0;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      c * sx, 0, -s * sx, 0,
      0, sy, 0, 0,
      s * sz, 0, c * sz, 0,
      x, y, z, 1
    ];
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
    }
    return shader;
  }

  function createMesh(gl, data) {
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);
    return { positionBuffer, normalBuffer, indexBuffer, count: data.indices.length };
  }

  class StreetRenderer {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || canvas.getContext('experimental-webgl');
      if (!gl) {
        throw new Error('WebGL unavailable');
      }
      this.canvas = canvas;
      this.gl = gl;
      const vertexSource = `
        attribute vec3 aPosition;
        attribute vec3 aNormal;
        uniform mat4 uModel;
        uniform mat4 uViewProj;
        varying vec3 vNormal;
        varying vec3 vWorld;
        void main() {
          vec4 world = uModel * vec4(aPosition, 1.0);
          vWorld = world.xyz;
          vNormal = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal);
          gl_Position = uViewProj * world;
        }
      `;
      const fragmentSource = `
        precision mediump float;
        varying vec3 vNormal;
        varying vec3 vWorld;
        uniform vec3 uColor;
        uniform float uEmissive;
        void main() {
          vec3 normal = normalize(vNormal);
          float diffuse = max(dot(normal, normalize(vec3(0.45, 0.85, 0.3))), 0.0);
          float light = 0.38 + diffuse * 0.62;
          vec3 color = uColor * light + uColor * uEmissive;
          gl_FragColor = vec4(color, 1.0);
        }
      `;
      const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
      const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
      const program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
      }
      this.program = program;
      this.locations = {
        position: gl.getAttribLocation(program, 'aPosition'),
        normal: gl.getAttribLocation(program, 'aNormal'),
        model: gl.getUniformLocation(program, 'uModel'),
        viewProj: gl.getUniformLocation(program, 'uViewProj'),
        color: gl.getUniformLocation(program, 'uColor'),
        emissive: gl.getUniformLocation(program, 'uEmissive')
      };
      this.meshes = {
        cube: createMesh(gl, createCube()),
        sphere: createMesh(gl, createSphere()),
        cylinder: createMesh(gl, createCylinder())
      };
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.clearColor(0.027, 0.043, 0.094, 1);
      this.resize();
    }

    resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.gl.viewport(0, 0, width, height);
    }

    render(scene) {
      const gl = this.gl;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.program);
      const projection = perspective(Math.PI / 3.2, this.canvas.width / this.canvas.height, 0.1, 120);
      const view = lookAt(scene.eye, scene.center, [0, 1, 0]);
      const viewProj = multiply(projection, view);
      gl.uniformMatrix4fv(this.locations.viewProj, false, viewProj);
      for (const item of scene.items) {
        const mesh = this.meshes[item.mesh] || this.meshes.cube;
        gl.uniformMatrix4fv(this.locations.model, false, modelMatrix(item));
        gl.uniform3fv(this.locations.color, item.color);
        gl.uniform1f(this.locations.emissive, item.emissive || 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.positionBuffer);
        gl.enableVertexAttribArray(this.locations.position);
        gl.vertexAttribPointer(this.locations.position, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normalBuffer);
        gl.enableVertexAttribArray(this.locations.normal);
        gl.vertexAttribPointer(this.locations.normal, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
    }
  }

  window.StreetRenderer = StreetRenderer;
})();
