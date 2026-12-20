using System.Numerics;
using Raylib_cs;

namespace DungeonSquad;

public sealed class Room
{
    public int X, Y, W, H;          // tiles
    public int Index;
    public bool Boss, Start;
    public bool Cleared;
    public Vector2 Center => new((X + W / 2f) * Dungeon.T, (Y + H / 2f) * Dungeon.T);
    public bool Contains(int tx, int ty) => tx >= X && ty >= Y && tx < X + W && ty < Y + H;
}

public sealed class Theme
{
    public string Name = "";
    public Color Floor, FloorAlt, WallTop, WallFace, Glow, Accent;
    public Color Ambient;
}

/// <summary>Tile dungeon: rooms + corridors, collision, line of sight, A*, flow field.</summary>
public sealed class Dungeon
{
    public const float T = 44f;          // tile size in px
    public const float WallH = 30f;      // wall block height (2.5D)
    public readonly int W, H;
    public readonly byte[] Tiles;        // 0 wall, 1 floor
    public readonly bool[] Seen;
    public readonly List<Room> Rooms = new();
    public readonly List<(Vector2 P, Color C, float R)> Lights = new();   // decor lights (crystals, lava)
    public readonly List<(int X, int Y, byte Kind)> Decor = new();        // 0 crystal, 1 bones, 2 mushroom
    public Theme Theme = null!;
    public readonly int[] Flow;          // BFS distance to nearest hero, -1 = unreachable
    private readonly Random _r;

    public static readonly Theme[] Themes =
    {
        new() { Name = "Crystal Hollows", Floor = new(64, 70, 92, 255), FloorAlt = new(58, 63, 84, 255), WallTop = new(112, 104, 140, 255), WallFace = new(66, 58, 90, 255), Glow = new(110, 230, 255, 255), Accent = new(120, 235, 255, 255), Ambient = new(70, 74, 100, 255) },
        new() { Name = "Ember Depths", Floor = new(74, 60, 56, 255), FloorAlt = new(68, 54, 50, 255), WallTop = new(118, 96, 86, 255), WallFace = new(70, 52, 48, 255), Glow = new(255, 140, 60, 255), Accent = new(255, 160, 70, 255), Ambient = new(92, 70, 64, 255) },
        new() { Name = "Moss Vaults", Floor = new(60, 74, 64, 255), FloorAlt = new(55, 68, 58, 255), WallTop = new(104, 122, 98, 255), WallFace = new(58, 74, 56, 255), Glow = new(170, 255, 120, 255), Accent = new(190, 255, 140, 255), Ambient = new(70, 86, 74, 255) },
    };

    public Dungeon(int seed, int w = 96, int h = 72)
    {
        W = w; H = h;
        Tiles = new byte[w * h]; Seen = new bool[w * h]; Flow = new int[w * h];
        _r = new Random(seed);
        Theme = Themes[_r.Next(Themes.Length)];
        Generate();
    }

    public float WorldW => W * T;
    public float WorldH => H * T;

    public bool Floor(int x, int y) => x >= 0 && y >= 0 && x < W && y < H && Tiles[y * W + x] == 1;
    public bool FloorAt(Vector2 p) => Floor((int)MathF.Floor(p.X / T), (int)MathF.Floor(p.Y / T));
    public (int X, int Y) TileOf(Vector2 p) => ((int)MathF.Floor(p.X / T), (int)MathF.Floor(p.Y / T));
    public Vector2 CenterOf(int x, int y) => new((x + 0.5f) * T, (y + 0.5f) * T);

    public Room? RoomAt(Vector2 p)
    {
        var (x, y) = TileOf(p);
        foreach (var r in Rooms) if (r.Contains(x, y)) return r;
        return null;
    }

