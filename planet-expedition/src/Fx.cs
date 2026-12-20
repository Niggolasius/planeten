using System.Numerics;
using Raylib_cs;

namespace PlanetRts;

/// <summary>Short-lived visuals (not in the ECS): clay chunks, rings, sparks, floating texts, loot beams.</summary>
public sealed class Fx
{
    private struct ChunkP { public Vector2 P, V; public float Z, Vz, Size, Life, Max; public Color C; public bool Bounced; }
    private struct RingP { public Vector2 P; public float R, Life, Max; public Color C; }
    private struct TextP { public Vector2 P; public string S; public float Life, Max, Scale; public Color C; }
    private struct BeamP { public Vector2 P; public float Life, Max; public Color C; }

    private readonly List<ChunkP> _chunks = new();
    private readonly List<RingP> _rings = new();
    private readonly List<TextP> _texts = new();
    private readonly List<BeamP> _beams = new();
    private readonly Random _r = new();
    public float ShakeAmt;
    public bool ShakeOn = true;

    public int ChunkCount => _chunks.Count;

    public void Clear() { _chunks.Clear(); _rings.Clear(); _texts.Clear(); _beams.Clear(); ShakeAmt = 0; }

    public void Burst(Vector2 p, Color c, int n, float speed, float size)
    {
        if (_chunks.Count > 6000) n = Math.Min(n, 3);
        for (int i = 0; i < n; i++)
        {
            float a = _r.NextSingle() * MathF.Tau, s = speed * (0.3f + 0.7f * _r.NextSingle());
            var col = _r.NextSingle() < 0.3f ? Planet.Shade(c, 0.75f) : _r.NextSingle() < 0.3f ? Planet.Lighten(c, 0.12f) : c;
            float life = 0.7f + _r.NextSingle() * 0.6f;
            _chunks.Add(new ChunkP
            {
                P = p, V = new Vector2(MathF.Cos(a), MathF.Sin(a) * 0.6f) * s, Z = 4, Vz = 120 + _r.NextSingle() * 220,
                Size = size * (0.5f + _r.NextSingle() * 0.7f), Life = life, Max = life, C = col
            });
        }
    }

    public void Spark(Vector2 p, Color c)
    {
        for (int i = 0; i < 3; i++)
        {
            float a = _r.NextSingle() * MathF.Tau;
            _chunks.Add(new ChunkP { P = p, V = new Vector2(MathF.Cos(a), MathF.Sin(a)) * 90, Z = 0, Vz = 40, Size = 2.2f, Life = 0.25f, Max = 0.25f, C = c });
        }
    }

    public void Ring(Vector2 p, float r, Color c, float life) => _rings.Add(new RingP { P = p, R = r, Life = life, Max = life, C = c });
    public void Text(Vector2 p, string s, Color c, float life, float scale) => _texts.Add(new TextP { P = p, S = s, C = c, Life = life, Max = life, Scale = scale });
    public void Beam(Vector2 p, Color c, float life) => _beams.Add(new BeamP { P = p, C = c, Life = life, Max = life });
    public void Shake(float amt) { if (ShakeOn) ShakeAmt = Math.Max(ShakeAmt, amt); }

    public void Update(float dt)
    {
        ShakeAmt = Math.Max(0, ShakeAmt - dt * 30);
        for (int i = _chunks.Count - 1; i >= 0; i--)
        {
            var c = _chunks[i];
            c.Life -= dt;
            if (c.Life <= 0) { _chunks[i] = _chunks[^1]; _chunks.RemoveAt(_chunks.Count - 1); continue; }
            c.Vz -= 900 * dt; c.Z += c.Vz * dt;
            if (c.Z < 0) { c.Z = 0; c.Vz = c.Bounced ? 0 : -c.Vz * 0.3f; c.Bounced = true; c.V *= 0.45f; }
            c.P += c.V * dt;
            c.V *= MathF.Pow(0.3f, dt);
            _chunks[i] = c;
        }
        for (int i = _rings.Count - 1; i >= 0; i--) { var r = _rings[i]; r.Life -= dt; if (r.Life <= 0) _rings.RemoveAt(i); else _rings[i] = r; }
        for (int i = _texts.Count - 1; i >= 0; i--) { var t = _texts[i]; t.Life -= dt; t.P.Y -= 28 * dt; if (t.Life <= 0) _texts.RemoveAt(i); else _texts[i] = t; }
        for (int i = _beams.Count - 1; i >= 0; i--) { var b = _beams[i]; b.Life -= dt; if (b.Life <= 0) _beams.RemoveAt(i); else _beams[i] = b; }
    }

    /// <summary>Ground-level effects (under bodies).</summary>
    public void DrawGround()
    {
        foreach (var r in _rings)
        {
            float t = 1 - r.Life / r.Max;
            float e = 1 - MathF.Pow(1 - t, 3);
            var c = r.C; c.A = (byte)(255 * (1 - t));
            Raylib.DrawEllipseLines((int)r.P.X, (int)r.P.Y, r.R * e, r.R * e * 0.62f, c);
            Raylib.DrawEllipseLines((int)r.P.X, (int)r.P.Y, r.R * e - 1.5f, r.R * e * 0.62f - 1, c);
        }
    }

    public void DrawAir(Texture2D ball, Font font)
    {
        foreach (var b in _beams)
        {
            float t = b.Life / b.Max;
            var c = b.C; c.A = (byte)(150 * t);
            float w = 18 * (0.4f + 0.6f * t);
            Raylib.DrawRectangleGradientV((int)(b.P.X - w / 2), (int)(b.P.Y - 420), (int)w, 420, new Color(c.R, c.G, c.B, (byte)0), c);
        }
        foreach (var c in _chunks)
        {
            float t = c.Life / c.Max;
            var col = c.C; col.A = (byte)(255 * Math.Min(1, t * 3));
            float s = c.Size * (0.6f + 0.4f * t);
            Raylib.DrawTexturePro(ball, new Rectangle(0, 0, ball.Width, ball.Height), new Rectangle(c.P.X - s, c.P.Y - c.Z - s, s * 2, s * 2), Vector2.Zero, 0, col);
        }
        foreach (var tx in _texts)
        {
            float t = 1 - tx.Life / tx.Max;
            float pop = t < 0.12f ? 0.6f + 0.4f * Ease.OutBack(t / 0.12f) : 1f;
            float size = 22 * tx.Scale * pop;
            var c = tx.C; c.A = (byte)(255 * Math.Min(1, tx.Life / tx.Max * 3));
            var m = Raylib.MeasureTextEx(font, tx.S, size, 1);
            var at = new Vector2(tx.P.X - m.X / 2, tx.P.Y - m.Y / 2);
            Raylib.DrawTextEx(font, tx.S, at + new Vector2(1.5f, 2), size, 1, new Color(0, 0, 0, (int)(c.A * 0.55f)));
            Raylib.DrawTextEx(font, tx.S, at, size, 1, c);
        }
    }
}

public static class Ease
{
    public static float OutBack(float t) { const float c1 = 1.70158f, c3 = c1 + 1; t -= 1; return 1 + c3 * t * t * t + c1 * t * t; }
    public static float OutCubic(float t) { t = 1 - t; return 1 - t * t * t; }
}

/// <summary>Damped spring for button presses (iPhone-like soft feel with a small overshoot).</summary>
public struct Spring
{
    public float X, V;
    public void Step(float target, float dt, float stiffness = 420f, float damping = 18f)
    {
        float a = (target - X) * stiffness - V * damping;
        V += a * dt; X += V * dt;
    }
}
