using System.Numerics;
using Arch.Core;

namespace PlanetRts;

// Pure data structs for Arch (no reference types, so chunks stay dense).

public enum Team : byte { Player, Monster }

public enum Kind : byte { Miner, Soldier, Lander, Turret, Crawler, Brute, Spitter, MoonBeast, Nest }

public enum Order : byte { Idle, Move, AttackMove, Attack, Gather, Return, Pickup, Hold }

public struct Pos { public Vector2 V; public Pos(Vector2 v) => V = v; }

public struct Vel { public Vector2 V; }

/// <summary>Everything that lives, can be hit and drawn as a clay figure.</summary>
public struct Body
{
    public int Uid;           // unique id, guards against recycled entity ids
    public Team Team;
    public Kind Kind;
    public float Hp, MaxHp, Radius, Speed;
    public float Flash;       // white hit flash
    public float Lift;        // smoothed terrain lift in px
    public float Seed;        // animation offset
    public Vector2 Face;      // look direction
    public float Cool;        // attack cooldown
    public bool Static;       // structures and nests do not move
    public bool Selected;
    public float Build;       // 0..1 construction progress (turrets), 1 = done
    public float Moving;      // 0..1 smoothed, for hop animation
}

/// <summary>Orders for player units.</summary>
public struct Ctrl
{
    public Order Order;
    public Vector2 Dest;      // move target or guard spot
    public Entity Target; public int TargetUid;
    public Entity Node; public int NodeUid;
    public int Carry;
    public float Work;
    public byte Group;        // bit mask of control groups 1-8
}

/// <summary>Monster brain.</summary>
public struct Ai
{
    public byte Mode;         // 0 lurk near nest, 1 raid towards the lander
    public Entity Target; public int TargetUid;
    public Vector2 Home, Wander;
    public float Think;
    public int NestUid;
}

public struct NestC { public float Respawn; public int Lurkers; public int Threshold; }

public struct Crystal { public int Uid; public int Amount, Max; public bool Rich; public float Seed; public float Flash; }

public struct Shot { public Team Team; public float Dmg, Life, Radius, Z; public byte Style; }

public struct Pickup { public byte Type; public int Value; public float Age; public float Z, Vz; }   // Type 0 dust, 1 chest (Value = rarity)

public struct Meteor { public float Timer; public float Radius; }
