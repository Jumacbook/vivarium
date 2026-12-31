// Draws the grains as gel. The same two passes and the same shaders as render_gl.c in the Omarchy version: the grains
// add up in five textures, then one triangle reads them as the surface of a gel.

const FIELDS = 5
const FLOATS = 10                                   // per grain: see pack in main.blood
const WALLS = FIELDS, COLOR_MAP = 6, LEVEL_MAP = 7  // texture units, after the fields
const FILES = ['view.glsl', 'blob.vert', 'blob.frag', 'full.vert', 'gel.frag']

let sources
export function loadShaders() {
  sources ??= Promise.all(FILES.map(async file => {
    const answer = await fetch(new URL(`shaders/${file}`, import.meta.url))
    if (!answer.ok) throw new Error(`${file}: ${answer.status}`)
    return [file, await answer.text()]
  })).then(Object.fromEntries)
  return sources
}

// What is under the gel: each grain as a bead, in the colour of its species.
const BEAD_VERT = `
layout(location = 0) in vec2 at;
layout(location = 2) in vec4 change;
uniform vec3 skins[14];
out vec2 place; flat out vec3 skin;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float r = change.x < .5 || change.x > 12.5 ? .30 : .46;
  gl_Position = vec4((at - view.margin + corner * r) * view.unit / view.size * 2. - 1., 0., 1.);
  place = corner;
  skin = mix(skins[int(change.y)], skins[int(change.x)], change.z);
}`
const BEAD_FRAG = `
in vec2 place; flat in vec3 skin;
layout(location = 0) out vec4 color;
void main() {
  float d = length(place), soft = fwidth(d);
  float inside = 1. - smoothstep(1. - soft, 1., d);
  vec3 c = skin * (.62 + .38 * smoothstep(.9, .1, length(place - vec2(-.25, .3))));
  color = vec4(c * inside, inside);
}`