    // ------------------------------------------------------------------ generation
    private void Generate()
    {
        int target = 9;
        for (int tries = 0; tries < 600 && Rooms.Count < target; tries++)
        {
            int rw = _r.Next(9, 17), rh = _r.Next(8, 13);
            int rx = _r.Next(2, W - rw - 2), ry = _r.Next(2, H - rh - 2);
            bool ok = true;
            foreach (var o in Rooms)
                if (rx < o.X + o.W + 4 && rx + rw + 4 > o.X && ry < o.Y + o.H + 4 && ry + rh + 4 > o.Y) { ok = false; break; }
            if (!ok) continue;
            Rooms.Add(new Room { X = rx, Y = ry, W = rw, H = rh });
        }
        foreach (var r in Rooms) Carve(r.X, r.Y, r.W, r.H);

        // connect: each room to its nearest already-connected room (tree), plus one extra loop
        var connected = new List<Room> { Rooms[0] };
        var rest = Rooms.Skip(1).ToList();
        while (rest.Count > 0)
        {
            Room? bestA = null, bestB = null; float bd = float.MaxValue;
            foreach (var a in rest) foreach (var b in connected)
                {
                    float d = Vector2.Distance(a.Center, b.Center);
                    if (d < bd) { bd = d; bestA = a; bestB = b; }
                }
            Corridor(bestA!, bestB!);
            connected.Add(bestA!); rest.Remove(bestA!);
        }
        if (Rooms.Count > 4) Corridor(Rooms[1], Rooms[^1]);

        // start = room 0, boss = farthest room by path
        Rooms[0].Start = true;
        ComputeFlow(new[] { Rooms[0].Center });
        Room boss = Rooms[0]; int far = -1;
        foreach (var r in Rooms)
        {
            var (cx, cy) = TileOf(r.Center);
            int d = Flow[cy * W + cx];
            if (d > far) { far = d; boss = r; }
        }
        boss.Boss = true;
        // order rooms by distance from the start (used for the test bot and the progress display)
        Rooms.Sort((a, b) => DistFromStart(a).CompareTo(DistFromStart(b)));
        for (int i = 0; i < Rooms.Count; i++) Rooms[i].Index = i;

        // pillars in big rooms, decor
        foreach (var r in Rooms)
        {
            if (!r.Start && !r.Boss && r.W >= 12 && r.H >= 10 && _r.NextDouble() < 0.6)
            {
                int px = r.X + r.W / 3, py = r.Y + r.H / 3;
                SetWall(px, py); SetWall(px + 1, py);
                SetWall(r.X + r.W - r.W / 3 - 1, r.Y + r.H - r.H / 3 - 1);
            }
            if (r.Boss)
                foreach (var (dx, dy) in new[] { (2, 2), (r.W - 3, 2), (2, r.H - 3), (r.W - 3, r.H - 3) }) SetWall(r.X + dx, r.Y + dy);
            int nDecor = _r.Next(2, 6);
            for (int i = 0; i < nDecor; i++)
            {
                // along the walls
                int x = r.X + _r.Next(0, r.W), y = _r.NextDouble() < 0.5 ? r.Y : r.Y + r.H - 1;
                if (_r.NextDouble() < 0.5) { x = _r.NextDouble() < 0.5 ? r.X : r.X + r.W - 1; y = r.Y + _r.Next(0, r.H); }
                if (!Floor(x, y)) continue;
                byte kind = (byte)(_r.NextDouble() < 0.6 ? 0 : _r.NextDouble() < 0.5 ? 1 : 2);
                Decor.Add((x, y, kind));
                if (kind == 0) Lights.Add((CenterOf(x, y), Theme.Glow, 150));
                if (kind == 2) Lights.Add((CenterOf(x, y), Theme.Accent, 90));
            }
        }
    }

    private int DistFromStart(Room r) { var (x, y) = TileOf(r.Center); int d = Flow[y * W + x]; return d < 0 ? int.MaxValue : d; }

