using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

public enum Phase { Playing, Won, Lost }

public static class Stats
{
    public record Def(string Name, float Hp, float Speed, float Radius, float Damage, float Range, float Cooldown);
    public static readonly Dictionary<Kind, Def> All = new()
    {
        [Kind.Warrior] = new("Warrior", 520, 150, 15, 30, 64, 0.62f),
        [Kind.Mage] = new("Mage", 240, 145, 13, 18, 300, 0.42f),
        [Kind.Healer] = new("Healer", 280, 145, 13, 13, 330, 0.75f),
        [Kind.Skitter] = new("Skitter", 60, 170, 11, 11, 0, 0.6f),
        [Kind.Grunt] = new("Grunt", 140, 115, 15, 20, 0, 0.9f),
        [Kind.Spitter] = new("Spitter", 85, 100, 13, 17, 260, 1.5f),
        [Kind.Brute] = new("Brute", 480, 88, 24, 48, 0, 2.0f),
        [Kind.Boss] = new("Hive Lord", 6000, 72, 46, 55, 0, 2.4f),
    };
    public static Color HeroColor(Kind k) => k switch
    {
        Kind.Warrior => new Color(235, 92, 70, 255),
        Kind.Mage => new Color(150, 110, 255, 255),
        _ => new Color(110, 225, 130, 255),
    };
    public static readonly string[][] Skills =
    {
        new[] { "Cleave", "Leap Slam", "War Cry" },
        new[] { "Spark", "Meteor", "Chain Lightning", "Frost Nova" },
        new[] { "Holy Bolt", "Mend", "Sanctuary", "Revive" },
    };
    public static readonly float[][] SkillCd =
    {
        new[] { 0.62f, 7f, 12f },
        new[] { 0.42f, 5.5f, 3.2f, 8f },
        new[] { 0.75f, 2.5f, 14f, 0f },
    };
}

/// <summary>Body snapshot per team + spatial grid (rebuilt every frame).</summary>
public sealed class TeamSet
{
    public Entity[] E = new Entity[128]; public Vector2[] P = new Vector2[128]; public float[] R = new float[128]; public int[] Uid = new int[128]; public Kind[] K = new Kind[128];
    public int N;
    public readonly SpatialGrid Grid;
    public TeamSet(float w, float h) => Grid = new SpatialGrid(w + 200, h + 200, 96);
    public void Clear() => N = 0;
    public void Add(Entity e, in Body b, Vector2 p)
    {
        if (N == E.Length) { int n = N * 2; Array.Resize(ref E, n); Array.Resize(ref P, n); Array.Resize(ref R, n); Array.Resize(ref Uid, n); Array.Resize(ref K, n); }
        E[N] = e; P[N] = p + new Vector2(100); R[N] = b.Radius; Uid[N] = b.Uid; K[N] = b.Kind; N++;
    }
    public void Build() => Grid.Build(new ReadOnlySpan<Vector2>(P, 0, N));
    public Vector2 Pos(int i) => P[i] - new Vector2(100);
    public void Query(Vector2 p, float range, List<int> outIdx)
    {
        outIdx.Clear();
        var q = p + new Vector2(100);
        int x0 = Grid.CellX(q.X - range), x1 = Grid.CellX(q.X + range), y0 = Grid.CellY(q.Y - range), y1 = Grid.CellY(q.Y + range);
        for (int cy = y0; cy <= y1; cy++) for (int cx = x0; cx <= x1; cx++)
                foreach (int i in Grid.Cell(cx, cy)) if (Vector2.Distance(q, P[i]) - R[i] < range) outIdx.Add(i);
    }
}

public sealed partial class Game : IDisposable
{
    public World W = World.Create();
    public Dungeon D = null!;
    public readonly Fx Fx = new();
    public Camera2D Cam;
    public Phase Phase;
    public float Time, RealTime;
    public bool Paused;
    public int Seed;
    public int Gold, Kills;
    public readonly List<(string Name, int Rarity)> Items = new();
    public readonly Entity[] Heroes = new Entity[3];
    public readonly int[] HeroUid = new int[3];
    public int BossUid;
    public float EndTimer = -1;
    public TeamSet HeroSet = null!, MonSet = null!;
    private int _uid = 1;
    private readonly Random _rng = new();
    private readonly Dictionary<int, List<Vector2>> _paths = new();
    private float _flowTimer, _revealTimer;
    private readonly List<int> _tmp = new();
    public float SimMs;

