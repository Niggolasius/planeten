using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public sealed partial class Game
{
    private enum Mode { None, AttackMove, PlaceTurret }
    private Mode _mode;
    private bool _boxing; private Vector2 _boxStart;
    private double _lastClick; private Kind _lastClickKind; private int _lastClickUid;
    private readonly Dictionary<int, List<int>> _groups = new();   // group -> uids
    private Vector2 _dragCamFrom; private bool _dragCam;
    public bool AutoPlay;

    public Vector2 MouseWorld => Raylib.GetScreenToWorld2D(Raylib.GetMousePosition(), Cam);

    // ------------------------------------------------------------------ camera
    private void UpdateCamera(float dt)
    {
        int sw = Raylib.GetScreenWidth(), sh = Raylib.GetScreenHeight();
        Cam.Offset = new Vector2(sw / 2f, sh / 2f);
        float speed = 900f / Cam.Zoom * dt;
        var m = Raylib.GetMousePosition();
        Vector2 move = Vector2.Zero;
        if (Raylib.IsKeyDown(KeyboardKey.Left)) move.X -= 1;
        if (Raylib.IsKeyDown(KeyboardKey.Right)) move.X += 1;
        if (Raylib.IsKeyDown(KeyboardKey.Up)) move.Y -= 1;
        if (Raylib.IsKeyDown(KeyboardKey.Down)) move.Y += 1;
        if (EdgeScroll && Raylib.IsWindowFocused() && !AutoPlay)
        {
            if (m.X <= 2) move.X -= 1; if (m.X >= sw - 3) move.X += 1;
            if (m.Y <= 2) move.Y -= 1; if (m.Y >= sh - 3) move.Y += 1;
        }
        Cam.Target += move * speed;

        if (Raylib.IsMouseButtonPressed(MouseButton.Middle)) { _dragCam = true; _dragCamFrom = m; }
        if (Raylib.IsMouseButtonReleased(MouseButton.Middle)) _dragCam = false;
        if (_dragCam) { Cam.Target -= (m - _dragCamFrom) / Cam.Zoom; _dragCamFrom = m; }

        float wheel = Raylib.GetMouseWheelMove();
        if (wheel != 0 && !MouseOverUi(m))
        {
            var before = Raylib.GetScreenToWorld2D(m, Cam);
            Cam.Zoom = Math.Clamp(Cam.Zoom * (1 + wheel * 0.12f), 0.35f, 2.2f);
            var after = Raylib.GetScreenToWorld2D(m, Cam);
            Cam.Target += before - after;
        }
        Cam.Target = Vector2.Clamp(Cam.Target, new Vector2(-200), new Vector2(Planet.WorldSize + 200));
    }

    public bool EdgeScroll = true;

    // ------------------------------------------------------------------ input
    private void HandleInput()
    {
        if (Raylib.IsKeyPressed(KeyboardKey.F1)) ShowHelp = !ShowHelp;
        if (Raylib.IsKeyPressed(KeyboardKey.F3)) ShowDebug = !ShowDebug;
        if (Raylib.IsKeyPressed(KeyboardKey.F5)) { NewPlanet(Environment.TickCount, P.Rarity); return; }
        if (Raylib.IsKeyPressed(KeyboardKey.F6)) { NewPlanet(Environment.TickCount, (Rarity)(((int)P.Rarity + 1) % 5)); return; }
        if (Raylib.IsKeyPressed(KeyboardKey.F7)) { P.SetSoft(!P.Soft); Terrain.SetPlanet(P); Toast(P.Soft ? "Ground colours: softened" : "Ground colours: exact planet colours", 1.8f); }
        if (Raylib.IsKeyPressed(KeyboardKey.F8)) { Fx.ShakeOn = !Fx.ShakeOn; Toast(Fx.ShakeOn ? "Screen shake on" : "Screen shake off", 1.5f); }
        if (Raylib.IsKeyPressed(KeyboardKey.F9)) { EdgeScroll = !EdgeScroll; Toast(EdgeScroll ? "Edge scrolling on" : "Edge scrolling off", 1.5f); }

        if (UiCapturesInput()) return;
        if (Phase != Phase.Playing) return;

        bool ctrl = Raylib.IsKeyDown(KeyboardKey.LeftControl) || Raylib.IsKeyDown(KeyboardKey.RightControl);
        bool shift = Raylib.IsKeyDown(KeyboardKey.LeftShift) || Raylib.IsKeyDown(KeyboardKey.RightShift);

        if (Raylib.IsKeyPressed(KeyboardKey.P) || Raylib.IsKeyPressed(KeyboardKey.Pause)) { Paused = !Paused; }
        if (Raylib.IsKeyPressed(KeyboardKey.Escape)) { if (_mode != Mode.None) _mode = Mode.None; else if (ShowHelp) ShowHelp = false; else ClearSelection(); }
        if (Raylib.IsKeyPressed(KeyboardKey.Space) && LanderAlive) Cam.Target = W.Get<Pos>(Lander).V;
        if (Raylib.IsKeyPressed(KeyboardKey.Q)) PressCommand(0);
        if (Raylib.IsKeyPressed(KeyboardKey.W)) PressCommand(1);
        if (Raylib.IsKeyPressed(KeyboardKey.T)) PressCommand(2);
        if (Raylib.IsKeyPressed(KeyboardKey.A) && !ctrl) PressCommand(3);
        if (Raylib.IsKeyPressed(KeyboardKey.S)) PressCommand(4);
        if (Raylib.IsKeyPressed(KeyboardKey.H)) PressCommand(5);
        if (Raylib.IsKeyPressed(KeyboardKey.L)) PressCommand(6);
        if (ctrl && Raylib.IsKeyPressed(KeyboardKey.A)) SelectWhere((in Body b) => b.Kind == Kind.Soldier, false);
        if (Raylib.IsKeyPressed(KeyboardKey.Period)) SelectIdleMiners();

        for (int g = 1; g <= 8; g++)
        {
            if (!Raylib.IsKeyPressed(KeyboardKey.One + g - 1)) continue;
            if (ctrl) { _groups[g] = SelectedUids(); Toast($"Group {g} set ({_groups[g].Count})", 1.2f); }
            else if (_groups.TryGetValue(g, out var list))
            {
                if (!shift) ClearSelection();
                Vector2 sum = Vector2.Zero; int n = 0;
                foreach (ref var ch in W.Query(in QBody))
                {
                    var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>();
                    for (int i = 0; i < ch.Count; i++) if (bod[i].Team == Team.Player && list.Contains(bod[i].Uid)) { bod[i].Selected = true; sum += pos[i].V; n++; }
                }
                if (n > 0 && Raylib.GetTime() - _lastGroupTap < 0.35 && _lastGroup == g) Cam.Target = sum / n;
                _lastGroupTap = Raylib.GetTime(); _lastGroup = g;
            }
        }

        var m = Raylib.GetMousePosition();
        bool overUi = MouseOverUi(m);

        // ------------------------------------------------ left mouse
        if (Raylib.IsMouseButtonPressed(MouseButton.Left) && !overUi)
        {
            if (_mode == Mode.PlaceTurret) { TryPlaceTurret(MouseWorld); if (!shift) _mode = Mode.None; }
            else if (_mode == Mode.AttackMove) { IssueOrder(MouseWorld, attackMove: true); _mode = Mode.None; }
            else { _boxing = true; _boxStart = m; }
        }
        if (_boxing && Raylib.IsMouseButtonReleased(MouseButton.Left))
        {
            _boxing = false;
            if (Vector2.Distance(_boxStart, m) < 6) ClickSelect(MouseWorld, shift);
            else BoxSelect(_boxStart, m, shift);
        }

        // ------------------------------------------------ right mouse
        if (Raylib.IsMouseButtonPressed(MouseButton.Right) && !overUi)
        {
            if (_mode != Mode.None) _mode = Mode.None;
            else IssueOrder(MouseWorld, attackMove: false);
        }
    }

    private double _lastGroupTap; private int _lastGroup;

    /// <summary>Command bar actions (keys and buttons share this).</summary>
    public void PressCommand(int idx)
    {
        PulseButton(idx);
        switch (idx)
        {
            case 0: Train(Kind.Miner); break;
            case 1: Train(Kind.Soldier); break;
            case 2:
                if (!CanAfford(Kind.Turret)) { Toast("Not enough crystals.", 1.5f); break; }
                _mode = _mode == Mode.PlaceTurret ? Mode.None : Mode.PlaceTurret; break;
            case 3:
                if (!AnySelectedUnits()) { Toast("Select units first.", 1.5f); break; }
                _mode = Mode.AttackMove; break;
            case 4: ForSelectedUnits((ref Ctrl c, ref Body b, Vector2 p) => { c.Order = Order.Idle; c.Dest = p; c.TargetUid = 0; }); break;
            case 5: ForSelectedUnits((ref Ctrl c, ref Body b, Vector2 p) => { c.Order = Order.Hold; c.Dest = p; c.TargetUid = 0; }); break;
            case 6: _confirmLaunch = true; break;
        }
    }

    private delegate void UnitAction(ref Ctrl c, ref Body b, Vector2 p);
    private void ForSelectedUnits(UnitAction a)
    {
        foreach (ref var ch in W.Query(in QUnit))
        {
            var bod = ch.GetSpan<Body>(); var ctl = ch.GetSpan<Ctrl>(); var pos = ch.GetSpan<Pos>();
            for (int i = 0; i < ch.Count; i++) if (bod[i].Selected) a(ref ctl[i], ref bod[i], pos[i].V);
        }
    }

    public bool AnySelectedUnits()
    {
        foreach (ref var ch in W.Query(in QUnit)) { var bod = ch.GetSpan<Body>(); for (int i = 0; i < ch.Count; i++) if (bod[i].Selected) return true; }
        return false;
    }

    private List<int> SelectedUids()
    {
        var l = new List<int>();
        foreach (ref var ch in W.Query(in QBody)) { var bod = ch.GetSpan<Body>(); for (int i = 0; i < ch.Count; i++) if (bod[i].Selected) l.Add(bod[i].Uid); }
        return l;
    }

    public void ClearSelection()
    {
        foreach (ref var ch in W.Query(in QBody)) { var bod = ch.GetSpan<Body>(); for (int i = 0; i < ch.Count; i++) bod[i].Selected = false; }
    }

    private delegate bool BodyFilter(in Body b);
    private void SelectWhere(BodyFilter f, bool add)
    {
        if (!add) ClearSelection();
        foreach (ref var ch in W.Query(in QBody)) { var bod = ch.GetSpan<Body>(); for (int i = 0; i < ch.Count; i++) if (bod[i].Team == Team.Player && f(bod[i])) bod[i].Selected = true; }
    }

    private void SelectIdleMiners()
    {
        ClearSelection();
        Vector2 at = Vector2.Zero; bool found = false;
        foreach (ref var ch in W.Query(in QUnit))
        {
            var bod = ch.GetSpan<Body>(); var ctl = ch.GetSpan<Ctrl>(); var pos = ch.GetSpan<Pos>();
            for (int i = 0; i < ch.Count; i++)
                if (bod[i].Kind == Kind.Miner && ctl[i].Order == Order.Idle) { bod[i].Selected = true; if (!found) at = pos[i].V; found = true; }
        }
        if (found) Cam.Target = at; else Toast("No idle miners.", 1.2f);
    }

    /// <summary>Screen position where a body is drawn (lifted by terrain).</summary>
    private static Vector2 Visual(Vector2 p, in Body b) => new(p.X, p.Y - b.Lift - b.Radius * 0.8f);

    private void ClickSelect(Vector2 wm, bool add)
    {
        Entity best = default; float bd = 1e9f; bool found = false; Kind kind = Kind.Miner; int uid = 0;
        foreach (ref var ch in W.Query(in QBody))
        {
            var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Team != Team.Player || bod[i].Hp <= 0) continue;
                float d = Vector2.Distance(Visual(pos[i].V, bod[i]), wm);
                if (d < bod[i].Radius + 10 && d < bd) { bd = d; best = ents[i]; found = true; kind = bod[i].Kind; uid = bod[i].Uid; }
            }
        }
        bool dbl = found && Raylib.GetTime() - _lastClick < 0.35 && _lastClickKind == kind;
        _lastClick = Raylib.GetTime(); _lastClickKind = kind; _lastClickUid = uid;
        if (dbl)
        {
            // double click: all of this kind on screen
            var tl = Raylib.GetScreenToWorld2D(Vector2.Zero, Cam);
            var br = Raylib.GetScreenToWorld2D(new Vector2(Raylib.GetScreenWidth(), Raylib.GetScreenHeight()), Cam);
            if (!add) ClearSelection();
            foreach (ref var ch in W.Query(in QBody))
            {
                var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>();
                for (int i = 0; i < ch.Count; i++)
                {
                    var p = pos[i].V;
                    if (bod[i].Team == Team.Player && bod[i].Kind == kind && p.X > tl.X && p.X < br.X && p.Y > tl.Y && p.Y < br.Y + 60) bod[i].Selected = true;
                }
            }
            return;
        }
        if (!add) ClearSelection();
        if (found) { ref var b = ref W.Get<Body>(best); b.Selected = !add || !b.Selected; }
    }

    private void BoxSelect(Vector2 a, Vector2 b, bool add)
    {
        var wa = Raylib.GetScreenToWorld2D(a, Cam); var wb = Raylib.GetScreenToWorld2D(b, Cam);
        var min = Vector2.Min(wa, wb); var max = Vector2.Max(wa, wb);
        if (!add) ClearSelection();
        bool anyUnit = false;
        foreach (ref var ch in W.Query(in QUnit))
        {
            var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>();
            for (int i = 0; i < ch.Count; i++)
            {
                var v = Visual(pos[i].V, bod[i]);
                if (v.X >= min.X - bod[i].Radius && v.X <= max.X + bod[i].Radius && v.Y >= min.Y - bod[i].Radius && v.Y <= max.Y + bod[i].Radius) { bod[i].Selected = true; anyUnit = true; }
            }
        }
        if (!anyUnit)
        {
            // only structures in the box
            foreach (ref var ch in W.Query(in QStruct))
            {
                var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>();
                for (int i = 0; i < ch.Count; i++)
                {
                    var v = pos[i].V;
                    if (bod[i].Team == Team.Player && v.X >= min.X && v.X <= max.X && v.Y >= min.Y && v.Y <= max.Y) bod[i].Selected = true;
                }
            }
        }
    }

    // ------------------------------------------------------------------ orders
    public void IssueOrder(Vector2 wm, bool attackMove)
    {
        // what is under the cursor?
        Entity target = default; int targetUid = 0; float bd = 1e9f;
        foreach (ref var ch in W.Query(in QBody))
        {
            var bod = ch.GetSpan<Body>(); var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Team != Team.Monster || bod[i].Hp <= 0) continue;
                float d = Vector2.Distance(Visual(pos[i].V, bod[i]), wm);
                if (d < bod[i].Radius + 12 && d < bd) { bd = d; target = ents[i]; targetUid = bod[i].Uid; }
            }
        }
        Entity node = default; int nodeUid = 0;
        if (targetUid == 0)
        {
            bd = 1e9f;
            foreach (ref var ch in W.Query(in QCrystal))
            {
                var cr = ch.GetSpan<Crystal>(); var pos = ch.GetSpan<Pos>(); var ents = ch.Entities;
                for (int i = 0; i < ch.Count; i++)
                {
                    if (cr[i].Amount <= 0) continue;
                    var v = pos[i].V - new Vector2(0, Math.Max(0, P.LevelAt(pos[i].V)) * Planet.LevelHeight + 14);
                    float d = Vector2.Distance(v, wm);
                    if (d < 30 && d < bd) { bd = d; node = ents[i]; nodeUid = cr[i].Uid; }
                }
            }
        }
        // ground point under the visual cursor: compensate the lift of the terrain under the mouse
        var ground = GroundUnderCursor(wm);

        // only the lander selected -> rally point
        bool units = AnySelectedUnits();
        if (!units)
        {
            if (LanderAlive && W.Get<Body>(Lander).Selected) { Rally = ground; Fx.Ring(ground, 26, new Color(255, 255, 255, 230), 0.5f); }
            return;
        }

        var sel = new List<Entity>();
        foreach (ref var ch in W.Query(in QUnit))
        {
            var bod = ch.GetSpan<Body>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++) if (bod[i].Selected) sel.Add(ents[i]);
        }
        int slot = 0;
        foreach (var e in sel)
        {
            ref var c = ref W.Get<Ctrl>(e); ref var b = ref W.Get<Body>(e);
            var form = ground + Formation(slot++, sel.Count);
            if (targetUid != 0)
            {
                if (b.Kind == Kind.Soldier) { c.Order = Order.Attack; c.Target = target; c.TargetUid = targetUid; c.Dest = form; }
                else { c.Order = Order.Move; c.Dest = form; }
            }
            else if (nodeUid != 0 && b.Kind == Kind.Miner) { c.Order = Order.Gather; c.Node = node; c.NodeUid = nodeUid; c.Dest = W.Get<Pos>(node).V; c.Work = 0; }
            else { c.Order = attackMove ? Order.AttackMove : Order.Move; c.Dest = form; c.TargetUid = 0; }
        }
        var col = targetUid != 0 ? new Color(255, 90, 80, 255) : nodeUid != 0 ? P.Accent : attackMove ? new Color(255, 170, 80, 255) : new Color(120, 255, 150, 255);
        var at = targetUid != 0 ? W.Get<Pos>(target).V : nodeUid != 0 ? W.Get<Pos>(node).V : ground;
        Fx.Ring(at, 30, col, 0.45f);
        Fx.Ring(at, 16, col, 0.3f);
    }

    /// <summary>The terrain is drawn lifted, so the visual cursor point maps to a ground point further south.</summary>
    public Vector2 GroundUnderCursor(Vector2 wm)
    {
        for (int L = P.Levels - 1; L >= 0; L--)
        {
            var q = wm + new Vector2(0, L * Planet.LevelHeight);
            if (P.LevelAt(q) >= L) return q;
        }
        return wm;
    }

    private static Vector2 Formation(int i, int n)
    {
        if (n <= 1) return Vector2.Zero;
        int cols = (int)MathF.Ceiling(MathF.Sqrt(n));
        int row = i / cols, col = i % cols;
        return new Vector2((col - (cols - 1) / 2f) * 30, (row - (n - 1) / cols / 2f) * 30);
    }

    private void TryPlaceTurret(Vector2 wm)
    {
        var g = GroundUnderCursor(wm);
        if (!LanderAlive) return;
        if (Vector2.Distance(g, W.Get<Pos>(Lander).V) > Stats.TurretPowerRange) { Toast("Too far from the lander's power field.", 1.8f); return; }
        if (!CanAfford(Kind.Turret)) { Toast("Not enough crystals.", 1.5f); return; }
        if (Players.Nearest(g, 26) >= 0 && Players.St[Players.Nearest(g, 26)]) { Toast("Blocked.", 1.2f); return; }
        Crystals -= Stats.All[Kind.Turret].Cost;
        var e = SpawnBody(Kind.Turret, g, Team.Player);
        ref var b = ref W.Get<Body>(e);
        b.Build = 0.02f; b.Hp = b.MaxHp * 0.02f;
        Fx.Ring(g, 40, new Color(255, 255, 255, 220), 0.5f);
    }
}