export class Painter {
  // On a first visit, the browser may need a second to compile the gel: the page stays free in the meantime.
  static async open(canvas, files, skins) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
    if (!gl) throw new Error('no WebGL 2')
    if (!gl.getExtension('EXT_color_buffer_float') || gl.getParameter(gl.MAX_DRAW_BUFFERS) < FIELDS) throw new Error('no float textures')
    const build = (vertex, define, fragment) => {
      const p = gl.createProgram()
      const parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([kind, source]) => {
        const s = gl.createShader(kind)
        gl.shaderSource(s, `#version 300 es\n${define}\n${files['view.glsl']}\n${source}`)
        gl.compileShader(s)
        gl.attachShader(p, s)
        return s
      })
      gl.linkProgram(p)
      return { p, parts }
    }
    // Started together and checked together, so that the browser can compile them side by side.
    const programs = {
      blobs: build(files['blob.vert'], '', files['blob.frag']),
      liquid: build(files['full.vert'], '', files['gel.frag']),
      bake: build(files['full.vert'], '#define BAKE', files['gel.frag']),
      beads: build(BEAD_VERT, '', BEAD_FRAG),
    }
    const news = gl.getExtension('KHR_parallel_shader_compile')
    const busy = () => Object.values(programs).some(({ p }) => !gl.getProgramParameter(p, news.COMPLETION_STATUS_KHR))
    do await new Promise(done => setTimeout(done, 16)); while (news && !gl.isContextLost() && busy())
    return new Painter(canvas, gl, programs, skins)
  }

  constructor(canvas, gl, programs, skins) {
    this.canvas = canvas
    this.gl = gl
    const units = ['fieldA', 'fieldB', 'slopes', 'grains', 'extras', 'walls', 'colorMap', 'levelMap']
    for (const [name, { p, parts }] of Object.entries(programs)) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`${name}: ${parts.map(s => gl.getShaderInfoLog(s)).join('')}${gl.getProgramInfoLog(p)}`)
      }
      parts.forEach(s => gl.deleteShader(s))
      gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'View'), 0)
      gl.useProgram(p)
      units.forEach((unit, i) => gl.uniform1i(gl.getUniformLocation(p, unit), i))
      this[name] = p
    }
    gl.useProgram(this.beads)
    gl.uniform3fv(gl.getUniformLocation(this.beads, 'skins'), skins.flat())

    this.fields = []
    this.field = gl.createFramebuffer()
    this.triangle = gl.createVertexArray()
    this.quads = gl.createVertexArray()
    this.drops = gl.createBuffer()
    this.block = gl.createBuffer()
    this.view = new Float32Array(24)
    this.version = 0                                // of the walls; 0 while nothing is solid
    this.glass = null
    gl.bindVertexArray(this.quads)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.drops)
    for (const [i, size, start] of [[0, 2, 0], [1, 4, 2], [2, 4, 6]]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, start * 4)
      gl.vertexAttribDivisor(i, 1)
    }
    gl.disable(gl.DITHER)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  }

  texture(format, w, h, filter, wrap) {
    const gl = this.gl, t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + LEVEL_MAP)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    if (format) gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    return t
  }

  bind(unit, t) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
  }

  attach(target, textures) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('incomplete canvas')
  }

  send() {
    const gl = this.gl
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.block)
    gl.bufferData(gl.UNIFORM_BUFFER, this.view, gl.STREAM_DRAW)
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.block)
  }

  // `solid` has one number per cell, from the bottom left.
  setWalls(solid, cols, rows) {
    const gl = this.gl
    this.walls ??= this.texture(0, 0, 0, gl.LINEAR, gl.REPEAT)
    this.bind(WALLS, this.walls)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cols, rows, 0, gl.RED, gl.FLOAT, solid)
    this.cols = cols
    this.rows = rows
    this.version = solid.some(v => v > .1) ? (this.versions = (this.versions ?? 0) + 1) : 0
  }

  // The glass is static at night and in space: one picture of it, until a wall or the view changes.
  prepareGlass(w, h) {
    const gl = this.gl, v = this.view
    if (!this.version || v[6] < 0 || v[6] > 1) return false
    if (this.glass && (this.glass.w !== w || this.glass.h !== h)) {
      gl.deleteTexture(this.glass.color); gl.deleteTexture(this.glass.level); gl.deleteFramebuffer(this.glass.target)
      this.glass = null
    }
    if (!this.glass) {
      const g = { w, h, color: this.texture(gl.RGBA16F, w, h, gl.NEAREST, gl.CLAMP_TO_EDGE), level: this.texture(gl.R32F, w, h, gl.NEAREST, gl.CLAMP_TO_EDGE), target: gl.createFramebuffer() }
      this.attach(g.target, [g.color, g.level])
      this.glass = g
    }
    const key = `${this.version} ${v[0]} ${v[1]} ${v[2]} ${v[3]} ${v[5]} ${v[6]}`
    if (this.glass.key !== key) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.glass.target)
      gl.viewport(0, 0, w, h)
      gl.useProgram(this.bake)
      gl.bindVertexArray(this.triangle)
      this.bind(WALLS, this.walls)
      this.send()
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      this.glass.key = key
    }
    return true
  }

  // `o`: w and h in points, scale, unit, margin, time, scene, mood, dim; `top`: how much of the top edge a bar takes, and
  // `shade` how dark it is behind; `beads`: from which share of the width on the grains show without their gel.
  paint(floats, n, o) {
    const gl = this.gl, w = this.canvas.width, h = this.canvas.height, v = this.view
    v.fill(0)
    v.set([o.w, o.h, o.unit, o.margin, o.time, o.scale, o.scene, o.mood])
    v[10] = o.dim ?? 0
    v[14] = o.w; v[15] = o.h
    v[17] = o.top ?? 0; v[20] = o.shade ?? 0

    // 5 texels per world unit are enough: a blob is about 5 units wide, a grain about 1.
    const fw = Math.ceil(o.w / o.unit * 5), fh = Math.ceil(o.h / o.unit * 5)
    if (!this.fields.length || this.fw !== fw || this.fh !== fh) {
      this.fields.forEach(t => gl.deleteTexture(t))
      this.fields = Array.from({ length: FIELDS }, () => this.texture(gl.RGBA16F, fw, fh, gl.LINEAR, gl.CLAMP_TO_EDGE))
      this.attach(this.field, this.fields)
      this.fw = fw; this.fh = fh
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.field)
    gl.viewport(0, 0, fw, fh)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.send()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.drops)
    gl.bufferData(gl.ARRAY_BUFFER, floats, gl.STREAM_DRAW, 0, n)
    gl.useProgram(this.blobs)
    gl.bindVertexArray(this.quads)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / FLOATS)
    gl.disable(gl.BLEND)

    if (this.version) { v[8] = this.cols; v[9] = this.rows }
    v[11] = this.prepareGlass(w, h) ? 1 : 0
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    this.fields.forEach((t, i) => this.bind(i, t))
    if (this.walls) this.bind(WALLS, this.walls)
    if (this.glass) { this.bind(COLOR_MAP, this.glass.color); this.bind(LEVEL_MAP, this.glass.level) }
    this.send()
    gl.useProgram(this.liquid)
    gl.bindVertexArray(this.triangle)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    const from = Math.round((o.beads ?? 1) * w)
    if (from < w) {
      // The same scenery without anybody, then the beads.
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(from, 0, w - from, h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.field)
      gl.disable(gl.SCISSOR_TEST)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.SCISSOR_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.useProgram(this.beads)
      gl.bindVertexArray(this.quads)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / FLOATS)
      gl.disable(gl.BLEND)
      gl.disable(gl.SCISSOR_TEST)
    }
  }
}
