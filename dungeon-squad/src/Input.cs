using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

public sealed partial class Game
{
    private bool _attackMode;
    private bool _boxing; private Vector2 _boxStart;
    private double _lastKeyTime; private int _lastKey = -1;
    private Vector2 _dragCamFrom; private bool _dragCam;
    public bool AutoPlay, EdgeScroll = true, FollowCam;
    private readonly List<(Vector2 P, float T, bool Attack)> _orderPings = new();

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
        if (move != Vector2.Zero) FollowCam = false;
        Cam.Target += move * speed;

        if (Raylib.IsMouseButtonPressed(MouseButton.Middle)) { _dragCam = true; _dragCamFrom = m; FollowCam = false; }
        if (Raylib.IsMouseButtonReleased(MouseButton.Middle)) _dragCam = false;
        if (_dragCam) { Cam.Target -= (m - _dragCamFrom) / Cam.Zoom; _dragCamFrom = m; }

        float wheel = Raylib.GetMouseWheelMove();
        if (wheel != 0 && !MouseOverUi(m))
        {
            var before = Raylib.GetScreenToWorld2D(m, Cam);
            Cam.Zoom = Math.Clamp(Cam.Zoom * (1 + wheel * 0.12f), 0.5f, 2.2f);
            var after = Raylib.GetScreenToWorld2D(m, Cam);
            Cam.Target += before - after;
        }
        if (FollowCam || AutoPlay)
        {
            var c = SelectionCenter(true);
            if (c.HasValue) Cam.Target = Vector2.Lerp(Cam.Target, c.Value, Math.Min(1, dt * 5));
        }
        Cam.Target = Vector2.Clamp(Cam.Target, Vector2.Zero, new Vector2(D.WorldW, D.WorldH));
        for (int i = _orderPings.Count - 1; i >= 0; i--) { var o = _orderPings[i]; o.T -= dt; if (o.T <= 0) _orderPings.RemoveAt(i); else _orderPings[i] = o; }
    }

    public Vector2? SelectionCenter(bool fallbackAll)
    {
        Vector2 s = Vector2.Zero; int n = 0;
        for (int i = 0; i < 3; i++) if (W.Get<Body>(Heroes[i]).Selected) { s += W.Get<Pos>(Heroes[i]).V; n++; }
        if (n == 0 && fallbackAll) for (int i = 0; i < 3; i++) if (HeroAlive(i)) { s += W.Get<Pos>(Heroes[i]).V; n++; }
        return n > 0 ? s / n : null;
    }

    // ------------------------------------------------------------------ input
    private void HandleInput()
    {
        if (Raylib.IsKeyPressed(KeyboardKey.F1)) ShowHelp = !ShowHelp;
        if (Raylib.IsKeyPressed(KeyboardKey.F3)) ShowDebug = !ShowDebug;
        if (Raylib.IsKeyPressed(KeyboardKey.F5)) { NewDungeon(Environment.TickCount); return; }
        if (_summaryOpen) return;
        if (Raylib.IsKeyPressed(KeyboardKey.P) || (Raylib.IsKeyPressed(KeyboardKey.Escape) && !_attackMode)) Paused = !Paused;
        if (Raylib.IsKeyPressed(KeyboardKey.F)) FollowCam = !FollowCam;
        if (Raylib.IsKeyPressed(KeyboardKey.F2)) Fx.ShakeOn = !Fx.ShakeOn;

        bool shift = Raylib.IsKeyDown(KeyboardKey.LeftShift) || Raylib.IsKeyDown(KeyboardKey.RightShift);
        bool ctrl = Raylib.IsKeyDown(KeyboardKey.LeftControl) || Raylib.IsKeyDown(KeyboardKey.RightControl);

        // hero hotkeys: 1/2/3 select (shift adds), double tap centers, 4 or Ctrl+A selects all
        KeyboardKey[] keys = { KeyboardKey.One, KeyboardKey.Two, KeyboardKey.Three };
        for (int i = 0; i < 3; i++)
            if (Raylib.IsKeyPressed(keys[i]))
            {
                double now = Raylib.GetTime();
                if (_lastKey == i && now - _lastKeyTime < 0.35) CenterOn(i);
                _lastKey = i; _lastKeyTime = now;
                SelectHero(i, shift);
            }
        if (Raylib.IsKeyPressed(KeyboardKey.Four) || Raylib.IsKeyPressed(KeyboardKey.Grave) || (ctrl && Raylib.IsKeyPressed(KeyboardKey.A))) SelectAll();
        if (Raylib.IsKeyPressed(KeyboardKey.Space)) { var c = SelectionCenter(true); if (c.HasValue) Cam.Target = c.Value; }

        if (!ctrl && Raylib.IsKeyPressed(KeyboardKey.A) && AnySelected()) _attackMode = true;
        if (Raylib.IsKeyPressed(KeyboardKey.Escape)) _attackMode = false;
        if (Raylib.IsKeyPressed(KeyboardKey.S)) StopSelected();
        if (Raylib.IsKeyPressed(KeyboardKey.D)) CycleStance(-1);
        if (Raylib.IsKeyPressed(KeyboardKey.T)) ToggleAuto(-1);

        // manual skills for the selected heroes (work with auto on or off)
        if (!Paused)
        {
            KeyboardKey[] sk = { KeyboardKey.Q, KeyboardKey.W, KeyboardKey.E };
            for (int s = 0; s < 3; s++)
                if (Raylib.IsKeyPressed(sk[s]))
                    for (int i = 0; i < 3; i++) if (W.Get<Body>(Heroes[i]).Selected) ForceCast(i, s + 1, MouseWorld);
        }

        var m = Raylib.GetMousePosition();
        bool overUi = MouseOverUi(m);
        var wm = MouseWorld;

        if (Raylib.IsMouseButtonPressed(MouseButton.Left) && !overUi)
        {
            if (_attackMode) { IssueOrder(wm, true); _attackMode = false; }
            else { _boxing = true; _boxStart = m; }
        }
        if (_boxing && Raylib.IsMouseButtonReleased(MouseButton.Left))
        {
            _boxing = false;
            if (Vector2.Distance(_boxStart, m) < 6) ClickSelect(wm, shift);
            else BoxSelect(Raylib.GetScreenToWorld2D(_boxStart, Cam), wm, shift);
        }
        if (Raylib.IsMouseButtonPressed(MouseButton.Right) && !overUi)
        {
            if (_attackMode) _attackMode = false;
            else IssueOrder(wm, false);
        }
    }

    public bool BoxActive(out Rectangle r)
    {
        var m = Raylib.GetMousePosition();
        r = new Rectangle(Math.Min(_boxStart.X, m.X), Math.Min(_boxStart.Y, m.Y), Math.Abs(m.X - _boxStart.X), Math.Abs(m.Y - _boxStart.Y));
        return _boxing && Vector2.Distance(_boxStart, m) >= 6;
    }

    public bool AttackMode => _attackMode;

    public void SelectHero(int i, bool add)
    {
        if (!add) for (int k = 0; k < 3; k++) W.Get<Body>(Heroes[k]).Selected = false;
        ref var b = ref W.Get<Body>(Heroes[i]);
        b.Selected = add ? !b.Selected || !AnySelectedExcept(i) : true;
        if (b.Selected) HeroPulse[i] = 1f;
    }

    private bool AnySelectedExcept(int i) { for (int k = 0; k < 3; k++) if (k != i && W.Get<Body>(Heroes[k]).Selected) return true; return false; }

    public void SelectAll() { for (int k = 0; k < 3; k++) { W.Get<Body>(Heroes[k]).Selected = true; HeroPulse[k] = 1f; } }

    public void CenterOn(int i) => Cam.Target = W.Get<Pos>(Heroes[i]).V;

    private bool AnySelected() { for (int k = 0; k < 3; k++) if (W.Get<Body>(Heroes[k]).Selected) return true; return false; }

    private void ClickSelect(Vector2 wm, bool add)
    {
        int best = -1; float bd = 34;
        for (int i = 0; i < 3; i++)
        {
            var p = W.Get<Pos>(Heroes[i]).V - new Vector2(0, 16);
            float d = Vector2.Distance(p, wm);
            if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0)
        {
            double now = Raylib.GetTime();
            if (_lastKey == 10 + best && now - _lastKeyTime < 0.35) CenterOn(best);
            _lastKey = 10 + best; _lastKeyTime = now;
            SelectHero(best, add);
        }
        else if (!add) for (int k = 0; k < 3; k++) W.Get<Body>(Heroes[k]).Selected = false;
    }

    private void BoxSelect(Vector2 a, Vector2 b, bool add)
    {
        var min = Vector2.Min(a, b); var max = Vector2.Max(a, b);
        bool any = false;
        var hit = new bool[3];
        for (int i = 0; i < 3; i++)
        {
            var p = W.Get<Pos>(Heroes[i]).V;
            if (p.X >= min.X - 14 && p.X <= max.X + 14 && p.Y >= min.Y - 4 && p.Y <= max.Y + 30) { hit[i] = true; any = true; }
        }
        if (!any) return;
        for (int i = 0; i < 3; i++)
        {
            ref var bd = ref W.Get<Body>(Heroes[i]);
            if (hit[i]) { bd.Selected = true; HeroPulse[i] = 1; }
            else if (!add) bd.Selected = false;
        }
    }

    /// <summary>Right click: attack the monster under the cursor or walk there. Attack-move (A + click) fights on the way.</summary>
    public void IssueOrder(Vector2 wm, bool attackMove)
    {
        int target = -1; float bd = float.MaxValue;
        for (int i = 0; i < MonSet.N; i++)
        {
            var p = MonSet.Pos(i) - new Vector2(0, MonSet.R[i]);
            float d = Vector2.Distance(p, wm);
            if (d < MonSet.R[i] + 14 && d < bd && D.SeenAt(MonSet.Pos(i))) { bd = d; target = i; }
        }
        var sel = new List<int>();
        for (int i = 0; i < 3; i++) if (W.Get<Body>(Heroes[i]).Selected && !W.Get<Body>(Heroes[i]).Down) sel.Add(i);
        if (sel.Count == 0) return;
        if (!D.FloorAt(wm) && target < 0) wm = D.Collide(wm, 16);
        _orderPings.Add((target >= 0 ? MonSet.Pos(target) : wm, 0.5f, target >= 0 || attackMove));
        for (int k = 0; k < sel.Count; k++)
        {
            ref var h = ref W.Get<Hero>(Heroes[sel[k]]);
            h.Repath = 0;
            if (target >= 0) { h.Order = Order.Attack; h.Target = MonSet.E[target]; h.TargetUid = MonSet.Uid[target]; continue; }
            // small formation so they don't all stand on one spot
            var off = sel.Count == 1 ? Vector2.Zero : new Vector2(MathF.Cos(k * MathF.Tau / sel.Count), MathF.Sin(k * MathF.Tau / sel.Count)) * 30;
            var dest = wm + off; if (!D.FloorAt(dest)) dest = wm;
            h.Order = attackMove ? Order.AttackMove : Order.Move; h.Dest = dest;
            h.Target = default; h.TargetUid = 0;
        }
    }

    public void StopSelected()
    {
        for (int i = 0; i < 3; i++)
        {
            if (!W.Get<Body>(Heroes[i]).Selected) continue;
            ref var h = ref W.Get<Hero>(Heroes[i]);
            h.Order = Order.Idle; h.Dest = W.Get<Pos>(Heroes[i]).V; h.Target = default; h.TargetUid = 0;
        }
    }

    /// <summary>idx -1 = all selected heroes.</summary>
    public void CycleStance(int idx)
    {
        for (int i = 0; i < 3; i++)
        {
            if (idx >= 0 ? i != idx : !W.Get<Body>(Heroes[i]).Selected) continue;
            ref var h = ref W.Get<Hero>(Heroes[i]);
            h.Stance = (Stance)(((int)h.Stance + 1) % 3);
            if (h.Stance == Stance.Passive) { h.Target = default; h.TargetUid = 0; }
            Fx.Text(W.Get<Pos>(Heroes[i]).V - new Vector2(0, 56), h.Stance.ToString(), Stats.HeroColor(W.Get<Body>(Heroes[i]).Kind), 0.9f, 0.75f);
        }
    }

    public void ToggleAuto(int idx)
    {
        for (int i = 0; i < 3; i++)
        {
            if (idx >= 0 ? i != idx : !W.Get<Body>(Heroes[i]).Selected) continue;
            ref var h = ref W.Get<Hero>(Heroes[i]);
            h.Auto = !h.Auto;
            Fx.Text(W.Get<Pos>(Heroes[i]).V - new Vector2(0, 56), h.Auto ? "Auto skills ON" : "Auto skills OFF", Stats.HeroColor(W.Get<Body>(Heroes[i]).Kind), 0.9f, 0.75f);
        }
    }
}
