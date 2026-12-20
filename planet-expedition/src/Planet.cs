using System.Numerics;
using Raylib_cs;

namespace PlanetRts;

/// <summary>Deterministic RNG (mulberry32, same idea as planetkit.js rng()).</summary>
public sealed class Rng
{
    private uint _s;
    public Rng(int seed) => _s = unchecked((uint)seed);
    public float Next()
    {
        unchecked
        {
            _s += 0x6D2B79F5u;
            uint t = _s;
            t = (t ^ (t >> 15)) * (t | 1u);
            t ^= t + (t ^ (t >> 7)) * (t | 61u);
            return ((t ^ (t >> 14)) & 0xFFFFFF) / 16777216f;
        }
    }
    public float Range(float a, float b) => a + (b - a) * Next();
    public int Int(int a, int bExclusive) => a + (int)(Next() * (bExclusive - a));
    public T Pick<T>(IReadOnlyList<T> l) => l[Math.Min(l.Count - 1, (int)(Next() * l.Count))];
}

public static class Noise
{
    // Integer hash. Identical in the GLSL terrain shader, so gameplay and visuals agree.
    public static float Hash(int x, int y, uint seed)
    {
        unchecked
        {
            uint h = (uint)x * 0x8da6b343u ^ (uint)y * 0xd8163841u ^ seed * 0xcb1ab31fu;
            h ^= h >> 13; h *= 0x5bd1e995u; h ^= h >> 15;
            return (h & 0x00ffffffu) / 16777216f;
        }
    }

    public static float Value(Vector2 p, uint seed)
    {
        float fx = MathF.Floor(p.X), fy = MathF.Floor(p.Y);
        int ix = (int)fx, iy = (int)fy;
        float tx = p.X - fx, ty = p.Y - fy;
        float ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
        float a = Hash(ix, iy, seed), b = Hash(ix + 1, iy, seed);
        float c = Hash(ix, iy + 1, seed), d = Hash(ix + 1, iy + 1, seed);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }

    public static float Fbm(Vector2 p, uint seed, int oct)
    {
        float sum = 0, amp = 0.5f, norm = 0, f = 1;
        for (int o = 0; o < oct; o++)
        {
            sum += amp * Value(p * f, seed + (uint)o * 101u);
            norm += amp; amp *= 0.5f; f *= 2f;
        }
        return sum / norm;
    }
}

public enum Rarity { Common, Rare, Epic, Legendary, Mythic }

[Flags]
public enum Feature { None = 0, Lava = 1, RichVeins = 2, Meteors = 4, MoonBeast = 8, Swarm = 16 }

/// <summary>
/// One planet = one level. Everything (colours, terrain, nests, monster colours, features)
/// follows from seed + rarity, like the 3D planets in planetkit.js.
/// </summary>
public sealed class Planet
{
    public const float WorldSize = 4200f;
    public const float LevelHeight = 12f;     // screen lift per terrain level (px at zoom 1)

    public int Seed;
    public Rarity Rarity;
    public string Name = "";
    public Color[] Palette = Array.Empty<Color>();      // ground colours in use
    public Color[] RawPalette = Array.Empty<Color>();   // exact planet colours
    public bool Soft;

    /// <summary>Big flat 2D areas look much louder than the same colours on a small sphere.
    /// Soft caps saturation for the ground (F7 toggles back to the exact planet colours).</summary>
    public void SetSoft(bool soft)
    {
        Soft = soft;
        Palette = RawPalette.Select(c =>
        {
            if (!soft) return c;
            var (h, s, l) = ToHsl(c);
            return Hsl(h, MathF.Min(s, 0.62f), Math.Clamp(l, 0.26f, 0.74f));
        }).ToArray();
    }

    public static (float H, float S, float L) ToHsl(Color c)
    {
        float r = c.R / 255f, g = c.G / 255f, b = c.B / 255f;
        float max = MathF.Max(r, MathF.Max(g, b)), min = MathF.Min(r, MathF.Min(g, b));
        float l = (max + min) / 2, d = max - min;
        if (d < 1e-4f) return (0, 0, l);
        float s = l > 0.5f ? d / (2 - max - min) : d / (max + min);
        return (HueOf(c), s, l);
    }
    public int Levels;
    public float Scale, Warp;
    public Vector2 Off1, Off2, Off3;
    public Vector2 Base;
    public float BaseRadius = 230f;
    public int BaseLevel;
    public readonly List<Vector3> Craters = new();   // x, y, radius
    public Feature Features;
    public float LavaWidth;
    public Color Lava, Accent, MonsterA, MonsterB;
    public int MoonCount;

