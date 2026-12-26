// Metres and scene seconds. Shared by the tree, grass, fallen-leaf and
// sun-depth passes so the leading edge of a gust travels along the block.
export const windField = `
float front(vec2 anchor) {
  return dot(anchor,vec2(.072,.051));
}
float strength(float t,float phase) {
  float pulse=sin(t*.44-phase*.554)
       +.349*sin(t*.257-phase*.23+1.418)+.16*sin(t*.113-phase*.111);
  return .026+.974*smoothstep(.025,1.101,pulse);
}
vec2 air(float t,float phase){
  float bearing=.389+.307*sin(t*.494-phase*.267)+.123*sin(t*1.1+phase*.315);
  return vec2(cos(bearing),sin(bearing));
}
`
