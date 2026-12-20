using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace PlanetRts;

public sealed partial class Game
{
    private readonly Dictionary<int, int> _lurkers = new();
    private readonly HashSet<int> _aliveNests = new();

    // ------------------------------------------------------------------ shared movement
    private void Move(ref Pos pos, ref Vel vel, ref Body b, Vector2 desired, float dt)
    {
        var p = pos.V;
        // separation against both teams (static bodies push fully)
        Vector2 push = Vector2.Zero;
        Separate(Players, p, b, ref push);
        Separate(Monsters, p, b, ref push);

        // velocity: steer towards desired, knockback decays
        vel.V += (desired - vel.V) * Math.Min(1f, dt * 9f);
        p += vel.V * dt + push * Math.Min(1f, dt * 14f);
        p = Vector2.Clamp(p, new Vector2(20), new Vector2(Planet.WorldSize - 20));
        pos.V = p;

        float sp = desired.Length();
        b.Moving += ((sp > 5 ? 1f : 0f) - b.Moving) * Math.Min(1f, dt * 8f);
        if (sp > 5) b.Face = Vector2.Lerp(b.Face, desired / sp, Math.Min(1f, dt * 10f));
        b.Lift += (Math.Max(0, P.LevelAt(p)) * Planet.LevelHeight - b.Lift) * Math.Min(1f, dt * 9f);
        if (b.Flash > 0) b.Flash -= dt;
        b.Cool -= dt;

        // lava hurts everyone who walks through it
        if (P.LavaWidth > 0 && P.LavaAt(p)) { b.Hp -= 10f * dt; if ((int)(RealTime * 4 + b.Seed) % 2 == 0) b.Flash = 0.05f; }
    }

    private static void Separate(TeamSet set, Vector2 p, in Body b, ref Vector2 push)
    {
        var q = p + new Vector2(200);
        float reach = b.Radius + 64;
        int x0 = set.Grid.CellX(q.X - reach), x1 = set.Grid.CellX(q.X + reach);
        int y0 = set.Grid.CellY(q.Y - reach), y1 = set.Grid.CellY(q.Y + reach);
        int checks = 0;
        for (int cy = y0; cy <= y1; cy++)
            for (int cx = x0; cx <= x1; cx++)
                foreach (int j in set.Grid.Cell(cx, cy))
                {
                    if (set.Uid[j] == b.Uid) continue;
                    var d = q - set.P[j];
                    float min = b.Radius + set.R[j];
                    float l2 = d.LengthSquared();
                    if (l2 >= min * min) continue;
                    float l = MathF.Sqrt(l2);
                    var n = l > 0.01f ? d / l : new Vector2(MathF.Cos(b.Seed), MathF.Sin(b.Seed));
                    push += n * (min - l) * (set.St[j] ? 1f : 0.5f);
                    if (++checks > 24) return;
                }
    }

    private static Vector2 Toward(Vector2 from, Vector2 to, float speed, float stopDist = 0)
    {
        var d = to - from; float l = d.Length();
        if (l <= stopDist || l < 0.001f) return Vector2.Zero;
        float s = speed * Math.Clamp((l - stopDist) / 24f, 0.25f, 1f);
        return d / l * s;
    }

    private void Shoot(Vector2 from, Vector2 to, Team team, float dmg, float speed, float z, byte style, float maxRange)
    {
        var d = to - from; float l = d.Length(); if (l < 0.01f) return;
        var dir = d / l;
        _newShots.Add((from + dir * 14, dir * speed, new Shot { Team = team, Dmg = dmg, Life = (maxRange + 60) / speed, Radius = style == 1 ? 9 : 5, Z = z, Style = style }));
    }

    // ------------------------------------------------------------------ player units
    private void UpdateUnits(float dt)
    {
        Vector2 landerPos = LanderAlive ? W.Get<Pos>(Lander).V : P.Base;
        float landerR = Stats.All[Kind.Lander].Radius;
        foreach (ref var ch in W.Query(in QUnit))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var bod = ch.GetSpan<Body>(); var ctl = ch.GetSpan<Ctrl>();
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i]; ref var c = ref ctl[i];
                if (b.Hp <= 0) continue;
                var p = pos[i].V;
                var def = Stats.All[b.Kind];
                Vector2 desired = Vector2.Zero;

