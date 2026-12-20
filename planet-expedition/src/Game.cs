using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public enum Phase { Playing, Won, Lost }

/// <summary>Unit stats. First guesses for a prototype, all tunable.</summary>
public static class Stats
{
    public record Def(string Name, float Hp, float Speed, float Radius, float Damage, float Range, float Cooldown, int Cost, float TrainTime);

    public static readonly Dictionary<Kind, Def> All = new()
    {
        [Kind.Miner] = new("Miner", 45, 92, 12, 0, 0, 0, 50, 5f),
        [Kind.Soldier] = new("Soldier", 85, 88, 12, 10, 175, 0.55f, 80, 7f),
        [Kind.Lander] = new("Lander", 2500, 0, 62, 9, 280, 0.4f, 0, 0),
        [Kind.Turret] = new("Turret", 420, 0, 20, 11, 300, 0.42f, 150, 5f),
        [Kind.Crawler] = new("Crawler", 18, 104, 10, 4, 0, 0.7f, 0, 0),
        [Kind.Brute] = new("Brute", 110, 58, 19, 13, 0, 1.0f, 0, 0),
        [Kind.Spitter] = new("Spitter", 32, 76, 12, 6, 165, 1.3f, 0, 0),
        [Kind.MoonBeast] = new("Moon Beast", 900, 52, 34, 26, 0, 1.1f, 0, 0),
        [Kind.Nest] = new("Nest", 1000, 0, 58, 0, 0, 0, 0, 0),
    };

    public const int MinerCarry = 5;
    public const float GatherTime = 1.6f;
    public const float TurretPowerRange = 560f;
    public const float ExpeditionTime = 600f;   // after this the planet "awakens"
}

/// <summary>Per-team body snapshot (SoA) + spatial grid, rebuilt every frame. Used for targeting and separation.</summary>
public sealed class TeamSet
{
    public Entity[] E = new Entity[256];
    public Vector2[] P = new Vector2[256];
    public float[] R = new float[256];
    public int[] Uid = new int[256];
    public Kind[] K = new Kind[256];
    public bool[] St = new bool[256];
    public int N;
    public readonly SpatialGrid Grid = new(Planet.WorldSize + 400, Planet.WorldSize + 400, 96f);

    public void Clear() => N = 0;
    public void Add(Entity e, in Body b, Vector2 p)
    {
        if (N == E.Length)
        {
            int n = N * 2;
            Array.Resize(ref E, n); Array.Resize(ref P, n); Array.Resize(ref R, n);
            Array.Resize(ref Uid, n); Array.Resize(ref K, n); Array.Resize(ref St, n);
        }
        E[N] = e; P[N] = p + new Vector2(200); R[N] = b.Radius; Uid[N] = b.Uid; K[N] = b.Kind; St[N] = b.Static; N++;
    }
    public void Build() => Grid.Build(new ReadOnlySpan<Vector2>(P, 0, N));
    public Vector2 Pos(int i) => P[i] - new Vector2(200);

    /// <summary>Nearest body within range (edge distance). -1 if none.</summary>
    public int Nearest(Vector2 p, float range, bool includeStatic = true)
    {
        var q = p + new Vector2(200);
        int x0 = Grid.CellX(q.X - range), x1 = Grid.CellX(q.X + range);
        int y0 = Grid.CellY(q.Y - range), y1 = Grid.CellY(q.Y + range);
        int best = -1; float bestD = float.MaxValue;
        for (int cy = y0; cy <= y1; cy++)
            for (int cx = x0; cx <= x1; cx++)
                foreach (int i in Grid.Cell(cx, cy))
                {
                    if (!includeStatic && St[i]) continue;
                    float d = Vector2.Distance(q, P[i]) - R[i];
                    if (d < range && d < bestD) { bestD = d; best = i; }
                }
        return best;
    }
}

public sealed partial class Game : IDisposable
{
    public World W = World.Create();
    public Planet P = null!;
    public readonly Terrain Terrain;
    public readonly Fx Fx = new();
    public Camera2D Cam;
    public Phase Phase;
    public float Time;            // expedition time
    public float RealTime;        // for animations
    public bool Paused;

