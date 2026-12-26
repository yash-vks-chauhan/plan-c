import type { WebGLRenderer } from 'three'

// Dispose the GPU state promptly during fast transitions between 3D views.
// React may reattach effects to a still-connected canvas in development.
// In that case its next renderer must keep using the original context.
export function release(renderer: WebGLRenderer) {
  const canvas = renderer.domElement
  const gl = renderer.getContext()
  renderer.dispose()
  canvas.width = canvas.height = 1
  queueMicrotask(() => {
    if (!canvas.isConnected && !gl.isContextLost()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  })
}
