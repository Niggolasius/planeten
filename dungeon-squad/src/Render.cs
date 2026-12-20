using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

public sealed partial class Game
{
    private Texture2D _ball, _shadow, _light;
    private RenderTexture2D _lightRt; private int _rtW, _rtH;
    public bool LightsOn = true;

    private struct DrawItem { public float Y; public byte Type; public Entity E; public int Tile; }   // 0 body, 1 wall, 2 loot, 3 decor
    private readonly List<DrawItem> _items = new(4096);
    private static readonly Comparison<DrawItem> ByY = (a, b) => a.Y.CompareTo(b.Y);

    private void InitTextures()
    {
        // Clay ball: matte, soft light from the top left, no gloss.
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
                float v = 0.50f + 0.56f * diff;
                v -= 0.10f * MathF.Max(0, dy) * MathF.Max(0, dy);
                v = Math.Clamp(v, 0, 1);
                float edge = Math.Clamp((1 - MathF.Sqrt(r2)) * S * 0.5f, 0, 1);
                byte g = (byte)(v * 255);
                Raylib.ImageDrawPixel(ref img, x, y, new Color(g, g, g, (byte)(edge * 255)));
            }
        _ball = Raylib.LoadTextureFromImage(img); Raylib.UnloadImage(img);
        Raylib.SetTextureFilter(_ball, TextureFilter.Bilinear);

        var sh = Raylib.GenImageColor(64, 64, new Color(0, 0, 0, 0));
        for (int y = 0; y < 64; y++)
            for (int x = 0; x < 64; x++)
            {
                float dx = (x + 0.5f) / 32 - 1, dy = (y + 0.5f) / 32 - 1;
                float a = Math.Clamp(1 - MathF.Sqrt(dx * dx + dy * dy), 0, 1); a = a * a * (3 - 2 * a);
                Raylib.ImageDrawPixel(ref sh, x, y, new Color(0, 0, 0, (int)(a * 255)));
            }
        _shadow = Raylib.LoadTextureFromImage(sh); Raylib.UnloadImage(sh);
        Raylib.SetTextureFilter(_shadow, TextureFilter.Bilinear);

