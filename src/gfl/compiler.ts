import { focalLengthGLSL } from './camera';
import type { ASTNode } from './types';
import { resolveParam, validateAST } from './schema';
import { OPS, type Expr } from './expr';
import { activeNode, splitScene } from './budget';
import { DEFAULT_MATERIAL, PALETTE, colorToPaletteIndex } from './palette';

/** A GLSL float expression. Literals get five decimals when that is exact, full precision otherwise. */
function num(value: Expr): string {
    if (typeof value !== 'number') return value.op === 'time' ? 'u_time' : OPS[value.op].glsl(value.args.map(num));
    if (value < 0) return `(-${num(-value)})`;
    const fixed = value.toFixed(5);
    if (Number(fixed) === value) return fixed;
    const text = String(value);
    return /[.e]/.test(text) ? text : `${text}.0`;
}

function vec3(value: Expr[]): string {
    return `vec3(${value.map(num).join(', ')})`;
}

interface Compiled {
    code: string;
    /** Variable holding the distance. */
    dist: string;
    /** Expression for the material number: a literal, or a variable where materials meet. */
    mat: string;
}

/**
 * Compiles a program to a WebGL 2 fragment shader.
 * `interpreter.ts` is the reference for what the result must look like.
 */
export function compileToGLSL(ast: ASTNode, budget: number = Infinity): string {
    validateAST(ast);
    const { camera, geometry } = splitScene(ast);

    let varCount = 0;
    const fresh = (prefix: string) => `${prefix}${varCount++}`;

    function compileNode(input: ASTNode, p: string, material: number): Compiled {
        const node = activeNode(input, budget);
        const param = (name: string) => resolveParam(node, name);

        /** Compiles the only child in a new coordinate system. */
        const transformed = (setup: (q: string) => string, distScale = ''): Compiled => {
            const q = fresh('p');
            const child = compileNode(node.children[0], q, material);
            if (!distScale) return { ...child, code: setup(q) + child.code };
            const dist = fresh('d');
            return { code: `${setup(q)}${child.code}    float ${dist} = ${child.dist}${distScale};\n`, dist, mat: child.mat };
        };
        const primitive = (call: string): Compiled => {
            const dist = fresh('d');
            return { code: `    float ${dist} = ${call};\n`, dist, mat: num(material) };
        };

        switch (node.type) {
            case 'sphere': {
                const center = node.params.center ? ` - ${vec3(param('center'))}` : '';
                return primitive(`sdSphere(${p}${center}, ${num(param('radius'))})`);
            }
            case 'box':
                return primitive(`sdBox(${p}, ${vec3(param('size'))})`);
            case 'plane':
                return primitive(`sdPlane(${p}, ${vec3(param('normal'))}, ${num(param('offset'))})`);
            case 'translate':
                return transformed((q) => `    vec3 ${q} = ${p} - ${vec3(param('offset'))};\n`);
            case 'scale': {
                const factor = num(param('factor'));
                return transformed((q) => `    vec3 ${q} = ${p} / ${factor};\n`, ` * ${factor}`);
            }
            case 'rotate':
                // Sampling with the inverse rotation turns the shape by +angle.
                return transformed((q) => `    vec3 ${q} = rotateAxis(${p}, ${vec3(param('axis'))}, -(${num(param('angle'))}));\n`);
            case 'repeat': {
                const spacing = num(param('spacing'));
                return transformed((q) => `    vec3 ${q} = ${p};
    {
        vec3 ax = normalize(${vec3(param('axis'))});
        float cellIndex = floor(dot(${q}, ax) / ${spacing} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${num(param('count') - 1)});
        ${q} -= ax * (cellIndex * ${spacing});
    }
`);
            }
            case 'mirror':
                return transformed((q) => `    vec3 ${q} = ${p};
    {
        vec3 ax = normalize(${vec3(param('axis'))});
        float d = dot(${q}, ax);
        if (d < 0.0) ${q} -= 2.0 * d * ax;
    }
`);
            case 'radial-repeat':
                return transformed((q) => `    vec3 ${q} = ${p};
    {
        vec3 ax = normalize(${vec3(param('axis'))});
        vec3 up = abs(ax.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, ax));
        vec3 fwd = cross(ax, right);
        float x = dot(${q}, right);
        float z = dot(${q}, fwd);
        float sector = 6.28318530718 / float(${param('count')});
        float copy = x == 0.0 && z == 0.0 ? 0.0 : floor(atan(x, z) / sector + 0.5);
        ${q} = rotateAxis(${q}, ax, copy * sector);
    }
`);
            case 'material':
                return compileNode(node.children[0], p, colorToPaletteIndex(param('color')));
            case 'union':
            case 'subtract':
            case 'intersect':
            case 'smooth-union': {
                let acc = compileNode(node.children[0], p, material);
                for (const childNode of node.children.slice(1)) {
                    const child = compileNode(childNode, p, material);
                    const dist = fresh('d');
                    const [a, b] = [acc.dist, child.dist];
                    const [combined, takeChild] = {
                        'union': [`opUnion(${a}, ${b})`, `${b} < ${a}`],
                        // opSubtract(d1, d2) removes d1 from d2.
                        'subtract': [`opSubtract(${b}, ${a})`, `-${b} > ${a}`],
                        'intersect': [`opIntersect(${a}, ${b})`, `${b} > ${a}`],
                        'smooth-union': [`opSmoothUnion(${a}, ${b}, ${num(param('k') ?? 1)})`, `${b} < ${a}`],
                    }[node.type];
                    let code = `${acc.code}${child.code}    float ${dist} = ${combined};\n`;
                    let mat = acc.mat;
                    if (child.mat !== acc.mat) {
                        mat = fresh('m');
                        code += `    float ${mat} = ${takeChild} ? ${child.mat} : ${acc.mat};\n`;
                    }
                    acc = { code, dist, mat };
                }
                return acc;
            }
            default:
                throw new Error(`No GLSL for node '${node.type}'`);
        }
    }

    const root = geometry && compileNode(geometry, 'p', DEFAULT_MATERIAL);
    const palette = PALETTE.map(({ rgb }) => `vec3(${rgb.map((c) => `${c}.0`).join(', ')}) / 255.0`);

    return `#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${palette.join(',\n    ')}
);

float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0); }
float sdPlane(vec3 p, vec3 n, float h) { return dot(p, normalize(n)) + h; }

float opUnion(float d1, float d2) { return min(d1,d2); }
float opSubtract(float d1, float d2) { return max(-d1,d2); }
float opIntersect(float d1, float d2) { return max(d1,d2); }
float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp( 0.5 + 0.5*(d2-d1)/k, 0.0, 1.0 );
    return mix( d2, d1, h ) - k*h*(1.0-h);
}

// Rodrigues rotation, right-handed about the axis.
vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
    vec3 k = normalize(axis);
    float c = cos(angle);
    return p * c + cross(k, p) * sin(angle) + k * dot(k, p) * (1.0 - c);
}

// x: signed distance, y: material number (palette index)
vec2 map(vec3 p) {
${root ? `${root.code}    return vec2(${root.dist}, ${root.mat});` : '    return vec2(9999.0, 0.0);'}
}

vec3 calcNormal(vec3 p) {
    vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.0005;
    return normalize(e.xyy*map(p + e.xyy).x +
                     e.yyx*map(p + e.yyx).x +
                     e.yxy*map(p + e.yxy).x +
                     e.xxx*map(p + e.xxx).x);
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

    vec3 ro = ${vec3(resolveParam(camera, 'position'))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${num(resolveParam(camera, 'fov'))};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * ${focalLengthGLSL('fov')});

    float t = 0.0;
    float max_t = 100.0;
    for (int i = 0; i < 100; i++) {
        float d = map(ro + rd * t).x;
        if (d < 0.001) break;
        t += d;
        if (t > max_t) break;
    }

    if (t < max_t) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 lightDir = normalize(vec3(1.0, 2.0, 1.0));
        float diff = max(dot(n, lightDir), 0.0);
        float amb = 0.2;
        vec3 baseColor = PALETTE[int(map(p).y + 0.5)];
        fragColor = vec4(baseColor * (diff + amb), 1.0);
    } else {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    }
}`;
}
