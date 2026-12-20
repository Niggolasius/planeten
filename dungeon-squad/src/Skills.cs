using System.Numerics;
using Arch.Core;
using Raylib_cs;

namespace DungeonSquad;

/// <summary>Manual casts (Q/W/E) aimed at the mouse. Same effects as the auto casts, but no conditions except cooldown.</summary>
public sealed partial class Game
{
    public static float Cd(in Hero h, int s) => s switch { 1 => h.Cd1, 2 => h.Cd2, 3 => h.Cd3, _ => h.Cd0 };
    public static int SkillCount(Kind k) => k == Kind.Warrior ? 2 : 3;

    public void ForceCast(int hi, int s, Vector2 at)
    {
        var e = Heroes[hi];
        ref var b = ref W.Get<Body>(e); ref var h = ref W.Get<Hero>(e);
        if (b.Down || h.Leap > 0 || h.Channel > 0 || s > SkillCount(b.Kind)) return;
        var p = W.Get<Pos>(e).V;
        if (Cd(h, s) > 0) { Fx.Text(p - new Vector2(0, 56), "Not ready", new Color(200, 200, 210, 255), 0.6f, 0.65f); return; }
        var dir = at - p; float dist = dir.Length(); if (dist > 0.01f) dir /= dist; else dir = b.Face;
        SkillPulse[hi * 3 + s - 1] = 1f;
        switch (b.Kind)
        {
            case Kind.Warrior when s == 1:
            {
                var to = p + dir * Math.Min(dist, 380);
                to = D.Collide(to, b.Radius);
                if (!D.Los(p, to)) { Fx.Text(p - new Vector2(0, 56), "No path", new Color(200, 200, 210, 255), 0.6f, 0.65f); SkillPulse[hi * 3] = 0; return; }
                h.Cd1 = Stats.SkillCd[0][1]; h.Leap = 0.38f; h.LeapFrom = p; h.LeapTo = to;
                Fx.Text(p - new Vector2(0, 46), "Leap Slam", new Color(255, 210, 170, 255), 0.8f, 0.8f);
                break;
            }
            case Kind.Warrior:
            {
                h.Cd2 = Stats.SkillCd[0][2]; b.Guard = 4f;
                MonSet.Query(p, 320, _tmp);
                foreach (int j in _tmp.ToArray()) { ref var m = ref W.Get<Mon>(MonSet.E[j]); m.Target = e; m.TargetUid = b.Uid; m.Aggro = true; m.Think = 1.5f; }
                Fx.Ring(p, 320, new Color(255, 160, 80, 255), 0.6f); Fx.Ring(p, 200, new Color(255, 200, 120, 255), 0.4f);
                Fx.Text(p - new Vector2(0, 50), "WAR CRY", new Color(255, 180, 100, 255), 1f, 1f);
                break;
            }
            case Kind.Mage when s == 1:
            {
                var c = p + dir * Math.Min(dist, 450);
                if (!D.FloorAt(c) || !D.Los(p, c)) c = D.Collide(c, 20);
                h.Cd1 = Stats.SkillCd[1][1];
                _newZone.Add((c, new Zone { Type = 0, Team = Team.Hero, Timer = 0.7f, Max = 0.7f, Radius = 140, Value = 95 }));
                b.Atk = 1; b.Face = dir;
                break;
            }
            case Kind.Mage when s == 2:
            {
                int t = -1; float bd = 220;
                for (int j = 0; j < MonSet.N; j++)
                {
                    float d = Vector2.Distance(MonSet.Pos(j), at);
                    if (d < bd && Vector2.Distance(MonSet.Pos(j), p) < 360 && D.Los(p, MonSet.Pos(j))) { bd = d; t = j; }
                }
                if (t < 0) t = NearestMon(p, 340);
                if (t < 0) { Fx.Text(p - new Vector2(0, 56), "No target", new Color(200, 200, 210, 255), 0.6f, 0.65f); SkillPulse[hi * 3 + 1] = 0; return; }
                h.Cd2 = Stats.SkillCd[1][2];
                ChainLightning(p, t);
                b.Atk = 1;
                break;
            }
            case Kind.Mage:
            {
                h.Cd3 = Stats.SkillCd[1][3];
                MonSet.Query(p, 160, _tmp);
                foreach (int j in _tmp.ToArray()) { Damage(MonSet.E[j], 22, p, true, 2.5f); W.Get<Body>(MonSet.E[j]).Slow = 3f; }
                Fx.Ring(p, 170, new Color(170, 230, 255, 255), 0.45f);
                Fx.Burst(p - new Vector2(0, 10), new Color(200, 240, 255, 255), 26, 320, 4);
                break;
            }
            case Kind.Healer when s == 1:
            {
                int best = -1; float bd = float.MaxValue;
                for (int k = 0; k < 3; k++)
                {
                    if (!HeroAlive(k)) continue;
                    float d = Vector2.Distance(W.Get<Pos>(Heroes[k]).V, at);
                    if (d < bd) { bd = d; best = k; }
                }
                if (best < 0) return;
                h.Cd1 = Stats.SkillCd[2][1];
                var tp = W.Get<Pos>(Heroes[best]).V;
                Heal(Heroes[best], 120);
                Fx.Lightning(new List<Vector2> { p - new Vector2(0, 26), tp - new Vector2(0, 20) }, new Color(140, 255, 160, 255), 0.3f);
                Fx.Burst(tp - new Vector2(0, 18), new Color(160, 255, 170, 255), 12, 120, 3);
                b.Atk = 1;
                break;
            }
            case Kind.Healer when s == 2:
            {
                var c = p + dir * Math.Min(dist, 400);
                if (!D.FloorAt(c)) c = D.Collide(c, 20);
                h.Cd2 = Stats.SkillCd[2][2];
                _newZone.Add((c, new Zone { Type = 1, Team = Team.Hero, Timer = 5f, Max = 5f, Radius = 150, Value = 34 }));
                Fx.Text(p - new Vector2(0, 46), "Sanctuary", new Color(255, 240, 160, 255), 1f, 0.9f);
                break;
            }
            case Kind.Healer:
            {
                int best = -1; float bd = float.MaxValue;
                for (int k = 0; k < 3; k++)
                {
                    if (!W.Get<Body>(Heroes[k]).Down) continue;
                    float d = Vector2.Distance(W.Get<Pos>(Heroes[k]).V, p);
                    if (d < bd) { bd = d; best = k; }
                }
                if (best < 0) { Fx.Text(p - new Vector2(0, 56), "Nobody is down", new Color(200, 200, 210, 255), 0.7f, 0.65f); SkillPulse[hi * 3 + 2] = 0; return; }
                var op = W.Get<Pos>(Heroes[best]).V;
                if (bd > 60) { h.Order = Order.Move; h.Dest = op; h.Pending = 3; }
                else StartRevive(ref h, p, W.Get<Body>(Heroes[best]).Uid);
                break;
            }
        }
    }

    public void StartRevive(ref Hero h, Vector2 p, int uid)
    {
        h.Channel = 2.2f; h.ChannelUid = uid; h.Pending = 0;
        Fx.Text(p - new Vector2(0, 46), "Reviving...", new Color(255, 240, 160, 255), 1.2f, 0.8f);
    }

    private void ChainLightning(Vector2 p, int t)
    {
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
    }
}
