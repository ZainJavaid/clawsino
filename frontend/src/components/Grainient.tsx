import { useRef, useEffect } from 'react';

interface GrainientProps {
  color1?: string;
  color2?: string;
  color3?: string;
  timeSpeed?: number;
  warpStrength?: number;
  warpFrequency?: number;
  warpSpeed?: number;
  warpAmplitude?: number;
  grainAmount?: number;
  contrast?: number;
  className?: string;
  style?: React.CSSProperties;
}

const VERT = `attribute vec2 a_position;
void main(){gl_Position=vec4(a_position,0,1);}`;

const FRAG = `precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec3 u_c1,u_c2,u_c3;
uniform float u_warpStr,u_warpFreq,u_warpSpd,u_warpAmp;
uniform float u_grain,u_contrast;

float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}

void main(){
  vec2 uv=gl_FragCoord.xy/u_resolution;
  float t=u_time;
  vec2 warp=vec2(
    sin(uv.y*u_warpFreq+t*u_warpSpd)*u_warpStr*0.01,
    cos(uv.x*u_warpFreq+t*u_warpSpd*0.7)*u_warpStr*0.01
  );
  uv+=warp;
  float d1=length(uv-vec2(0.3+sin(t*0.3)*0.1,0.7+cos(t*0.4)*0.1));
  float d2=length(uv-vec2(0.7+cos(t*0.5)*0.1,0.3+sin(t*0.35)*0.1));
  float d3=length(uv-vec2(0.5+sin(t*0.25)*0.15,0.5+cos(t*0.45)*0.15));
  float w1=1.0/(d1*3.0+0.3);
  float w2=1.0/(d2*3.0+0.3);
  float w3=1.0/(d3*3.0+0.3);
  float total=w1+w2+w3;
  vec3 col=(u_c1*w1+u_c2*w2+u_c3*w3)/total;
  col=pow(col,vec3(u_contrast));
  float n=hash(uv*1000.0+t*10.0)*u_grain;
  col+=n-u_grain*0.5;
  gl_FragColor=vec4(col,1);
}`;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.substring(0, 2), 16) / 255,
    parseInt(h.substring(2, 4), 16) / 255,
    parseInt(h.substring(4, 6), 16) / 255,
  ];
}

export default function Grainient({
  color1 = '#cfba91',
  color2 = '#18181c',
  color3 = '#a89668',
  timeSpeed = 0.25,
  warpStrength = 1,
  warpFrequency = 5,
  warpSpeed = 2,
  warpAmplitude = 50,
  grainAmount = 0.08,
  contrast = 1.3,
  className,
  style,
}: GrainientProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) return;

    function createShader(g: WebGLRenderingContext, type: number, src: string) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      return s;
    }

    const vs = createShader(gl, gl.VERTEX_SHADER, VERT);
    const fs = createShader(gl, gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');
    const uC1 = gl.getUniformLocation(prog, 'u_c1');
    const uC2 = gl.getUniformLocation(prog, 'u_c2');
    const uC3 = gl.getUniformLocation(prog, 'u_c3');
    const uWS = gl.getUniformLocation(prog, 'u_warpStr');
    const uWF = gl.getUniformLocation(prog, 'u_warpFreq');
    const uWSp = gl.getUniformLocation(prog, 'u_warpSpd');
    const uWA = gl.getUniformLocation(prog, 'u_warpAmp');
    const uGr = gl.getUniformLocation(prog, 'u_grain');
    const uCon = gl.getUniformLocation(prog, 'u_contrast');

    const c1 = hexToRgb(color1);
    const c2 = hexToRgb(color2);
    const c3 = hexToRgb(color3);

    gl.uniform3f(uC1, c1[0], c1[1], c1[2]);
    gl.uniform3f(uC2, c2[0], c2[1], c2[2]);
    gl.uniform3f(uC3, c3[0], c3[1], c3[2]);
    gl.uniform1f(uWS, warpStrength);
    gl.uniform1f(uWF, warpFrequency);
    gl.uniform1f(uWSp, warpSpeed);
    gl.uniform1f(uWA, warpAmplitude);
    gl.uniform1f(uGr, grainAmount);
    gl.uniform1f(uCon, contrast);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };

    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const loop = () => {
      const t = (performance.now() - start) * 0.001 * timeSpeed;
      gl.uniform1f(uTime, t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [color1, color2, color3, timeSpeed, warpStrength, warpFrequency, warpSpeed, warpAmplitude, grainAmount, contrast]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', ...style }}
    />
  );
}
