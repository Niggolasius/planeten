using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

public sealed partial class Game
{
    // ================================================================== heroes
    private void UpdateHeroes(float dt)
    {
        // centroid of the party, used by the healer to stay close
        Vector2 party = Vector2.Zero; int up = 0;
        for (int i = 0; i < 3; i++) if (HeroAlive(i)) { party += W.Get<Pos>(Heroes[i]).V; up++; }
        if (up > 0) party /= up;
        bool combat = false;
        for (int i = 0; i < MonSet.N; i++) if (W.Get<Mon>(MonSet.E[i]).Aggro && Vector2.Distance(MonSet.Pos(i), party) < 700) { combat = true; break; }

        foreach (ref var ch in W.Query(in QHero))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var bod = ch.GetSpan<Body>(); var hs = ch.GetSpan<Hero>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i]; ref var h = ref hs[i];
                var p = pos[i].V;
                var def = Stats.All[b.Kind];
                h.Cd0 -= dt; h.Cd1 -= dt; h.Cd2 -= dt; h.Cd3 -= dt;

                if (b.Down)
                {
                    h.DownTime += dt;
                    vel[i].V *= 0.8f;
                    // out of combat the party patches itself up
                    if (!combat && h.DownTime > 4f) { b.Down = false; b.Hp = b.MaxHp * 0.35f; Fx.Ring(p, 60, new Color(140, 255, 150, 255), 0.5f); Fx.Text(p - new Vector2(0, 40), "Back up", new Color(140, 255, 150, 255), 1.2f, 0.9f); }
                    continue;
                }
                if (!combat && b.Hp < b.MaxHp) b.Hp = Math.Min(b.MaxHp, b.Hp + b.MaxHp * 0.06f * dt);   // regen out of combat

                // ---- leap in progress (warrior)
                if (h.Leap > 0)
                {
                    h.Leap -= dt;
                    float t = 1 - h.Leap / 0.38f;
                    pos[i].V = Vector2.Lerp(h.LeapFrom, h.LeapTo, Ease.OutCubic(Math.Clamp(t, 0, 1)));
                    b.Air = MathF.Sin(MathF.PI * Math.Clamp(t, 0, 1)) * 70;
                    if (h.Leap <= 0)
                    {
                        b.Air = 0;
                        Splash(h.LeapTo, 130, 62, Team.Monster, 2.2f);
                        Fx.Ring(h.LeapTo, 150, new Color(255, 190, 120, 255), 0.45f);
                        Fx.Burst(h.LeapTo, D.Theme.FloorAlt, 22, 260, 6);
                        Fx.Shake(7);
                    }
                    continue;
                }

                // ---- revive channel (healer)
                if (h.Channel > 0)
                {
                    h.Channel -= dt;
                    Entity downed = default; bool ok = false;
                    for (int k = 0; k < 3; k++) if (W.Get<Body>(Heroes[k]).Uid == h.ChannelUid && W.Get<Body>(Heroes[k]).Down) { downed = Heroes[k]; ok = true; }
                    if (!ok) h.Channel = 0;
                    else if (h.Channel <= 0)
                    {
                        ref var db = ref W.Get<Body>(downed);
                        db.Down = false; db.Hp = db.MaxHp * 0.45f;
                        var dp = W.Get<Pos>(downed).V;
                        Fx.Ring(dp, 90, new Color(255, 240, 160, 255), 0.6f); Fx.Beam(dp, new Color(255, 240, 160, 255), 0.8f);
                        Fx.Text(dp - new Vector2(0, 46), "Revived!", new Color(255, 240, 160, 255), 1.4f, 1f);
                    }
                    Move(ref pos[i], ref vel[i], ref b, Vector2.Zero, dt);
                    continue;
                }

                bool canFight = h.Stance != Stance.Passive;
                bool hasT = Valid(h.Target, h.TargetUid);
                if (h.Order == Order.Attack && !hasT) { h.Order = Order.Idle; h.Dest = p; }

                // acquire
                if (canFight && !hasT && h.Order != Order.Move)
                {
                    float acq = h.Stance == Stance.Defensive ? def.Range + 10 : Math.Max(def.Range, 240) + 120;
                    int t = NearestMon(p, acq);
                    if (t >= 0) { h.Target = MonSet.E[t]; h.TargetUid = MonSet.Uid[t]; hasT = true; }
                }