    public static readonly string[] RarityNames = { "Common", "Rare", "Epic", "Legendary", "Mythic" };
    public static readonly Color[] RarityColors =
    {
        new(184, 192, 204, 255), new(77, 163, 255, 255), new(176, 92, 255, 255), new(255, 176, 46, 255), new(255, 61, 110, 255)
    };
    private static readonly (float Lo, float Hi)[] Sat = { (0.25f, 0.45f), (0.4f, 0.6f), (0.55f, 0.75f), (0.65f, 0.85f), (0.75f, 0.95f) };
    private static readonly int[] FeatureCount = { 0, 1, 2, 3, 4 };

    public uint USeed => unchecked((uint)Seed);

    public static Planet Generate(int seed, Rarity rarity)
    {
        var r = new Rng(seed);
        int tier = (int)rarity;
        var p = new Planet { Seed = seed, Rarity = rarity };
        p.Name = $"{RarityNames[tier]} {Convert.ToString(unchecked((uint)seed) % 2176782336u, 16).ToUpperInvariant()}";

        // Palette: harmonic like randomPalette() in planetkit.js, sorted dark -> light = low -> high ground.
        int nCol = 3 + Math.Min(2, (int)(r.Next() * (2 + tier)));
        float h0 = r.Next();
        string[] schemes = tier < 2 ? new[] { "analog", "analog", "complement" } : new[] { "analog", "complement", "triad", "split" };
        string scheme = r.Pick(schemes);
        float[] offs = scheme switch
        {
            "complement" => new[] { 0f, 0.5f },
            "triad" => new[] { 0f, 1f / 3f, 2f / 3f },
            "split" => new[] { 0f, 0.42f, 0.58f },
            _ => new[] { 0f, 0.06f, -0.06f, 0.12f }
        };
        var cols = new List<(float L, Color C)>();
        for (int i = 0; i < nCol; i++)
        {
            float h = h0 + offs[i % offs.Length] + (r.Next() - 0.5f) * 0.04f;
            float s = Sat[tier].Lo + (Sat[tier].Hi - Sat[tier].Lo) * r.Next();
            float l = 0.30f + 0.46f * ((i * 0.37f + r.Next() * 0.4f) % 1f);
            cols.Add((l, Hsl(h, s, l)));
        }
        // Readability rule for the 2D view: neighbouring levels need some brightness distance.
        cols.Sort((a, b) => a.L.CompareTo(b.L));
        for (int i = 1; i < cols.Count; i++)
            if (cols[i].L - cols[i - 1].L < 0.07f) cols[i] = (cols[i - 1].L + 0.07f, Lighten(cols[i].C, 0.07f));
        p.RawPalette = cols.Select(c => c.C).ToArray();
        p.SetSoft(true);
        p.Levels = p.Palette.Length;

        p.Scale = r.Range(520f, 900f);
        p.Warp = r.Range(0.4f, 1.3f);
        p.Off1 = new Vector2(r.Range(10, 90), r.Range(10, 90));
        p.Off2 = new Vector2(r.Range(10, 90), r.Range(10, 90));
        p.Off3 = new Vector2(r.Range(10, 90), r.Range(10, 90));
        p.Base = new Vector2(WorldSize / 2 + r.Range(-200, 200), WorldSize / 2 + r.Range(-200, 200));
        p.BaseLevel = 0;
        p.BaseLevel = Math.Clamp(p.RawLevel(p.Base), 0, p.Levels - 1);

        // Accent (crystals) and monsters: monsters in the counter colour of the planet.
        // Crystal colour: the hue farthest away from all ground colours, so resources always pop.
        float accH = r.Next(), bestGap = -1;
        for (int k = 0; k < 24; k++)
        {
            float hh = k / 24f, gap = 1;
            foreach (var c in p.Palette) gap = MathF.Min(gap, HueDist(hh, HueOf(c)));
            if (gap > bestGap + 0.01f) { bestGap = gap; accH = hh; }
        }
        p.Accent = Hsl(accH, 0.85f, 0.62f);
        // Monsters: also far away from the ground colours (and from the crystals) so they read at a glance.
        float monH = h0 + 0.5f, monGap = -1;
        float jitter = (r.Next() - 0.5f) * 0.02f;
        for (int k = 0; k < 24; k++)
        {
            float hh = k / 24f + jitter, gap = HueDist(hh, accH) * 0.8f;
            foreach (var c in p.Palette) gap = MathF.Min(gap, HueDist(hh, HueOf(c)));
            if (gap > monGap + 0.01f) { monGap = gap; monH = hh; }
        }
        p.MonsterA = Hsl(monH, 0.62f, 0.52f);
        p.MonsterB = Hsl(monH + 0.08f, 0.55f, 0.36f);
        p.Lava = Hsl(r.Next() * 0.15f, 0.95f, 0.55f);
        p.MoonCount = 1 + (int)(r.Next() * 6);

        // Craters = monster nests (planetkit rule: max 3 craters).
        int nests = 2 + (tier >= 2 ? 1 : 0);
        for (int i = 0; i < nests; i++)
        {
            float ang = (i + r.Range(0.1f, 0.9f)) / nests * MathF.Tau;
            float dist = r.Range(1150f, 1650f);
            var c = p.Base + new Vector2(MathF.Cos(ang), MathF.Sin(ang)) * dist;
            c = Vector2.Clamp(c, new Vector2(350), new Vector2(WorldSize - 350));
            p.Craters.Add(new Vector3(c, r.Range(120f, 170f)));
        }

        // Rarity features (higher rarity = more, like the trait pool of the 3D planets).
        var pool = new List<Feature> { Feature.Lava, Feature.RichVeins, Feature.Meteors, Feature.MoonBeast, Feature.Swarm };
        for (int i = 0; i < FeatureCount[tier] && pool.Count > 0; i++)
        {
            var f = pool[r.Int(0, pool.Count)];
            pool.Remove(f);
            p.Features |= f;
        }
        p.LavaWidth = p.Has(Feature.Lava) ? r.Range(0.014f, 0.022f) : 0f;
        return p;
    }