    // Economy of the run
    public int Crystals, Delivered, Dust, Kills, UnitsLost, NestsDestroyed, Quota;
    public readonly List<int> Chests = new();   // rarity per chest
    public int Wave; public float WaveTimer;
    public float MeteorTimer;
    public bool Awake;            // after ExpeditionTime: endless pressure

    // Lander production
    public readonly List<Kind> Queue = new();
    public float QueueProgress;
    public Vector2 Rally;
    public Entity Lander; public int LanderUid;

    private int _uidCounter = 1;
    private readonly Random _rng = new();
    public readonly TeamSet Players = new(), Monsters = new();

    public static readonly QueryDescription QBody = new QueryDescription().WithAll<Pos, Vel, Body>();
    public static readonly QueryDescription QUnit = new QueryDescription().WithAll<Pos, Vel, Body, Ctrl>();
    public static readonly QueryDescription QMon = new QueryDescription().WithAll<Pos, Vel, Body, Ai>();
    public static readonly QueryDescription QStruct = new QueryDescription().WithAll<Pos, Vel, Body>().WithNone<Ctrl, Ai, NestC>();
    public static readonly QueryDescription QNest = new QueryDescription().WithAll<Pos, Vel, Body, NestC>();
    public static readonly QueryDescription QCrystal = new QueryDescription().WithAll<Pos, Crystal>();
    public static readonly QueryDescription QShot = new QueryDescription().WithAll<Pos, Vel, Shot>();
    public static readonly QueryDescription QPickup = new QueryDescription().WithAll<Pos, Vel, Pickup>();
    public static readonly QueryDescription QMeteor = new QueryDescription().WithAll<Pos, Meteor>();

    // Deferred structural changes (Arch forbids create/destroy while iterating chunks)
    private readonly List<Entity> _kill = new();
    private readonly List<(Vector2 P, Vector2 V, Shot S)> _newShots = new();
    private readonly List<(Kind K, Vector2 P, byte Mode, int NestUid, Vector2 Home)> _newMons = new();
    private readonly List<(Vector2 P, byte Type, int Value)> _newPickups = new();
    private readonly List<(Kind K, Vector2 P)> _newUnits = new();
    private readonly List<(Vector2 P, int Amount, bool Rich)> _newCrystals = new();

    public float SimMs;

    public Game(int seed, Rarity rarity)
    {
        Terrain = new Terrain();
        LoadUi();
        NewPlanet(seed, rarity);
    }

    public int NextUid() => _uidCounter++;
    public float Rand() => _rng.NextSingle();
    public float Rand(float a, float b) => a + (b - a) * _rng.NextSingle();

