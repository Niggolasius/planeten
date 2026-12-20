using System.Numerics;
using Arch.Core;

namespace DungeonSquad;

public enum Team : byte { Hero, Monster }
public enum Kind : byte { Warrior, Mage, Healer, Skitter, Grunt, Spitter, Brute, Boss }
public enum Order : byte { Idle, Move, AttackMove, Attack }
public enum Stance : byte { Aggressive, Defensive, Passive }

public struct Pos { public Vector2 V; public Pos(Vector2 v) => V = v; }
public struct Vel { public Vector2 V; }

public struct Body
{
    public int Uid;
    public Team Team;
    public Kind Kind;
    public float Hp, MaxHp, Radius, Speed;
    public float Flash, Seed, Moving, Atk, Air;
    public Vector2 Face;
    public bool Selected, Down;
    public float Slow;        // seconds slowed
    public float Guard;       // seconds of damage reduction (war cry)
}

public struct Hero
{
    public Order Order;
    public Vector2 Dest;
    public Entity Target; public int TargetUid;
    public Stance Stance;
    public bool Auto;
    public float Cd0, Cd1, Cd2, Cd3;   // basic attack + 3 skills
    public float Repath;
    public float Leap; public Vector2 LeapFrom, LeapTo;
    public float Channel; public int ChannelUid;
    public float DownTime;
    public byte Pending;      // 3 = walk to a downed ally, then revive
}

public struct Mon
{
    public int Pack;
    public bool Aggro, Elite;
    public Entity Target; public int TargetUid;
    public float Think, Cool;
    public float Windup; public Vector2 WindupAt;
    public float T1, T2, T3;           // boss timers
}

public struct Proj { public Team Team; public float Dmg, Life, Radius, Splash, Z; public byte Style; }

public struct Loot { public byte Type; public byte Rarity; public int Value; public int NameId; public float Age, Z, Vz; }

/// <summary>Ground effects: 0 meteor (pending), 1 sanctuary, 2 monster slam telegraph.</summary>
public struct Zone { public byte Type; public Team Team; public float Timer, Max, Radius, Value; }