    public bool Has(Feature f) => (Features & f) != 0;

    private int RawLevel(Vector2 p)
    {
        var s = p / Scale;
        var w = new Vector2(Noise.Value(s * 0.7f + Off1, USeed + 11u), Noise.Value(s * 0.7f + Off2, USeed + 23u)) - new Vector2(0.5f);
        float n = Noise.Fbm(s + w * Warp * 2f, USeed, 4);
        float n2 = Math.Clamp((n - 0.30f) / 0.40f, 0f, 0.9999f);
        return (int)(n2 * Levels);
    }

    /// <summary>Terrain level at a world point. -1 = outside the planet chunk (space). kind 1 = crater floor.</summary>
    public int LevelAt(Vector2 p, out int kind)
    {
        kind = 0;
        if (p.X < 0 || p.Y < 0 || p.X > WorldSize || p.Y > WorldSize) return -100;
        int L = RawLevel(p);
        float db = Vector2.Distance(p, Base);
        if (db < BaseRadius) L = BaseLevel;
        foreach (var c in Craters)
        {
            float d = Vector2.Distance(p, new Vector2(c.X, c.Y)) / c.Z;
            if (d < 1f) { kind = 1; return 0; }
            if (d < 1.22f) L = Math.Min(L + 1, Levels - 1);
        }
        return L;
    }

    public int LevelAt(Vector2 p) => LevelAt(p, out _);

    public bool LavaAt(Vector2 p)
    {
        if (LavaWidth <= 0) return false;
        if (Vector2.Distance(p, Base) < BaseRadius + 80) return false;
        if (LevelAt(p, out int kind) < 0 || kind == 1) return false;
        float v = Noise.Fbm(p / Scale * 1.9f + Off3, USeed + 77u, 3);
        return MathF.Abs(v - 0.5f) < LavaWidth;
    }

    // ------------------------------------------------------------------ colour helpers
    public static Color Hsl(float h, float s, float l)
    {
        h = ((h % 1f) + 1f) % 1f;
        s = Math.Clamp(s, 0, 1); l = Math.Clamp(l, 0, 1);
        float q = l < 0.5f ? l * (1 + s) : l + s - l * s, pp = 2 * l - q;
        float Hue(float t)
        {
            if (t < 0) t += 1; if (t > 1) t -= 1;
            if (t < 1f / 6) return pp + (q - pp) * 6 * t;
            if (t < 0.5f) return q;
            if (t < 2f / 3) return pp + (q - pp) * (2f / 3 - t) * 6;
            return pp;
        }
        return new Color((int)(Hue(h + 1f / 3) * 255), (int)(Hue(h) * 255), (int)(Hue(h - 1f / 3) * 255), 255);
    }

    public static float HueOf(Color c)
    {
        float r = c.R / 255f, g = c.G / 255f, b = c.B / 255f;
        float max = MathF.Max(r, MathF.Max(g, b)), min = MathF.Min(r, MathF.Min(g, b)), d = max - min;
        if (d < 1e-4f) return 0;
        float h = max == r ? (g - b) / d % 6 : max == g ? (b - r) / d + 2 : (r - g) / d + 4;
        return ((h / 6f) % 1 + 1) % 1;
    }

    public static float HueDist(float a, float b) { float d = MathF.Abs(a - b) % 1; return MathF.Min(d, 1 - d); }

    public static Color Lighten(Color c, float amt) =>
        new((int)Math.Min(255, c.R + 255 * amt), (int)Math.Min(255, c.G + 255 * amt), (int)Math.Min(255, c.B + 255 * amt), c.A);

    public static Color Shade(Color c, float f) =>
        new((int)Math.Clamp(c.R * f, 0, 255), (int)Math.Clamp(c.G * f, 0, 255), (int)Math.Clamp(c.B * f, 0, 255), c.A);

    public static Color Mix(Color a, Color b, float t) =>
        new((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t), (int)(a.A + (b.A - a.A) * t));
}