    // ================================================================== setup
    public void NewPlanet(int seed, Rarity rarity)
    {
        W.Clear();
        Fx.Clear();
        P = Planet.Generate(seed, rarity);
        Terrain.SetPlanet(P);
        Phase = Phase.Playing;
        Time = 0; Paused = false; Awake = false;
        Crystals = 150; Delivered = 0; Dust = 0; Kills = 0; UnitsLost = 0; NestsDestroyed = 0;
        Quota = 500 + 125 * (int)rarity;
        Chests.Clear();
        Queue.Clear(); QueueProgress = 0;
        Wave = 0; WaveTimer = 100f;
        MeteorTimer = P.Has(Feature.Meteors) ? 45f : float.MaxValue;
        _confirmLaunch = false;
        _groups.Clear();

        var r = new Rng(seed ^ 0x5a5a5a);
        // Lander in the middle of the landing pad
        Lander = SpawnBody(Kind.Lander, P.Base, Team.Player);
        LanderUid = W.Get<Body>(Lander).Uid;
        Rally = P.Base + new Vector2(0, 120);

        // Starting crew
        for (int i = 0; i < 5; i++) SpawnUnit(Kind.Miner, P.Base + new Vector2(-90 + i * 45, 105));
        for (int i = 0; i < 4; i++) SpawnUnit(Kind.Soldier, P.Base + new Vector2(-150 + i * 40, 30 + (i % 2) * 30));

        // Crystal fields: some near (safe, poor), more far (near nests, rich)
        int fields = 11 + (int)rarity;
        bool richVeins = P.Has(Feature.RichVeins);
        for (int f = 0; f < fields; f++)
        {
            Vector2 c = default; bool ok = false;
            for (int tries = 0; tries < 60 && !ok; tries++)
            {
                float ang = r.Next() * MathF.Tau;
                float dist = f < 3 ? r.Range(360, 620) : r.Range(650, 1750);
                c = P.Base + new Vector2(MathF.Cos(ang), MathF.Sin(ang)) * dist;
                ok = c.X > 200 && c.Y > 200 && c.X < Planet.WorldSize - 200 && c.Y < Planet.WorldSize - 200;
                foreach (var cr in P.Craters) if (Vector2.Distance(c, new Vector2(cr.X, cr.Y)) < cr.Z * 1.6f) ok = false;
                if (ok && P.LavaAt(c)) ok = false;
            }
            if (!ok) continue;
            // richness grows with distance to the lander = closer to the nests
            float danger = Math.Clamp((Vector2.Distance(c, P.Base) - 400) / 1200f, 0, 1);
            int nodes = 3 + r.Int(0, 4);
            for (int n = 0; n < nodes; n++)
            {
                var np = c + new Vector2(r.Range(-80, 80), r.Range(-70, 70));
                bool rich = r.Next() < danger * 0.5f || (richVeins && r.Next() < 0.35f);
                int amount = (int)((rich ? 220 : 110) + danger * 120 + r.Range(0, 40));
                SpawnCrystal(np, amount, rich);
            }
        }

        // Nests in the craters
        foreach (var cr in P.Craters)
        {
            var e = SpawnBody(Kind.Nest, new Vector2(cr.X, cr.Y), Team.Monster);
            W.Add(e, new NestC { Respawn = 0, Threshold = 3 });
            for (int i = 0; i < 6 + 2 * (int)rarity; i++)
                QueueMonster(i % 4 == 3 ? Kind.Spitter : Kind.Crawler, new Vector2(cr.X, cr.Y) + RandIn(cr.Z * 1.3f), 0, W.Get<Body>(e).Uid, new Vector2(cr.X, cr.Y));
        }
        ApplyDeferred();

        // Camera
        Cam = new Camera2D { Target = P.Base, Zoom = 1.1f, Rotation = 0, Offset = new Vector2(Raylib.GetScreenWidth() / 2f, Raylib.GetScreenHeight() / 2f) };
        Toast($"Landed on {P.Name}. Mine {Quota} crystals and launch.", 5f);
    }

    public Vector2 RandIn(float r)
    {
        float a = Rand() * MathF.Tau, d = MathF.Sqrt(Rand()) * r;
        return new Vector2(MathF.Cos(a), MathF.Sin(a)) * d;
    }

    public Entity SpawnBody(Kind k, Vector2 p, Team t)
    {
        var d = Stats.All[k];
        var b = new Body
        {
            Uid = NextUid(), Team = t, Kind = k, Hp = d.Hp, MaxHp = d.Hp, Radius = d.Radius, Speed = d.Speed,
            Seed = Rand() * 100f, Face = new Vector2(1, 0), Static = d.Speed <= 0, Build = 1,
            Lift = Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight
        };
        if (k == Kind.Nest) { b.MaxHp = b.Hp = d.Hp * (1 + 0.25f * (int)P.Rarity); }
        return W.Create(new Pos(p), new Vel(), b);
    }

    public Entity SpawnUnit(Kind k, Vector2 p)
    {
        var e = SpawnBody(k, p, Team.Player);
        W.Add(e, new Ctrl { Order = Order.Idle, Dest = p });
        return e;
    }

    public void SpawnCrystal(Vector2 p, int amount, bool rich) =>
        W.Create(new Pos(p), new Crystal { Uid = NextUid(), Amount = amount, Max = amount, Rich = rich, Seed = Rand() * 100 });

    private void QueueMonster(Kind k, Vector2 p, byte mode, int nestUid, Vector2 home) => _newMons.Add((k, p, mode, nestUid, home));