    public static readonly QueryDescription QBody = new QueryDescription().WithAll<Pos, Vel, Body>();
    public static readonly QueryDescription QHero = new QueryDescription().WithAll<Pos, Vel, Body, Hero>();
    public static readonly QueryDescription QMon = new QueryDescription().WithAll<Pos, Vel, Body, Mon>();
    public static readonly QueryDescription QProj = new QueryDescription().WithAll<Pos, Vel, Proj>();
    public static readonly QueryDescription QLoot = new QueryDescription().WithAll<Pos, Vel, Loot>();
    public static readonly QueryDescription QZone = new QueryDescription().WithAll<Pos, Zone>();

    private readonly List<Entity> _kill = new();
    private readonly List<(Vector2 P, Vector2 V, Proj S)> _newProj = new();
    private readonly List<(Kind K, Vector2 P, int Pack, bool Elite, bool Aggro)> _newMon = new();
    private readonly List<(Vector2 P, Loot L)> _newLoot = new();
    private readonly List<(Vector2 P, Zone Z)> _newZone = new();

    public Game(int seed)
    {
        LoadUi();
        NewDungeon(seed);
    }

    public float Rand() => _rng.NextSingle();
    public float Rand(float a, float b) => a + (b - a) * _rng.NextSingle();
    public Vector2 RandIn(float r) { float a = Rand() * MathF.Tau, d = MathF.Sqrt(Rand()) * r; return new Vector2(MathF.Cos(a), MathF.Sin(a)) * d; }

    // ================================================================== setup
    public void NewDungeon(int seed)
    {
        Seed = seed;
        W.Clear(); Fx.Clear(); _paths.Clear(); Items.Clear();
        D = new Dungeon(seed);
        HeroSet = new TeamSet(D.WorldW, D.WorldH); MonSet = new TeamSet(D.WorldW, D.WorldH);
        Phase = Phase.Playing; Time = 0; Gold = 0; Kills = 0; EndTimer = -1; Paused = false; _summaryOpen = false;
        var r = new Random(seed ^ 0x2468);
        var start = D.Rooms.First(x => x.Start);
        Kind[] ks = { Kind.Warrior, Kind.Mage, Kind.Healer };
        for (int i = 0; i < 3; i++)
        {
            var e = SpawnBody(ks[i], start.Center + new Vector2((i - 1) * 46, i == 0 ? -20 : 20), Team.Hero);
            W.Add(e, new Hero { Stance = Stance.Aggressive, Auto = true, Order = Order.Idle, Dest = W.Get<Pos>(e).V });
            Heroes[i] = e; HeroUid[i] = W.Get<Body>(e).Uid;
        }
        // monster packs
        int pack = 0;
        foreach (var room in D.Rooms)
        {
            if (room.Start) continue;
            if (room.Boss)
            {
                SpawnMon(Kind.Boss, room.Center, ++pack, false);
                BossUid = _uid - 1;
                for (int i = 0; i < 6; i++) SpawnMon(Kind.Skitter, room.Center + RandIn(160), pack, false);
                continue;
            }
            int packs = room.W * room.H > 150 ? 2 : 1;
            for (int p = 0; p < packs; p++)
            {
                pack++;
                var c = D.CenterOf(room.X + 2 + r.Next(Math.Max(1, room.W - 4)), room.Y + 2 + r.Next(Math.Max(1, room.H - 4)));
                int n = 7 + r.Next(6) + room.Index;
                bool champ = r.NextDouble() < 0.45;
                for (int i = 0; i < n; i++)
                {
                    double roll = r.NextDouble();
                    Kind k = roll < 0.4 ? Kind.Skitter : roll < 0.72 ? Kind.Grunt : roll < 0.92 ? Kind.Spitter : Kind.Brute;
                    var pos = c + new Vector2((float)(r.NextDouble() - 0.5) * 140, (float)(r.NextDouble() - 0.5) * 110);
                    if (!D.FloorAt(pos)) pos = c;
                    SpawnMon(k, pos, pack, champ && i == 0);
                }
            }
        }
        Cam = new Camera2D { Target = start.Center, Zoom = 1.4f, Offset = new Vector2(Raylib.GetScreenWidth() / 2f, Raylib.GetScreenHeight() / 2f) };
        for (int i = 0; i < 3; i++) W.Get<Body>(Heroes[i]).Selected = true;
        Toast($"{D.Theme.Name}: clear the way to the Hive Lord.", 4f);
    }

