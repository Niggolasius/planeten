using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

public sealed partial class Game
{
    private Font _fHead, _fBody;
    public bool ShowHelp, ShowDebug;
    private bool _summaryOpen;
    private readonly List<(string Name, int Rarity, float Life)> _feed = new();
    public readonly float[] HeroPulse = new float[3];
    public readonly float[] SkillPulse = new float[9];

    private struct Toastie { public string S; public float Life, Max; }
    private readonly List<Toastie> _toasts = new();

    private struct Btn { public Rectangle R; public Spring S; public float Hover; public bool Down; }
    private readonly Btn[] _stanceBtn = new Btn[3], _autoBtn = new Btn[3], _cardBtn = new Btn[3];
    private Btn _next, _retry;
    private double _cardClickTime; private int _cardClickIdx = -1;

    private static readonly Color Panel = new(16, 18, 26, 236);
    private static readonly Color PanelLine = new(64, 70, 92, 255);
    private static readonly Color TextMain = new(234, 236, 244, 255);
    private static readonly Color TextDim = new(150, 156, 176, 255);

    private void LoadUi()
    {
        string dir = Path.Combine(AppContext.BaseDirectory, "assets", "fonts");
        _fHead = LoadFont(Path.Combine(dir, "Exo2-Bold.ttf"));
        _fBody = LoadFont(Path.Combine(dir, "Inter-Medium.ttf"));
        InitTextures();
    }

    private static Font LoadFont(string path)
    {
        if (!File.Exists(path)) return Raylib.GetFontDefault();
        var cps = Enumerable.Range(32, 95).Concat(new[] { 0xB7, 0x2013, 0x2014, 0xD7, 0x2192 }).ToArray();
        var f = Raylib.LoadFontEx(path, 64, cps, cps.Length);
        Raylib.GenTextureMipmaps(ref f.Texture);
        Raylib.SetTextureFilter(f.Texture, TextureFilter.Trilinear);
        return f;
    }

    private void UnloadUi() { Raylib.UnloadFont(_fHead); Raylib.UnloadFont(_fBody); UnloadTextures(); }

    public void Toast(string s, float life)
    {
        if (_toasts.Count > 0 && _toasts[^1].S == s) { var t = _toasts[^1]; t.Life = t.Max = life; _toasts[^1] = t; return; }
        _toasts.Add(new Toastie { S = s, Life = life, Max = life });
        if (_toasts.Count > 3) _toasts.RemoveAt(0);
    }