    private void ApplyDeferred()
    {
        foreach (var e in _kill) if (W.IsAlive(e)) W.Destroy(e);
        _kill.Clear();
        foreach (var s in _newShots) W.Create(new Pos(s.P), new Vel { V = s.V }, s.S);
        _newShots.Clear();
        foreach (var m in _newMons)
        {
            var e = SpawnBody(m.K, m.P, Team.Monster);
            ref var b = ref W.Get<Body>(e);
            float hpMul = 1 + 0.12f * (int)P.Rarity + (Awake ? 0.5f : 0) + Wave * 0.03f;
            b.Hp *= hpMul; b.MaxHp *= hpMul;
            W.Add(e, new Ai { Mode = m.Mode, Home = m.Home, Wander = m.P, NestUid = m.NestUid, Think = Rand() * 0.3f });
        }
        _newMons.Clear();
        foreach (var pk in _newPickups)
            W.Create(new Pos(pk.P), new Vel { V = RandIn(140) }, new Pickup { Type = pk.Type, Value = pk.Value, Z = 0, Vz = pk.Type == 1 ? 260 : Rand(90, 180) });
        _newPickups.Clear();
        foreach (var u in _newUnits) SpawnUnit(u.K, u.P);
        _newUnits.Clear();
        foreach (var c in _newCrystals) SpawnCrystal(c.P, c.Amount, c.Rich);
        _newCrystals.Clear();
    }

    // ================================================================== helpers
    public bool Valid(Entity e, int uid) => uid != 0 && W.IsAlive(e) && W.Has<Body>(e) && W.Get<Body>(e).Uid == uid && W.Get<Body>(e).Hp > 0;
    public bool ValidCrystal(Entity e, int uid) => uid != 0 && W.IsAlive(e) && W.Has<Crystal>(e) && W.Get<Crystal>(e).Uid == uid && W.Get<Crystal>(e).Amount > 0;

    public bool LanderAlive => Valid(Lander, LanderUid);

    public void Damage(Entity e, float dmg, Vector2 from)
    {
        if (!W.IsAlive(e) || !W.Has<Body>(e)) return;
        ref var b = ref W.Get<Body>(e);
        if (b.Hp <= 0) return;
        b.Hp -= dmg;
        b.Flash = 0.12f;
        if (!b.Static)
        {
            ref var v = ref W.Get<Vel>(e);
            var dir = W.Get<Pos>(e).V - from;
            if (dir.LengthSquared() > 0.01f) v.V += Vector2.Normalize(dir) * Math.Min(120f, dmg * 9f);
        }
        if (b.Team == Team.Monster && b.Kind == Kind.Nest)
        {
            ref var n = ref W.Get<NestC>(e);
            float frac = b.Hp / b.MaxHp;
            // nests panic and spit out defenders at 75 / 50 / 25 %
            if (n.Threshold > 0 && frac < n.Threshold * 0.25f)
            {
                n.Threshold--;
                var np = W.Get<Pos>(e).V;
                for (int i = 0; i < 6 + 2 * (int)P.Rarity; i++) QueueMonster(i % 3 == 2 ? Kind.Spitter : Kind.Crawler, np + RandIn(60), 1, b.Uid, np);
            }
        }
    }

    // ================================================================== main update
    public void Update(float dt)
    {
        RealTime += dt;
        UpdateCamera(dt);
        HandleInput();
        Fx.Update(dt);
        UpdateUi(dt);
        if (Paused || Phase != Phase.Playing || _confirmLaunch) return;

        long t0 = System.Diagnostics.Stopwatch.GetTimestamp();
        Time += dt;
        if (!Awake && Time >= Stats.ExpeditionTime) { Awake = true; Toast("The planet is awake. Waves no longer stop. Launch soon!", 5f); }

        Snapshot();
        UpdateProduction(dt);
        UpdateWaves(dt);
        UpdateMeteors(dt);
        UpdateUnits(dt);
        UpdateStructures(dt);
        UpdateMonsters(dt);
        UpdateNests(dt);
        UpdateShots(dt);
        UpdatePickups(dt);
        ProcessDeaths();
        ApplyDeferred();

        if (!LanderAlive && Phase == Phase.Playing)
        {
            Phase = Phase.Lost;
            OpenSummary();
        }
        SimMs = (float)System.Diagnostics.Stopwatch.GetElapsedTime(t0).TotalMilliseconds;
    }