    public Entity SpawnBody(Kind k, Vector2 p, Team t)
    {
        var d = Stats.All[k];
        return W.Create(new Pos(p), new Vel(), new Body { Uid = _uid++, Team = t, Kind = k, Hp = d.Hp, MaxHp = d.Hp, Radius = d.Radius, Speed = d.Speed, Seed = Rand() * 100, Face = new Vector2(0, 1) });
    }

    private void SpawnMon(Kind k, Vector2 p, int pack, bool elite, bool aggro = false)
    {
        var e = SpawnBody(k, p, Team.Monster);
        ref var b = ref W.Get<Body>(e);
        if (elite) { b.Hp *= 3.2f; b.MaxHp *= 3.2f; b.Radius *= 1.3f; b.Speed *= 1.08f; }
        W.Add(e, new Mon { Pack = pack, Elite = elite, Aggro = aggro, Think = Rand() * 0.3f, T1 = 3, T2 = 6, T3 = 8 });
    }

    private void ApplyDeferred()
    {
        foreach (var e in _kill) if (W.IsAlive(e)) W.Destroy(e);
        _kill.Clear();
        foreach (var p in _newProj) W.Create(new Pos(p.P), new Vel { V = p.V }, p.S);
        _newProj.Clear();
        foreach (var m in _newMon) SpawnMon(m.K, m.P, m.Pack, m.Elite, m.Aggro);
        _newMon.Clear();
        foreach (var l in _newLoot) W.Create(new Pos(l.P), new Vel { V = RandIn(170) }, l.L);
        _newLoot.Clear();
        foreach (var z in _newZone) W.Create(new Pos(z.P), z.Z);
        _newZone.Clear();
    }

    // ================================================================== helpers
    public bool Valid(Entity e, int uid) => uid != 0 && W.IsAlive(e) && W.Has<Body>(e) && W.Get<Body>(e).Uid == uid && W.Get<Body>(e).Hp > 0 && !W.Get<Body>(e).Down;
    public bool HeroAlive(int i) => W.IsAlive(Heroes[i]) && !W.Get<Body>(Heroes[i]).Down;

    public void Damage(Entity e, float dmg, Vector2 from, bool canCrit = true, float knock = 1f)
    {
        if (!W.IsAlive(e) || !W.Has<Body>(e)) return;
        ref var b = ref W.Get<Body>(e);
        if (b.Hp <= 0 || b.Down) return;
        if (b.Team == Team.Hero && b.Air > 0) return;      // leaping
        bool crit = canCrit && b.Team == Team.Monster && Rand() < 0.15f;
        if (crit) dmg *= 1.8f;
        if (b.Guard > 0) dmg *= 0.6f;
        dmg *= Rand(0.9f, 1.1f);
        b.Hp -= dmg; b.Flash = 0.1f;
        var p = W.Get<Pos>(e).V;
        if (b.Kind != Kind.Boss)
        {
            var dir = p - from;
            if (dir.LengthSquared() > 0.01f) W.Get<Vel>(e).V += Vector2.Normalize(dir) * Math.Min(220f, dmg * 5f) * knock * (b.Kind == Kind.Brute ? 0.4f : 1f);
        }
        if (b.Team == Team.Monster)
        {
            ref var m = ref W.Get<Mon>(e);
            if (!m.Aggro) AlertPack(m.Pack);
            if (crit || dmg > 40) Fx.Text(p - new Vector2(0, b.Radius * 2 + 10), ((int)dmg).ToString(), crit ? new Color(255, 220, 90, 255) : new Color(255, 255, 255, 230), 0.7f, crit ? 1.0f : 0.75f);
        }
        else
        {
            if (b.Hp <= 0)
            {
                b.Hp = 0; b.Down = true; b.Selected = false;
                ref var h = ref W.Get<Hero>(e); h.DownTime = 0;
                Fx.Text(p - new Vector2(0, 50), $"{Stats.All[b.Kind].Name} is down!", new Color(255, 120, 100, 255), 1.8f, 1.1f);
                Fx.Burst(p - new Vector2(0, 14), Stats.HeroColor(b.Kind), 18, 200, 5);
            }
        }
    }