    // ------------------------------------------------------------------ layout
    private const float CardW = 316, CardH = 104, CardGap = 10;
    private Rectangle CardRect(int i)
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        float total = CardW * 3 + CardGap * 2;
        return new Rectangle(sw / 2f - total / 2 + i * (CardW + CardGap), sh - CardH - 14, CardW, CardH);
    }
    private Rectangle MiniRect => new(Raylib.GetScreenWidth() - 14 - 240, 14, 240, 180);

    public bool MouseOverUi(Vector2 m)
    {
        if (_summaryOpen) return true;
        if (m.Y < 44 && m.X < 560) return true;
        for (int i = 0; i < 3; i++) if (Raylib.CheckCollisionPointRec(m, CardRect(i))) return true;
        return Raylib.CheckCollisionPointRec(m, MiniRect);
    }

    private bool UpdateButton(ref Btn b, bool enabled, float dt)
    {
        var m = Raylib.GetMousePosition();
        bool over = Raylib.CheckCollisionPointRec(m, b.R);
        b.Hover += ((over && enabled ? 1f : 0f) - b.Hover) * Math.Min(1, dt * 14);
        bool clicked = false;
        if (over && Raylib.IsMouseButtonPressed(MouseButton.Left)) b.Down = true;
        if (b.Down && Raylib.IsMouseButtonReleased(MouseButton.Left))
        {
            if (over) { clicked = true; b.S.V += 2.5f; }   // springy release with overshoot
            b.Down = false;
        }
        float target = b.Down && over ? -0.07f : b.Hover * 0.025f;
        b.S.Step(target, dt);
        return clicked && enabled;
    }

    private void UpdateUi(float dt)
    {
        for (int i = _toasts.Count - 1; i >= 0; i--) { var t = _toasts[i]; t.Life -= dt; if (t.Life <= 0) _toasts.RemoveAt(i); else _toasts[i] = t; }
        for (int i = _feed.Count - 1; i >= 0; i--) { var f = _feed[i]; f.Life -= dt; if (f.Life <= 0) _feed.RemoveAt(i); else _feed[i] = f; }
        for (int i = _flashes.Count - 1; i >= 0; i--) { var f = _flashes[i]; f.T -= dt; if (f.T <= 0) _flashes.RemoveAt(i); else _flashes[i] = f; }
        for (int i = 0; i < 3; i++) HeroPulse[i] = Math.Max(0, HeroPulse[i] - dt * 4);
        for (int i = 0; i < 9; i++) SkillPulse[i] = Math.Max(0, SkillPulse[i] - dt * 4);

        if (_summaryOpen)
        {
            int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
            var pr = SummaryRect(sw, sh);
            _next.R = new Rectangle(pr.X + pr.Width - 24 - 210, pr.Y + pr.Height - 24 - 52, 210, 52);
            _retry.R = new Rectangle(_next.R.X - 12 - 170, _next.R.Y, 170, 52);
            if (UpdateButton(ref _next, true, dt) || Raylib.IsKeyPressed(KeyboardKey.Enter)) { _summaryOpen = false; NewDungeon(Environment.TickCount); }
            else if (UpdateButton(ref _retry, true, dt)) { _summaryOpen = false; NewDungeon(Seed); }
            return;
        }
        bool shift = Raylib.IsKeyDown(KeyboardKey.LeftShift) || Raylib.IsKeyDown(KeyboardKey.RightShift);
        for (int i = 0; i < 3; i++)
        {
            var cr = CardRect(i);
            _stanceBtn[i].R = new Rectangle(cr.X + cr.Width - 104, cr.Y + 12, 92, 36);
            _autoBtn[i].R = new Rectangle(cr.X + cr.Width - 104, cr.Y + 56, 92, 36);
            _cardBtn[i].R = new Rectangle(cr.X, cr.Y, cr.Width - 112, cr.Height);
            if (UpdateButton(ref _stanceBtn[i], true, dt)) CycleStance(i);
            if (UpdateButton(ref _autoBtn[i], true, dt)) ToggleAuto(i);
            if (UpdateButton(ref _cardBtn[i], true, dt))
            {
                double now = Raylib.GetTime();
                if (_cardClickIdx == i && now - _cardClickTime < 0.35) CenterOn(i);
                _cardClickIdx = i; _cardClickTime = now;
                SelectHero(i, shift);
            }
        }
    }

    // ------------------------------------------------------------------ helpers
    private void T(Font f, string s, float x, float y, float size, Color c) => Raylib.DrawTextEx(f, s, new Vector2(MathF.Round(x), MathF.Round(y)), size, 0.5f, c);
    private float Tw(Font f, string s, float size) => Raylib.MeasureTextEx(f, s, size, 0.5f).X;
    private void TC(Font f, string s, float cx, float y, float size, Color c) => T(f, s, cx - Tw(f, s, size) / 2, y, size, c);

    private static void PanelRect(Rectangle r)
    {
        Raylib.DrawRectangleRec(new Rectangle(r.X, r.Y + 3, r.Width, r.Height), new Color(0, 0, 0, 90));
        Raylib.DrawRectangleRec(r, Panel);
        Raylib.DrawRectangleLinesEx(r, 1, PanelLine);
    }

    private static Rectangle Scaled(Rectangle r, float s)
    {
        var c = new Vector2(r.X + r.Width / 2, r.Y + r.Height / 2);
        return new Rectangle(c.X - r.Width * s / 2, c.Y - r.Height * s / 2, r.Width * s, r.Height * s);
    }

    private void DrawButton(ref Btn b, string label, string? sub, Color accent, bool on, bool primary = false)
    {
        var rr = Scaled(b.R, 1 + b.S.X);
        var bg = primary ? Col.Shade(accent, 0.55f) : on ? Col.Mix(new Color(32, 36, 50, 255), accent, 0.22f) : new Color(30, 33, 44, 255);
        bg = Col.Mix(bg, Col.Lighten(bg, 0.08f), b.Hover);
        float press = Math.Clamp(-b.S.X / 0.07f, 0, 1);
        Raylib.DrawRectangleRounded(new Rectangle(rr.X, rr.Y + 3 - 2 * press, rr.Width, rr.Height), 0.16f, 4, new Color(0, 0, 0, 110));
        Raylib.DrawRectangleRounded(rr, 0.16f, 4, bg);
        Raylib.DrawRectangleRoundedLinesEx(rr, 0.16f, 4, 1, Col.Mix(PanelLine, accent, (on ? 0.55f : 0.2f) + 0.35f * b.Hover));
        Raylib.DrawRectangle((int)(rr.X + 4), (int)(rr.Y + 1), (int)(rr.Width - 8), 1, new Color(255, 255, 255, 36));
        float s = 1 + b.S.X;
        var cy = rr.Y + rr.Height / 2;
        if (sub != null)
        {
            TC(_fBody, sub, rr.X + rr.Width / 2, cy - 15 * s, 11 * s, TextDim);
            TC(_fHead, label, rr.X + rr.Width / 2, cy - 2 * s, 15 * s, on ? Col.Lighten(accent, 0.1f) : TextMain);
        }
        else TC(_fHead, label, rr.X + rr.Width / 2, cy - 9 * s, 18 * s, TextMain);
    }

    private static Color SkillColor(Kind k, int s) => (k, s) switch
    {
        (Kind.Warrior, 1) => new Color(255, 150, 90, 255),
        (Kind.Warrior, _) => new Color(255, 200, 110, 255),
        (Kind.Mage, 1) => new Color(255, 140, 70, 255),
        (Kind.Mage, 2) => new Color(150, 160, 255, 255),
        (Kind.Mage, _) => new Color(150, 220, 255, 255),
        (Kind.Healer, 1) => new Color(130, 240, 150, 255),
        (Kind.Healer, 2) => new Color(255, 230, 140, 255),
        _ => new Color(255, 245, 200, 255),
    };

    private void SkillIcon(Rectangle r, Kind k, int s)
    {
        var c = new Vector2(r.X + r.Width / 2, r.Y + r.Height / 2);
        var col = SkillColor(k, s);
        switch (k, s)
        {
            case (Kind.Warrior, 1): Tri(c + new Vector2(-9, 8), c + new Vector2(9, 8), c + new Vector2(0, -9), col); Raylib.DrawLineEx(c + new Vector2(-11, 10), c + new Vector2(11, 10), 3, col); break;
            case (Kind.Warrior, _): for (int i = 0; i < 3; i++) Raylib.DrawRing(c + new Vector2(-6, 0), 5 + i * 5, 7 + i * 5, -50, 50, 12, col); break;
            case (Kind.Mage, 1): Ball(c + new Vector2(2, 3), 8, 8, col); Raylib.DrawLineEx(c + new Vector2(-2, -1), c + new Vector2(-10, -11), 3, Col.A(col, 0.6f)); break;
            case (Kind.Mage, 2): Raylib.DrawLineStrip(new[] { c + new Vector2(-4, -11), c + new Vector2(3, -2), c + new Vector2(-3, 1), c + new Vector2(5, 11) }, 4, col); Raylib.DrawLineEx(c + new Vector2(-4, -11), c + new Vector2(3, -2), 3, col); Raylib.DrawLineEx(c + new Vector2(3, -2), c + new Vector2(-3, 1), 3, col); Raylib.DrawLineEx(c + new Vector2(-3, 1), c + new Vector2(5, 11), 3, col); break;
            case (Kind.Mage, _): for (int i = 0; i < 6; i++) { float a = i * MathF.Tau / 6; Raylib.DrawLineEx(c, c + new Vector2(MathF.Cos(a), MathF.Sin(a)) * 11, 3, col); } break;
            case (Kind.Healer, 1): Raylib.DrawRectangleRec(new Rectangle(c.X - 3, c.Y - 10, 6, 20), col); Raylib.DrawRectangleRec(new Rectangle(c.X - 10, c.Y - 3, 20, 6), col); break;
            case (Kind.Healer, 2): Raylib.DrawEllipseLines((int)c.X, (int)c.Y + 2, 11, 7, col); Raylib.DrawEllipseLines((int)c.X, (int)c.Y + 2, 6, 4, col); Raylib.DrawLineEx(c + new Vector2(0, -12), c + new Vector2(0, 0), 3, col); break;
            default: Raylib.DrawEllipseLines((int)c.X, (int)c.Y - 7, 8, 3, col); Ball(c + new Vector2(0, 4), 6, 7, col); break;
        }
    }

    // ================================================================== HUD
    public void DrawUi()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        // box select + attack cursor
        if (BoxActive(out var box))
        {
            Raylib.DrawRectangleRec(box, new Color(120, 230, 140, 30));
            Raylib.DrawRectangleLinesEx(box, 1, new Color(140, 240, 160, 200));
        }
        var mp = Raylib.GetMousePosition();
        if (_attackMode)
        {
            var c = new Color(255, 90, 80, 255);
            Raylib.DrawCircleLinesV(mp, 12, c); Raylib.DrawCircleLinesV(mp, 11, c);
            Raylib.DrawLineEx(mp - new Vector2(18, 0), mp - new Vector2(7, 0), 2, c); Raylib.DrawLineEx(mp + new Vector2(7, 0), mp + new Vector2(18, 0), 2, c);
            Raylib.DrawLineEx(mp - new Vector2(0, 18), mp - new Vector2(0, 7), 2, c); Raylib.DrawLineEx(mp + new Vector2(0, 7), mp + new Vector2(0, 18), 2, c);
            T(_fBody, "Attack-move: left click", mp.X + 20, mp.Y + 10, 13, c);
        }

        // top bar
        var tb = new Rectangle(14, 14, 540, 46);
        PanelRect(tb);
        T(_fHead, D.Theme.Name.ToUpperInvariant(), tb.X + 14, tb.Y + 6, 18, Col.Lighten(D.Theme.Accent, 0.1f));
        int cleared = D.Rooms.Count(r => r.Cleared);
        T(_fBody, $"Rooms {cleared}/{D.Rooms.Count - 1}  ·  Kills {Kills}  ·  {(int)Time / 60}:{(int)Time % 60:00}", tb.X + 14, tb.Y + 27, 13, TextDim);
        float gx = tb.X + 300;
        Ball(new Vector2(gx, tb.Y + 23), 8, 7, new Color(255, 205, 70, 255));
        T(_fHead, Gold.ToString(), gx + 14, tb.Y + 12, 20, new Color(255, 220, 120, 255));
        float ix = gx + 100;
        Ball(new Vector2(ix, tb.Y + 24), 9, 8, new Color(150, 110, 70, 255));
        Raylib.DrawRectangleRec(new Rectangle(ix - 9, tb.Y + 21, 18, 3), RarityColors[1]);
        Ball(new Vector2(ix, tb.Y + 15), 4, 3, RarityColors[1]);
        T(_fHead, Items.Count.ToString(), ix + 14, tb.Y + 12, 20, TextMain);
        int uniques = Items.Count(x => x.Rarity == 3);
        if (uniques > 0) T(_fBody, $"{uniques} unique", ix + 46, tb.Y + 17, 13, RarityColors[3]);

        DrawBossBar(sw);
        DrawMinimap();
        DrawFeed(sw);
        for (int i = 0; i < 3; i++) DrawCard(i);

        // toasts
        float ty = 80;
        foreach (var t in _toasts)
        {
            float a = Math.Min(1, t.Life * 2) * Math.Min(1, (t.Max - t.Life) * 6);
            float w = Tw(_fHead, t.S, 20) + 36;
            var r = new Rectangle(sw / 2f - w / 2, ty, w, 38);
            Raylib.DrawRectangleRec(r, new Color(14, 16, 24, (int)(220 * a)));
            Raylib.DrawRectangleLinesEx(r, 1, Col.A(D.Theme.Accent, 0.5f * a));
            TC(_fHead, t.S, sw / 2f, ty + 9, 20, Col.A(TextMain, a));
            ty += 44;
        }

        T(_fBody, "F1 controls  ·  P pause  ·  F5 new dungeon", 16, sh - 26, 13, new Color(150, 156, 176, 170));
        if (ShowHelp) DrawHelp(sw, sh);
        if (Paused && !_summaryOpen)
        {
            Raylib.DrawRectangle(0, 0, sw, sh, new Color(0, 0, 0, 110));
            TC(_fHead, "PAUSED", sw / 2f, sh / 2f - 40, 44, TextMain);
            TC(_fBody, "Press P to continue. You can still give orders.", sw / 2f, sh / 2f + 12, 16, TextDim);
        }
        if (ShowDebug) T(_fBody, $"{Raylib.GetFPS()} fps  sim {SimMs:0.00} ms  monsters {MonSet.N}  fx {Fx.ChunkCount}", 16, 70, 14, TextDim);
        if (_summaryOpen) DrawSummary(sw, sh);
    }

    private void DrawCard(int i)
    {
        var e = Heroes[i];
        ref var b = ref W.Get<Body>(e); ref var h = ref W.Get<Hero>(e);
        var hc = Stats.HeroColor(b.Kind);
        var r = Scaled(CardRect(i), 1 + _cardBtn[i].S.X * 0.3f);
        PanelRect(r);
        if (b.Selected)
        {
            Raylib.DrawRectangleLinesEx(r, 2, hc);
            Raylib.DrawRectangle((int)r.X, (int)r.Y, (int)r.Width, 3, hc);
        }
        else if (_cardBtn[i].Hover > 0.05f) Raylib.DrawRectangleLinesEx(r, 1, Col.A(hc, 0.5f * _cardBtn[i].Hover));
        // portrait
        var pc = new Vector2(r.X + 38, r.Y + 46);
        Raylib.DrawRectangleRec(new Rectangle(r.X + 10, r.Y + 12, 56, 56), Col.Mix(new Color(24, 26, 36, 255), hc, 0.18f));
        Ball(pc + new Vector2(0, 6), 17, 16, b.Down ? new Color(110, 110, 120, 255) : hc);
        Ball(pc + new Vector2(0, -10), 12, 10, b.Kind == Kind.Warrior ? new Color(200, 205, 215, 255) : b.Kind == Kind.Mage ? Col.Shade(hc, 0.6f) : hc);
        if (b.Kind == Kind.Mage) Tri(pc + new Vector2(-11, -12), pc + new Vector2(11, -12), pc + new Vector2(-3, -34), hc);
        if (b.Kind == Kind.Healer) Raylib.DrawEllipseLines((int)pc.X, (int)pc.Y - 26, 10, 3, new Color(255, 235, 140, 255));
        Raylib.DrawRectangleRounded(new Rectangle(r.X + 10, r.Y + 74, 20, 18), 0.25f, 3, new Color(0, 0, 0, 120));
        TC(_fHead, (i + 1).ToString(), r.X + 20, r.Y + 75, 15, hc);
        T(_fBody, b.Down ? "down" : h.Stance == Stance.Passive ? "passive" : h.Order == Order.Move ? "move" : h.Order == Order.AttackMove ? "a-move" : h.Order == Order.Attack ? "attack" : "ready", r.X + 34, r.Y + 77, 11, TextDim);

        // name + hp
        float x = r.X + 76;
        T(_fHead, Stats.All[b.Kind].Name.ToUpperInvariant(), x, r.Y + 10, 16, b.Down ? TextDim : TextMain);
        if (b.Down) T(_fBody, h.Channel > 0 ? "being revived" : "DOWN", x + 90, r.Y + 13, 12, new Color(255, 110, 100, 255));
        var hb = new Rectangle(x, r.Y + 32, 100, 9);
        Raylib.DrawRectangleRec(hb, new Color(0, 0, 0, 160));
        float f = Math.Clamp(b.Hp / b.MaxHp, 0, 1);
        Raylib.DrawRectangleRec(new Rectangle(hb.X, hb.Y, hb.Width * f, hb.Height), f > 0.5f ? new Color(110, 230, 120, 255) : f > 0.25f ? new Color(240, 200, 80, 255) : new Color(240, 80, 70, 255));
        T(_fBody, $"{(int)b.Hp}", hb.X + hb.Width + 6, hb.Y - 3, 12, TextDim);

        // skills
        int n = SkillCount(b.Kind);
        string[] keys = { "Q", "W", "E" };
        for (int s = 1; s <= n; s++)
        {
            float pulse = SkillPulse[i * 3 + s - 1];
            var sr = Scaled(new Rectangle(x + (s - 1) * 44, r.Y + 52, 38, 38), 1 + pulse * 0.15f);
            float cd = Cd(h, s), max = Stats.SkillCd[(int)b.Kind][s];
            bool ready = cd <= 0.05f;
            var sc = SkillColor(b.Kind, s);
            Raylib.DrawRectangleRec(sr, ready ? Col.Mix(new Color(26, 28, 38, 255), sc, 0.16f) : new Color(22, 24, 32, 255));
            SkillIcon(sr, b.Kind, s);
            if (!ready && max > 0)
            {
                float frac = Math.Clamp(cd / max, 0, 1);
                Raylib.DrawRectangleRec(new Rectangle(sr.X, sr.Y + sr.Height * (1 - frac), sr.Width, sr.Height * frac), new Color(0, 0, 0, 150));
                TC(_fHead, cd >= 1 ? ((int)MathF.Ceiling(cd)).ToString() : cd.ToString("0.0"), sr.X + sr.Width / 2, sr.Y + 11, 15, TextMain);
            }
            Raylib.DrawRectangleLinesEx(sr, 1, ready ? Col.A(sc, 0.8f) : PanelLine);
            T(_fHead, keys[s - 1], sr.X + 3, sr.Y + 1, 11, ready ? sc : TextDim);
        }
        // skill name tooltip on hover
        var m = Raylib.GetMousePosition();
        for (int s = 1; s <= n; s++)
        {
            var sr = new Rectangle(x + (s - 1) * 44, r.Y + 52, 38, 38);
            if (!Raylib.CheckCollisionPointRec(m, sr)) continue;
            string name = Stats.Skills[(int)b.Kind][s];
            float w = Tw(_fBody, name, 14) + 16;
            var tr = new Rectangle(sr.X + sr.Width / 2 - w / 2, sr.Y - 34, w, 26);
            Raylib.DrawRectangleRec(tr, new Color(10, 10, 14, 240)); Raylib.DrawRectangleLinesEx(tr, 1, PanelLine);
            TC(_fBody, name, tr.X + w / 2, tr.Y + 5, 14, TextMain);
        }

        var stanceCol = h.Stance switch { Stance.Aggressive => new Color(255, 120, 90, 255), Stance.Defensive => new Color(110, 180, 255, 255), _ => new Color(170, 170, 180, 255) };
        DrawButton(ref _stanceBtn[i], h.Stance.ToString(), "Stance (D)", stanceCol, true);
        DrawButton(ref _autoBtn[i], h.Auto ? "ON" : "OFF", "Auto skills (T)", new Color(130, 230, 150, 255), h.Auto);
    }

    private void DrawBossBar(int sw)
    {
        foreach (ref var ch in W.Query(in QMon))
        {
            var bod = ch.GetSpan<Body>(); var ms = ch.GetSpan<Mon>();
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Kind != Kind.Boss || !ms[i].Aggro || bod[i].Hp <= 0) continue;
                float w = 520; var r = new Rectangle(sw / 2f - w / 2, 22, w, 20);
                TC(_fHead, "HIVE LORD", sw / 2f, 0 + 2, 18, new Color(255, 150, 200, 255));
                Raylib.DrawRectangleRec(new Rectangle(r.X - 2, r.Y - 2, r.Width + 4, r.Height + 4), new Color(0, 0, 0, 200));
                float f = bod[i].Hp / bod[i].MaxHp;
                Raylib.DrawRectangleGradientH((int)r.X, (int)r.Y, (int)(r.Width * f), (int)r.Height, new Color(170, 40, 90, 255), new Color(240, 80, 140, 255));
                Raylib.DrawRectangleLinesEx(r, 1, new Color(255, 150, 200, 160));
                return;
            }
        }
    }

    private void DrawMinimap()
    {
        var mr = MiniRect;
        PanelRect(mr);
        float s = Math.Min((mr.Width - 12) / D.W, (mr.Height - 12) / D.H);
        float ox = mr.X + (mr.Width - D.W * s) / 2, oy = mr.Y + (mr.Height - D.H * s) / 2;
        var fl = Col.Lighten(D.Theme.Floor, 0.12f);
        for (int y = 0; y < D.H; y++)
            for (int x = 0; x < D.W; x++)
                if (D.Seen[y * D.W + x] && D.Floor(x, y)) Raylib.DrawRectangleRec(new Rectangle(ox + x * s, oy + y * s, s + 0.5f, s + 0.5f), fl);
        foreach (var room in D.Rooms)
            if (room.Boss && D.SeenAt(room.Center)) { var c = new Vector2(ox + room.Center.X / Dungeon.T * s, oy + room.Center.Y / Dungeon.T * s); Raylib.DrawCircleV(c, 4, new Color(255, 90, 150, 255)); }
        for (int i = 0; i < MonSet.N; i++)
        {
            var p = MonSet.Pos(i); if (!D.SeenAt(p)) continue;
            Raylib.DrawRectangleRec(new Rectangle(ox + p.X / Dungeon.T * s - 1, oy + p.Y / Dungeon.T * s - 1, 2, 2), new Color(230, 70, 60, 255));
        }
        for (int i = 0; i < 3; i++)
        {
            var p = W.Get<Pos>(Heroes[i]).V;
            Raylib.DrawCircleV(new Vector2(ox + p.X / Dungeon.T * s, oy + p.Y / Dungeon.T * s), 3, Stats.HeroColor(W.Get<Body>(Heroes[i]).Kind));
        }
        // camera frame
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        var tl = Raylib.GetScreenToWorld2D(Vector2.Zero, Cam); var br = Raylib.GetScreenToWorld2D(new Vector2(sw, sh), Cam);
        var fr = new Rectangle(ox + tl.X / Dungeon.T * s, oy + tl.Y / Dungeon.T * s, (br.X - tl.X) / Dungeon.T * s, (br.Y - tl.Y) / Dungeon.T * s);
        Raylib.BeginScissorMode((int)mr.X, (int)mr.Y, (int)mr.Width, (int)mr.Height);
        Raylib.DrawRectangleLinesEx(fr, 1, new Color(255, 255, 255, 120));
        Raylib.EndScissorMode();
        // click to move the camera
        var m = Raylib.GetMousePosition();
        if (!_summaryOpen && Raylib.IsMouseButtonDown(MouseButton.Left) && Raylib.CheckCollisionPointRec(m, mr) && !_boxing)
        { Cam.Target = new Vector2((m.X - ox) / s * Dungeon.T, (m.Y - oy) / s * Dungeon.T); FollowCam = false; }
    }

    private void DrawFeed(int sw)
    {
        float y = MiniRect.Y + MiniRect.Height + 12;
        foreach (var (name, rar, life) in _feed)
        {
            float a = Math.Min(1, life);
            float w = Tw(_fBody, name, 15) + 24;
            var r = new Rectangle(sw - 14 - w, y, w, 26);
            Raylib.DrawRectangleRec(r, new Color(10, 10, 14, (int)(215 * a)));
            Raylib.DrawRectangle((int)r.X, (int)r.Y, 3, (int)r.Height, Col.A(RarityColors[rar], a));
            T(_fBody, name, r.X + 13, r.Y + 5, 15, Col.A(RarityColors[rar], a));
            y += 30;
        }
    }

    private void DrawHelp(int sw, int sh)
    {
        string[] lines =
        {
            "Left click / drag       select heroes (Shift adds)",
            "1 2 3  ·  4             select one hero  ·  select all (double tap centers)",
            "Right click             move  ·  on a monster: attack it",
            "A + left click          attack-move (fight everything on the way)",
            "S                       stop",
            "Q W E                   cast a skill of the selected heroes at the mouse",
            "D  ·  T                 change stance  ·  auto skills on/off",
            "Space  ·  F             center camera  ·  follow camera",
            "Arrows / edge / middle  move camera, wheel zooms",
            "",
            "Aggressive: chase anything in sight.  Defensive: only hit what comes close.",
            "Passive: never attack (good for running away).",
        };
        float w = 640, h = 30 + lines.Length * 22 + 20;
        var r = new Rectangle(sw / 2f - w / 2, sh / 2f - h / 2 - 60, w, h);
        PanelRect(r);
        T(_fHead, "CONTROLS", r.X + 20, r.Y + 14, 18, TextMain);
        for (int i = 0; i < lines.Length; i++) T(_fBody, lines[i], r.X + 20, r.Y + 44 + i * 22, 14, i >= 10 ? TextDim : TextMain);
    }

    private static Rectangle SummaryRect(int sw, int sh) => new(sw / 2f - 300, sh / 2f - 270, 600, 540);

    private void DrawSummary(int sw, int sh)
    {
        Raylib.DrawRectangle(0, 0, sw, sh, new Color(0, 0, 0, 150));
        var r = SummaryRect(sw, sh);
        PanelRect(r);
        bool won = Phase == Phase.Won;
        T(_fHead, won ? "DUNGEON CLEARED" : "PARTY WIPED", r.X + 24, r.Y + 20, 30, won ? new Color(255, 220, 120, 255) : new Color(255, 110, 100, 255));
        T(_fBody, $"{D.Theme.Name}  ·  {(int)Time / 60}:{(int)Time % 60:00}  ·  {Kills} kills  ·  {Gold} gold", r.X + 24, r.Y + 60, 15, TextDim);
        T(_fHead, $"LOOT ({Items.Count})", r.X + 24, r.Y + 96, 16, TextMain);
        var sorted = Items.OrderByDescending(x => x.Rarity).ToList();
        int max = 14;
        for (int i = 0; i < Math.Min(max, sorted.Count); i++)
        {
            int col = i / 7, row = i % 7;
            var it = sorted[i];
            float x = r.X + 24 + col * 280, y = r.Y + 126 + row * 30;
            Raylib.DrawRectangle((int)x, (int)y + 4, 3, 18, RarityColors[it.Rarity]);
            T(_fBody, it.Name, x + 10, y + 4, 15, RarityColors[it.Rarity]);
        }
        if (sorted.Count > max) T(_fBody, $"+ {sorted.Count - max} more", r.X + 24, r.Y + 126 + 7 * 30 + 4, 14, TextDim);
        if (Items.Count == 0) T(_fBody, "Nothing this time.", r.X + 24, r.Y + 130, 15, TextDim);
        DrawButton(ref _retry, "Retry", null, new Color(150, 160, 190, 255), false);
        DrawButton(ref _next, "Next dungeon", null, D.Theme.Accent, true, primary: true);
    }
}