                if (canFight && h.Auto) CastSkills(ents[i], ref b, ref h, p, combat);

                Vector2 desired = Vector2.Zero;
                if (h.Order == Order.Move)
                {
                    desired = Navigate(b.Uid, p, h.Dest, b.Speed, 4, ref h.Repath, dt);
                    if (h.Pending == 3 && Vector2.Distance(p, h.Dest) < 60)
                    {
                        for (int k = 0; k < 3; k++) if (W.Get<Body>(Heroes[k]).Down && Vector2.Distance(W.Get<Pos>(Heroes[k]).V, p) < 70) { StartRevive(ref h, p, W.Get<Body>(Heroes[k]).Uid); break; }
                        h.Pending = 0; h.Order = Order.Idle; h.Dest = p;
                    }
                    if (Vector2.Distance(p, h.Dest) < 12) { h.Order = Order.Idle; h.Dest = p; }
                }
                else if (hasT && canFight)
                {
                    var tp = W.Get<Pos>(h.Target).V; float tr = W.Get<Body>(h.Target).Radius;
                    float dist = Vector2.Distance(p, tp) - tr - b.Radius;
                    bool los = D.Los(p, tp);
                    if (dist <= def.Range && los)
                    {
                        b.Face = Vector2.Normalize(tp - p + new Vector2(0.001f));
                        if (h.Cd0 <= 0) { BasicAttack(ref b, ref h, p, tp); }
                        // ranged heroes keep a little distance
                        if (b.Kind != Kind.Warrior && h.Stance == Stance.Aggressive)
                        {
                            int close = NearestMon(p, 95, false);
                            if (close >= 0) desired = Vector2.Normalize(p - MonSet.Pos(close) + new Vector2(0.01f)) * b.Speed * 0.9f;
                        }
                    }
                    else if (h.Stance == Stance.Aggressive)
                        desired = Navigate(b.Uid, p, tp, b.Speed, b.Kind == Kind.Warrior ? 0 : def.Range * 0.8f, ref h.Repath, dt);
                    else { h.Target = default; h.TargetUid = 0; }
                }
                else if (h.Order == Order.AttackMove)
                {
                    desired = Navigate(b.Uid, p, h.Dest, b.Speed, 4, ref h.Repath, dt);
                    if (Vector2.Distance(p, h.Dest) < 14) { h.Order = Order.Idle; h.Dest = p; }
                }
                else if (h.Order == Order.Idle && Vector2.Distance(p, h.Dest) > 30 && !combat)
                    desired = Navigate(b.Uid, p, h.Dest, b.Speed, 10, ref h.Repath, dt);