    private void Snapshot()
    {
        Players.Clear(); Monsters.Clear();
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Hp <= 0) continue;
                (bod[i].Team == Team.Player ? Players : Monsters).Add(ents[i], bod[i], pos[i].V);
            }
        }
        Players.Build(); Monsters.Build();
    }

    // ------------------------------------------------------------------ production
    public bool CanAfford(Kind k) => Crystals >= Stats.All[k].Cost;

    public void Train(Kind k)
    {
        if (!LanderAlive) return;
        if (Queue.Count >= 6) { Toast("Queue is full.", 1.5f); return; }
        if (!CanAfford(k)) { Toast("Not enough crystals.", 1.5f); Fx.Shake(0); return; }
        Crystals -= Stats.All[k].Cost;
        Queue.Add(k);
    }

    private void UpdateProduction(float dt)
    {
        if (Queue.Count == 0 || !LanderAlive) { QueueProgress = 0; return; }
        QueueProgress += dt / Stats.All[Queue[0]].TrainTime;
        if (QueueProgress >= 1)
        {
            var k = Queue[0]; Queue.RemoveAt(0); QueueProgress = 0;
            var lp = W.Get<Pos>(Lander).V;
            var dir = Rally - lp; if (dir.LengthSquared() < 1) dir = new Vector2(0, 1);
            var spawn = lp + Vector2.Normalize(dir) * 80;
            var e = SpawnUnit(k, spawn);
            ref var c = ref W.Get<Ctrl>(e);
            if (k == Kind.Miner)
            {
                var node = NearestCrystal(Rally, 900, out int uid);
                if (uid != 0) { c.Order = Order.Gather; c.Node = node; c.NodeUid = uid; }
                else { c.Order = Order.Move; c.Dest = Rally; }
            }
            else { c.Order = Order.Move; c.Dest = Rally + RandIn(40); }
            Fx.Ring(spawn, 30, new Color(255, 255, 255, 200), 0.5f);
        }
    }

    public Entity NearestCrystal(Vector2 p, float range, out int uid)
    {
        uid = 0; Entity best = default; float bd = range;
        foreach (ref var ch in W.Query(in QCrystal))
        {
            var pos = ch.GetSpan<Pos>(); var cr = ch.GetSpan<Crystal>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (cr[i].Amount <= 0) continue;
                float d = Vector2.Distance(p, pos[i].V);
                if (d < bd) { bd = d; best = ents[i]; uid = cr[i].Uid; }
            }
        }
        return best;
    }

    // ------------------------------------------------------------------ waves
    private void UpdateWaves(float dt)
    {
        WaveTimer -= dt;
        if (WaveTimer > 0) return;
        Wave++;
        WaveTimer = Awake ? 22f : Math.Max(40f, 70f - Wave * 2.5f);
        float mul = (1 + 0.15f * (int)P.Rarity) * (P.Has(Feature.Swarm) ? 1.4f : 1f) * (Awake ? 1.8f : 1f);
        int spawned = 0;
        Vector2 dirSum = Vector2.Zero;
        foreach (ref var ch in W.Query(in QNest))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>();
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Hp <= 0) continue;
                var np = pos[i].V;
                int count = (int)((2 + Wave * 1.6f) * mul);
                for (int k = 0; k < count; k++)
                {
                    Kind kind = Kind.Crawler;
                    float roll = Rand();
                    if (Wave >= 3 && roll < 0.12f + Wave * 0.01f) kind = Kind.Brute;
                    else if (Wave >= 2 && roll < 0.35f) kind = Kind.Spitter;
                    QueueMonster(kind, np + RandIn(90), 1, bod[i].Uid, np);
                    spawned++;
                }
                if (P.Has(Feature.MoonBeast) && Wave % 4 == 0) QueueMonster(Kind.MoonBeast, np, 1, bod[i].Uid, np);
                dirSum += np - P.Base;
            }
        }
        if (spawned > 0)
        {
            string dir = Compass(dirSum);
            Toast($"Wave {Wave}: {spawned} monsters incoming{dir}!", 3.5f);
        }
        else if (!Awake) WaveTimer = 999f;   // all nests destroyed: peace until the planet awakens
    }

    private static string Compass(Vector2 d)
    {
        if (d.LengthSquared() < 1) return "";
        float a = MathF.Atan2(d.Y, d.X) * 180 / MathF.PI;   // screen: y down
        string[] names = { "east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east" };
        int idx = ((int)MathF.Round(a / 45f) + 8) % 8;
        return " from the " + names[idx];
    }

    // ------------------------------------------------------------------ meteors (feature)
    private void UpdateMeteors(float dt)
    {
        MeteorTimer -= dt;
        if (MeteorTimer <= 0)
        {
            MeteorTimer = Rand(40, 70);
            int n = 5 + (int)(Rand() * 5);
            for (int i = 0; i < n; i++)
            {
                var c = P.Base + RandIn(1500);
                if (Vector2.Distance(c, P.Base) < 220) c += Vector2.Normalize(c - P.Base + new Vector2(0.1f)) * 260;
                W.Create(new Pos(c), new Meteor { Timer = 1.8f + Rand() * 1.2f, Radius = 75 });
            }
            Toast("Meteor shower! Each impact leaves a crystal.", 3f);
        }
        foreach (ref var ch in W.Query(in QMeteor))
        {
            var pos = ch.GetSpan<Pos>(); var m = ch.GetSpan<Meteor>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                m[i].Timer -= dt;
                if (m[i].Timer > 0) continue;
                var c = pos[i].V;
                _kill.Add(ents[i]);
                Fx.Burst(c, P.Accent, 26, 260, 7);
                Fx.Burst(c, P.Palette[0], 18, 200, 6);
                Fx.Ring(c, m[i].Radius * 1.3f, new Color(255, 230, 180, 255), 0.45f);
                Fx.Shake(6);
                SplashDamage(c, m[i].Radius, 60, null);
                _newCrystals.Add((c, 140, true));
            }
        }
    }

    public void SplashDamage(Vector2 c, float radius, float dmg, Team? onlyTeam)
    {
        foreach (var set in new[] { Players, Monsters })
        {
            if (onlyTeam == Team.Player && set == Monsters) continue;
            if (onlyTeam == Team.Monster && set == Players) continue;
            for (int i = 0; i < set.N; i++)
                if (Vector2.Distance(set.Pos(i), c) < radius + set.R[i]) Damage(set.E[i], dmg * (set.St[i] ? 0.3f : 1f), c);
        }
    }

    // ------------------------------------------------------------------ deaths, loot
    private void ProcessDeaths()
    {
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i];
                if (b.Hp > 0) continue;
                var p = pos[i].V;
                _kill.Add(ents[i]);
                var col = BodyColor(b.Kind);
                Fx.Burst(p - new Vector2(0, b.Lift + b.Radius * 0.6f), col, (int)(8 + b.Radius * 0.8f), 120 + b.Radius * 6, Math.Max(3, b.Radius * 0.32f));
                if (b.Team == Team.Monster)
                {
                    if (b.Kind == Kind.Nest)
                    {
                        NestsDestroyed++;
                        Fx.Ring(p, 240, Planet.RarityColors[(int)P.Rarity], 0.8f);
                        Fx.Shake(10);
                        Fx.Text(p - new Vector2(0, 90), "NEST DESTROYED", new Color(255, 240, 200, 255), 2.2f, 1.6f);
                        _newPickups.Add((p, 1, RollChest(2)));
                        _newPickups.Add((p, 1, RollChest(1)));
                        for (int k = 0; k < 24; k++) _newPickups.Add((p + RandIn(40), 0, 3));
                        Toast("Nest destroyed! Its waves stop.", 3f);
                        continue;
                    }
                    Kills++;
                    int dust = b.Kind switch { Kind.Crawler => 1, Kind.Spitter => 2, Kind.Brute => 5, Kind.MoonBeast => 40, _ => 1 };
                    int drops = b.Kind == Kind.MoonBeast ? 16 : b.Kind == Kind.Brute ? 3 : 1;
                    for (int k = 0; k < drops; k++) if (Rand() < 0.7f || b.Kind != Kind.Crawler) _newPickups.Add((p, 0, Math.Max(1, dust / drops)));
                    float chestChance = b.Kind switch { Kind.Brute => 0.05f, Kind.Spitter => 0.008f, Kind.Crawler => 0.002f, Kind.MoonBeast => 1f, _ => 0 };
                    if (Rand() < chestChance) _newPickups.Add((p, 1, RollChest(b.Kind == Kind.MoonBeast ? 2 : 0)));
                }
                else
                {
                    UnitsLost++;
                    if (b.Kind == Kind.Lander) { Fx.Shake(14); Fx.Ring(p, 300, new Color(255, 120, 80, 255), 1f); }
                    else Fx.Text(p - new Vector2(0, 40), $"{Stats.All[b.Kind].Name} lost", new Color(255, 140, 120, 255), 1.4f, 1f);
                }
            }
        }
    }

    /// <summary>Prototype chest odds (not the real game's numbers). bonus shifts towards higher rarities.</summary>
    public int RollChest(int bonus)
    {
        float r = Rand();
        float m = 1 + bonus * 1.5f + (int)P.Rarity * 0.4f;
        if (r < 0.004f * m) return 4;
        if (r < 0.03f * m) return 3;
        if (r < 0.10f * m) return 2;
        if (r < 0.35f * m) return 1;
        return 0;
    }

    // ------------------------------------------------------------------ pickups
    private void UpdatePickups(float dt)
    {
        foreach (ref var ch in W.Query(in QPickup))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var pk = ch.GetSpan<Pickup>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var k = ref pk[i];
                k.Age += dt;
                // pop-out arc
                k.Vz -= 700 * dt; k.Z += k.Vz * dt;
                if (k.Z < 0) { k.Z = 0; k.Vz = -k.Vz * 0.35f; if (MathF.Abs(k.Vz) < 30) k.Vz = 0; }
                vel[i].V *= MathF.Pow(0.02f, dt);
                pos[i].V += vel[i].V * dt;
                if (k.Age < 0.5f) continue;
                float magnet = k.Type == 0 ? 120 : 34;
                int near = Players.Nearest(pos[i].V, magnet, includeStatic: k.Type == 0);
                if (near < 0) { if (k.Age > 60 && k.Type == 0) _kill.Add(ents[i]); continue; }
                var target = Players.Pos(near);
                var d = target - pos[i].V;
                float dist = d.Length();
                if (k.Type == 0)
                {
                    pos[i].V += d / Math.Max(dist, 1) * Math.Min(dist, (300 + k.Age * 200) * dt);
                    if (dist < Players.R[near] + 6)
                    {
                        Dust += k.Value; _kill.Add(ents[i]);
                        Fx.Spark(target, new Color(190, 230, 255, 255));
                    }
                }
                else
                {
                    // chest opened by touch
                    Chests.Add(k.Value);
                    _kill.Add(ents[i]);
                    var rc = Planet.RarityColors[k.Value];
                    Fx.Burst(pos[i].V, rc, 40, 320, 6);
                    Fx.Ring(pos[i].V, 120, rc, 0.6f);
                    Fx.Beam(pos[i].V, rc, 1.4f);
                    Fx.Text(pos[i].V - new Vector2(0, 50), $"{Planet.RarityNames[k.Value].ToUpperInvariant()} CHEST", rc, 2.4f, 1.5f + k.Value * 0.15f);
                    if (k.Value >= 2) Fx.Shake(4 + k.Value * 2);
                }
            }
        }
    }

    public Color BodyColor(Kind k) => k switch
    {
        // Player team is neutral white so monsters may take any hue that contrasts with the planet.
        Kind.Miner => new Color(236, 232, 224, 255),
        Kind.Soldier => new Color(232, 236, 244, 255),
        Kind.Lander => new Color(225, 228, 235, 255),
        Kind.Turret => new Color(200, 205, 215, 255),
        Kind.Brute => P.MonsterB,
        Kind.MoonBeast => Planet.Mix(P.MonsterA, new Color(240, 240, 255, 255), 0.45f),
        Kind.Nest => Planet.Shade(P.MonsterB, 0.85f),
        _ => P.MonsterA
    };

    public void Dispose()
    {
        Terrain.Dispose();
        UnloadUi();
        W.Dispose();
    }
}
