// Smoke flow against a running stack in AUTH_MODE=dev: create a project,
// commit an STL, find it in the history, and download it back.
// Usage: node scripts/smoke/flow.mjs http://127.0.0.1:3101

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3101'
const REQUEST_TIMEOUT_MS = 30_000
const HEALTH_TIMEOUT_MS = 60_000
const HEALTH_POLL_MS = 1_000

// A closed unit cube: 8 shared corners, 12 triangles once cleaned.
const CUBE = { vertexCount: 8, faceCount: 12 }
const STL_HEADER_BYTES = 80
const STL_TRIANGLE_BYTES = 50

function cubeTriangles() {
  // prettier-ignore
  const v = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
  ]
  // prettier-ignore
  const faces = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6],
    [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3],
  ]
  return faces.map((f) => f.map((i) => v[i]))
}

function binaryStl(triangles) {
  const buf = Buffer.alloc(STL_HEADER_BYTES + 4 + triangles.length * STL_TRIANGLE_BYTES)
  buf.writeUInt32LE(triangles.length, STL_HEADER_BYTES)
  triangles.forEach((tri, t) => {
    // Normal left as zero; readers recompute it from the winding.
    let offset = STL_HEADER_BYTES + 4 + t * STL_TRIANGLE_BYTES + 12
    for (const point of tri) {
      for (const coord of point) {
        buf.writeFloatLE(coord, offset)
        offset += 4
      }
    }
  })
  return buf
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}

async function request(method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    body,
    headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`${method} ${path} returned ${res.status}: ${await res.text()}`)
  return res
}

async function json(method, path, body) {
  const envelope = await (await request(method, path, body)).json()
  check(envelope.success === true, `${method} ${path} did not succeed`)
  return envelope.data
}

async function waitForHealth() {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2_000) })
      if (res.ok) return
    } catch {
      // Not listening yet; retry until the deadline.
    }
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS))
  }
  throw new Error(`backend not healthy after ${HEALTH_TIMEOUT_MS / 1000}s`)
}

async function main() {
  await waitForHealth()
  console.log('health ok')

  const project = await json('POST', '/api/projects', JSON.stringify({ name: 'Smoke test' }))
  console.log(`project ${project.id}`)

  const message = 'Smoke test commit'
  const form = new FormData()
  form.append('project_id', project.id)
  form.append('message', message)
  form.append('file', new Blob([binaryStl(cubeTriangles())]), 'cube.stl')
  const commit = await json('POST', '/api/commits', form)
  check(
    commit.vertex_count === CUBE.vertexCount && commit.face_count === CUBE.faceCount,
    `commit counts ${commit.vertex_count}/${commit.face_count}, expected ${CUBE.vertexCount}/${CUBE.faceCount}`,
  )
  console.log(`commit ${commit.id}: ${commit.vertex_count} vertices, ${commit.face_count} faces`)

  const history = await json('GET', `/api/commits?project_id=${project.id}`)
  const listed = history.find((c) => c.id === commit.id)
  check(listed, 'commit missing from the history list')
  check(listed.message === message, `history message "${listed.message}", expected "${message}"`)
  console.log('history ok')

  const file = Buffer.from(
    await (await request('GET', `/api/commits/${commit.id}/file`)).arrayBuffer(),
  )
  const storedFaces = file.readUInt32LE(STL_HEADER_BYTES)
  check(
    storedFaces === commit.face_count,
    `stored STL has ${storedFaces} faces, expected ${commit.face_count}`,
  )
  check(
    file.length === STL_HEADER_BYTES + 4 + storedFaces * STL_TRIANGLE_BYTES,
    `stored STL is ${file.length} bytes, which doesn't match ${storedFaces} faces`,
  )
  console.log('file ok')
}

main().catch((err) => {
  console.error(`smoke test failed: ${err.message}`)
  process.exit(1)
})
