using System.Numerics;
using Raylib_cs;

namespace PlanetRts;

/// <summary>
/// Draws the planet surface with a fragment shader: same noise and level rules as Planet.LevelAt,
/// rendered as a 2.5D terraced clay landscape (flat colour zones, crisp edges, south-facing
/// step walls, light from the top left). Crisp at every zoom, nothing baked.
/// </summary>
public sealed class Terrain : IDisposable
{
    private Shader _sh;
    private readonly Dictionary<string, int> _loc = new();
    public Texture2D Minimap;
    public bool Ok { get; private set; }

    private const string Vs = """
        #version 330
        in vec3 vertexPosition;
        in vec2 vertexTexCoord;
        in vec4 vertexColor;
        uniform mat4 mvp;
        out vec2 worldPos;
        void main() {
            worldPos = vertexPosition.xy;
            gl_Position = mvp * vec4(vertexPosition, 1.0);
        }
        """;

    private const string Fs = """
        #version 330
        in vec2 worldPos;
        out vec4 finalColor;
        uniform int uSeed;
        uniform float uScale;
        uniform float uWarp;
        uniform vec2 uOff1;
        uniform vec2 uOff2;
        uniform vec2 uOff3;
        uniform int uLevels;
        uniform vec3 uPal[6];
        uniform vec2 uBase;
        uniform float uBaseR;
        uniform int uBaseL;
        uniform vec3 uCr[4];
        uniform int uCrN;
        uniform float uLavaW;
        uniform vec3 uLava;
        uniform float uTime;
        uniform float uWorld;
        uniform float uLH;
        uint S;

        float hash(int x, int y, uint s) {
            uint h = uint(x) * 0x8da6b343u ^ uint(y) * 0xd8163841u ^ s * 0xcb1ab31fu;
            h ^= h >> 13u; h *= 0x5bd1e995u; h ^= h >> 15u;
            return float(h & 0x00ffffffu) / 16777216.0;
        }
        float vn(vec2 p, uint s) {
            vec2 fl = floor(p); ivec2 i = ivec2(fl); vec2 t = p - fl;
            vec2 u = t * t * (3.0 - 2.0 * t);
            float a = hash(i.x, i.y, s), b = hash(i.x + 1, i.y, s);
            float c = hash(i.x, i.y + 1, s), d = hash(i.x + 1, i.y + 1, s);
            return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
        }
        float fbm(vec2 p, uint s, int oct) {
            float sum = 0.0, amp = 0.5, norm = 0.0, f = 1.0;
            for (int o = 0; o < oct; o++) { sum += amp * vn(p * f, s + uint(o) * 101u); norm += amp; amp *= 0.5; f *= 2.0; }
            return sum / norm;
        }
        int rawLevel(vec2 p) {
            vec2 s = p / uScale;
            vec2 w = vec2(vn(s * 0.7 + uOff1, S + 11u), vn(s * 0.7 + uOff2, S + 23u)) - 0.5;
            float n = fbm(s + w * uWarp * 2.0, S, 4);
            float n2 = clamp((n - 0.30) / 0.40, 0.0, 0.9999);
            return int(n2 * float(uLevels));
        }
        int level(vec2 p, out int kind) {
            kind = 0;
            if (p.x < 0.0 || p.y < 0.0 || p.x > uWorld || p.y > uWorld) return -100;
            int L = rawLevel(p);
            if (distance(p, uBase) < uBaseR) L = uBaseL;
            for (int i = 0; i < uCrN; i++) {
                float d = distance(p, uCr[i].xy) / uCr[i].z;
                if (d < 1.0) { kind = 1; return 0; }
                if (d < 1.22) L = min(L + 1, uLevels - 1);
            }
            return L;
        }
        vec3 top(vec2 q, int h, int kind) {
            vec3 c = kind == 1 ? uPal[0] * 0.70 : uPal[h];
            c *= 0.965 + 0.07 * vn(q / 70.0, S + 7u);           // soft clay mottling
            int k2; if (level(q + vec2(-6.0, -6.0), k2) < h) c *= 1.15;   // lit edge (light top left)
            int k3; if (level(q + vec2(6.0, 0.0), k3) < h) c *= 0.88;     // shaded east edge
            if (kind == 1) {
                // nest crater: darker, slightly warm centre
                c = mix(c, c * vec3(1.1, 0.85, 0.8), 0.4);
            }
            if (uLavaW > 0.0 && kind == 0 && distance(q, uBase) > uBaseR + 80.0) {
                float v = fbm(q / uScale * 1.9 + uOff3, S + 77u, 3);
                float d = abs(v - 0.5);
                if (d < uLavaW) {
                    float pulse = 0.5 + 0.5 * sin(uTime * 2.2 + q.x * 0.011 + q.y * 0.013);
                    float core = 1.0 - d / uLavaW;
                    c = mix(uLava * 1.1, vec3(1.0, 0.93, 0.6), core * core * (0.55 + 0.35 * pulse));
                } else if (d < uLavaW * 1.7) c = mix(c * 0.45, uLava * 0.5, 0.35);
            }
            return c;
        }
        vec3 wall(int h, int L, int kind) {
            if (L < 0) {
                // edge of the planet chunk: deep rock falling into space
                float t = clamp(float(-L) / 3.0, 0.0, 1.0);
                return mix(uPal[0] * 0.42, uPal[0] * 0.16, t);
            }
            vec3 c = kind == 1 ? uPal[0] * 0.7 : uPal[h];
            float f = 0.70 - 0.08 * float(h - 1 - L);
            return c * max(f, 0.3);
        }
        vec3 space(vec2 p) {
            vec3 c = vec3(0.022, 0.026, 0.055);
            vec2 g = floor(p / 7.0);
            float s = hash(int(g.x), int(g.y), 991u);
            if (s > 0.9965) c += vec3(0.75) * (s - 0.9965) / 0.0035;
            return c;
        }
        void main() {
            S = uint(uSeed);
            vec2 p = worldPos;
            vec3 col = vec3(0.0);
            bool hit = false;
            for (int L = uLevels - 1; L >= -3; L--) {
                vec2 q = p + vec2(0.0, float(L) * uLH);
                int kind; int h = level(q, kind);
                if (h >= L) {
                    col = (h == L) ? top(q, h, kind) : wall(h, L, kind);
                    hit = true; break;
                }
            }
            if (!hit) col = space(p);
            finalColor = vec4(col, 1.0);
        }
        """;