                Move(ref pos[i], ref vel[i], ref b, desired, dt);
            }
        }
    }

    private void BasicAttack(ref Body b, ref Hero h, Vector2 p, Vector2 tp)
    {
        var dir = Vector2.Normalize(tp - p + new Vector2(0.001f));
        b.Atk = 1;
        switch (b.Kind)
        {
            case Kind.Warrior:
            {
                h.Cd0 = Stats.SkillCd[0][0];
                // cleave: everything in a 130° arc
                MonSet.Query(p, 78, _tmp);
                var hit = _tmp.ToArray();
                foreach (int j in hit)
                {
                    var d = MonSet.Pos(j) - p;
                    if (d.LengthSquared() < 1 || Vector2.Dot(Vector2.Normalize(d), dir) > MathF.Cos(65 * MathF.PI / 180)) Damage(MonSet.E[j], Stats.All[Kind.Warrior].Damage, p, true, 1.4f);
                }
                Fx.Arc(p - new Vector2(0, 14), dir, 78, 130, new Color(255, 235, 210, 255));
                break;
            }
            case Kind.Mage:
                h.Cd0 = Stats.SkillCd[1][0];
                _newProj.Add((p + dir * 16, dir * 900, new Proj { Team = Team.Hero, Dmg = Stats.All[Kind.Mage].Damage, Life = 0.45f, Radius = 8, Splash = 42, Z = 26, Style = 0 }));
                break;
            default:
                h.Cd0 = Stats.SkillCd[2][0];
                _newProj.Add((p + dir * 16, dir * 760, new Proj { Team = Team.Hero, Dmg = Stats.All[Kind.Healer].Damage, Life = 0.55f, Radius = 8, Splash = 0, Z = 24, Style = 1 }));
                break;
        }
    }

    private void CastSkills(Entity self, ref Body b, ref Hero h, Vector2 p, bool combat)
    {
        switch (b.Kind)
        {
            case Kind.Warrior:
            {
                // Leap Slam into a group
                if (h.Cd1 <= 0 && combat)
                {
                    var (c, n) = Cluster(p, 380, 120);
                    float d = Vector2.Distance(c, p);
                    if (n >= 3 && d > 110 && D.Los(p, c))
                    {
                        h.Cd1 = Stats.SkillCd[0][1];
                        h.Leap = 0.38f; h.LeapFrom = p; h.LeapTo = D.Collide(c, b.Radius);
                        Fx.Text(p - new Vector2(0, 46), "Leap Slam", new Color(255, 210, 170, 255), 0.8f, 0.8f);
                        return;
                    }
                }
                // War Cry when surrounded or allies are getting hit
                if (h.Cd2 <= 0 && combat)
                {
                    MonSet.Query(p, 260, _tmp);
                    bool allyHurt = false;
                    for (int k = 0; k < 3; k++) if (HeroAlive(k) && Heroes[k] != self && W.Get<Body>(Heroes[k]).Hp < W.Get<Body>(Heroes[k]).MaxHp * 0.6f) allyHurt = true;
                    if (_tmp.Count >= 4 || (allyHurt && _tmp.Count >= 1))
                    {
                        h.Cd2 = Stats.SkillCd[0][2];
                        b.Guard = 4f;
                        MonSet.Query(p, 320, _tmp);
                        foreach (int j in _tmp.ToArray()) { ref var m = ref W.Get<Mon>(MonSet.E[j]); m.Target = self; m.TargetUid = b.Uid; m.Aggro = true; m.Think = 1.5f; }
                        Fx.Ring(p, 320, new Color(255, 160, 80, 255), 0.6f);
                        Fx.Ring(p, 200, new Color(255, 200, 120, 255), 0.4f);
                        Fx.Text(p - new Vector2(0, 50), "WAR CRY", new Color(255, 180, 100, 255), 1f, 1f);
                    }
                }
                break;
            }
            case Kind.Mage:
            {
                // Frost Nova when something is on top of the mage
                if (h.Cd3 <= 0 && NearestMon(p, 90, false) >= 0)
                {
                    h.Cd3 = Stats.SkillCd[1][3];
                    MonSet.Query(p, 160, _tmp);
                    foreach (int j in _tmp.ToArray()) { Damage(MonSet.E[j], 22, p, true, 2.5f); W.Get<Body>(MonSet.E[j]).Slow = 3f; }
                    Fx.Ring(p, 170, new Color(170, 230, 255, 255), 0.45f);
                    Fx.Burst(p - new Vector2(0, 10), new Color(200, 240, 255, 255), 26, 320, 4);
                    return;
                }
                if (h.Cd1 <= 0 && combat)
                {
                    var (c, n) = Cluster(p, 400, 130);
                    if (n >= 3)
                    {
                        h.Cd1 = Stats.SkillCd[1][1];
                        _newZone.Add((c, new Zone { Type = 0, Team = Team.Hero, Timer = 0.7f, Max = 0.7f, Radius = 140, Value = 95 }));
                        b.Atk = 1; b.Face = Vector2.Normalize(c - p + new Vector2(0.001f));
                        return;
                    }
                }
                if (h.Cd2 <= 0 && combat)
                {
                    int t = NearestMon(p, 300);
                    if (t >= 0)
                    {
                        h.Cd2 = Stats.SkillCd[1][2];
                        var pts = new List<Vector2> { p - new Vector2(0, 26) };
                        var hitUids = new HashSet<int>();
                        int cur = t; float dmg = 36;
                        for (int jump = 0; jump < 6 && cur >= 0; jump++)
                        {
                            var cp = MonSet.Pos(cur);
                            pts.Add(cp - new Vector2(0, MonSet.R[cur]));
                            hitUids.Add(MonSet.Uid[cur]);
                            Damage(MonSet.E[cur], dmg, cp, true, 0.6f);
                            dmg *= 0.85f;
                            MonSet.Query(cp, 170, _tmp);
                            int next = -1; float bd = float.MaxValue;
                            foreach (int j in _tmp) if (!hitUids.Contains(MonSet.Uid[j])) { float d = Vector2.Distance(cp, MonSet.Pos(j)); if (d < bd) { bd = d; next = j; } }
                            cur = next;
                        }
                        Fx.Lightning(pts, new Color(160, 170, 255, 255));
                        b.Atk = 1;
                    }
                }
                break;
            }
            case Kind.Healer:
            {
                // Revive a downed ally if it is safe enough
                for (int k = 0; k < 3; k++)
                {
                    ref var ob = ref W.Get<Body>(Heroes[k]);
                    if (!ob.Down) continue;
                    var op = W.Get<Pos>(Heroes[k]).V;
                    if (Vector2.Distance(op, p) < 420 && NearestMon(op, 170, false) < 0)
                    {
                        if (Vector2.Distance(op, p) > 60) { h.Order = Order.Move; h.Dest = op; return; }
                        h.Channel = 2.2f; h.ChannelUid = ob.Uid;
                        Fx.Text(p - new Vector2(0, 46), "Reviving...", new Color(255, 240, 160, 255), 1.2f, 0.8f);
                        return;
                    }
                }
                // Mend the most hurt ally
                if (h.Cd1 <= 0)
                {
                    int best = -1; float worst = 0.75f;
                    for (int k = 0; k < 3; k++)
                    {
                        if (!HeroAlive(k)) continue;
                        ref var ob = ref W.Get<Body>(Heroes[k]);
                        float f = ob.Hp / ob.MaxHp;
                        if (f < worst && Vector2.Distance(W.Get<Pos>(Heroes[k]).V, p) < 440) { worst = f; best = k; }
                    }
                    if (best >= 0)
                    {
                        h.Cd1 = Stats.SkillCd[2][1];
                        var tp = W.Get<Pos>(Heroes[best]).V;
                        Heal(Heroes[best], 120);
                        Fx.Lightning(new List<Vector2> { p - new Vector2(0, 26), tp - new Vector2(0, 20) }, new Color(140, 255, 160, 255), 0.3f);
                        Fx.Burst(tp - new Vector2(0, 18), new Color(160, 255, 170, 255), 12, 120, 3);
                        b.Atk = 1;
                    }
                }
                // Sanctuary when the party is in trouble
                if (h.Cd2 <= 0 && combat)
                {
                    int hurt = 0; Vector2 c = Vector2.Zero; int n = 0;
                    for (int k = 0; k < 3; k++) if (HeroAlive(k)) { ref var ob = ref W.Get<Body>(Heroes[k]); if (ob.Hp < ob.MaxHp * 0.6f) hurt++; c += W.Get<Pos>(Heroes[k]).V; n++; }
                    if (hurt >= 2 && n > 0)
                    {
                        h.Cd2 = Stats.SkillCd[2][2];
                        _newZone.Add((c / n, new Zone { Type = 1, Team = Team.Hero, Timer = 5f, Max = 5f, Radius = 150, Value = 34 }));
                        Fx.Text(p - new Vector2(0, 46), "Sanctuary", new Color(255, 240, 160, 255), 1f, 0.9f);
                    }
                }
                break;
            }
        }
    }

    // ================================================================== monsters
    private void UpdateMonsters(float dt)
    {
        foreach (ref var ch in W.Query(in QMon))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var bod = ch.GetSpan<Body>(); var ms = ch.GetSpan<Mon>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var b = ref bod[i]; ref var m = ref ms[i];
                if (b.Hp <= 0) continue;
                var p = pos[i].V;
                var def = Stats.All[b.Kind];
                m.Cool -= dt; m.Think -= dt;

                // wake up: hero close and visible
                if (!m.Aggro)
                {
                    if (m.Think <= 0)
                    {
                        m.Think = 0.2f;
                        for (int h = 0; h < HeroSet.N; h++)
                            if (Vector2.Distance(HeroSet.Pos(h), p) < (b.Kind == Kind.Boss ? 420 : 340) && D.Los(p, HeroSet.Pos(h))) { AlertPack(m.Pack); break; }
                    }
                    Move(ref pos[i], ref vel[i], ref b, Vector2.Zero, dt);
                    continue;
                }

                bool has = Valid(m.Target, m.TargetUid);
                if (m.Think <= 0)
                {
                    m.Think = 0.35f + Rand() * 0.2f;
                    int best = -1; float bd = float.MaxValue;
                    for (int h = 0; h < HeroSet.N; h++) { float d = Vector2.Distance(HeroSet.Pos(h), p); if (d < bd) { bd = d; best = h; } }
                    if (best >= 0 && (!has || Rand() < 0.25f)) { m.Target = HeroSet.E[best]; m.TargetUid = HeroSet.Uid[best]; has = true; }
                }

                // slam wind-up (brute, boss): telegraphed, hits where it was aimed
                if (m.Windup > 0)
                {
                    m.Windup -= dt;
                    if (m.Windup <= 0)
                    {
                        float rad = b.Kind == Kind.Boss ? 150 : 80;
                        Splash(m.WindupAt, rad, def.Damage * (b.Kind == Kind.Boss ? 1.6f : 1f), Team.Hero, 2.5f);
                        Fx.Ring(m.WindupAt, rad * 1.1f, new Color(255, 120, 90, 255), 0.4f);
                        Fx.Burst(m.WindupAt, D.Theme.FloorAlt, 16, 240, 5);
                        Fx.Shake(b.Kind == Kind.Boss ? 9 : 4);
                    }
                    Move(ref pos[i], ref vel[i], ref b, Vector2.Zero, dt);
                    continue;
                }

                Vector2 desired = Vector2.Zero;
                if (has)
                {
                    var tp = W.Get<Pos>(m.Target).V; float tr = W.Get<Body>(m.Target).Radius;
                    float dist = Vector2.Distance(p, tp) - tr - b.Radius;
                    bool los = D.Los(p, tp);
                    if (b.Kind == Kind.Boss) BossLogic(ref b, ref m, p, tp, dt);

                    if (b.Kind == Kind.Spitter && los && dist < def.Range)
                    {
                        b.Face = Vector2.Normalize(tp - p + new Vector2(0.001f));
                        if (m.Cool <= 0)
                        {
                            m.Cool = def.Cooldown * Rand(0.8f, 1.2f);
                            var dir = b.Face;
                            _newProj.Add((p + dir * 14, dir * 340, new Proj { Team = Team.Monster, Dmg = def.Damage * (m.Elite ? 1.6f : 1f), Life = 1.1f, Radius = 9, Z = 14, Style = 2 }));
                            b.Atk = 1;
                        }
                        if (dist < def.Range * 0.5f) desired = -b.Face * b.Speed * 0.6f;
                    }
                    else if (dist < 8 && los)
                    {
                        b.Face = Vector2.Normalize(tp - p + new Vector2(0.001f));
                        if (m.Cool <= 0)
                        {
                            m.Cool = def.Cooldown * Rand(0.85f, 1.15f);
                            if (b.Kind is Kind.Brute or Kind.Boss)
                            {
                                m.Windup = b.Kind == Kind.Boss ? 0.9f : 0.6f;
                                m.WindupAt = p + b.Face * (b.Radius + 30);
                                _newZone.Add((m.WindupAt, new Zone { Type = 2, Team = Team.Monster, Timer = m.Windup, Max = m.Windup, Radius = b.Kind == Kind.Boss ? 150 : 80 }));
                            }
                            else { Damage(m.Target, def.Damage * (m.Elite ? 1.6f : 1f), p, false); b.Atk = 1; vel[i].V += b.Face * 80; }
                        }
                    }
                    else if (los) desired = Toward(p, tp, b.Speed, 0);
                    else
                    {
                        var f = D.FlowDir(p);
                        desired = f * b.Speed;
                    }
                }
                Move(ref pos[i], ref vel[i], ref b, desired, dt);
            }
        }
    }

    private void BossLogic(ref Body b, ref Mon m, Vector2 p, Vector2 tp, float dt)
    {
        m.T2 -= dt; m.T3 -= dt;
        if (m.T2 <= 0)
        {
            // radial spit volley
            m.T2 = b.Hp < b.MaxHp * 0.5f ? 4.5f : 6.5f;
            int n = b.Hp < b.MaxHp * 0.5f ? 14 : 10;
            float off = Rand() * MathF.Tau;
            for (int k = 0; k < n; k++)
            {
                float a = off + k / (float)n * MathF.Tau;
                var dir = new Vector2(MathF.Cos(a), MathF.Sin(a));
                _newProj.Add((p + dir * 40, dir * 300, new Proj { Team = Team.Monster, Dmg = 22, Life = 2.2f, Radius = 12, Z = 30, Style = 3 }));
            }
            Fx.Ring(p, 90, new Color(255, 120, 200, 255), 0.4f);
        }
        if (m.T3 <= 0)
        {
            m.T3 = 9f;
            for (int k = 0; k < 5; k++) _newMon.Add((Kind.Skitter, p + RandIn(70), m.Pack, false, true));
            Fx.Text(p - new Vector2(0, 110), "The hive stirs...", new Color(255, 170, 220, 255), 1.4f, 1f);
        }
    }

    // ================================================================== projectiles + zones
    private void UpdateProjectiles(float dt)
    {
        foreach (ref var ch in W.Query(in QProj))
        {
            var pos = ch.GetSpan<Pos>(); var vel = ch.GetSpan<Vel>(); var pr = ch.GetSpan<Proj>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var s = ref pr[i];
                s.Life -= dt;
                var np = pos[i].V + vel[i].V * dt;
                if (s.Life <= 0 || !D.FloorAt(np)) { _kill.Add(ents[i]); s.Life = -1; if (s.Splash > 0) Explode(np, s); continue; }
                pos[i].V = np;
                var set = s.Team == Team.Hero ? MonSet : HeroSet;
                set.Query(np, s.Radius, _tmp);
                if (_tmp.Count == 0) continue;
                int t = _tmp[0];
                _kill.Add(ents[i]); s.Life = -1;
                if (s.Splash > 0) Explode(np, s);
                else Damage(set.E[t], s.Dmg, np);
                Fx.Spark(np - new Vector2(0, s.Z), ProjColor(s.Style));
            }
        }
    }

    private void Explode(Vector2 p, in Proj s)
    {
        Splash(p, s.Splash, s.Dmg, s.Team == Team.Hero ? Team.Monster : Team.Hero, 0.8f);
        Fx.Ring(p, s.Splash, Col.A(ProjColor(s.Style), 0.8f), 0.25f);
        Fx.Burst(p - new Vector2(0, s.Z * 0.5f), ProjColor(s.Style), 6, 150, 3);
    }

    public Color ProjColor(byte style) => style switch
    {
        0 => new Color(190, 150, 255, 255),
        1 => new Color(255, 235, 150, 255),
        2 => new Color(170, 230, 90, 255),
        _ => new Color(255, 110, 200, 255)
    };

    private void UpdateZones(float dt)
    {
        foreach (ref var ch in W.Query(in QZone))
        {
            var pos = ch.GetSpan<Pos>(); var zs = ch.GetSpan<Zone>(); var ents = ch.Entities;
            for (int i = 0; i < ch.Count; i++)
            {
                ref var z = ref zs[i];
                z.Timer -= dt;
                var p = pos[i].V;
                if (z.Type == 1)
                {
                    for (int k = 0; k < 3; k++) if (HeroAlive(k) && Vector2.Distance(W.Get<Pos>(Heroes[k]).V, p) < z.Radius) { ref var hb = ref W.Get<Body>(Heroes[k]); hb.Hp = Math.Min(hb.MaxHp, hb.Hp + z.Value * dt); }
                    if (Rand() < dt * 12) Fx.Burst(p + RandIn(z.Radius * 0.8f), new Color(255, 245, 170, 255), 1, 40, 2.5f);
                }
                if (z.Timer > 0) continue;
                _kill.Add(ents[i]);
                if (z.Type == 0)
                {
                    Splash(p, z.Radius, z.Value, Team.Monster, 2f);
                    Fx.Ring(p, z.Radius * 1.15f, new Color(255, 170, 90, 255), 0.5f);
                    Fx.Burst(p - new Vector2(0, 10), new Color(255, 150, 70, 255), 30, 340, 6);
                    Fx.Burst(p - new Vector2(0, 10), new Color(255, 230, 150, 255), 14, 220, 4);
                    Fx.Shake(6);
                    _flashes.Add((p, 0.35f));
                }
            }
        }
    }
    private readonly List<(Vector2 P, float T)> _flashes = new();
}
