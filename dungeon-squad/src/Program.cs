using System.Globalization;
using System.Numerics;
using Raylib_cs;

namespace DungeonSquad;

public static class Program
{
    /// <summary>
    /// Start: dotnet run -c Release      Options: --seed N
    /// Tests: --autoplay (bot walks the party room by room)  --fast N  --frames N  --log
    ///        --screenshot file.png --shotframe N  --zoom Z  --w --h
    /// </summary>
    public static void Main(string[] args)
    {
        int seed = ArgInt(args, "--seed", Environment.TickCount);
        int frames = ArgInt(args, "--frames", 0);
        int fast = Math.Max(1, ArgInt(args, "--fast", 1));
        string? shot = ArgStr(args, "--screenshot");
        int shotFrame = ArgInt(args, "--shotframe", 120);
        int w = ArgInt(args, "--w", 1600), h = ArgInt(args, "--h", 900);
        string? zoom = ArgStr(args, "--zoom");

        Raylib.SetConfigFlags(ConfigFlags.ResizableWindow | ConfigFlags.Msaa4xHint | ConfigFlags.VSyncHint);
        Raylib.InitWindow(w, h, "Dungeon Squad (prototype)");
        Raylib.SetExitKey(KeyboardKey.Null);
        if (frames == 0 && shot == null) Raylib.SetWindowState(ConfigFlags.MaximizedWindow);

        var game = new Game(seed);
        game.AutoPlay = args.Contains("--autoplay");
        if (frames == 0 && shot == null && !game.AutoPlay) game.ShowHelp = true;
        var bot = new Bot(game);

        int frame = 0;
        while (!Raylib.WindowShouldClose())
        {
            float dt = frames > 0 || shot != null ? 1f / 60f : MathF.Min(Raylib.GetFrameTime(), 1f / 20f);
            for (int s = 0; s < fast; s++)
            {
                if (game.AutoPlay) bot.Step(dt);
                game.Update(dt);
                if (args.Contains("--log") && (int)(game.Time * 60) % 600 == 0 && game.Phase == Phase.Playing)
                {
                    string hp = string.Join(" ", Enumerable.Range(0, 3).Select(i => $"{(int)game.W.Get<Body>(game.Heroes[i]).Hp}{(game.W.Get<Body>(game.Heroes[i]).Down ? "D" : "")}"));
                    Console.WriteLine($"t={game.Time:0} room={bot.Room} hp={hp} mons={game.MonSet.N} kills={game.Kills} items={game.Items.Count} gold={game.Gold}");
                }
            }
            if (zoom != null) game.Cam.Zoom = float.Parse(zoom, CultureInfo.InvariantCulture);

            Raylib.BeginDrawing();
            Raylib.ClearBackground(new Color(6, 6, 10, 255));
            game.DrawWorld();
            game.DrawUi();
            Raylib.EndDrawing();
            frame++;
            if (shot != null && frame == shotFrame) Raylib.TakeScreenshot(Path.GetFileName(shot));
            int every = ArgInt(args, "--shotevery", 0);
            if (shot != null && every > 0 && frame % every == 0) Raylib.TakeScreenshot($"{Path.GetFileNameWithoutExtension(shot)}-{frame:0000}.png");
            if (frames > 0 && frame >= frames)
            {
                Console.WriteLine($"minhp={bot.MinHp:0.00} downs={bot.Downs} t={game.Time:0}s phase={game.Phase} room={bot.Room}/{game.D.Rooms.Count} kills={game.Kills} items={game.Items.Count} uniques={game.Items.Count(x => x.Rarity == 3)} gold={game.Gold} mons={game.MonSet.N} sim={game.SimMs:0.00}ms");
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

/// <summary>Test player: attack-moves the whole party to the next uncleared room (in order of distance from the start).</summary>
public sealed class Bot
{
    private readonly Game _g;
    private float _think;
    public int Room;
    public Bot(Game g) => _g = g;

    public float MinHp = 1; public int Downs; private bool[] _wasDown = new bool[3];
    public void Step(float dt)
    {
        for (int i = 0; i < 3; i++) { var b = _g.W.Get<Body>(_g.Heroes[i]); MinHp = Math.Min(MinHp, b.Hp / b.MaxHp); if (b.Down && !_wasDown[i]) Downs++; _wasDown[i] = b.Down; }
        _think -= dt;
        if (_think > 0 || _g.Phase != Phase.Playing) return;
        _think = 1.5f;
        var rooms = _g.D.Rooms;
        var next = rooms.FirstOrDefault(r => !r.Start && !r.Cleared);
        if (next == null) return;
        Room = next.Index;
        _g.SelectAll();
        // regroup first if someone is down, otherwise push on
        bool down = false;
        for (int i = 0; i < 3; i++) if (_g.W.Get<Body>(_g.Heroes[i]).Down) down = true;
        if (down) return;
        _g.IssueOrder(next.Center, true);
    }
}