    public Terrain()
    {
        _sh = Raylib.LoadShaderFromMemory(Vs, Fs);
        Ok = Raylib.IsShaderValid(_sh);
        foreach (var n in new[] { "uSeed", "uScale", "uWarp", "uOff1", "uOff2", "uOff3", "uLevels", "uPal", "uBase", "uBaseR", "uBaseL", "uCr", "uCrN", "uLavaW", "uLava", "uTime", "uWorld", "uLH" })
            _loc[n] = Raylib.GetShaderLocation(_sh, n);
    }

    private static Vector3 V3(Color c) => new(c.R / 255f, c.G / 255f, c.B / 255f);

    public void SetPlanet(Planet p)
    {
        if (Minimap.Id != 0) Raylib.UnloadTexture(Minimap);
        Minimap = BuildMinimap(p, 200);
        if (!Ok) return;
        SetI("uSeed", p.Seed);
        SetF("uScale", p.Scale);
        SetF("uWarp", p.Warp);
        SetV2("uOff1", p.Off1); SetV2("uOff2", p.Off2); SetV2("uOff3", p.Off3);
        SetI("uLevels", p.Levels);
        var pal = new Vector3[6];
        for (int i = 0; i < 6; i++) pal[i] = V3(p.Palette[Math.Min(i, p.Palette.Length - 1)]);
        Raylib.SetShaderValueV(_sh, _loc["uPal"], pal, ShaderUniformDataType.Vec3, 6);
        SetV2("uBase", p.Base);
        SetF("uBaseR", p.BaseRadius);
        SetI("uBaseL", p.BaseLevel);
        var cr = new Vector3[4];
        for (int i = 0; i < Math.Min(4, p.Craters.Count); i++) cr[i] = p.Craters[i];
        Raylib.SetShaderValueV(_sh, _loc["uCr"], cr, ShaderUniformDataType.Vec3, 4);
        SetI("uCrN", Math.Min(4, p.Craters.Count));
        SetF("uLavaW", p.LavaWidth);
        Raylib.SetShaderValue(_sh, _loc["uLava"], V3(p.Lava), ShaderUniformDataType.Vec3);
        SetF("uWorld", Planet.WorldSize);
        SetF("uLH", Planet.LevelHeight);
    }

    /// <summary>Draws the visible world rectangle (call inside BeginMode2D).</summary>
    public void Draw(Rectangle visibleWorld, float time)
    {
        if (!Ok) { Raylib.DrawRectangleRec(visibleWorld, new Color(40, 40, 50, 255)); return; }
        SetF("uTime", time);
        Raylib.BeginShaderMode(_sh);
        Raylib.DrawRectangleRec(visibleWorld, Color.White);
        Raylib.EndShaderMode();
    }

    private static Texture2D BuildMinimap(Planet p, int size)
    {
        var img = Raylib.GenImageColor(size, size, Color.Black);
        float step = Planet.WorldSize / size;
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                var w = new Vector2((x + 0.5f) * step, (y + 0.5f) * step);
                int L = p.LevelAt(w, out int kind);
                Color c = kind == 1 ? Planet.Shade(p.Palette[0], 0.55f) : p.Palette[Math.Clamp(L, 0, p.Levels - 1)];
                if (kind == 0 && p.LevelAt(w + new Vector2(-step, -step)) < L) c = Planet.Shade(c, 1.12f);
                if (p.LavaAt(w)) c = p.Lava;
                Raylib.ImageDrawPixel(ref img, x, y, c);
            }
        var tex = Raylib.LoadTextureFromImage(img);
        Raylib.UnloadImage(img);
        Raylib.SetTextureFilter(tex, TextureFilter.Bilinear);
        return tex;
    }

    private void SetF(string n, float v) => Raylib.SetShaderValue(_sh, _loc[n], v, ShaderUniformDataType.Float);
    private void SetI(string n, int v) => Raylib.SetShaderValue(_sh, _loc[n], v, ShaderUniformDataType.Int);
    private void SetV2(string n, Vector2 v) => Raylib.SetShaderValue(_sh, _loc[n], v, ShaderUniformDataType.Vec2);

    public void Dispose()
    {
        Raylib.UnloadShader(_sh);
        if (Minimap.Id != 0) Raylib.UnloadTexture(Minimap);
    }
}