                if (b.Kind == Kind.Soldier)
                {
                    bool hasTarget = Valid(c.Target, c.TargetUid);
                    if (c.Order == Order.Attack && !hasTarget) { c.Order = Order.Idle; c.Dest = p; }
                    if (c.Order is Order.Idle or Order.Hold or Order.AttackMove && !hasTarget)
                    {
                        int t = Monsters.Nearest(p, def.Range + (c.Order == Order.Hold ? 0 : 70));
                        if (t >= 0) { c.Target = Monsters.E[t]; c.TargetUid = Monsters.Uid[t]; hasTarget = true; }
                    }
                    if (hasTarget && c.Order is Order.Idle or Order.Hold or Order.AttackMove or Order.Attack)
                    {
                        var tp = W.Get<Pos>(c.Target).V; float tr = W.Get<Body>(c.Target).Radius;
                        float dist = Vector2.Distance(p, tp) - tr;
                        bool leash = c.Order == Order.Idle && Vector2.Distance(p, c.Dest) > 320;
                        if (dist <= def.Range)
                        {
                            b.Face = Vector2.Normalize(tp - p);
                            if (b.Cool <= 0) { Shoot(p, tp, Team.Player, def.Damage, 720, b.Lift + 16, 0, def.Range); b.Cool = def.Cooldown * Rand(0.9f, 1.1f); }
                        }
                        else if (c.Order == Order.Hold || leash) { c.Target = default; c.TargetUid = 0; if (leash) desired = Toward(p, c.Dest, def.Speed, 6); }
                        else desired = Toward(p, tp, def.Speed, def.Range * 0.85f);
                    }
                    else if (c.Order is Order.Move or Order.AttackMove or Order.Pickup)
                    {
                        desired = Toward(p, c.Dest, def.Speed, 4);
                        if (Vector2.Distance(p, c.Dest) < 10 + b.Radius) { c.Order = Order.Idle; c.Dest = p; }
                    }
                    else if (c.Order == Order.Idle && Vector2.Distance(p, c.Dest) > 24) desired = Toward(p, c.Dest, def.Speed, 6);
                }
                else // miner
                {
                    switch (c.Order)
                    {
                        case Order.Gather:
                        {
                            if (c.Carry >= Stats.MinerCarry) { c.Order = Order.Return; break; }
                            if (!ValidCrystal(c.Node, c.NodeUid))
                            {
                                var n = NearestCrystal(c.Dest, 450, out int uid);
                                if (uid == 0) { c.Order = c.Carry > 0 ? Order.Return : Order.Idle; c.Dest = p; break; }
                                c.Node = n; c.NodeUid = uid;
                            }
                            var np = W.Get<Pos>(c.Node).V;
                            c.Dest = np;
                            if (Vector2.Distance(p, np) > b.Radius + 24) { desired = Toward(p, np, def.Speed, b.Radius + 18); c.Work = 0; }
                            else
                            {
                                b.Face = Vector2.Normalize(np - p + new Vector2(0.01f));
                                c.Work += dt;
                                if (c.Work >= Stats.GatherTime)
                                {
                                    ref var cr = ref W.Get<Crystal>(c.Node);
                                    int take = Math.Min(Stats.MinerCarry - c.Carry, cr.Amount);
                                    cr.Amount -= take; cr.Flash = 0.15f;
                                    c.Carry += take; c.Work = 0;
                                    Fx.Burst(np - new Vector2(0, 14), P.Accent, 4, 90, 3);
                                    if (cr.Amount <= 0) { Fx.Burst(np - new Vector2(0, 12), P.Accent, 16, 180, 5); _kill.Add(c.Node); }
                                    if (c.Carry >= Stats.MinerCarry || cr.Amount <= 0) c.Order = Order.Return;
                                }
                            }
                            break;
                        }
                        case Order.Return:
                        {
                            if (!LanderAlive) { c.Order = Order.Idle; break; }
                            desired = Toward(p, landerPos, def.Speed, 0);
                            if (Vector2.Distance(p, landerPos) < landerR + b.Radius + 10)
                            {
                                Crystals += c.Carry; Delivered += c.Carry;
                                Fx.Text(p - new Vector2(0, 34 + b.Lift), $"+{c.Carry}", P.Accent, 0.9f, 0.9f);
                                c.Carry = 0;
                                c.Order = Order.Gather;
                                if (Delivered >= Quota && Delivered - 10 < Quota) { Toast("Quota reached! Launch whenever you want, or keep mining for more.", 4.5f); Fx.Ring(landerPos, 200, P.Accent, 0.8f); }
                            }
                            break;
                        }
                        case Order.Move:
                        case Order.AttackMove:
                        case Order.Attack:
                        case Order.Pickup:
                            desired = Toward(p, c.Dest, def.Speed, 4);
                            if (Vector2.Distance(p, c.Dest) < 10 + b.Radius) { c.Order = Order.Idle; c.Dest = p; }
                            break;
                    }
                }
                Move(ref pos[i], ref vel[i], ref b, desired, dt);
            }
        }
    }

    // ------------------------------------------------------------------ lander + turrets
    private void UpdateStructures(float dt)
    {
        foreach (ref var ch in W.Query(in QStruct))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>();
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i];
                if (b.Hp <= 0 || b.Team != Team.Player) continue;
                if (b.Flash > 0) b.Flash -= dt;
                b.Cool -= dt;
                if (b.Build < 1) { b.Build = Math.Min(1, b.Build + dt / Stats.All[b.Kind].TrainTime); b.Hp = Math.Max(b.Hp, b.MaxHp * b.Build); continue; }
                var def = Stats.All[b.Kind];
                var p = pos[i].V;
                int t = Monsters.Nearest(p, def.Range);
                if (t < 0) continue;
                var tp = Monsters.Pos(t);
                b.Face = Vector2.Lerp(b.Face, Vector2.Normalize(tp - p + new Vector2(0.01f)), Math.Min(1, dt * 12));
                if (b.Cool <= 0)
                {
                    Shoot(p, tp, Team.Player, def.Damage, 780, b.Lift + (b.Kind == Kind.Lander ? 58 : 26), 0, def.Range);
                    b.Cool = def.Cooldown;
                }
            }
        }
    }

    // ------------------------------------------------------------------ monsters
    private void UpdateMonsters(float dt)
    {
        _lurkers.Clear(); _aliveNests.Clear();
        foreach (ref var ch in W.Query(in QNest))
        {
            var bod = ch.GetSpan<Body>();
            for (int i = 0; i < ch.Count; i++) if (bod[i].Hp > 0) _aliveNests.Add(bod[i].Uid);
        }
        Vector2 landerPos = LanderAlive ? W.Get<Pos>(Lander).V : P.Base;

        foreach (ref var ch in W.Query(in QMon))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var bod = ch.GetSpan<Body>(); var ais = ch.GetSpan<Ai>();
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i]; ref var a = ref ais[i];
                if (b.Hp <= 0) continue;
                var p = pos[i].V;
                var def = Stats.All[b.Kind];
                if (a.Mode == 0)
                {
                    if (!_aliveNests.Contains(a.NestUid)) a.Mode = 1;
                    else _lurkers[a.NestUid] = _lurkers.GetValueOrDefault(a.NestUid) + 1;
                }

                a.Think -= dt;
                bool has = Valid(a.Target, a.TargetUid);
                if (a.Think <= 0)
                {
                    a.Think = 0.25f + Rand() * 0.15f;
                    float aggro = a.Mode == 0 ? 230 : 270;
                    int t = Players.Nearest(p, aggro);
                    if (t >= 0 && (!has || Rand() < 0.3f)) { a.Target = Players.E[t]; a.TargetUid = Players.Uid[t]; has = true; }
                    if (has && a.Mode == 0 && Vector2.Distance(p, a.Home) > 700) { a.Target = default; a.TargetUid = 0; has = false; }
                }

                Vector2 desired;
                if (has)
                {
                    var tp = W.Get<Pos>(a.Target).V; float tr = W.Get<Body>(a.Target).Radius;
                    float dist = Vector2.Distance(p, tp) - tr - b.Radius;
                    if (b.Kind == Kind.Spitter && dist < def.Range)
                    {
                        desired = Vector2.Zero;
                        b.Face = Vector2.Normalize(tp - p + new Vector2(0.01f));
                        if (b.Cool <= 0) { Shoot(p, tp, Team.Monster, def.Damage, 330, b.Lift + 12, 1, def.Range); b.Cool = def.Cooldown * Rand(0.85f, 1.15f); }
                    }
                    else if (dist < 6)
                    {
                        desired = Vector2.Zero;
                        b.Face = Vector2.Normalize(tp - p + new Vector2(0.01f));
                        if (b.Cool <= 0)
                        {
                            b.Cool = def.Cooldown * Rand(0.85f, 1.15f);
                            if (b.Kind == Kind.MoonBeast)
                            {
                                SplashDamage(p + b.Face * 30, 95, def.Damage, Team.Player);
                                Fx.Ring(p + b.Face * 30, 110, new Color(230, 230, 255, 255), 0.4f); Fx.Shake(5);
                            }
                            else Damage(a.Target, def.Damage, p);
                            vel[i].V += b.Face * 60;   // little lunge
                        }
                    }
                    else desired = Toward(p, tp, def.Speed, 0);
                }
                else if (a.Mode == 1)
                    desired = Toward(p, landerPos, def.Speed, 0);
                else
                {
                    if (Vector2.Distance(p, a.Wander) < 20 || Rand() < dt * 0.15f) a.Wander = a.Home + RandIn(260);
                    desired = Toward(p, a.Wander, def.Speed * 0.35f, 8);
                }
                Move(ref pos[i], ref vel[i], ref b, desired, dt);
            }
        }
    }

    private void UpdateNests(float dt)
    {
        int cap = 6 + 2 * (int)P.Rarity;
        foreach (ref var ch in W.Query(in QNest))
        {
            var pos = ch.GetSpan<Pos>(); var bod = ch.GetSpan<Body>(); var nst = ch.GetSpan<NestC>();
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i];
                if (b.Hp <= 0) continue;
                if (b.Flash > 0) b.Flash -= dt;
                ref var n = ref nst[i];
                n.Respawn -= dt;
                if (n.Respawn <= 0)
                {
                    n.Respawn = 5f;
                    if (_lurkers.GetValueOrDefault(b.Uid) < cap)
                        QueueMonster(Rand() < 0.25f ? Kind.Spitter : Kind.Crawler, pos[i].V + RandIn(50), 0, b.Uid, pos[i].V);
                }
            }
        }
    }

    // ------------------------------------------------------------------ projectiles
    private void UpdateShots(float dt)
    {
        foreach (ref var ch in W.Query(in QShot))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var sh = ch.GetSpan<Shot>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var s = ref sh[i];
                s.Life -= dt;
                pos[i].V += vel[i].V * dt;
                if (s.Life <= 0) { _kill.Add(ents[i]); continue; }
                var set = s.Team == Team.Player ? Monsters : Players;
                int hit = set.Nearest(pos[i].V, s.Radius);
                if (hit < 0) continue;
                Damage(set.E[hit], s.Dmg, pos[i].V - vel[i].V * 0.05f);
                _kill.Add(ents[i]);
                s.Life = 0;
                Fx.Spark(pos[i].V - new Vector2(0, s.Z), s.Team == Team.Player ? new Color(170, 230, 255, 255) : P.MonsterA);
            }
        }
    }
}