        // soft light blob (white, alpha falloff)
        var li = Raylib.GenImageColor(128, 128, new Color(0, 0, 0, 0));
        for (int y = 0; y < 128; y++)
            for (int x = 0; x < 128; x++)
            {
                float dx = (x + 0.5f) / 64 - 1, dy = (y + 0.5f) / 64 - 1;
                float d = Math.Clamp(MathF.Sqrt(dx * dx + dy * dy), 0, 1);
                float a = 1 - d; a = a * a * (3 - 2 * a);
                Raylib.ImageDrawPixel(ref li, x, y, new Color(255, 255, 255, (int)(a * 255)));
            }
        _light = Raylib.LoadTextureFromImage(li); Raylib.UnloadImage(li);
        Raylib.SetTextureFilter(_light, TextureFilter.Bilinear);
    }

    private void UnloadTextures()
    {
        Raylib.UnloadTexture(_ball); Raylib.UnloadTexture(_shadow); Raylib.UnloadTexture(_light);
        if (_rtW > 0) Raylib.UnloadRenderTexture(_lightRt);
    }

    private void Ball(Vector2 c, float rx, float ry, Color col) =>
        Raylib.DrawTexturePro(_ball, new Rectangle(0, 0, _ball.Width, _ball.Height), new Rectangle(c.X - rx, c.Y - ry, rx * 2, ry * 2), Vector2.Zero, 0, col);

    private void Shadow(Vector2 foot, float r, float alpha = 0.35f) =>
        Raylib.DrawTexturePro(_shadow, new Rectangle(0, 0, 64, 64), new Rectangle(foot.X - r * 1.25f, foot.Y - r * 0.45f, r * 2.5f, r * 0.9f), Vector2.Zero, 0, new Color(0, 0, 0, (int)(255 * alpha)));

    private void LightBlob(Vector2 p, float r, Color c, float a) =>
        Raylib.DrawTexturePro(_light, new Rectangle(0, 0, 128, 128), new Rectangle(p.X - r, p.Y - r, r * 2, r * 2), Vector2.Zero, 0, new Color(c.R, c.G, c.B, (byte)Math.Clamp(a * 255, 0, 255)));

    private static void Tri(Vector2 a, Vector2 b, Vector2 c, Color col)
    {
        float cross = (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
        if (cross > 0) Raylib.DrawTriangle(a, c, b, col); else Raylib.DrawTriangle(a, b, c, col);
    }

    private static Color Flashed(Color c, float flash) => flash > 0 ? Col.Mix(c, Color.White, 0.5f) : c;

    // ================================================================== world
    public void DrawWorld()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        var cam = Cam;
        if (Fx.ShakeAmt > 0) cam.Target += new Vector2(Rand(-1, 1), Rand(-1, 1)) * Fx.ShakeAmt;
        var tl = Raylib.GetScreenToWorld2D(Vector2.Zero, cam); var br = Raylib.GetScreenToWorld2D(new Vector2(sw, sh), cam);
        int x0 = Math.Max(0, (int)(tl.X / Dungeon.T) - 1), x1 = Math.Min(D.W - 1, (int)(br.X / Dungeon.T) + 1);
        int y0 = Math.Max(0, (int)(tl.Y / Dungeon.T) - 1), y1 = Math.Min(D.H - 1, (int)(br.Y / Dungeon.T) + 2);

        Raylib.BeginMode2D(cam);
        DrawFloor(x0, x1, y0, y1);
        DrawGroundLayer();

        // ---- y-sorted: walls, bodies, loot, decor
        _items.Clear();
        for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++)
                if (!D.Floor(x, y) && EdgeWall(x, y) && WallSeen(x, y)) _items.Add(new DrawItem { Y = (y + 1) * Dungeon.T, Type = 1, Tile = y * D.W + x });
        foreach (var (dx, dy, k) in D.Decor)
            if (k != 1 && dx >= x0 && dx <= x1 && dy >= y0 && dy <= y1 && D.Seen[dy * D.W + dx]) _items.Add(new DrawItem { Y = (dy + 0.6f) * Dungeon.T, Type = 3, Tile = dy * D.W + dx + (k << 24) });
        float margin = 120;
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V;
                if (p.X < tl.X - margin || p.X > br.X + margin || p.Y < tl.Y - margin || p.Y > br.Y + margin * 2) continue;
                if (!D.SeenAt(p)) continue;
                _items.Add(new DrawItem { Y = p.Y, Type = 0, E = ents[i] });
            }
        }
        foreach (ref var ch in W.Query(in QLoot))
        {
            var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++) if (D.SeenAt(pos[i].V)) _items.Add(new DrawItem { Y = pos[i].V.Y, Type = 2, E = ents[i] });
        }
        _items.Sort(ByY);
        foreach (var it in _items)
        {
            switch (it.Type)
            {
                case 0: DrawBody(it.E); break;
                case 1: DrawWall(it.Tile % D.W, it.Tile / D.W); break;
                case 2: DrawLoot(it.E); break;
                case 3: DrawDecor((it.Tile & 0xFFFFFF) % D.W, (it.Tile & 0xFFFFFF) / D.W, (byte)(it.Tile >> 24)); break;
            }
        }
        Raylib.EndMode2D();

        if (LightsOn) DrawLightMask(cam, sw, sh, tl, br);

        // ---- emissive / readable layer (not darkened by the light mask)
        Raylib.BeginMode2D(cam);
        DrawZonesTop();
        DrawProjectiles();
        Fx.DrawAir(_ball, _fHead);
        DrawOverlays();
        Raylib.EndMode2D();
    }

    private bool EdgeWall(int x, int y)
    {
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) if (D.Floor(x + dx, y + dy)) return true;
        return false;
    }

    private bool WallSeen(int x, int y)
    {
        for (int dy = -1; dy <= 1; dy++)
            for (int dx = -1; dx <= 1; dx++)
            {
                int nx = x + dx, ny = y + dy;
                if (nx >= 0 && ny >= 0 && nx < D.W && ny < D.H && D.Floor(nx, ny) && D.Seen[ny * D.W + nx]) return true;
            }
        return false;
    }

    private void DrawFloor(int x0, int x1, int y0, int y1)
    {
        var th = D.Theme; float T = Dungeon.T;
        for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++)
            {
                if (!D.Floor(x, y) || !D.Seen[y * D.W + x]) continue;
                float h = Dungeon.Hash(x, y);
                var c = ((x + y) & 1) == 0 ? th.Floor : th.FloorAlt;
                c = Col.Shade(c, 0.94f + h * 0.12f);
                Raylib.DrawRectangle((int)(x * T), (int)(y * T), (int)T + 1, (int)T + 1, c);
                // big flagstones: soft inset lines every 2 tiles
                if ((x & 1) == 0) Raylib.DrawRectangle((int)(x * T), (int)(y * T), 1, (int)T, Col.A(Col.Shade(th.Floor, 0.7f), 0.5f));
                if ((y & 1) == 0) Raylib.DrawRectangle((int)(x * T), (int)(y * T), (int)T, 1, Col.A(Col.Shade(th.Floor, 0.7f), 0.5f));
                if (h > 0.86f) Ball(new Vector2(x * T + T * 0.3f + h * 10, y * T + T * 0.6f), 4, 2.5f, Col.Shade(th.FloorAlt, 0.85f));   // pebble
                // contact shadows: walls to the north and west (light from top left)
                if (!D.Floor(x, y - 1)) Raylib.DrawRectangleGradientV((int)(x * T), (int)(y * T), (int)T, 18, new Color(0, 0, 0, 120), new Color(0, 0, 0, 0));
                if (!D.Floor(x - 1, y)) Raylib.DrawRectangleGradientH((int)(x * T), (int)(y * T), 16, (int)T, new Color(0, 0, 0, 90), new Color(0, 0, 0, 0));
            }
        // flat decor (bones)
        foreach (var (dx, dy, k) in D.Decor)
        {
            if (k != 1 || !D.Seen[dy * D.W + dx]) continue;
            var c = D.CenterOf(dx, dy); var bone = new Color(200, 192, 170, 255);
            Raylib.DrawLineEx(c + new Vector2(-12, -4), c + new Vector2(10, 5), 4, Col.Shade(bone, 0.85f));
            Ball(c + new Vector2(-12, -4), 4, 3.5f, bone); Ball(c + new Vector2(10, 5), 4, 3.5f, bone);
            Ball(c + new Vector2(4, -9), 7, 6, bone);
            Raylib.DrawCircleV(c + new Vector2(2, -9), 1.6f, new Color(40, 30, 30, 255)); Raylib.DrawCircleV(c + new Vector2(6, -9), 1.6f, new Color(40, 30, 30, 255));
        }
    }

    private void DrawWall(int x, int y)
    {
        var th = D.Theme; float T = Dungeon.T, H = Dungeon.WallH;
        float h = Dungeon.Hash(x * 3 + 1, y * 7 + 2);
        float px = x * T, py = y * T;
        bool faceS = D.Floor(x, y + 1);
        if (faceS)
        {
            var face = Col.Shade(th.WallFace, 0.95f + h * 0.1f);
            Raylib.DrawRectangleGradientV((int)px, (int)(py + T - H), (int)T + 1, (int)H, face, Col.Shade(face, 0.62f));
            // brick seams
            Raylib.DrawRectangle((int)px, (int)(py + T - H * 0.5f), (int)T, 1, Col.A(Col.Shade(face, 0.6f), 0.7f));
            int off = (x & 1) == 0 ? 0 : (int)(T / 2);
            Raylib.DrawRectangle((int)(px + off + 6), (int)(py + T - H), 1, (int)(H * 0.5f), Col.A(Col.Shade(face, 0.6f), 0.6f));
        }
        var top = Col.Shade(th.WallTop, 0.95f + h * 0.1f);
        Raylib.DrawRectangle((int)px, (int)(py - H), (int)T + 1, (int)T + 1, top);
        // lit / shaded rims (light from the top left)
        bool n = D.Floor(x, y - 1) || !EdgeWall(x, y - 1), w = D.Floor(x - 1, y) || !EdgeWall(x - 1, y), e = D.Floor(x + 1, y) || !EdgeWall(x + 1, y);
        if (n) Raylib.DrawRectangle((int)px, (int)(py - H), (int)T + 1, 3, Col.Lighten(top, 0.14f));
        if (w) Raylib.DrawRectangle((int)px, (int)(py - H), 3, (int)T + 1, Col.Lighten(top, 0.10f));
        if (e) Raylib.DrawRectangle((int)(px + T - 3), (int)(py - H), 3, (int)T + 1, Col.Shade(top, 0.78f));
        if (faceS) Raylib.DrawRectangle((int)px, (int)(py + T - H - 2), (int)T + 1, 2, Col.Shade(top, 0.8f));
        if (h > 0.7f) Ball(new Vector2(px + 10 + h * 18, py - H + 12 + h * 8), 6, 4, Col.Shade(top, 0.88f));
    }

    private void DrawDecor(int x, int y, byte k)
    {
        var c = D.CenterOf(x, y) + new Vector2(0, 8);
        if (k == 0)
        {
            Shadow(c, 14, 0.3f);
            var g = D.Theme.Glow;
            float pulse = 0.85f + 0.15f * MathF.Sin(RealTime * 2 + x);
            DrawShard(c + new Vector2(-8, 0), 7, 26, Col.Mix(g, Color.White, 0.1f), -0.25f);
            DrawShard(c + new Vector2(6, 2), 9, 36 * pulse + 2, g, 0.1f);
            DrawShard(c + new Vector2(14, 4), 5, 16, Col.Shade(g, 0.85f), 0.4f);
        }
        else
        {
            var g = D.Theme.Accent;
            for (int i = 0; i < 3; i++)
            {
                var b = c + new Vector2(-10 + i * 10, (i % 2) * 4);
                float s = 6 + (i == 1 ? 3 : 0);
                Raylib.DrawLineEx(b, b - new Vector2(0, s + 4), 3, new Color(220, 215, 200, 255));
                Ball(b - new Vector2(0, s + 6), s, s * 0.6f, g);
            }
        }
    }

    private void DrawShard(Vector2 basePt, float w, float h, Color col, float tilt = 0)
    {
        var tip = basePt + new Vector2(MathF.Sin(tilt) * h, -MathF.Cos(tilt) * h);
        var l = basePt + new Vector2(-w, 0); var r = basePt + new Vector2(w, 0);
        var mid = basePt + (tip - basePt) * 0.55f;
        Tri(l, mid + new Vector2(-w * 0.6f, 0), tip, Col.Lighten(col, 0.12f));
        Tri(l, basePt, tip, Col.Lighten(col, 0.05f));
        Tri(basePt, r, tip, Col.Shade(col, 0.72f));
    }

    // ------------------------------------------------------------------ ground layer
    private void DrawGroundLayer()
    {
        // zones on the ground
        foreach (ref var ch in W.Query(in QZone))
        {
            var pos = ch.GetSpan<Pos>(); var zs = ch.GetSpan<Zone>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V; var z = zs[i];
                float t = 1 - z.Timer / z.Max;
                if (z.Type == 1)
                {
                    float fade = Math.Min(1, z.Timer * 2) * Math.Min(1, t * 8);
                    Raylib.DrawEllipse((int)p.X, (int)p.Y, z.Radius, z.Radius * 0.62f, new Color(255, 230, 140, (int)(50 * fade)));
                    Raylib.DrawEllipseLines((int)p.X, (int)p.Y, z.Radius, z.Radius * 0.62f, new Color(255, 235, 150, (int)(200 * fade)));
                    float rr = z.Radius * (0.3f + 0.7f * ((RealTime * 0.8f) % 1));
                    Raylib.DrawEllipseLines((int)p.X, (int)p.Y, rr, rr * 0.62f, new Color(255, 245, 190, (int)(120 * fade)));
                }
            }
        }
        // hero rings
        for (int i = 0; i < 3; i++)
        {
            var e = Heroes[i];
            ref var b = ref W.Get<Body>(e);
            var p = W.Get<Pos>(e).V;
            var hc = Stats.HeroColor(b.Kind);
            float r = b.Radius + 9;
            if (b.Selected)
            {
                float pulse = 1 + HeroPulse[i] * 0.35f;
                Raylib.DrawEllipse((int)p.X, (int)p.Y, r * pulse, r * 0.55f * pulse, Col.A(hc, 0.22f));
                Raylib.DrawEllipseLines((int)p.X, (int)p.Y, r * pulse, r * 0.55f * pulse, hc);
                Raylib.DrawEllipseLines((int)p.X, (int)p.Y, r * pulse - 1.5f, r * 0.55f * pulse - 1, hc);
            }
            else Raylib.DrawEllipseLines((int)p.X, (int)p.Y, r, r * 0.55f, Col.A(hc, 0.55f));
        }
        // elite auras
        foreach (ref var ch in W.Query(in QMon))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var ms = ch.GetSpan<Mon>();
            for (int i = 0; i < ch.Count; i++)
            {
                if (!ms[i].Elite && bod[i].Kind != Kind.Boss) continue;
                if (!D.SeenAt(pos[i].V)) continue;
                var p = pos[i].V; float r = bod[i].Radius * 1.5f + MathF.Sin(RealTime * 4 + bod[i].Seed) * 3;
                var ac = bod[i].Kind == Kind.Boss ? new Color(255, 90, 150, 255) : D.Theme.Accent;
                Raylib.DrawEllipse((int)p.X, (int)p.Y, r, r * 0.55f, Col.A(ac, 0.18f));
                Raylib.DrawEllipseLines((int)p.X, (int)p.Y, r, r * 0.55f, Col.A(ac, 0.6f));
            }
        }
        // move / attack pings
        foreach (var o in _orderPings)
        {
            float t = o.T / 0.5f;
            var c = o.Attack ? new Color(255, 90, 80, 255) : new Color(120, 230, 140, 255);
            float r = 8 + 22 * (1 - t);
            Raylib.DrawEllipseLines((int)o.P.X, (int)o.P.Y, r, r * 0.6f, Col.A(c, t));
            Raylib.DrawEllipseLines((int)o.P.X, (int)o.P.Y, r * 0.5f, r * 0.3f, Col.A(c, t));
        }
        Fx.DrawGround();
        // shadows of everything with a body (drawn before bodies so they never overlap neighbors)
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>();
            for (int i = 0; i < ch.Count; i++)
                if (D.SeenAt(pos[i].V)) Shadow(pos[i].V, bod[i].Radius * (bod[i].Air > 0 ? 0.7f : 1f), bod[i].Air > 0 ? 0.22f : 0.35f);
        }
    }

    /// <summary>Telegraphs + falling meteors, drawn bright on top of the light mask so danger is always readable.</summary>
    private void DrawZonesTop()
    {
        foreach (ref var ch in W.Query(in QZone))
        {
            var pos = ch.GetSpan<Pos>(); var zs = ch.GetSpan<Zone>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V; var z = zs[i];
                float t = 1 - z.Timer / z.Max;
                if (z.Type == 2)
                {
                    var c = new Color(255, 70, 60, 255);
                    Raylib.DrawEllipse((int)p.X, (int)p.Y, z.Radius, z.Radius * 0.62f, Col.A(c, 0.14f));
                    Raylib.DrawEllipse((int)p.X, (int)p.Y, z.Radius * t, z.Radius * 0.62f * t, Col.A(c, 0.3f));
                    Raylib.DrawEllipseLines((int)p.X, (int)p.Y, z.Radius, z.Radius * 0.62f, Col.A(c, 0.9f));
                }
                else if (z.Type == 0)
                {
                    var c = new Color(255, 160, 70, 255);
                    Raylib.DrawEllipseLines((int)p.X, (int)p.Y, z.Radius, z.Radius * 0.62f, Col.A(c, 0.35f + 0.4f * t));
                    Raylib.DrawEllipse((int)p.X, (int)p.Y, z.Radius * t, z.Radius * 0.62f * t, Col.A(c, 0.12f));
                    // the meteor itself falls in from the top left
                    float h = (1 - t) * (1 - t) * 520;
                    var m = p + new Vector2(-h * 0.45f, -h);
                    for (int k = 1; k <= 4; k++) Ball(m + new Vector2(-k * 9, -k * 20) * (1 - t * 0.5f), 16 - k * 2.5f, 16 - k * 2.5f, new Color(255, 150 + k * 20, 80, (int)(200 - k * 40)));
                    Ball(m, 20, 20, new Color(255, 200, 120, 255));
                    Ball(m + new Vector2(-4, -4), 11, 11, new Color(255, 245, 210, 255));
                }
            }
        }
    }

    private void DrawProjectiles()
    {
        foreach (ref var ch in W.Query(in QProj))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var pr = ch.GetSpan<Proj>();
            for (int i = 0; i < ch.Count; i++)
            {
                var p = pos[i].V - new Vector2(0, pr[i].Z);
                var c = ProjColor(pr[i].Style);
                var v = vel[i].V; float sp = v.Length(); var dir = sp > 0 ? v / sp : Vector2.Zero;
                float r = pr[i].Radius;
                for (int k = 3; k >= 1; k--) Raylib.DrawCircleV(p - dir * k * r * 0.9f, r * (1 - k * 0.2f), Col.A(c, 0.25f));
                Raylib.DrawCircleV(p, r * 1.5f, Col.A(c, 0.25f));
                Raylib.DrawCircleV(p, r, c);
                Raylib.DrawCircleV(p - new Vector2(r * 0.25f), r * 0.5f, Col.Mix(c, Color.White, 0.7f));
            }
        }
    }

    // ------------------------------------------------------------------ light mask
    private void DrawLightMask(Camera2D cam, int sw, int sh, Vector2 tl, Vector2 br)
    {
        if (_rtW != sw || _rtH != sh)
        {
            if (_rtW > 0) Raylib.UnloadRenderTexture(_lightRt);
            _lightRt = Raylib.LoadRenderTexture(sw, sh); _rtW = sw; _rtH = sh;
        }
        var amb = Col.Mix(D.Theme.Ambient, Color.White, 0.22f);
        Raylib.BeginTextureMode(_lightRt);
        Raylib.ClearBackground(amb);
        Raylib.BeginMode2D(cam);
        Raylib.BeginBlendMode(BlendMode.Additive);
        for (int i = 0; i < 3; i++)
        {
            var e = Heroes[i]; var p = W.Get<Pos>(e).V; ref var b = ref W.Get<Body>(e);
            LightBlob(p - new Vector2(0, 10), b.Down ? 160 : 330, new Color(255, 236, 205, 255), 0.62f);
            if (b.Kind == Kind.Mage && !b.Down) LightBlob(p - new Vector2(0, 30), 120, Stats.HeroColor(Kind.Mage), 0.45f);
        }
        foreach (var (p, c, r) in D.Lights)
        {
            if (p.X < tl.X - r || p.X > br.X + r || p.Y < tl.Y - r || p.Y > br.Y + r || !D.SeenAt(p)) continue;
            LightBlob(p, r * 1.6f, c, 0.5f + 0.06f * MathF.Sin(RealTime * 2 + p.X));
        }
        foreach (ref var ch in W.Query(in QProj))
        {
            var pos = ch.GetSpan<Pos>(); var pr = ch.GetSpan<Proj>();
            for (int i = 0; i < ch.Count; i++) LightBlob(pos[i].V, 90, ProjColor(pr[i].Style), 0.5f);
        }
        foreach (ref var ch in W.Query(in QZone))
        {
            var pos = ch.GetSpan<Pos>(); var zs = ch.GetSpan<Zone>();
            for (int i = 0; i < ch.Count; i++)
            {
                var z = zs[i];
                if (z.Type == 1) LightBlob(pos[i].V, z.Radius * 1.5f, new Color(255, 230, 150, 255), 0.5f);
                else if (z.Type == 0) LightBlob(pos[i].V, z.Radius * 1.4f, new Color(255, 150, 70, 255), 0.25f + 0.5f * (1 - z.Timer / z.Max));
                else LightBlob(pos[i].V, z.Radius * 1.3f, new Color(255, 70, 60, 255), 0.35f);
            }
        }
        foreach (var (p, t) in _flashes) LightBlob(p, 420, new Color(255, 190, 120, 255), t * 2.2f);
        foreach (ref var ch in W.Query(in QLoot))
        {
            var pos = ch.GetSpan<Pos>(); var lt = ch.GetSpan<Loot>();
            for (int i = 0; i < ch.Count; i++) if (lt[i].Type == 1 && lt[i].Rarity >= 1) LightBlob(pos[i].V, 60 + lt[i].Rarity * 30, RarityColors[lt[i].Rarity], 0.4f);
        }
        foreach (ref var ch in W.Query(in QMon))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var ms = ch.GetSpan<Mon>();
            for (int i = 0; i < ch.Count; i++)
                if (ms[i].Elite || bod[i].Kind == Kind.Boss) LightBlob(pos[i].V, bod[i].Radius * 4, bod[i].Kind == Kind.Boss ? new Color(255, 90, 150, 255) : D.Theme.Accent, 0.3f);
        }
        Raylib.EndBlendMode();
        Raylib.EndMode2D();
        Raylib.EndTextureMode();

        Raylib.BeginBlendMode(BlendMode.Multiplied);
        Raylib.DrawTextureRec(_lightRt.Texture, new Rectangle(0, 0, sw, -sh), Vector2.Zero, Color.White);
        Raylib.EndBlendMode();
    }

    // ------------------------------------------------------------------ bodies
    private void DrawBody(Entity e)
    {
        ref var b = ref W.Get<Body>(e);
        var p = W.Get<Pos>(e).V;
        var foot = new Vector2(p.X, p.Y - b.Air);
        float t = RealTime + b.Seed;
        float hopN = MathF.Abs(MathF.Sin(t * (b.Team == Team.Monster ? 11f : 9f)));
        float hop = hopN * 4f * b.Moving;
        float r = b.Radius;
        float sq = 1 + 0.07f * (1 - hopN) * b.Moving;
        var face = b.Face.LengthSquared() > 0.01f ? Vector2.Normalize(b.Face) : new Vector2(0, 1);
        float lunge = b.Atk > 0 ? MathF.Sin(b.Atk * MathF.PI) * 6 : 0;
        var c = new Vector2(foot.X, foot.Y - r * 0.92f - hop) + face * lunge;

        if (b.Team == Team.Hero) { DrawHero(e, ref b, foot, c, r, sq, face, t); return; }
        var col = Flashed(MonColor(b.Kind, W.Get<Mon>(e).Elite), b.Flash);
        if (b.Slow > 0) col = Col.Mix(col, new Color(150, 210, 255, 255), 0.4f);
        switch (b.Kind)
        {
            case Kind.Skitter:
            {
                var legC = Col.Shade(col, 0.65f);
                for (int k = 0; k < 6; k++)
                {
                    float side = k < 3 ? -1 : 1; float fb = (k % 3 - 1) * 0.55f;
                    float step = MathF.Sin(t * 20 + k * 1.7f) * 3 * b.Moving;
                    var lp = new Vector2(foot.X + side * r * 1.0f + fb * 6, foot.Y - 2 + step * 0.4f);
                    Raylib.DrawLineEx(c + new Vector2(side * r * 0.3f, r * 0.3f), lp, 2.2f, legC);
                }
                Ball(c, r * 1.1f * sq, r * 0.8f / sq, col);
                Ball(c + new Vector2(-r * 0.2f, -r * 0.25f), r * 0.5f, r * 0.3f, Col.Lighten(col, 0.08f));
                Eyes(c, r * 0.8f, face, b, 4);
                break;
            }
            case Kind.Grunt:
            {
                Ball(new Vector2(foot.X - r * 0.45f, foot.Y - r * 0.2f), r * 0.35f, r * 0.28f, Col.Shade(col, 0.7f));
                Ball(new Vector2(foot.X + r * 0.45f, foot.Y - r * 0.2f), r * 0.35f, r * 0.28f, Col.Shade(col, 0.7f));
                Ball(c, r * sq, r / sq, col);
                Eyes(c + new Vector2(0, -r * 0.15f), r * 0.85f, face, b, 2);
                if (face.Y > -0.5f)   // tusks
                {
                    var m = c + new Vector2(face.X * r * 0.4f, r * 0.3f);
                    Tri(m + new Vector2(-r * 0.35f, 0), m + new Vector2(-r * 0.2f, 0), m + new Vector2(-r * 0.32f, -r * 0.4f), new Color(235, 225, 200, 255));
                    Tri(m + new Vector2(r * 0.35f, 0), m + new Vector2(r * 0.2f, 0), m + new Vector2(r * 0.32f, -r * 0.4f), new Color(215, 205, 180, 255));
                }
                break;
            }
            case Kind.Spitter:
            {
                var sac = Flashed(new Color(150, 200, 80, 255), b.Flash);
                Ball(c + new Vector2(-face.X * r * 0.5f, -r * 0.45f), r * 0.75f, r * 0.7f, Col.Shade(sac, 0.85f + 0.15f * MathF.Sin(t * 5)));
                Ball(c, r * sq, r / sq, col);
                Ball(c + face * r * 0.8f + new Vector2(0, r * 0.15f), r * 0.4f, r * 0.34f, Col.Lighten(col, 0.1f));
                Eyes(c + new Vector2(0, -r * 0.2f), r * 0.85f, face, b, 2);
                break;
            }
            case Kind.Brute:
            {
                var horn = Flashed(new Color(230, 220, 200, 255), b.Flash);
                Tri(c + new Vector2(-r * 0.6f, -r * 0.6f), c + new Vector2(-r * 0.25f, -r * 0.85f), c + new Vector2(-r * 0.8f, -r * 1.4f), horn);
                Tri(c + new Vector2(r * 0.6f, -r * 0.6f), c + new Vector2(r * 0.25f, -r * 0.85f), c + new Vector2(r * 0.8f, -r * 1.4f), Col.Shade(horn, 0.8f));
                float arm = W.Get<Mon>(e).Windup > 0 ? -r * 0.6f : 0;
                Ball(new Vector2(foot.X - r * 0.95f, c.Y + r * 0.2f + arm), r * 0.42f, r * 0.42f, Col.Shade(col, 0.85f));
                Ball(new Vector2(foot.X + r * 0.95f, c.Y + r * 0.2f + arm), r * 0.42f, r * 0.42f, Col.Shade(col, 0.8f));
                Ball(c, r * 1.05f * sq, r * 0.92f / sq, col);
                Eyes(c + new Vector2(0, -r * 0.1f), r * 0.75f, face, b, 2);
                break;
            }
            case Kind.Boss:
            {
                var m = W.Get<Mon>(e);
                float breathe = 1 + 0.03f * MathF.Sin(t * 2.5f);
                // spikes crown
                for (int k = -2; k <= 2; k++)
                {
                    var bp = c + new Vector2(k * r * 0.32f, -r * 0.7f);
                    Tri(bp + new Vector2(-r * 0.14f, 0), bp + new Vector2(r * 0.14f, 0), bp + new Vector2(k * r * 0.12f, -r * (0.55f - MathF.Abs(k) * 0.1f)), k < 0 ? new Color(255, 140, 200, 255) : new Color(210, 100, 160, 255));
                }
                Ball(new Vector2(foot.X - r * 0.9f, foot.Y - r * 0.4f + (m.Windup > 0 ? -r * 0.5f : 0)), r * 0.45f, r * 0.4f, Col.Shade(col, 0.8f));
                Ball(new Vector2(foot.X + r * 0.9f, foot.Y - r * 0.4f + (m.Windup > 0 ? -r * 0.5f : 0)), r * 0.45f, r * 0.4f, Col.Shade(col, 0.75f));
                Ball(c, r * breathe, r * 0.95f / breathe, col);
                Ball(c + new Vector2(r * 0.3f, r * 0.35f), r * 0.3f, r * 0.2f, Col.Shade(col, 0.85f));
                Ball(c + new Vector2(-r * 0.45f, r * 0.1f), r * 0.2f, r * 0.15f, Col.Shade(col, 0.85f));
                Eyes(c + new Vector2(0, -r * 0.15f), r * 0.6f, face, b, 3);
                break;
            }
        }
        if (W.Get<Mon>(e).Elite) Ball(c + new Vector2(0, -r * 1.15f), 5, 5, D.Theme.Accent);
    }

    /// <summary>Glowing monster eyes (always readable in the dark). n = 2 pair, 3/4 cluster.</summary>
    private void Eyes(Vector2 c, float r, Vector2 face, in Body b, int n)
    {
        if (face.Y < -0.6f) return;
        var center = c + new Vector2(face.X * r * 0.38f, -r * 0.1f + face.Y * r * 0.22f);
        var eye = b.Kind == Kind.Boss ? new Color(255, 120, 200, 255) : new Color(255, 214, 90, 255);
        float er = r * (n > 2 ? 0.17f : 0.22f);
        for (int k = 0; k < n; k++)
        {
            float off = n == 1 ? 0 : (k / (float)(n - 1) - 0.5f) * r * (n > 2 ? 0.9f : 0.62f);
            var ep = center + new Vector2(off * (1 - MathF.Abs(face.X) * 0.35f), n > 2 && k % 2 == 1 ? -er * 0.9f : 0);
            Raylib.DrawCircleV(ep, er * 1.15f, new Color(20, 14, 20, 255));
            Raylib.DrawCircleV(ep + face * er * 0.2f, er * 0.75f, eye);
        }
    }

    private void DrawHero(Entity e, ref Body b, Vector2 foot, Vector2 c, float r, float sq, Vector2 face, float t)
    {
        var hc = Flashed(Stats.HeroColor(b.Kind), b.Flash);
        ref var h = ref W.Get<Hero>(e);
        if (b.Down)
        {
            // lying flat, greyed, with a soft pulsing marker
            var lc = Col.Mix(hc, new Color(90, 90, 100, 255), 0.55f);
            Ball(new Vector2(foot.X, foot.Y - r * 0.4f), r * 1.3f, r * 0.55f, lc);
            Ball(new Vector2(foot.X - r * 0.9f, foot.Y - r * 0.6f), r * 0.55f, r * 0.45f, Col.Lighten(lc, 0.05f));
            float a = 0.5f + 0.5f * MathF.Sin(RealTime * 4);
            Raylib.DrawCircleLinesV(new Vector2(foot.X, foot.Y - r * 2.2f), 7 + a * 3, Col.A(hc, 0.8f));
            return;
        }
        if (b.Guard > 0) Raylib.DrawCircleLinesV(c, r * 1.5f + MathF.Sin(RealTime * 10) * 1.5f, new Color(255, 190, 110, 160));
        var skin = new Color(240, 205, 170, 255);
        bool back = face.Y < -0.55f;
        switch (b.Kind)
        {
            case Kind.Warrior:
            {
                var steel = Flashed(new Color(200, 205, 215, 255), b.Flash);
                var swordSide = face.X >= 0 ? 1f : -1f;
                // sword swing pose
                float swing = b.Atk > 0 ? (1 - b.Atk) * 2.2f - 1.1f : -0.6f;
                var hand = c + new Vector2(swordSide * r * 0.9f, r * 0.1f);
                var sdir = Vector2.Normalize(new Vector2(face.X + MathF.Cos(swing) * swordSide * 0.6f, face.Y * 0.6f - MathF.Sin(-swing) * 0.6f - 0.4f) + new Vector2(0.001f));
                void Sword() { Raylib.DrawLineEx(hand, hand + sdir * (r + 14), 4.5f, steel); Raylib.DrawLineEx(hand - sdir * 3, hand + sdir * 4, 6, new Color(120, 80, 50, 255)); }
                if (back) Sword();
                Ball(c, r * sq, r / sq, hc);
                // helmet with plume
                Ball(c + new Vector2(0, -r * 0.55f), r * 0.82f, r * 0.62f, steel);
                Ball(c + new Vector2(-face.X * r * 0.2f, -r * 1.15f), r * 0.35f, r * 0.28f, Flashed(new Color(255, 90, 70, 255), b.Flash));
                if (!back) Raylib.DrawRectangleRec(new Rectangle(c.X - r * 0.45f + face.X * r * 0.25f, c.Y - r * 0.5f, r * 0.9f, 3), new Color(40, 40, 50, 255));
                // shield on the other side
                var shieldC = c + new Vector2(-swordSide * r * 0.85f, r * 0.15f);
                Ball(shieldC, r * 0.55f, r * 0.7f, Flashed(new Color(150, 60, 50, 255), b.Flash));
                Ball(shieldC, r * 0.22f, r * 0.26f, steel);
                if (!back) Sword();
                break;
            }
            case Kind.Mage:
            {
                var robe = Flashed(Col.Shade(hc, 0.75f), b.Flash);
                var side = face.X >= 0 ? 1f : -1f;
                var staffBase = new Vector2(c.X + side * r * 0.95f, foot.Y - 2);
                var staffTop = staffBase + new Vector2(side * 2, -r * 3.0f) + (b.Atk > 0 ? face * 6 : Vector2.Zero);
                void Staff()
                {
                    Raylib.DrawLineEx(staffBase, staffTop, 3.5f, new Color(130, 95, 60, 255));
                    Raylib.DrawCircleV(staffTop, 9 + MathF.Sin(t * 6) * 1.2f, Col.A(new Color(200, 170, 255, 255), 0.35f));
                    Ball(staffTop, 5.5f, 5.5f, new Color(225, 205, 255, 255));
                }
                if (back) Staff();
                Ball(c + new Vector2(0, r * 0.15f), r * 1.05f * sq, r * 0.95f / sq, robe);
                Ball(c + new Vector2(0, -r * 0.35f), r * 0.62f, r * 0.55f, back ? robe : skin);
                if (!back) { Raylib.DrawCircleV(c + new Vector2(face.X * r * 0.25f - r * 0.2f, -r * 0.35f), 1.8f, new Color(40, 30, 50, 255)); Raylib.DrawCircleV(c + new Vector2(face.X * r * 0.25f + r * 0.2f, -r * 0.35f), 1.8f, new Color(40, 30, 50, 255)); }
                // pointy hat
                var hb = c + new Vector2(0, -r * 0.72f);
                Raylib.DrawEllipse((int)hb.X, (int)hb.Y, r * 1.05f, r * 0.3f, Flashed(Col.Shade(hc, 0.55f), b.Flash));
                Tri(hb + new Vector2(-r * 0.65f, 0), hb + new Vector2(r * 0.65f, 0), hb + new Vector2(-face.X * r * 0.5f - r * 0.2f, -r * 1.6f), Flashed(hc, b.Flash));
                Ball(hb + new Vector2(0, -r * 0.15f), r * 0.2f, r * 0.12f, new Color(255, 230, 120, 255));
                if (!back) Staff();
                break;
            }
            default:
            {
                var robe = Flashed(new Color(235, 240, 230, 255), b.Flash);
                var side = face.X >= 0 ? 1f : -1f;
                Ball(c + new Vector2(0, r * 0.15f), r * 1.05f * sq, r * 0.95f / sq, robe);
                Raylib.DrawRectangleRec(new Rectangle(c.X - r * 0.9f, c.Y + r * 0.1f, r * 1.8f, 3), hc);   // sash
                Ball(c + new Vector2(0, -r * 0.4f), r * 0.75f, r * 0.68f, Flashed(hc, b.Flash));           // hood
                if (!back)
                {
                    Ball(c + new Vector2(face.X * r * 0.3f, -r * 0.3f + face.Y * r * 0.05f), r * 0.45f, r * 0.42f, skin);
                    Raylib.DrawCircleV(c + new Vector2(face.X * r * 0.45f - r * 0.15f, -r * 0.32f), 1.7f, new Color(40, 30, 50, 255));
                    Raylib.DrawCircleV(c + new Vector2(face.X * r * 0.45f + r * 0.15f, -r * 0.32f), 1.7f, new Color(40, 30, 50, 255));
                }
                // halo
                var halo = c + new Vector2(0, -r * 1.35f + MathF.Sin(t * 3) * 1.5f);
                Raylib.DrawEllipseLines((int)halo.X, (int)halo.Y, r * 0.6f, r * 0.2f, new Color(255, 235, 140, 255));
                Raylib.DrawEllipseLines((int)halo.X, (int)halo.Y + 1, r * 0.6f, r * 0.2f, new Color(255, 215, 110, 255));
                // book / hand light
                Ball(c + new Vector2(side * r * 0.9f, r * 0.2f), r * 0.32f, r * 0.32f, new Color(255, 245, 190, 255));
                if (h.Channel > 0) Raylib.DrawCircleLinesV(c, r * 2 * (h.Channel / 2.2f) + 6, new Color(255, 240, 160, 220));
                break;
            }
        }
    }

    private void DrawLoot(Entity e)
    {
        var l = W.Get<Loot>(e); var p = W.Get<Pos>(e).V;
        var c = new Vector2(p.X, p.Y - 5 - l.Z);
        if (l.Type == 0)
        {
            Shadow(p, 5, 0.3f);
            Ball(c, 5, 4, new Color(255, 205, 70, 255));
            Ball(c + new Vector2(4, 2), 4, 3, new Color(235, 180, 50, 255));
            return;
        }
        Shadow(p, 9, 0.35f);
        var rc = RarityColors[l.Rarity];
        // small clay chest/bag tinted by rarity
        Ball(c + new Vector2(0, -2), 9, 8, Col.Mix(new Color(150, 110, 70, 255), rc, 0.35f));
        Raylib.DrawRectangleRec(new Rectangle(c.X - 9, c.Y - 3, 18, 3), Col.Shade(rc, 0.85f));
        Ball(c + new Vector2(0, -10), 4, 3, rc);
    }

    // ------------------------------------------------------------------ overlays (hp bars, labels)
    private void DrawOverlays()
    {
        // loot beams + labels (PoE style)
        var mw = MouseWorld;
        foreach (ref var ch in W.Query(in QLoot))
        {
            var pos = ch.GetSpan<Pos>(); var lt = ch.GetSpan<Loot>();
            for (int i = 0; i < ch.Count; i++)
            {
                var l = lt[i]; if (l.Type != 1 || !D.SeenAt(pos[i].V)) continue;
                var p = pos[i].V; var rc = RarityColors[l.Rarity];
                if (l.Rarity >= 2)
                {
                    float a = 0.35f + 0.15f * MathF.Sin(RealTime * 3 + p.X);
                    Raylib.DrawRectangleGradientV((int)p.X - 3, (int)p.Y - 260, 6, 255, Col.A(rc, 0), Col.A(rc, a));
                }
                string name = ItemName(l.NameId, l.Rarity);
                float size = 15;
                var m = Raylib.MeasureTextEx(_fBody, name, size, 0.5f);
                var r = new Rectangle(p.X - m.X / 2 - 6, p.Y - 44 - l.Z, m.X + 12, m.Y + 4);
                bool hover = Raylib.CheckCollisionPointRec(mw, r);
                Raylib.DrawRectangleRec(r, new Color(10, 10, 14, hover ? 245 : 205));
                Raylib.DrawRectangleLinesEx(r, 1, Col.A(rc, hover ? 1f : 0.7f));
                Raylib.DrawTextEx(_fBody, name, new Vector2(r.X + 6, r.Y + 2), size, 0.5f, rc);
            }
        }
        // hp bars
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>();
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i];
                if (!D.SeenAt(pos[i].V) || b.Down) continue;
                bool hero = b.Team == Team.Hero;
                if (!hero && (b.Hp >= b.MaxHp || b.Kind == Kind.Boss)) continue;
                var p = pos[i].V - new Vector2(0, b.Air);
                float w = hero ? 40 : Math.Max(26, b.Radius * 2.2f);
                float y = p.Y - b.Radius * (hero ? 2.9f : 2.3f) - 10;
                if (hero && b.Kind == Kind.Mage) y -= 12;
                var bg = new Rectangle(p.X - w / 2 - 1, y - 1, w + 2, hero ? 6 : 5);
                Raylib.DrawRectangleRec(bg, new Color(0, 0, 0, 190));
                float f = Math.Clamp(b.Hp / b.MaxHp, 0, 1);
                var fc = hero ? (f > 0.5f ? new Color(110, 230, 120, 255) : f > 0.25f ? new Color(240, 200, 80, 255) : new Color(240, 80, 70, 255)) : new Color(220, 60, 55, 255);
                Raylib.DrawRectangleRec(new Rectangle(bg.X + 1, bg.Y + 1, w * f, bg.Height - 2), fc);
            }
        }
    }
}
