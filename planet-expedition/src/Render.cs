using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public sealed partial class Game
{
    private Texture2D _ball, _shadow;

    private struct DrawItem { public float Y; public byte Type; public Entity E; }
    private readonly List<DrawItem> _items = new(4096);

    private void InitTextures()
    {
        // Clay ball: matte, soft light from the top left, no gloss (like the planets).
        const int S = 128;
        var img = Raylib.GenImageColor(S, S, new Color(0, 0, 0, 0));
        var L = Vector3.Normalize(new Vector3(-0.55f, -0.7f, 0.75f));
        for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++)
            {
                float dx = (x + 0.5f) / S * 2 - 1, dy = (y + 0.5f) / S * 2 - 1;
                float r2 = dx * dx + dy * dy;
                if (r2 > 1) continue;
                var n = new Vector3(dx, dy, MathF.Sqrt(1 - r2));
                float diff = MathF.Max(0, Vector3.Dot(n, L));
                float v = 0.50f + 0.56f * diff;                 // wrap lighting
                v -= 0.10f * MathF.Max(0, dy) * MathF.Max(0, dy); // bottom slightly darker (bounce)
                v = Math.Clamp(v, 0, 1);
                float edge = Math.Clamp((1 - MathF.Sqrt(r2)) * S * 0.5f, 0, 1);   // 1px antialias
                byte g = (byte)(v * 255);
                Raylib.ImageDrawPixel(ref img, x, y, new Color(g, g, g, (byte)(edge * 255)));
            }
        _ball = Raylib.LoadTextureFromImage(img);
        Raylib.UnloadImage(img);
        Raylib.SetTextureFilter(_ball, TextureFilter.Bilinear);

        var sh = Raylib.GenImageColor(64, 64, new Color(0, 0, 0, 0));
        for (int y = 0; y < 64; y++)
            for (int x = 0; x < 64; x++)
            {
                float dx = (x + 0.5f) / 32 - 1, dy = (y + 0.5f) / 32 - 1;
                float d = MathF.Sqrt(dx * dx + dy * dy);
                float a = Math.Clamp(1 - d, 0, 1); a = a * a * (3 - 2 * a);
                Raylib.ImageDrawPixel(ref sh, x, y, new Color(0, 0, 0, (int)(a * 255)));
            }
        _shadow = Raylib.LoadTextureFromImage(sh);
        Raylib.UnloadImage(sh);
        Raylib.SetTextureFilter(_shadow, TextureFilter.Bilinear);
    }

    private void Ball(Vector2 c, float rx, float ry, Color col) =>
        Raylib.DrawTexturePro(_ball, new Rectangle(0, 0, _ball.Width, _ball.Height), new Rectangle(c.X - rx, c.Y - ry, rx * 2, ry * 2), Vector2.Zero, 0, col);

    private void Shadow(Vector2 foot, float r, float alpha = 0.32f) =>
        Raylib.DrawTexturePro(_shadow, new Rectangle(0, 0, 64, 64), new Rectangle(foot.X - r * 1.25f, foot.Y - r * 0.45f, r * 2.5f, r * 0.9f), Vector2.Zero, 0, new Color(0, 0, 0, (int)(255 * alpha)));

    private static void Tri(Vector2 a, Vector2 b, Vector2 c, Color col)
    {
        float cross = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
        if (cross > 0) Raylib.DrawTriangle(a, c, b, col); else Raylib.DrawTriangle(a, b, c, col);
    }

    private static Color Flashed(Color c, float flash) => flash > 0 ? Planet.Mix(c, Color.White, 0.75f) : c;

    // ================================================================== world
    public void DrawWorld()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        var cam = Cam;
        if (Fx.ShakeAmt > 0) cam.Target += new Vector2(Rand(-1, 1), Rand(-1, 1)) * Fx.ShakeAmt / Cam.Zoom;
        Raylib.BeginMode2D(cam);
        var tl = Raylib.GetScreenToWorld2D(Vector2.Zero, cam);
        var br = Raylib.GetScreenToWorld2D(new Vector2(sw, sh), cam);
        var vis = new Rectangle(tl.X - 4, tl.Y - 4, br.X - tl.X + 8, br.Y - tl.Y + 8);
        Terrain.Draw(vis, RealTime);
        float margin = 120;
        bool InView(Vector2 p) => p.X > tl.X - margin && p.X < br.X + margin && p.Y > tl.Y - margin && p.Y < br.Y + margin + 80;

        // power field while placing turrets
        if (_mode == Mode.PlaceTurret && LanderAlive)
        {
            var lp = W.Get<Pos>(Lander).V;
            Raylib.DrawEllipse((int)lp.X, (int)(lp.Y - P.BaseLevel * Planet.LevelHeight), Stats.TurretPowerRange, Stats.TurretPowerRange * 0.62f, new Color(120, 220, 255, 26));
            Raylib.DrawEllipseLines((int)lp.X, (int)(lp.Y - P.BaseLevel * Planet.LevelHeight), Stats.TurretPowerRange, Stats.TurretPowerRange * 0.62f, new Color(120, 220, 255, 140));
        }

        // meteor warnings (ground)
        foreach (ref var ch in W.Query(in QMeteor))
        {
            var pos = ch.GetSpan<Pos>(); var m = ch.GetSpan<Meteor>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V; float lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight;
                float pulse = 0.5f + 0.5f * MathF.Sin(RealTime * 14);
                Raylib.DrawEllipse((int)p.X, (int)(p.Y - lift), m[i].Radius, m[i].Radius * 0.62f, new Color(255, 80, 60, (int)(40 + 40 * pulse)));
                Raylib.DrawEllipseLines((int)p.X, (int)(p.Y - lift), m[i].Radius, m[i].Radius * 0.62f, new Color(255, 120, 90, 220));
            }
        }

        Fx.DrawGround();

        // ---------------------------------------------- collect + y-sort
        _items.Clear();
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++) if (InView(pos[i].V)) _items.Add(new DrawItem { Y = pos[i].V.Y, Type = 0, E = ents[i] });
        }
        foreach (ref var ch in W.Query(in QCrystal))
        {
            var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++) if (InView(pos[i].V)) _items.Add(new DrawItem { Y = pos[i].V.Y, Type = 1, E = ents[i] });
        }
        foreach (ref var ch in W.Query(in QPickup))
        {
            var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++) if (InView(pos[i].V)) _items.Add(new DrawItem { Y = pos[i].V.Y, Type = 2, E = ents[i] });
        }
        _items.Sort((a, b) => a.Y.CompareTo(b.Y));

        // selection rings + shadows first (all on the ground)
        foreach (var it in _items)
        {
            if (it.Type == 0)
            {
                ref var b = ref W.Get<Body>(it.E); var p = W.Get<Pos>(it.E).V;
                var foot = new Vector2(p.X, p.Y - b.Lift);
                if (b.Selected)
                {
                    float rr = b.Radius + 5;
                    Raylib.DrawEllipseLines((int)foot.X, (int)foot.Y, rr, rr * 0.55f, new Color(130, 255, 160, 255));
                    Raylib.DrawEllipseLines((int)foot.X, (int)foot.Y, rr + 1, rr * 0.55f + 1, new Color(130, 255, 160, 160));
                }
                Shadow(foot, b.Kind == Kind.Nest ? b.Radius * 0.9f : b.Radius, b.Static ? 0.28f : 0.32f);
            }
            else if (it.Type == 1)
            {
                var p = W.Get<Pos>(it.E).V; float lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight;
                Shadow(new Vector2(p.X + 4, p.Y - lift), 22, 0.22f);
            }
        }

        foreach (var it in _items)
        {
            switch (it.Type)
            {
                case 0: DrawBody(it.E); break;
                case 1: DrawCrystal(it.E); break;
                case 2: DrawPickup(it.E); break;
            }
        }

        // meteors falling
        foreach (ref var ch in W.Query(in QMeteor))
        {
            var pos = ch.GetSpan<Pos>(); var m = ch.GetSpan<Meteor>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V; float lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight;
                float h = m[i].Timer * 520;
                var c = new Vector2(p.X + h * 0.35f, p.Y - lift - h - 16);
                Raylib.DrawLineEx(c, c + new Vector2(60, -150), 10, new Color(255, 200, 140, 50));
                Ball(c, 16, 16, Planet.Shade(P.Palette[0], 0.8f));
            }
        }

        // shots
        foreach (ref var ch in W.Query(in QShot))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var sh2 = ch.GetSpan<Shot>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V - new Vector2(0, sh2[i].Z);
                if (sh2[i].Style == 0)
                {
                    var dir = Vector2.Normalize(vel[i].V);
                    Raylib.DrawLineEx(p - dir * 16, p, 6, new Color(120, 210, 255, 70));
                    Raylib.DrawLineEx(p - dir * 13, p, 3, new Color(220, 250, 255, 255));
                }
                else
                {
                    Ball(p, 7, 7, P.MonsterA);
                    Ball(p - new Vector2(1.5f, 1.5f), 3, 3, Planet.Lighten(P.MonsterA, 0.25f));
                }
            }
        }

        Fx.DrawAir(_ball, _fHead);

        // HP bars
        foreach (var it in _items)
        {
            if (it.Type != 0) continue;
            ref var b = ref W.Get<Body>(it.E);
            if (b.Hp <= 0) continue;
            bool show = b.Selected || b.Hp < b.MaxHp - 0.5f || b.Kind == Kind.Nest;
            if (!show) continue;
            var p = W.Get<Pos>(it.E).V;
            float topY = p.Y - b.Lift - HeightOf(b) - 10;
            float w = Math.Clamp(b.Radius * 2.2f, 24, 120);
            var r = new Rectangle(p.X - w / 2, topY, w, b.Kind is Kind.Nest or Kind.Lander or Kind.MoonBeast ? 6 : 4);
            float f = Math.Clamp(b.Hp / b.MaxHp, 0, 1);
            Raylib.DrawRectangleRec(new Rectangle(r.X - 1, r.Y - 1, r.Width + 2, r.Height + 2), new Color(10, 12, 18, 200));
            var col = b.Team == Team.Monster ? new Color(255, 96, 90, 255) : f > 0.5f ? new Color(110, 230, 120, 255) : f > 0.25f ? new Color(250, 200, 70, 255) : new Color(255, 90, 80, 255);
            Raylib.DrawRectangleRec(new Rectangle(r.X, r.Y, r.Width * f, r.Height), col);
            if (b.Build < 1)
                Raylib.DrawRectangleRec(new Rectangle(r.X, r.Y + r.Height + 2, r.Width * b.Build, 3), new Color(120, 220, 255, 255));
        }

        // rally flag
        if (LanderAlive && W.Get<Body>(Lander).Selected)
        {
            float lift = Math.Max(0, P.LevelAt(Rally)) * Planet.LevelHeight;
            var f = new Vector2(Rally.X, Rally.Y - lift);
            Raylib.DrawLineEx(f, f - new Vector2(0, 30), 2, Color.White);
            Tri(f - new Vector2(0, 30), f - new Vector2(-16, 24), f - new Vector2(0, 18), new Color(120, 255, 150, 255));
        }

        // turret ghost
        if (_mode == Mode.PlaceTurret)
        {
            var g = GroundUnderCursor(MouseWorld);
            bool ok = LanderAlive && Vector2.Distance(g, W.Get<Pos>(Lander).V) <= Stats.TurretPowerRange;
            float lift = Math.Max(0, P.LevelAt(g)) * Planet.LevelHeight;
            var c = ok ? new Color(140, 255, 170, 150) : new Color(255, 110, 100, 150);
            Raylib.DrawEllipse((int)g.X, (int)(g.Y - lift), Stats.All[Kind.Turret].Range, Stats.All[Kind.Turret].Range * 0.62f, new Color(c.R, c.G, c.B, (byte)18));
            Ball(new Vector2(g.X, g.Y - lift - 16), 20, 18, c);
        }
        Raylib.EndMode2D();
    }

    private static float HeightOf(in Body b) => b.Kind switch
    {
        Kind.Lander => 120,
        Kind.Nest => 70,
        Kind.Turret => 44,
        _ => b.Radius * 2.1f
    };

    // ================================================================== bodies
    private void DrawBody(Entity e)
    {
        ref var b = ref W.Get<Body>(e);
        var p = W.Get<Pos>(e).V;
        var foot = new Vector2(p.X, p.Y - b.Lift);
        var col = Flashed(BodyColor(b.Kind), b.Flash);
        float t = RealTime + b.Seed;
        switch (b.Kind)
        {
            case Kind.Lander: DrawLander(foot, b, col); return;
            case Kind.Turret: DrawTurret(foot, b, col); return;
            case Kind.Nest: DrawNest(foot, b, col); return;
        }

        float hopN = MathF.Abs(MathF.Sin(t * (b.Team == Team.Monster ? 11f : 9f)));
        float hop = hopN * 4f * b.Moving;
        float r = b.Radius;
        float sq = 1 + 0.07f * (1 - hopN) * b.Moving;     // squash when landing
        var c = new Vector2(foot.X, foot.Y - r * 0.92f - hop);
        var face = b.Face.LengthSquared() > 0.01f ? Vector2.Normalize(b.Face) : new Vector2(1, 0);

        switch (b.Kind)
        {
            case Kind.Miner:
            {
                ref var ctl = ref W.Get<Ctrl>(e);
                bool working = ctl.Order == Order.Gather && ctl.Work > 0;
                if (working) c.Y += MathF.Sin(t * 22) * 1.5f;
                // backpack
                Ball(c + new Vector2(-face.X * r * 0.55f, -r * 0.1f), r * 0.55f, r * 0.6f, new Color(110, 116, 130, 255));
                Ball(c, r * sq, r / sq, col);
                // hard hat with lamp
                var hat = Flashed(new Color(255, 214, 80, 255), b.Flash);
                Ball(c + new Vector2(0, -r * 0.62f), r * 0.82f, r * 0.5f, hat);
                Raylib.DrawRectangleRec(new Rectangle(c.X - r * 0.95f, c.Y - r * 0.5f, r * 1.9f, 2.5f), Planet.Shade(hat, 0.7f));
                if (face.Y > -0.6f) Raylib.DrawCircleV(c + new Vector2(face.X * r * 0.55f, -r * 0.72f), 2.4f, new Color(255, 255, 230, 255));
                // visor
                if (face.Y > -0.6f) Ball(c + new Vector2(face.X * r * 0.42f, -r * 0.18f + face.Y * r * 0.15f), r * 0.5f, r * 0.32f, Flashed(new Color(40, 60, 90, 255), b.Flash));
                // drill arm while working
                if (working)
                {
                    var tip = c + face * (r + 9) + new Vector2(0, 4);
                    Raylib.DrawLineEx(c + face * r * 0.6f, tip, 3, new Color(70, 70, 80, 255));
                }
                if (ctl.Carry > 0) DrawShard(new Vector2(c.X, c.Y - r - 6), 6, 12, P.Accent);
                break;
            }
            case Kind.Soldier:
            {
                var gunA = c + new Vector2(face.X * r * 0.3f, r * 0.15f);
                if (face.Y < 0) Raylib.DrawLineEx(gunA, gunA + face * (r + 10), 4.5f, new Color(55, 60, 72, 255));
                Ball(c, r * sq, r / sq, col);
                Ball(c + new Vector2(0, -r * 0.55f), r * 0.78f, r * 0.55f, Flashed(new Color(70, 84, 108, 255), b.Flash));   // helmet
                Raylib.DrawRectangleRec(new Rectangle(c.X - r * 0.8f, c.Y + r * 0.05f, r * 1.6f, 2.5f), new Color(90, 200, 255, 255));  // team stripe
                if (face.Y > -0.6f) Ball(c + new Vector2(face.X * r * 0.45f, -r * 0.2f + face.Y * r * 0.1f), r * 0.48f, r * 0.26f, new Color(25, 35, 55, 255));
                if (face.Y >= 0) Raylib.DrawLineEx(gunA, gunA + face * (r + 10), 4.5f, new Color(55, 60, 72, 255));
                break;
            }
            case Kind.Crawler:
            {
                var legC = Planet.Shade(col, 0.7f);
                for (int k = 0; k < 4; k++)
                {
                    float side = k < 2 ? -1 : 1; float fb = k % 2 == 0 ? -0.5f : 0.5f;
                    float step = MathF.Sin(t * 16 + k * 1.6f) * 3 * b.Moving;
                    Ball(new Vector2(foot.X + side * r * 0.8f + fb * 4, foot.Y - 3 + step * 0.3f), r * 0.32f, r * 0.26f, legC);
                }
                Ball(c, r * sq, r * 0.88f / sq, col);
                Eyes(c, r, face, b);
                break;
            }
            case Kind.Spitter:
            {
                Ball(c, r * sq, r / sq, col);
                Ball(c + new Vector2(-r * 0.35f, r * 0.05f), r * 0.22f, r * 0.18f, Planet.Shade(col, 0.75f));
                Ball(c + new Vector2(r * 0.3f, -r * 0.4f), r * 0.18f, r * 0.15f, Planet.Shade(col, 0.75f));
                Ball(c + face * r * 0.85f + new Vector2(0, r * 0.15f), r * 0.42f, r * 0.36f, Flashed(Planet.Shade(col, 1.12f), b.Flash));
                Eyes(c + new Vector2(0, -r * 0.2f), r * 0.85f, face, b);
                break;
            }
            case Kind.Brute:
            {
                var horn = Flashed(Planet.Lighten(P.Palette[^1], 0.1f), b.Flash);
                Tri(c + new Vector2(-r * 0.6f, -r * 0.6f), c + new Vector2(-r * 0.25f, -r * 0.85f), c + new Vector2(-r * 0.75f, -r * 1.35f), horn);
                Tri(c + new Vector2(r * 0.6f, -r * 0.6f), c + new Vector2(r * 0.25f, -r * 0.85f), c + new Vector2(r * 0.75f, -r * 1.35f), Planet.Shade(horn, 0.8f));
                Ball(new Vector2(foot.X - r * 0.55f, foot.Y - r * 0.25f), r * 0.38f, r * 0.3f, Planet.Shade(col, 0.7f));
                Ball(new Vector2(foot.X + r * 0.55f, foot.Y - r * 0.25f), r * 0.38f, r * 0.3f, Planet.Shade(col, 0.7f));
                Ball(c, r * 1.05f * sq, r * 0.92f / sq, col);
                Eyes(c + new Vector2(0, -r * 0.1f), r * 0.8f, face, b);
                break;
            }
            case Kind.MoonBeast:
            {
                Ball(c, r * sq, r / sq, col);
                var spot = Planet.Shade(col, 0.8f);
                Ball(c + new Vector2(-r * 0.4f, r * 0.25f), r * 0.24f, r * 0.18f, spot);
                Ball(c + new Vector2(r * 0.35f, r * 0.4f), r * 0.16f, r * 0.12f, spot);
                Ball(c + new Vector2(r * 0.5f, -r * 0.35f), r * 0.14f, r * 0.11f, spot);
                Eyes(c, r * 0.8f, face, b, glow: true);
                break;
            }
        }
    }

    private void Eyes(Vector2 c, float r, Vector2 face, in Body b, bool glow = false)
    {
        if (face.Y < -0.55f) return;   // walking away: back view
        var perp = new Vector2(1, 0);
        var center = c + new Vector2(face.X * r * 0.38f, -r * 0.12f + face.Y * r * 0.22f);
        float er = r * 0.27f;
        for (int s = -1; s <= 1; s += 2)
        {
            var ep = center + perp * s * r * 0.33f * (1 - MathF.Abs(face.X) * 0.35f);
            Ball(ep, er, er * 1.08f, glow ? new Color(255, 250, 200, 255) : new Color(250, 250, 245, 255));
            var pp = ep + face * er * 0.38f + new Vector2(0, er * 0.1f);
            Raylib.DrawCircleV(pp, er * 0.48f, glow ? new Color(255, 120, 60, 255) : new Color(25, 22, 30, 255));
            Raylib.DrawCircleV(pp - new Vector2(er * 0.18f, er * 0.2f), er * 0.15f, new Color(255, 255, 255, 220));
        }
    }

    private void DrawLander(Vector2 foot, in Body b, Color col)
    {
        float t = RealTime;
        var legC = new Color(80, 86, 100, 255);
        var c = new Vector2(foot.X, foot.Y - 58);
        // legs
        foreach (var lx in new[] { -54f, 54f, 0f })
        {
            var f = new Vector2(foot.X + lx, foot.Y + (lx == 0 ? 6 : -4));
            Raylib.DrawLineEx(c + new Vector2(lx * 0.45f, 18), f, 6, legC);
            Ball(f, 10, 5, legC);
        }
        Ball(c, 64, 52, col);
        Ball(c + new Vector2(0, 14), 60, 24, Flashed(new Color(240, 150, 60, 255), b.Flash));   // band
        Ball(c + new Vector2(0, 6), 58, 30, col);
        Ball(c + new Vector2(0, -30), 30, 24, Flashed(new Color(110, 205, 235, 255), b.Flash)); // dome
        // turret on top
        var tp = c + new Vector2(0, -46);
        var face = b.Face.LengthSquared() > 0.01f ? Vector2.Normalize(b.Face) : new Vector2(1, 0);
        Raylib.DrawLineEx(tp, tp + face * 26, 6, new Color(60, 64, 76, 255));
        Ball(tp, 11, 9, new Color(200, 205, 215, 255));
        // beacon
        float blink = MathF.Sin(t * 5) > 0.6f ? 1 : 0.25f;
        Raylib.DrawCircleV(c + new Vector2(0, -68), 4, new Color(255, 90, 80, (int)(255 * blink)));
        Raylib.DrawLineEx(c + new Vector2(0, -52), c + new Vector2(0, -66), 2, legC);
    }

    private void DrawTurret(Vector2 foot, in Body b, Color col)
    {
        var a = b.Build < 1 ? (byte)140 : (byte)255;
        col.A = a;
        var face = b.Face.LengthSquared() > 0.01f ? Vector2.Normalize(b.Face) : new Vector2(1, 0);
        var head = new Vector2(foot.X, foot.Y - 26);
        Ball(new Vector2(foot.X, foot.Y - 10), 22, 14, new Color((byte)90, (byte)96, (byte)110, a));
        if (face.Y < 0) Raylib.DrawLineEx(head, head + face * 28, 6, new Color((byte)55, (byte)60, (byte)72, a));
        Ball(head, 16, 14, col);
        Ball(head + new Vector2(0, -4), 8, 6, new Color((byte)110, (byte)205, (byte)235, a));
        if (face.Y >= 0) Raylib.DrawLineEx(head, head + face * 28, 6, new Color((byte)55, (byte)60, (byte)72, a));
    }

    private void DrawNest(Vector2 foot, in Body b, Color col)
    {
        float t = RealTime + b.Seed;
        float pulse = 0.5f + 0.5f * MathF.Sin(t * 3);
        Raylib.DrawEllipse((int)foot.X, (int)foot.Y - 10, 70 + 6 * pulse, 40 + 4 * pulse, new Color(P.MonsterA.R, P.MonsterA.G, P.MonsterA.B, (byte)(50 + 40 * pulse)));
        var dark = Planet.Shade(col, 0.8f);
        Ball(new Vector2(foot.X - 34, foot.Y - 20), 26, 22, dark);
        Ball(new Vector2(foot.X + 36, foot.Y - 18), 24, 20, dark);
        Ball(new Vector2(foot.X, foot.Y - 40), 42, 36 + 3 * pulse, col);
        Ball(new Vector2(foot.X - 14, foot.Y - 14), 22, 16, Planet.Shade(col, 1.08f));
        // openings glowing
        var glow = Planet.Lighten(P.MonsterA, 0.25f * pulse);
        Ball(new Vector2(foot.X + 8, foot.Y - 40), 12, 9, Planet.Shade(col, 0.4f));
        Ball(new Vector2(foot.X + 8, foot.Y - 41), 7, 5, glow);
        Ball(new Vector2(foot.X - 30, foot.Y - 24), 7, 5, Planet.Shade(col, 0.4f));
        Ball(new Vector2(foot.X + 34, foot.Y - 22), 6, 4, Planet.Shade(col, 0.4f));
    }

    // ================================================================== crystals + pickups
    private void DrawShard(Vector2 basePt, float w, float h, Color col, float tilt = 0)
    {
        var up = new Vector2(MathF.Sin(tilt), -MathF.Cos(tilt));
        var side = new Vector2(-up.Y, up.X);
        var top = basePt + up * h;
        var l = basePt - side * w * 0.5f; var r = basePt + side * w * 0.5f;
        var bot = basePt - up * w * 0.35f;
        var mid = basePt + up * h * 0.62f;
        Tri(l, mid, bot, Planet.Shade(col, 1.12f));
        Tri(mid, r, bot, Planet.Shade(col, 0.72f));
        Tri(l, top, mid, Planet.Lighten(col, 0.16f));
        Tri(mid, top, r, Planet.Shade(col, 0.86f));
    }

    private void DrawCrystal(Entity e)
    {
        ref var cr = ref W.Get<Crystal>(e);
        var p = W.Get<Pos>(e).V;
        float lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight;
        var foot = new Vector2(p.X, p.Y - lift);
        if (cr.Flash > 0) cr.Flash -= Raylib.GetFrameTime();
        var col = cr.Flash > 0 ? Planet.Mix(P.Accent, Color.White, 0.6f) : P.Accent;
        float size = (cr.Rich ? 1.35f : 1f) * (0.55f + 0.45f * cr.Amount / (float)Math.Max(1, cr.Max));
        var rr = new Rng((int)(cr.Seed * 1000));
        int n = cr.Rich ? 5 : 4;
        if (cr.Rich)
        {
            float pulse = 0.5f + 0.5f * MathF.Sin(RealTime * 3 + cr.Seed);
            Raylib.DrawEllipse((int)foot.X, (int)foot.Y - 4, 30 * size, 14 * size, new Color(col.R, col.G, col.B, (byte)(40 + 40 * pulse)));
        }
        // back shards first, front last
        for (int k = 0; k < n; k++)
        {
            float ox = rr.Range(-14, 14) * size, oy = rr.Range(-6, 4) * size;
            float h = rr.Range(20, 38) * size * (k == n - 1 ? 1.2f : 1f), w = rr.Range(9, 14) * size;
            float tilt = rr.Range(-0.45f, 0.45f);
            DrawShard(foot + new Vector2(ox, oy), w, h, col, tilt);
        }
    }

    private void DrawPickup(Entity e)
    {
        ref var pk = ref W.Get<Pickup>(e);
        var p = W.Get<Pos>(e).V;
        float lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight;
        var foot = new Vector2(p.X, p.Y - lift);
        if (pk.Type == 0)
        {
            float bob = MathF.Sin(RealTime * 5 + p.X * 0.1f) * 2;
            var c = foot - new Vector2(0, 8 + pk.Z + bob);
            Raylib.DrawCircleV(c, 7, new Color(170, 220, 255, 40));
            DrawShard(c + new Vector2(0, 4), 6, 9, new Color(200, 235, 255, 255));
        }
        else
        {
            var rc = Planet.RarityColors[pk.Value];
            float pulse = 0.5f + 0.5f * MathF.Sin(RealTime * 4);
            Raylib.DrawEllipse((int)foot.X, (int)foot.Y, 30 + 4 * pulse, 13 + 2 * pulse, new Color(rc.R, rc.G, rc.B, (byte)(60 + 50 * pulse)));
            Shadow(foot, 16, 0.3f);
            var c = foot - new Vector2(0, pk.Z);
            var body = new Rectangle(c.X - 15, c.Y - 22, 30, 20);
            Raylib.DrawRectangleRec(body, Planet.Shade(rc, 0.75f));
            Raylib.DrawRectangleRec(new Rectangle(body.X, body.Y, body.Width, 6), rc);
            Raylib.DrawRectangleRec(new Rectangle(c.X - 15, c.Y - 30, 30, 9), Planet.Lighten(rc, 0.1f));
            Raylib.DrawRectangleRec(new Rectangle(c.X - 3, c.Y - 25, 6, 8), new Color(255, 230, 150, 255));
            Raylib.DrawRectangleLinesEx(new Rectangle(c.X - 15, c.Y - 30, 30, 28), 1.5f, Planet.Shade(rc, 0.45f));
            if (pk.Value >= 2)
                Raylib.DrawRectangleGradientV((int)c.X - 4, (int)(c.Y - 30 - 90), 8, 90, new Color(rc.R, rc.G, rc.B, (byte)0), new Color(rc.R, rc.G, rc.B, (byte)(120 * pulse)));
        }
    }
}