    private void SetWall(int x, int y) { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) Tiles[y * W + x] = 0; }

    private void Carve(int x, int y, int w, int h)
    {
        for (int j = y; j < y + h; j++)
            for (int i = x; i < x + w; i++)
                if (i > 0 && j > 0 && i < W - 1 && j < H - 1) Tiles[j * W + i] = 1;
    }

    private void Corridor(Room a, Room b)
    {
        var (ax, ay) = TileOf(a.Center); var (bx, by) = TileOf(b.Center);
        bool hFirst = _r.NextDouble() < 0.5;
        int width = 3;
        if (hFirst) { HLine(ax, bx, ay, width); VLine(ay, by, bx, width); }
        else { VLine(ay, by, ax, width); HLine(ax, bx, by, width); }
    }

    private void HLine(int x0, int x1, int y, int w) { for (int x = Math.Min(x0, x1); x <= Math.Max(x0, x1); x++) Carve(x, y - w / 2, 1, w); }
    private void VLine(int y0, int y1, int x, int w) { for (int y = Math.Min(y0, y1); y <= Math.Max(y0, y1); y++) Carve(x - w / 2, y, w, 1); }

    // ------------------------------------------------------------------ collision
    /// <summary>Pushes a circle out of wall tiles.</summary>
    public Vector2 Collide(Vector2 p, float r)
    {
        var (tx, ty) = TileOf(p);
        for (int pass = 0; pass < 2; pass++)
            for (int y = ty - 1; y <= ty + 1; y++)
                for (int x = tx - 1; x <= tx + 1; x++)
                {
                    if (Floor(x, y)) continue;
                    float minX = x * T, minY = y * T;
                    var c = new Vector2(Math.Clamp(p.X, minX, minX + T), Math.Clamp(p.Y, minY, minY + T));
                    var d = p - c; float l2 = d.LengthSquared();
                    if (l2 >= r * r) continue;
                    if (l2 < 1e-6f) { p = CenterOf(tx, ty); continue; }
                    float l = MathF.Sqrt(l2);
                    p += d / l * (r - l);
                }
        return p;
    }

    /// <summary>Grid line of sight (DDA).</summary>
    public bool Los(Vector2 a, Vector2 b)
    {
        var d = b - a; float len = d.Length();
        if (len < 1) return true;
        int steps = (int)(len / (T * 0.35f)) + 1;
        for (int i = 1; i < steps; i++)
            if (!FloorAt(a + d * (i / (float)steps))) return false;
        return true;
    }

    // ------------------------------------------------------------------ flow field (monsters) + A* (heroes)
    private readonly Queue<int> _q = new();
    public void ComputeFlow(IEnumerable<Vector2> sources)
    {
        Array.Fill(Flow, -1);
        _q.Clear();
        foreach (var s in sources)
        {
            var (x, y) = TileOf(s);
            if (!Floor(x, y)) continue;
            Flow[y * W + x] = 0; _q.Enqueue(y * W + x);
        }
        while (_q.Count > 0)
        {
            int i = _q.Dequeue(); int x = i % W, y = i / W, d = Flow[i];
            if (d > 60) continue;
            for (int k = 0; k < 4; k++)
            {
                int nx = x + (k == 0 ? 1 : k == 1 ? -1 : 0), ny = y + (k == 2 ? 1 : k == 3 ? -1 : 0);
                if (!Floor(nx, ny)) continue;
                int ni = ny * W + nx;
                if (Flow[ni] != -1) continue;
                Flow[ni] = d + 1; _q.Enqueue(ni);
            }
        }
    }

    /// <summary>Direction down the flow field (towards the nearest hero).</summary>
    public Vector2 FlowDir(Vector2 p)
    {
        var (x, y) = TileOf(p);
        if (!Floor(x, y)) return Vector2.Zero;
        int best = Flow[y * W + x]; if (best <= 0) return Vector2.Zero;
        Vector2 dir = Vector2.Zero;
        for (int dy = -1; dy <= 1; dy++)
            for (int dx = -1; dx <= 1; dx++)
            {
                if (dx == 0 && dy == 0) continue;
                int nx = x + dx, ny = y + dy;
                if (!Floor(nx, ny)) continue;
                if (dx != 0 && dy != 0 && (!Floor(x + dx, y) || !Floor(x, y + dy))) continue;
                int f = Flow[ny * W + nx];
                if (f >= 0 && f < best) { best = f; dir = new Vector2(dx, dy); }
            }
        if (dir == Vector2.Zero) return dir;
        var target = CenterOf(x + (int)dir.X, y + (int)dir.Y);
        return Vector2.Normalize(target - p);
    }

    public List<Vector2> Path(Vector2 from, Vector2 to)
    {
        var res = new List<Vector2>();
        var (sx, sy) = TileOf(from); var (gx, gy) = TileOf(to);
        if (!Floor(gx, gy)) { if (!NearestFloor(ref gx, ref gy)) return res; to = CenterOf(gx, gy); }
        if (!Floor(sx, sy)) NearestFloor(ref sx, ref sy);
        if (Los(from, to)) { res.Add(to); return res; }
        int n = W * H;
        var g = new float[n]; Array.Fill(g, float.MaxValue);
        var came = new int[n]; Array.Fill(came, -1);
        var open = new PriorityQueue<int, float>();
        int s = sy * W + sx, goal = gy * W + gx;
        g[s] = 0; open.Enqueue(s, 0);
        int expanded = 0;
        while (open.Count > 0 && expanded++ < 8000)
        {
            int cur = open.Dequeue();
            if (cur == goal) break;
            int x = cur % W, y = cur / W;
            for (int dy = -1; dy <= 1; dy++)
                for (int dx = -1; dx <= 1; dx++)
                {
                    if (dx == 0 && dy == 0) continue;
                    int nx = x + dx, ny = y + dy;
                    if (!Floor(nx, ny)) continue;
                    if (dx != 0 && dy != 0 && (!Floor(x + dx, y) || !Floor(x, y + dy))) continue;
                    int ni = ny * W + nx;
                    float cost = g[cur] + (dx != 0 && dy != 0 ? 1.414f : 1f);
                    if (cost >= g[ni]) continue;
                    g[ni] = cost; came[ni] = cur;
                    float h = MathF.Sqrt((nx - gx) * (nx - gx) + (ny - gy) * (ny - gy));
                    open.Enqueue(ni, cost + h);
                }
        }
        if (came[goal] == -1 && goal != s) return res;
        var tiles = new List<int>();
        for (int c = goal; c != -1 && c != s; c = came[c]) tiles.Add(c);
        tiles.Reverse();
        // string pulling: skip waypoints that are directly visible
        var pts = tiles.Select(i => CenterOf(i % W, i / W)).ToList();
        pts[^1] = to;
        var cur2 = from; int idx = 0;
        while (idx < pts.Count)
        {
            int far = idx;
            for (int j = pts.Count - 1; j > idx; j--) if (Los(cur2, pts[j])) { far = j; break; }
            res.Add(pts[far]); cur2 = pts[far]; idx = far + 1;
        }
        return res;
    }

    private bool NearestFloor(ref int x, ref int y)
    {
        for (int r = 1; r < 6; r++)
            for (int dy = -r; dy <= r; dy++)
                for (int dx = -r; dx <= r; dx++)
                    if (Floor(x + dx, y + dy)) { x += dx; y += dy; return true; }
        return false;
    }

    // ------------------------------------------------------------------ visibility
    public void Reveal(Vector2 p, float radius)
    {
        var (cx, cy) = TileOf(p);
        int rt = (int)(radius / T) + 1;
        for (int y = cy - rt; y <= cy + rt; y++)
            for (int x = cx - rt; x <= cx + rt; x++)
            {
                if (x < 0 || y < 0 || x >= W || y >= H) continue;
                int i = y * W + x;
                if (Seen[i]) continue;
                var c = CenterOf(x, y);
                if (Vector2.Distance(c, p) > radius) continue;
                // walls count as seen when their neighbour floor is visible
                if (Floor(x, y) ? Los(p, c) : LosToWall(p, x, y)) Seen[i] = true;
            }
    }

    private bool LosToWall(Vector2 p, int x, int y)
    {
        for (int k = 0; k < 4; k++)
        {
            int nx = x + (k == 0 ? 1 : k == 1 ? -1 : 0), ny = y + (k == 2 ? 1 : k == 3 ? -1 : 0);
            if (Floor(nx, ny) && Los(p, CenterOf(nx, ny))) return true;
        }
        return false;
    }

    public bool SeenAt(Vector2 p) { var (x, y) = TileOf(p); return x >= 0 && y >= 0 && x < W && y < H && Seen[y * W + x]; }

    public static float Hash(int x, int y)
    {
        unchecked
        {
            uint h = (uint)x * 0x8da6b343u ^ (uint)y * 0xd8163841u;
            h ^= h >> 13; h *= 0x5bd1e995u; h ^= h >> 15;
            return (h & 0xffffff) / 16777216f;
        }
    }
}