    public void Heal(Entity e, float amt)
    {
        ref var b = ref W.Get<Body>(e);
        if (b.Down) return;
        float before = b.Hp; b.Hp = Math.Min(b.MaxHp, b.Hp + amt);
        var p = W.Get<Pos>(e).V;
        if (b.Hp - before > 8) Fx.Text(p - new Vector2(0, 42), $"+{(int)(b.Hp - before)}", new Color(140, 255, 150, 255), 0.8f, 0.8f);
    }

    private void AlertPack(int pack)
    {
        foreach (ref var ch in W.Query(in QMon)) { var m = ch.GetSpan<Mon>(); for (int i = 0; i < ch.Count; i++) if (m[i].Pack == pack) m[i].Aggro = true; }
    }

    /// <summary>Nearest monster (visible, in line of sight) within range of p.</summary>
    public int NearestMon(Vector2 p, float range, bool los = true)
    {
        MonSet.Query(p, range, _tmp);
        int best = -1; float bd = float.MaxValue;
        foreach (int i in _tmp)
        {
            var mp = MonSet.Pos(i);
            float d = Vector2.Distance(p, mp);
            if (d < bd && (!los || D.Los(p, mp)) && D.SeenAt(mp)) { bd = d; best = i; }
        }
        return best;
    }

    /// <summary>Point with the most monsters inside radius (monster positions as candidates).</summary>
    public (Vector2 P, int N) Cluster(Vector2 from, float range, float radius)
    {
        MonSet.Query(from, range, _tmp);
        var cand = _tmp.ToArray();
        Vector2 best = from; int bn = 0;
        foreach (int i in cand)
        {
            var c = MonSet.Pos(i);
            if (!D.Los(from, c)) continue;
            int n = 0;
            foreach (int j in cand) if (Vector2.Distance(c, MonSet.Pos(j)) < radius) n++;
            if (n > bn) { bn = n; best = c; }
        }
        return (best, bn);
    }

    public void Splash(Vector2 c, float radius, float dmg, Team targetTeam, float knock = 1f)
    {
        var set = targetTeam == Team.Monster ? MonSet : HeroSet;
        set.Query(c, radius, _tmp);
        var hit = _tmp.ToArray();
        foreach (int i in hit) Damage(set.E[i], dmg, c, true, knock);
    }

    // ================================================================== update
    public void Update(float dt)
    {
        RealTime += dt;
        UpdateCamera(dt);
        HandleInput();
        Fx.Update(dt);
        UpdateUi(dt);
        if (Paused || Phase != Phase.Playing || _summaryOpen) return;
        long t0 = System.Diagnostics.Stopwatch.GetTimestamp();
        Time += dt;

        Snapshot();
        _flowTimer -= dt;
        if (_flowTimer <= 0)
        {
            _flowTimer = 0.25f;
            var src = new List<Vector2>();
            for (int i = 0; i < 3; i++) if (HeroAlive(i)) src.Add(W.Get<Pos>(Heroes[i]).V);
            D.ComputeFlow(src);
        }
        _revealTimer -= dt;
        if (_revealTimer <= 0)
        {
            _revealTimer = 0.15f;
            for (int i = 0; i < 3; i++)
            {
                if (!W.IsAlive(Heroes[i])) continue;
                var hp = W.Get<Pos>(Heroes[i]).V;
                D.Reveal(hp, 420);
                var room = D.RoomAt(hp);   // entering a room reveals all of it (no fog holes behind pillars)
                if (room != null) for (int y = room.Y; y < room.Y + room.H; y++) for (int x = room.X; x < room.X + room.W; x++) D.Seen[y * D.W + x] = true;
            }
        }

        UpdateHeroes(dt);
        UpdateMonsters(dt);
        UpdateProjectiles(dt);
        UpdateZones(dt);
        UpdateLoot(dt);
        ProcessDeaths();
        ApplyDeferred();

        bool anyUp = false;
        for (int i = 0; i < 3; i++) if (HeroAlive(i)) anyUp = true;
        if (!anyUp) { Phase = Phase.Lost; _summaryOpen = true; }
        if (EndTimer > 0) { EndTimer -= dt; if (EndTimer <= 0) { Phase = Phase.Won; _summaryOpen = true; } }
        SimMs = (float)System.Diagnostics.Stopwatch.GetElapsedTime(t0).TotalMilliseconds;
    }

