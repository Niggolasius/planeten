using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public sealed partial class Game
{
    private Font _fHead, _fBody;
    public bool ShowHelp, ShowDebug;
    private bool _confirmLaunch;
    private bool _summaryOpen;

    private struct Toastie { public string S; public float Life, Max; }
    private readonly List<Toastie> _toasts = new();

    private struct Btn { public Rectangle R; public Spring S; public float Hover; public bool Down; }
    private readonly Btn[] _cmd = new Btn[7];
    private Btn _yes, _no, _next, _retry;

    private static readonly Color Panel = new(18, 22, 32, 232);
    private static readonly Color PanelLine = new(70, 82, 104, 255);
    private static readonly Color TextMain = new(232, 236, 244, 255);
    private static readonly Color TextDim = new(150, 160, 178, 255);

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

    private void UnloadUi()
    {
        Raylib.UnloadFont(_fHead); Raylib.UnloadFont(_fBody);
        Raylib.UnloadTexture(_ball); Raylib.UnloadTexture(_shadow);
    }

    public void Toast(string s, float life)
    {
        if (_toasts.Count > 0 && _toasts[^1].S == s) { var t = _toasts[^1]; t.Life = t.Max = life; _toasts[^1] = t; return; }
        _toasts.Add(new Toastie { S = s, Life = life, Max = life });
        if (_toasts.Count > 4) _toasts.RemoveAt(0);
    }

    private void PulseButton(int idx) { if (idx >= 0 && idx < _cmd.Length) _cmd[idx].S.V -= 3.2f; }

    private void OpenSummary() { _summaryOpen = true; _confirmLaunch = false; }

    // ------------------------------------------------------------------ layout
    private void Layout()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        float bw = 78, bh = 60, gap = 6;
        float x0 = sw - 12 - (bw * 3 + gap * 2) - 12, y0 = sh - 12 - (bh * 3 + gap * 2) - 12;
        for (int i = 0; i < 6; i++)
            _cmd[i].R = new Rectangle(x0 + 12 + (i % 3) * (bw + gap), y0 + 12 + (i / 3) * (bh + gap), bw, bh);
        _cmd[6].R = new Rectangle(x0 + 12, y0 + 12 + 2 * (bh + gap), bw * 3 + gap * 2, bh);
    }

    private Rectangle CmdPanel => new(_cmd[0].R.X - 12, _cmd[0].R.Y - 12, _cmd[2].R.X + _cmd[2].R.Width - _cmd[0].R.X + 24, _cmd[6].R.Y + _cmd[6].R.Height - _cmd[0].R.Y + 24);
    private Rectangle MiniRect => new(12, Raylib.GetScreenHeight() - 12 - 212, 212, 212);
    private Rectangle SelRect
    {
        get
        {
            var cp = CmdPanel; var mr = MiniRect;
            float x = mr.X + mr.Width + 10, w = Math.Min(620, cp.X - 10 - x);
            x += (cp.X - 10 - (mr.X + mr.Width + 10) - w) / 2;
            return new Rectangle(x, Raylib.GetScreenHeight() - 12 - 132, w, 132);
        }
    }

    public bool MouseOverUi(Vector2 m)
    {
        if (_summaryOpen || _confirmLaunch) return true;
        if (m.Y < 46) return true;
        return Raylib.CheckCollisionPointRec(m, CmdPanel) || Raylib.CheckCollisionPointRec(m, MiniRect) || (AnySelected() && Raylib.CheckCollisionPointRec(m, SelRect));
    }

    private bool AnySelected()
    {
        foreach (ref var ch in W.Query(in QBody)) { var bod = ch.GetSpan<Body>(); for (int i = 0; i < ch.Count; i++) if (bod[i].Selected) return true; }
        return false;
    }

    // ------------------------------------------------------------------ update (buttons, modals, minimap)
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
        Layout();
        for (int i = _toasts.Count - 1; i >= 0; i--) { var t = _toasts[i]; t.Life -= dt; if (t.Life <= 0) _toasts.RemoveAt(i); else _toasts[i] = t; }

        if (_summaryOpen)
        {
            int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
            var pr = new Rectangle(sw / 2f - 280, sh / 2f - 250, 560, 500);
            _next.R = new Rectangle(pr.X + pr.Width - 24 - 200, pr.Y + pr.Height - 24 - 52, 200, 52);
            _retry.R = new Rectangle(_next.R.X - 12 - 170, _next.R.Y, 170, 52);
            if (UpdateButton(ref _next, true, dt) || Raylib.IsKeyPressed(KeyboardKey.Enter)) { _summaryOpen = false; NewPlanet(Environment.TickCount, RandomRarity()); }
            if (UpdateButton(ref _retry, true, dt)) { _summaryOpen = false; NewPlanet(P.Seed, P.Rarity); }
            return;
        }
        if (_confirmLaunch)
        {
            int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
            var pr = new Rectangle(sw / 2f - 220, sh / 2f - 100, 440, 200);
            _yes.R = new Rectangle(pr.X + pr.Width - 24 - 150, pr.Y + pr.Height - 24 - 48, 150, 48);
            _no.R = new Rectangle(_yes.R.X - 12 - 120, _yes.R.Y, 120, 48);
            if (UpdateButton(ref _yes, true, dt) || Raylib.IsKeyPressed(KeyboardKey.Enter) || Raylib.IsKeyPressed(KeyboardKey.Y)) { Phase = Phase.Won; OpenSummary(); }
            if (UpdateButton(ref _no, true, dt) || Raylib.IsKeyPressed(KeyboardKey.Escape) || Raylib.IsKeyPressed(KeyboardKey.N)) _confirmLaunch = false;
            return;
        }

        bool[] enabled =
        {
            CanAfford(Kind.Miner) && LanderAlive, CanAfford(Kind.Soldier) && LanderAlive, CanAfford(Kind.Turret) && LanderAlive,
            true, true, true, Phase == Phase.Playing
        };
        for (int i = 0; i < _cmd.Length; i++) if (UpdateButton(ref _cmd[i], enabled[i], dt)) PressCommand(i);

        // minimap: left = move camera, right = order
        var m = Raylib.GetMousePosition();
        var mr = MiniRect; var inner = new Rectangle(mr.X + 6, mr.Y + 6, 200, 200);
        if (Raylib.CheckCollisionPointRec(m, inner))
        {
            var w = new Vector2((m.X - inner.X) / inner.Width, (m.Y - inner.Y) / inner.Height) * Planet.WorldSize;
            if (Raylib.IsMouseButtonDown(MouseButton.Left)) Cam.Target = w;
            if (Raylib.IsMouseButtonPressed(MouseButton.Right)) IssueOrder(w, false);
        }
    }

    private Rarity RandomRarity()
    {
        float r = Rand();
        return r < 0.4f ? Rarity.Common : r < 0.7f ? Rarity.Rare : r < 0.87f ? Rarity.Epic : r < 0.96f ? Rarity.Legendary : Rarity.Mythic;
    }

    private bool UiCapturesInput() => _summaryOpen || _confirmLaunch;

    // ------------------------------------------------------------------ drawing helpers
    private void T(Font f, string s, float x, float y, float size, Color c) => Raylib.DrawTextEx(f, s, new Vector2(MathF.Round(x), MathF.Round(y)), size, 0.5f, c);
    private float Tw(Font f, string s, float size) => Raylib.MeasureTextEx(f, s, size, 0.5f).X;
    private void TC(Font f, string s, float cx, float y, float size, Color c) => T(f, s, cx - Tw(f, s, size) / 2, y, size, c);

    private static void PanelRect(Rectangle r, float round = 0f)
    {
        if (round > 0) Raylib.DrawRectangleRounded(r, round, 4, Panel); else Raylib.DrawRectangleRec(r, Panel);
        if (round > 0) Raylib.DrawRectangleRoundedLinesEx(r, round, 4, 1, PanelLine); else Raylib.DrawRectangleLinesEx(r, 1, PanelLine);
    }

    private void Gem(Vector2 c, float s, Color col)
    {
        Tri(c + new Vector2(0, -s), c + new Vector2(-s * 0.6f, 0), c + new Vector2(0, s), Planet.Lighten(col, 0.1f));
        Tri(c + new Vector2(0, -s), c + new Vector2(0, s), c + new Vector2(s * 0.6f, 0), Planet.Shade(col, 0.75f));
    }

    private void DrawButton(ref Btn b, string label, string? key, string? sub, bool enabled, Color accent, bool primary = false, Action<Vector2>? icon = null)
    {
        float s = 1 + b.S.X;
        var r = b.R;
        var c = new Vector2(r.X + r.Width / 2, r.Y + r.Height / 2);
        var rr = new Rectangle(c.X - r.Width * s / 2, c.Y - r.Height * s / 2, r.Width * s, r.Height * s);
        var bg = primary ? Planet.Shade(accent, 0.55f) : new Color(34, 41, 56, 255);
        bg = Planet.Mix(bg, Planet.Lighten(bg, 0.08f), b.Hover);
        if (!enabled) bg = new Color(28, 32, 42, 255);
        // drop shadow shrinks when pressed
        float press = Math.Clamp(-b.S.X / 0.07f, 0, 1);
        Raylib.DrawRectangleRounded(new Rectangle(rr.X, rr.Y + 3 - 2 * press, rr.Width, rr.Height), 0.14f, 4, new Color(0, 0, 0, 110));
        Raylib.DrawRectangleRounded(rr, 0.14f, 4, bg);
        Raylib.DrawRectangleRoundedLinesEx(rr, 0.14f, 4, 1, enabled ? Planet.Mix(PanelLine, accent, 0.35f + 0.4f * b.Hover) : new Color(50, 56, 70, 255));
        // top highlight
        Raylib.DrawRectangle((int)(rr.X + 4), (int)(rr.Y + 1), (int)(rr.Width - 8), 1, new Color(255, 255, 255, enabled ? 40 : 12));
        var tc = enabled ? TextMain : new Color(110, 116, 130, 255);
        if (key != null)
        {
            var kr = new Rectangle(rr.X + 5, rr.Y + 5, 16, 16);
            Raylib.DrawRectangleRounded(kr, 0.25f, 3, new Color(0, 0, 0, 90));
            TC(_fHead, key, kr.X + 8, kr.Y + 1, 14, enabled ? accent : tc);
        }
        icon?.Invoke(new Vector2(c.X, rr.Y + rr.Height * 0.40f));
        float labelY = icon != null ? rr.Y + rr.Height * 0.62f : c.Y - (sub != null ? 16 : 9) * s;
        TC(_fBody, label, c.X, labelY, (icon != null ? 13 : 18) * s, tc);
        if (sub != null)
        {
            float y = icon != null ? rr.Y + rr.Height * 0.62f + 14 : c.Y + 3;
            TC(_fBody, sub, c.X, y, 12 * s, enabled ? TextDim : new Color(200, 110, 100, 255));
        }
    }

    // ================================================================== HUD
    public void DrawUi()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        var m = Raylib.GetMousePosition();

        // box selection
        if (_boxing)
        {
            var a = _boxStart; var r = new Rectangle(MathF.Min(a.X, m.X), MathF.Min(a.Y, m.Y), MathF.Abs(m.X - a.X), MathF.Abs(m.Y - a.Y));
            Raylib.DrawRectangleRec(r, new Color(130, 255, 160, 28));
            Raylib.DrawRectangleLinesEx(r, 1, new Color(130, 255, 160, 200));
        }

        // ---------------------------------------------- top bar
        Raylib.DrawRectangle(0, 0, sw, 46, Panel);
        Raylib.DrawRectangle(0, 46, sw, 1, PanelLine);
        var rc = Planet.RarityColors[(int)P.Rarity];
        string rn = Planet.RarityNames[(int)P.Rarity].ToUpperInvariant();
        float bw = Tw(_fHead, rn, 15) + 16;
        Raylib.DrawRectangleRounded(new Rectangle(12, 12, bw, 22), 0.25f, 4, Planet.Shade(rc, 0.4f));
        Raylib.DrawRectangleRoundedLinesEx(new Rectangle(12, 12, bw, 22), 0.25f, 4, 1, rc);
        T(_fHead, rn, 20, 14, 15, rc);
        T(_fBody, P.Name, 12 + bw + 10, 14, 17, TextMain);
        float fx = 12 + bw + 10 + Tw(_fBody, P.Name, 17) + 14;
        string feats = FeatureText();
        if (feats.Length > 0) T(_fBody, feats, fx, 16, 14, TextDim);

        // centre: crystals + cargo progress
        float cx = sw / 2f;
        Gem(new Vector2(cx - 150, 23), 9, P.Accent);
        T(_fHead, Crystals.ToString(), cx - 136, 11, 24, TextMain);
        T(_fBody, "crystals", cx - 136 + Tw(_fHead, Crystals.ToString(), 24) + 6, 18, 13, TextDim);
        float prog = Math.Clamp(Delivered / (float)Quota, 0, 1);
        var pb = new Rectangle(cx - 10, 26, 180, 8);
        T(_fBody, $"Cargo {Delivered} / {Quota}", pb.X, 7, 14, Delivered >= Quota ? P.Accent : TextMain);
        Raylib.DrawRectangleRounded(pb, 0.5f, 4, new Color(255, 255, 255, 22));
        Raylib.DrawRectangleRounded(new Rectangle(pb.X, pb.Y, Math.Max(8, pb.Width * prog), pb.Height), 0.5f, 4, Delivered >= Quota ? P.Accent : Planet.Shade(P.Accent, 0.8f));
        // dust + chests
        float lx = cx + 200;
        Gem(new Vector2(lx, 23), 7, new Color(200, 235, 255, 255));
        T(_fHead, Dust.ToString(), lx + 12, 12, 20, TextMain);
        lx += 24 + Tw(_fHead, Dust.ToString(), 20) + 16;
        for (int rr = 0; rr < 5; rr++)
        {
            int n = Chests.Count(c => c == rr);
            if (n == 0) continue;
            var col = Planet.RarityColors[rr];
            Raylib.DrawRectangle((int)lx, 15, 16, 14, Planet.Shade(col, 0.75f));
            Raylib.DrawRectangle((int)lx, 15, 16, 5, col);
            T(_fHead, n.ToString(), lx + 20, 12, 18, col);
            lx += 26 + Tw(_fHead, n.ToString(), 18) + 8;
        }

        // right: timers
        string wake = Awake ? "Planet awake!" : $"Planet wakes in {Clock(Stats.ExpeditionTime - Time)}";
        string wave = WaveTimer > 900 ? "No nests left" : $"Wave {Wave + 1} in {Clock(WaveTimer)}";
        float rx = sw - 14;
        T(_fBody, wave, rx - Tw(_fBody, wave, 15), 6, 15, WaveTimer < 10 ? new Color(255, 150, 120, 255) : TextMain);
        T(_fBody, wake, rx - Tw(_fBody, wake, 13), 26, 13, Awake ? new Color(255, 110, 100, 255) : TextDim);

        // ---------------------------------------------- toasts
        for (int i = 0; i < _toasts.Count; i++)
        {
            var t = _toasts[i];
            float age = t.Max - t.Life;
            float a = Math.Min(1, Math.Min(age * 6, t.Life * 3));
            float slide = (1 - Ease.OutCubic(Math.Min(1, age * 5))) * -12;
            float w = Tw(_fBody, t.S, 17) + 32;
            var r = new Rectangle(sw / 2f - w / 2, 58 + i * 38 + slide, w, 30);
            Raylib.DrawRectangleRounded(r, 0.2f, 4, new Color(18, 22, 32, (int)(225 * a)));
            Raylib.DrawRectangleRoundedLinesEx(r, 0.2f, 4, 1, new Color(PanelLine.R, PanelLine.G, PanelLine.B, (byte)(255 * a)));
            TC(_fBody, t.S, sw / 2f, r.Y + 6, 17, new Color(TextMain.R, TextMain.G, TextMain.B, (byte)(255 * a)));
        }

        DrawMinimap();
        DrawSelection();
        DrawCommands();

        if (_mode == Mode.AttackMove) TC(_fBody, "Attack-move: left-click a target point (right-click cancels)", sw / 2f, sh - 180, 16, new Color(255, 190, 120, 255));
        if (_mode == Mode.PlaceTurret) TC(_fBody, "Place turret inside the power field (Shift = several, right-click cancels)", sw / 2f, sh - 180, 16, new Color(150, 230, 255, 255));
        if (Paused) { Raylib.DrawRectangle(0, 0, sw, sh, new Color(0, 0, 0, 110)); TC(_fHead, "PAUSED", sw / 2f, sh / 2f - 30, 48, TextMain); TC(_fBody, "Press P to continue", sw / 2f, sh / 2f + 26, 18, TextDim); }
        if (ShowHelp) DrawHelp();
        else T(_fBody, "F1 controls", sw - 14 - Tw(_fBody, "F1 controls", 13), 54, 13, TextDim);
        if (ShowDebug)
            T(_fBody, $"{Raylib.GetFPS()} fps  sim {SimMs:0.00} ms  monsters {Monsters.N}  units {Players.N}  particles {Fx.ChunkCount}", 240, 54, 13, TextDim);
        if (_confirmLaunch) DrawConfirm();
        if (_summaryOpen) DrawSummary();
    }

    private string FeatureText()
    {
        var l = new List<string>();
        if (P.Has(Feature.Lava)) l.Add("Lava rifts");
        if (P.Has(Feature.RichVeins)) l.Add("Rich veins");
        if (P.Has(Feature.Meteors)) l.Add("Meteor showers");
        if (P.Has(Feature.MoonBeast)) l.Add("Moon beasts");
        if (P.Has(Feature.Swarm)) l.Add("Swarming");
        return string.Join("  ·  ", l);
    }

    private static string Clock(float s) { s = Math.Max(0, s); return $"{(int)s / 60}:{(int)s % 60:00}"; }

    private void DrawMinimap()
    {
        var mr = MiniRect;
        PanelRect(mr);
        var inner = new Rectangle(mr.X + 6, mr.Y + 6, 200, 200);
        Raylib.DrawTexturePro(Terrain.Minimap, new Rectangle(0, 0, Terrain.Minimap.Width, Terrain.Minimap.Height), inner, Vector2.Zero, 0, Color.White);
        float k = inner.Width / Planet.WorldSize;
        Vector2 M(Vector2 w) => new(inner.X + w.X * k, inner.Y + w.Y * k);
        foreach (ref var ch in W.Query(in QCrystal))
        {
            var pos = ch.GetSpan<Pos>();
            for (int i = 0; i < ch.Count; i++) { var q = M(pos[i].V); Raylib.DrawRectangle((int)q.X - 1, (int)q.Y - 1, 2, 2, P.Accent); }
        }
        for (int i = 0; i < Monsters.N; i++)
        {
            var q = M(Monsters.Pos(i));
            if (Monsters.K[i] == Kind.Nest) { Raylib.DrawRectangle((int)q.X - 4, (int)q.Y - 4, 8, 8, new Color(255, 70, 70, 255)); Raylib.DrawRectangleLines((int)q.X - 5, (int)q.Y - 5, 10, 10, Color.Black); }
            else Raylib.DrawRectangle((int)q.X - 1, (int)q.Y - 1, 2, 2, new Color(255, 90, 80, 255));
        }
        for (int i = 0; i < Players.N; i++)
        {
            var q = M(Players.Pos(i));
            var col = Players.K[i] switch { Kind.Miner => new Color(255, 214, 80, 255), Kind.Lander => Color.White, _ => new Color(235, 240, 250, 255) };
            int s = Players.K[i] == Kind.Lander ? 6 : 3;
            Raylib.DrawRectangle((int)q.X - s / 2, (int)q.Y - s / 2, s, s, col);
        }
        // camera frame
        var tl = Raylib.GetScreenToWorld2D(Vector2.Zero, Cam);
        var br = Raylib.GetScreenToWorld2D(new Vector2(Raylib.GetScreenWidth(), Raylib.GetScreenHeight()), Cam);
        var a = M(tl); var b = M(br);
        var cr = new Rectangle(a.X, a.Y, b.X - a.X, b.Y - a.Y);
        Raylib.BeginScissorMode((int)inner.X, (int)inner.Y, (int)inner.Width, (int)inner.Height);
        Raylib.DrawRectangleLinesEx(cr, 1, new Color(255, 255, 255, 200));
        Raylib.EndScissorMode();
    }

    private void DrawSelection()
    {
        var counts = new Dictionary<Kind, (int N, float Hp, float Max)>();
        Entity single = default; int total = 0;
        foreach (ref var ch in W.Query(in QBody))
        {
            var bod = ch.GetSpan<Body>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (!bod[i].Selected || bod[i].Hp <= 0) continue;
                var v = counts.GetValueOrDefault(bod[i].Kind);
                counts[bod[i].Kind] = (v.N + 1, v.Hp + bod[i].Hp, v.Max + bod[i].MaxHp);
                single = ents[i]; total++;
            }
        }
        var r = SelRect;
        if (total == 0)
        {
            string hint = "Drag to select · right-click to command · Q/W train · T turret";
            T(_fBody, hint, r.X + r.Width / 2 - Tw(_fBody, hint, 14) / 2, r.Y + r.Height - 22, 14, new Color(TextDim.R, TextDim.G, TextDim.B, (byte)170));
            return;
        }
        PanelRect(r);
        if (total == 1)
        {
            ref var b = ref W.Get<Body>(single);
            var col = BodyColor(b.Kind);
            Ball(new Vector2(r.X + 50, r.Y + 58), 30, 28, col);
            T(_fHead, Stats.All[b.Kind].Name, r.X + 96, r.Y + 14, 24, TextMain);
            var hb = new Rectangle(r.X + 96, r.Y + 48, Math.Min(260, r.Width - 120), 10);
            Raylib.DrawRectangleRounded(hb, 0.4f, 4, new Color(255, 255, 255, 25));
            Raylib.DrawRectangleRounded(new Rectangle(hb.X, hb.Y, Math.Max(6, hb.Width * Math.Clamp(b.Hp / b.MaxHp, 0, 1)), hb.Height), 0.4f, 4, new Color(110, 230, 120, 255));
            T(_fBody, $"{(int)Math.Ceiling(b.Hp)} / {(int)b.MaxHp}", hb.X + hb.Width + 8, hb.Y - 3, 14, TextDim);
            string state = "";
            if (W.Has<Ctrl>(single))
            {
                ref var c = ref W.Get<Ctrl>(single);
                state = c.Order switch
                {
                    Order.Gather => c.Work > 0 ? "Mining" : "Going to crystals",
                    Order.Return => $"Bringing {c.Carry} crystals to the lander",
                    Order.Move => "Moving",
                    Order.AttackMove => "Attack-moving",
                    Order.Attack => "Attacking",
                    Order.Hold => "Holding position",
                    _ => b.Kind == Kind.Miner ? "Idle. Right-click crystals to mine." : "Guarding"
                };
            }
            else if (b.Kind == Kind.Lander) state = "Right-click sets the rally point. Q/W train units.";
            else if (b.Kind == Kind.Turret) state = b.Build < 1 ? $"Building {(int)(b.Build * 100)} %" : "Defending";
            T(_fBody, state, r.X + 96, r.Y + 68, 15, TextDim);
            if (b.Kind == Kind.Lander) DrawQueue(new Vector2(r.X + 96, r.Y + 94));
            return;
        }
        float x = r.X + 16;
        foreach (var (k, v) in counts)
        {
            Ball(new Vector2(x + 22, r.Y + 46), 20, 19, BodyColor(k));
            TC(_fHead, v.N.ToString(), x + 22, r.Y + 72, 20, TextMain);
            TC(_fBody, Stats.All[k].Name, x + 22, r.Y + 96, 13, TextDim);
            var hb = new Rectangle(x + 4, r.Y + 116, 36, 4);
            Raylib.DrawRectangleRec(hb, new Color(255, 255, 255, 25));
            Raylib.DrawRectangleRec(new Rectangle(hb.X, hb.Y, hb.Width * v.Hp / v.Max, hb.Height), new Color(110, 230, 120, 255));
            x += 76;
        }
        if (counts.ContainsKey(Kind.Lander)) DrawQueue(new Vector2(x + 10, r.Y + 40));
    }

    private void DrawQueue(Vector2 at)
    {
        for (int i = 0; i < 6; i++)
        {
            var r = new Rectangle(at.X + i * 32, at.Y, 28, 28);
            Raylib.DrawRectangleRounded(r, 0.15f, 3, new Color(255, 255, 255, 14));
            if (i < Queue.Count)
            {
                Ball(new Vector2(r.X + 14, r.Y + 14), 10, 10, BodyColor(Queue[i]));
                if (i == 0) Raylib.DrawRectangle((int)r.X, (int)(r.Y + r.Height - 3), (int)(r.Width * QueueProgress), 3, new Color(120, 220, 255, 255));
            }
        }
    }

    private void DrawCommands()
    {
        var cp = CmdPanel;
        PanelRect(cp);
        var accent = new Color(120, 200, 255, 255);
        var gem = P.Accent;
        DrawButton(ref _cmd[0], "Miner", "Q", $"{Stats.All[Kind.Miner].Cost}", CanAfford(Kind.Miner) && LanderAlive, accent, icon: c => Ball(c, 10, 10, BodyColor(Kind.Miner)));
        DrawButton(ref _cmd[1], "Soldier", "W", $"{Stats.All[Kind.Soldier].Cost}", CanAfford(Kind.Soldier) && LanderAlive, accent, icon: c => Ball(c, 10, 10, BodyColor(Kind.Soldier)));
        DrawButton(ref _cmd[2], "Turret", "T", $"{Stats.All[Kind.Turret].Cost}", CanAfford(Kind.Turret) && LanderAlive, accent, icon: c => Ball(c, 10, 9, BodyColor(Kind.Turret)));
        DrawButton(ref _cmd[3], "Attack", "A", null, true, new Color(255, 170, 90, 255));
        DrawButton(ref _cmd[4], "Stop", "S", null, true, accent);
        DrawButton(ref _cmd[5], "Hold", "H", null, true, accent);
        bool quota = Delivered >= Quota;
        DrawButton(ref _cmd[6], quota ? "Launch  ·  quota reached" : "Launch", "L", null, Phase == Phase.Playing, quota ? gem : new Color(150, 160, 180, 255), primary: quota);
        // cost gems next to the numbers
        for (int i = 0; i < 3; i++)
        {
            var r = _cmd[i].R; string cost = $"{Stats.All[(Kind)(i == 0 ? 0 : i == 1 ? 1 : 3)].Cost}";
            float w = Tw(_fBody, cost, 12);
            Gem(new Vector2(r.X + r.Width / 2 - w / 2 - 8, r.Y + r.Height * 0.62f + 21), 4.5f, gem);
        }
        // tooltip
        var m = Raylib.GetMousePosition();
        string[] tips =
        {
            "Train a miner. Miners carry crystals to the lander.",
            "Train a soldier. Shoots monsters in range.",
            "Build a turret inside the lander's power field.",
            "Attack-move: walk and fight everything on the way.",
            "Stop: cancel orders.",
            "Hold: stay and shoot, never chase.",
            "End the expedition and keep your cargo."
        };
        for (int i = 0; i < _cmd.Length; i++)
        {
            if (!Raylib.CheckCollisionPointRec(m, _cmd[i].R)) continue;
            float w = Tw(_fBody, tips[i], 14) + 20;
            var r = new Rectangle(Math.Min(m.X - w / 2, Raylib.GetScreenWidth() - w - 8), cp.Y - 38, w, 28);
            Raylib.DrawRectangleRounded(r, 0.2f, 4, new Color(10, 12, 18, 240));
            T(_fBody, tips[i], r.X + 10, r.Y + 6, 14, TextMain);
        }
    }

    private void DrawHelp()
    {
        int sw = Raylib.GetScreenWidth();
        string[] lines =
        {
            "Left-click / drag      select units",
            "Double-click            select all of that type",
            "Right-click             move · attack · mine · pick up",
            "A + click               attack-move",
            "S / H                   stop / hold position",
            "Q / W                   train miner / soldier",
            "T                       place turret",
            "L                       launch (ends the expedition)",
            "Ctrl+1-8 / 1-8          set / select group",
            "Ctrl+A / .              all soldiers / idle miners",
            "Arrows, screen edge     scroll · middle mouse drag",
            "Mouse wheel             zoom · Space: lander",
            "P                       pause",
            "F5 / F6                 new planet / next rarity",
            "F7                      exact / softened ground colours",
            "F8 / F9                 screen shake / edge scroll"
        };
        var r = new Rectangle(sw - 14 - 400, 58, 400, 44 + lines.Length * 22);
        PanelRect(r);
        T(_fHead, "CONTROLS", r.X + 16, r.Y + 10, 18, TextMain);
        for (int i = 0; i < lines.Length; i++)
        {
            var parts = lines[i].Split("  ", 2, StringSplitOptions.RemoveEmptyEntries);
            T(_fBody, parts[0].Trim(), r.X + 16, r.Y + 40 + i * 22, 14, new Color(150, 210, 255, 255));
            if (parts.Length > 1) T(_fBody, parts[1].Trim(), r.X + 190, r.Y + 40 + i * 22, 14, TextMain);
        }
    }

    private void DrawConfirm()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        Raylib.DrawRectangle(0, 0, sw, sh, new Color(0, 0, 0, 120));
        var pr = new Rectangle(sw / 2f - 220, sh / 2f - 100, 440, 200);
        PanelRect(pr, 0.04f);
        T(_fHead, "Launch now?", pr.X + 24, pr.Y + 22, 28, TextMain);
        string body = Delivered >= Quota ? $"You keep all {Delivered} crystals of cargo." : $"Quota not reached ({Delivered} / {Quota}). You keep what you have.";
        T(_fBody, body, pr.X + 24, pr.Y + 66, 15, TextDim);
        T(_fBody, "The expedition ends.", pr.X + 24, pr.Y + 88, 15, TextDim);
        DrawButton(ref _no, "No", null, null, true, new Color(150, 160, 180, 255));
        DrawButton(ref _yes, "Yes, launch", null, null, true, P.Accent, primary: true);
    }

    private void DrawSummary()
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        Raylib.DrawRectangle(0, 0, sw, sh, new Color(0, 0, 0, 150));
        var pr = new Rectangle(sw / 2f - 280, sh / 2f - 250, 560, 500);
        PanelRect(pr, 0.03f);
        bool won = Phase == Phase.Won;
        int kept = won ? Delivered : Delivered / 4;
        T(_fHead, won ? "EXPEDITION COMPLETE" : "LANDER DESTROYED", pr.X + 28, pr.Y + 24, 32, won ? P.Accent : new Color(255, 120, 100, 255));
        T(_fBody, P.Name, pr.X + 28, pr.Y + 66, 16, Planet.RarityColors[(int)P.Rarity]);
        (string, string)[] rows =
        {
            ("Cargo secured", won ? $"{kept}" : $"{kept}  (25 % salvaged)"),
            ("Quota", Delivered >= Quota ? "reached" : $"{Delivered} / {Quota}"),
            ("Stardust", $"{Dust}"),
            ("Monsters defeated", $"{Kills}"),
            ("Nests destroyed", $"{NestsDestroyed} / {P.Craters.Count}"),
            ("Units lost", $"{UnitsLost}"),
            ("Time", Clock(Time))
        };
        for (int i = 0; i < rows.Length; i++)
        {
            float y = pr.Y + 104 + i * 30;
            T(_fBody, rows[i].Item1, pr.X + 28, y, 17, TextDim);
            T(_fHead, rows[i].Item2, pr.X + pr.Width - 28 - Tw(_fHead, rows[i].Item2, 19), y - 1, 19, TextMain);
            Raylib.DrawRectangle((int)pr.X + 28, (int)y + 25, (int)pr.Width - 56, 1, new Color(255, 255, 255, 14));
        }
        float cy = pr.Y + 104 + rows.Length * 30 + 12;
        T(_fBody, Chests.Count == 0 ? "No chests found" : "Chests", pr.X + 28, cy, 17, TextDim);
        float x = pr.X + 28;
        for (int rr = 4; rr >= 0; rr--)
        {
            int n = Chests.Count(c => c == rr);
            if (n == 0) continue;
            var col = Planet.RarityColors[rr];
            var c = new Vector2(x + 16, cy + 44);
            Raylib.DrawRectangle((int)c.X - 15, (int)c.Y - 12, 30, 22, Planet.Shade(col, 0.75f));
            Raylib.DrawRectangle((int)c.X - 15, (int)c.Y - 20, 30, 10, col);
            T(_fHead, $"{n}x {Planet.RarityNames[rr]}", c.X + 22, c.Y - 14, 17, col);
            x += 60 + Tw(_fHead, $"{n}x {Planet.RarityNames[rr]}", 17);
        }
        DrawButton(ref _retry, "Retry planet", null, null, true, new Color(150, 160, 180, 255));
        DrawButton(ref _next, "Next planet", null, null, true, P.Accent, primary: true);
    }
}
