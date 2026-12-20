using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public static class Program
{
    /// <summary>
    /// Start: dotnet run -c Release
    /// Options: --seed N  --rarity 0-4  (planet)
    /// Tests:   --autoplay (simple bot)  --fast N (sim steps per frame)  --frames N (quit after N frames)
    ///          --screenshot file.png --shotframe N  --cam x,y,zoom
    /// </summary>
    public static void Main(string[] args)
    {
        int seed = ArgInt(args, "--seed", Environment.TickCount);
        int rarity = ArgInt(args, "--rarity", 2);
        int frames = ArgInt(args, "--frames", 0);
        int fast = Math.Max(1, ArgInt(args, "--fast", 1));
        string? shot = ArgStr(args, "--screenshot");
        int shotFrame = ArgInt(args, "--shotframe", 120);
        int w = ArgInt(args, "--w", 1600), h = ArgInt(args, "--h", 900);

        Raylib.SetConfigFlags(ConfigFlags.ResizableWindow | ConfigFlags.Msaa4xHint | ConfigFlags.VSyncHint);
        Raylib.InitWindow(w, h, "Planet Expedition (prototype)");
        Raylib.SetExitKey(KeyboardKey.Null);
        if (frames == 0 && shot == null) Raylib.SetWindowState(ConfigFlags.MaximizedWindow);

        var game = new Game(seed, (Rarity)Math.Clamp(rarity, 0, 4));
        game.AutoPlay = args.Contains("--autoplay");
        var camArg = ArgStr(args, "--cam");
        Vector2? camPos = null; float camZoom = 1;
        if (camArg != null)
        {
            var parts = camArg.Split(',');
            camPos = new Vector2(float.Parse(parts[0], System.Globalization.CultureInfo.InvariantCulture), float.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture));
            if (parts.Length > 2) camZoom = float.Parse(parts[2], System.Globalization.CultureInfo.InvariantCulture);
        }
        var bot = new Bot(game);

        int frame = 0;
        while (!Raylib.WindowShouldClose())
        {
            float dt = frames > 0 || shot != null ? 1f / 60f : MathF.Min(Raylib.GetFrameTime(), 1f / 20f);
            for (int s = 0; s < fast; s++)
            {
                if (game.AutoPlay) bot.Step(dt);
                game.Update(dt);
                if (frames > 0 && args.Contains("--log") && (int)(game.Time * 60) % 600 == 0 && game.Phase == Phase.Playing)
                {
                    float lhp = game.LanderAlive ? game.W.Get<Body>(game.Lander).Hp : 0;
                    int raid = 0, lurk = 0;
                    foreach (ref var ch in game.W.Query(in Game.QMon)) { var ai = ch.GetSpan<Ai>(); for (int i = 0; i < ch.Count; i++) if (ai[i].Mode == 1) raid++; else lurk++; }
                    Console.WriteLine($"t={game.Time:0} lander={lhp:0} raid={raid} lurk={lurk} units={game.Players.N} crystals={game.Crystals} wave={game.Wave}");
                }
            }
            if (camPos.HasValue) { game.Cam.Target = camPos.Value == Vector2.Zero ? game.P.Base : camPos.Value.X < 0 ? new Vector2(game.P.Craters[0].X, game.P.Craters[0].Y) : camPos.Value; game.Cam.Zoom = camZoom; }

            Raylib.BeginDrawing();
            Raylib.ClearBackground(new Color(6, 8, 14, 255));
            game.DrawWorld();
            game.DrawUi();
            Raylib.EndDrawing();
            frame++;
            if (shot != null && frame == shotFrame) Raylib.TakeScreenshot(Path.GetFileName(shot));
            if (frames > 0 && frame >= frames)
            {
                Console.WriteLine($"t={game.Time:0}s wave={game.Wave} crystals={game.Crystals} delivered={game.Delivered} dust={game.Dust} kills={game.Kills} lost={game.UnitsLost} nests={game.NestsDestroyed} chests={game.Chests.Count} monsters={game.Monsters.N} units={game.Players.N} phase={game.Phase} sim={game.SimMs:0.00}ms");
                break;
            }
        }
        game.Dispose();
        Raylib.CloseWindow();
    }

    private static int ArgInt(string[] a, string key, int def)
    {
        int i = Array.IndexOf(a, key);
        return i >= 0 && i + 1 < a.Length && int.TryParse(a[i + 1], out var v) ? v : def;
    }

    private static string? ArgStr(string[] a, string key)
    {
        int i = Array.IndexOf(a, key);
        return i >= 0 && i + 1 < a.Length ? a[i + 1] : null;
    }
}

/// <summary>Very simple test player: keeps miners busy, trains units, pushes the nearest nest with the army.</summary>
public sealed class Bot
{
    private readonly Game _g;
    private float _think;
    public Bot(Game g) => _g = g;

    public void Step(float dt)
    {
        _think -= dt;
        if (_think > 0 || _g.Phase != Phase.Playing) return;
        _think = 1f;
        var w = _g.W;
        int miners = 0, soldiers = 0;
        foreach (ref var ch in w.Query(in Game.QUnit))
        {
            var bod = ch.GetSpan<Body>(); var ctl = ch.GetSpan<Ctrl>(); var pos = ch.GetSpan<Pos>();
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Kind == Kind.Miner)
                {
                    miners++;
                    if (ctl[i].Order == Order.Idle)
                    {
                        var n = _g.NearestCrystal(pos[i].V, 1400, out int uid);
                        if (uid != 0) { ctl[i].Order = Order.Gather; ctl[i].Node = n; ctl[i].NodeUid = uid; ctl[i].Dest = w.Get<Pos>(n).V; }
                    }
                }
                else soldiers++;
            }
        }
        if (_g.Queue.Count < 2)
        {
            if (miners < 10 && _g.CanAfford(Kind.Miner)) _g.Train(Kind.Miner);
            else if (_g.CanAfford(Kind.Soldier)) _g.Train(Kind.Soldier);
        }
        // push a nest once the army is big enough
        if (soldiers >= 10)
        {
            Vector2? nest = null; float bd = 1e9f;
            foreach (ref var ch in w.Query(in Game.QNest))
            {
                var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>();
                for (int i = 0; i < ch.Count; i++) if (bod[i].Hp > 0) { float d = Vector2.Distance(pos[i].V, _g.P.Base); if (d < bd) { bd = d; nest = pos[i].V; } }
            }
            if (nest.HasValue)
                foreach (ref var ch in w.Query(in Game.QUnit))
                {
                    var bod = ch.GetSpan<Body>(); var ctl = ch.GetSpan<Ctrl>();
                    for (int i = 0; i < ch.Count; i++)
                        if (bod[i].Kind == Kind.Soldier && ctl[i].Order is Order.Idle) { ctl[i].Order = Order.AttackMove; ctl[i].Dest = nest.Value; }
                }
        }
        if (_g.Delivered >= _g.Quota * 2) _g.Phase = Phase.Won;
    }
}