    private void Snapshot()
    {
        HeroSet.Clear(); MonSet.Clear();
        foreach (ref var ch in W.Query(in QBody))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                if (bod[i].Hp <= 0 || bod[i].Down) continue;
                (bod[i].Team == Team.Hero ? HeroSet : MonSet).Add(ents[i], bod[i], pos[i].V);
            }
        }
        HeroSet.Build(); MonSet.Build();
    }

    /// <summary>Shared movement: steering, separation, wall collision, animation state.</summary>
    private void Move(ref Pos pos, ref Vel vel, ref Body b, Vector2 desired, float dt)
    {
        var p = pos.V;
        Vector2 push = Vector2.Zero;
        foreach (var set in new[] { HeroSet, MonSet })
        {
            set.Query(p, b.Radius + 30, _tmp);
            int c = 0;
            foreach (int j in _tmp)
            {
                if (set.Uid[j] == b.Uid) continue;
                var d = p - set.Pos(j); float min = b.Radius + set.R[j]; float l = d.Length();
                if (l >= min) continue;
                push += (l > 0.01f ? d / l : new Vector2(MathF.Cos(b.Seed), MathF.Sin(b.Seed))) * (min - l) * 0.5f;
                if (++c > 16) break;
            }
        }
        float slow = b.Slow > 0 ? 0.5f : 1f;
        vel.V += (desired * slow - vel.V) * Math.Min(1f, dt * 12f);
        p += vel.V * dt + push * Math.Min(1f, dt * 16f);
        p = D.Collide(p, b.Radius * 0.8f);
        pos.V = p;
        float sp = desired.Length();
        b.Moving += ((sp > 5 ? 1f : 0f) - b.Moving) * Math.Min(1f, dt * 10f);
        if (sp > 5 && b.Atk <= 0) b.Face = Vector2.Lerp(b.Face, desired / sp, Math.Min(1f, dt * 14f));
        if (b.Flash > 0) b.Flash -= dt;
        if (b.Slow > 0) b.Slow -= dt;
        if (b.Guard > 0) b.Guard -= dt;
        if (b.Atk > 0) b.Atk -= dt * 4;
    }

    private static Vector2 Toward(Vector2 from, Vector2 to, float speed, float stop = 0)
    {
        var d = to - from; float l = d.Length();
        if (l <= stop || l < 0.01f) return Vector2.Zero;
        return d / l * speed * Math.Clamp((l - stop) / 20f, 0.3f, 1f);
    }

    /// <summary>Walk towards a point, following an A* path around walls when needed.</summary>
    private Vector2 Navigate(int uid, Vector2 p, Vector2 goal, float speed, float stop, ref float repath, float dt)
    {
        if (D.Los(p, goal)) { _paths.Remove(uid); return Toward(p, goal, speed, stop); }
        repath -= dt;
        if (!_paths.TryGetValue(uid, out var path) || path.Count == 0 || repath <= 0 || Vector2.Distance(path[^1], goal) > 60)
        {
            path = D.Path(p, goal); _paths[uid] = path; repath = 0.6f;
        }
        if (path.Count == 0) return Toward(p, goal, speed, stop);
        if (Vector2.Distance(p, path[0]) < 14 && path.Count > 1) path.RemoveAt(0);
        if (path.Count > 1 && D.Los(p, path[1])) path.RemoveAt(0);
        return Toward(p, path[0], speed, path.Count == 1 ? stop : 0);
    }

    // ------------------------------------------------------------------ deaths + loot
    private static readonly string[] Bases = { "Ring", "Amulet", "Helm", "Gloves", "Boots", "Blade", "Staff", "Shield", "Belt", "Wand", "Mace", "Bow" };
    private static readonly string[] Prefix = { "Glowing", "Vicious", "Ancient", "Stellar", "Gilded", "Burning", "Frozen", "Hollow", "Radiant", "Savage", "Clay", "Comet" };
    private static readonly string[] Suffix = { "of the Moon", "of Embers", "of the Deep", "of Haste", "of the Hive", "of Ruin", "of Starlight", "of the Mole", "of Echoes", "of Thorns" };
    private static readonly string[] Uniques = { "Kilnheart", "The Last Lantern", "Moonsplitter", "Hivebreaker Crown", "Tidewalker Boots", "Orbit of Ash", "Mother's Lullaby", "Starforged Maul" };

    public static readonly Color[] RarityColors = { new(225, 225, 225, 255), new(110, 150, 255, 255), new(255, 225, 90, 255), new(255, 140, 50, 255) };
    public static readonly string[] RarityNames = { "Normal", "Magic", "Rare", "Unique" };

    public string ItemName(int id, int rarity)
    {
        var r = new Random(id);
        string b = Bases[r.Next(Bases.Length)];
        return rarity switch
        {
            0 => b,
            1 => r.NextDouble() < 0.5 ? $"{Prefix[r.Next(Prefix.Length)]} {b}" : $"{b} {Suffix[r.Next(Suffix.Length)]}",
            2 => $"{Prefix[r.Next(Prefix.Length)]} {b} {Suffix[r.Next(Suffix.Length)]}",
            _ => Uniques[r.Next(Uniques.Length)]
        };
    }

    private int RollRarity(float bonus)
    {
        float r = Rand();
        if (r < 0.015f * (1 + bonus * 3)) return 3;
        if (r < 0.12f * (1 + bonus)) return 2;
        if (r < 0.42f + bonus * 0.1f) return 1;
        return 0;
    }

    private void DropItem(Vector2 p, float bonus)
    {
        int rar = RollRarity(bonus);
        _newLoot.Add((p, new Loot { Type = 1, Rarity = (byte)rar, NameId = _rng.Next(), Vz = 260 + rar * 60 }));
    }

    private void ProcessDeaths()
    {
        foreach (ref var ch in W.Query(in QMon))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var mon = ch.GetSpan<Mon>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i];
                if (b.Hp > 0) continue;
                var p = pos[i].V;
                _kill.Add(ents[i]);
                Kills++;
                var col = MonColor(b.Kind, mon[i].Elite);
                Fx.Burst(p - new Vector2(0, b.Radius), col, (int)(10 + b.Radius), 180 + b.Radius * 5, Math.Max(3, b.Radius * 0.3f));
                Fx.Burst(p - new Vector2(0, b.Radius), new Color(40, 30, 40, 255), 4, 120, 3);
                if (b.Kind == Kind.Boss)
                {
                    Fx.Shake(16); Fx.Ring(p, 300, new Color(255, 200, 120, 255), 1.2f);
                    Fx.Text(p - new Vector2(0, 120), "HIVE LORD SLAIN", new Color(255, 225, 140, 255), 3f, 2f);
                    for (int k = 0; k < 7; k++) DropItem(p + RandIn(30), 1.6f);
                    for (int k = 0; k < 30; k++) _newLoot.Add((p + RandIn(30), new Loot { Type = 0, Value = 3 + _rng.Next(6), Vz = 200 + Rand() * 200 }));
                    EndTimer = 6f;
                    Toast("The Hive Lord is dead. Collect the loot!", 4f);
                    continue;
                }
                if (mon[i].Elite)
                {
                    Fx.Shake(5);
                    for (int k = 0; k < 2; k++) DropItem(p, 0.7f);
                    for (int k = 0; k < 6; k++) _newLoot.Add((p, new Loot { Type = 0, Value = 2 + _rng.Next(4), Vz = 200 + Rand() * 150 }));
                }
                else
                {
                    if (Rand() < 0.5f) _newLoot.Add((p, new Loot { Type = 0, Value = 1 + _rng.Next(b.Kind == Kind.Brute ? 8 : 3), Vz = 160 + Rand() * 120 }));
                    if (Rand() < (b.Kind == Kind.Brute ? 0.35f : 0.07f)) DropItem(p, 0);
                }
            }
        }
        // room cleared?
        foreach (var room in D.Rooms)
        {
            if (room.Cleared || room.Start) continue;
            bool any = false;
            for (int i = 0; i < MonSet.N; i++) if (room.Contains(D.TileOf(MonSet.Pos(i)).X, D.TileOf(MonSet.Pos(i)).Y)) { any = true; break; }
            if (!any && D.SeenAt(room.Center)) { room.Cleared = true; if (!room.Boss) Toast($"Room cleared ({D.Rooms.Count(r => r.Cleared)}/{D.Rooms.Count - 1})", 1.8f); }
        }
    }

    private void UpdateLoot(float dt)
    {
        foreach (ref var ch in W.Query(in QLoot))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var lt = ch.GetSpan<Loot>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var l = ref lt[i];
                l.Age += dt;
                l.Vz -= 900 * dt; l.Z += l.Vz * dt;
                if (l.Z < 0) { l.Z = 0; l.Vz = -l.Vz * 0.3f; if (MathF.Abs(l.Vz) < 40) l.Vz = 0; }
                vel[i].V *= MathF.Pow(0.02f, dt);
                pos[i].V = D.Collide(pos[i].V + vel[i].V * dt, 6);
                if (l.Age < 0.6f) continue;
                // nearest hero picks it up (gold has a magnet)
                float range = l.Type == 0 ? 110 : 46;
                int best = -1; float bd = range;
                for (int h = 0; h < HeroSet.N; h++) { float d = Vector2.Distance(HeroSet.Pos(h), pos[i].V); if (d < bd) { bd = d; best = h; } }
                if (best < 0) continue;
                var hp = HeroSet.Pos(best);
                if (l.Type == 0)
                {
                    var d = hp - pos[i].V;
                    pos[i].V += d / Math.Max(1, d.Length()) * Math.Min(d.Length(), (380 + l.Age * 200) * dt);
                    if (d.Length() < 16) { Gold += l.Value; _kill.Add(ents[i]); Fx.Spark(hp - new Vector2(0, 18), new Color(255, 215, 90, 255)); }
                }
                else
                {
                    string name = ItemName(l.NameId, l.Rarity);
                    Items.Add((name, l.Rarity));
                    _kill.Add(ents[i]);
                    var rc = RarityColors[l.Rarity];
                    Fx.Burst(pos[i].V - new Vector2(0, 10), rc, 10 + l.Rarity * 10, 200, 4);
                    if (l.Rarity >= 2) { Fx.Ring(pos[i].V, 70 + l.Rarity * 30, rc, 0.5f); }
                    if (l.Rarity == 3) { Fx.Shake(6); Fx.Text(pos[i].V - new Vector2(0, 60), name.ToUpperInvariant(), rc, 2.6f, 1.4f); }
                    _feed.Insert(0, (name, l.Rarity, 6f));
                    if (_feed.Count > 7) _feed.RemoveAt(_feed.Count - 1);
                }
            }
        }
    }

    public Color MonColor(Kind k, bool elite)
    {
        var baseC = k switch
        {
            Kind.Skitter => new Color(72, 66, 84, 255),
            Kind.Grunt => new Color(92, 76, 70, 255),
            Kind.Spitter => new Color(70, 92, 78, 255),
            Kind.Brute => new Color(104, 78, 92, 255),
            Kind.Boss => new Color(96, 60, 88, 255),
            _ => new Color(90, 90, 90, 255)
        };
        return elite ? Col.Mix(baseC, D.Theme.Accent, 0.25f) : baseC;
    }

    public void Dispose() { UnloadUi(); W.Dispose(); }
}
